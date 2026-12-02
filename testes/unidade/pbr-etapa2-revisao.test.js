// Achados da revisão da etapa 2 do PBR (docs/specs/2026-12-02-pbr-etapa2.md, seção "Achados da revisão"). Os testes
// vieram da revisão (S1, S2, S3; .workers/pbr2/revisao-pbr2.test.js) e agora rodam o código do jogo, não uma réplica:
// - A1: o inverso do ACES do céu (a função TSL, feita com números) devolve a cor da paleta depois do ACES do three
// - A2: a névoa do fundo casa com o céu do horizonte como antes da etapa 2 (ceu.js de verdade, várias horas)
// - A3: a luz que atravessa a folha é a mesma nas duas faces (a grama tem duas faces e a normal sempre para cima)
import { describe, expect, it, beforeAll, afterAll } from 'vitest'
import * as THREE from 'three'
import { ligarPbr, tslTomAcesInverso, uPbrTom } from '../../src/render/pbr.js'
import { pesoTranslucido, materialDoPintado } from '../../src/render/pbr-tsl.js'
import * as WG from 'three/webgpu'
import * as TSL from 'three/tsl'
import { usarModulo } from '../../src/render/gpu/comum.js'
import { definirCarregadorPbr } from '../../src/render/pbr.js'
import { criarGrama } from '../../src/mundo/grama.js'
import { domFalso } from './apoio/dom-falso.js'
import { montarWgsl } from './apoio/wgsl.js'
import { criarCeu } from '../../src/mundo/ceu.js'
import { PADRAO } from '../../src/config.js'
import { globais } from '../../src/globais.js'
import { criarW, numero } from './apoio/tsl-numerico.js'

// o acesFilmicToneMapping do three 0.187 (node_modules/three/src/nodes/display/ToneMappingFunctions.js:86-114),
// matrizes em linhas (o mat3 de 9 números do TSL vira Matrix3, que recebe por linha)
const IN = [[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]]
const OUT = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]]
const mv = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
const fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
const acesThree = (c, e) => mv(OUT, mv(IN, c.map((x) => (x * e) / 0.6)).map(fit)).map((x) => Math.min(1, Math.max(0, x)))
const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
const E = 0.8 // config.js: pbrExposicao
const Wn = criarW()
const inversoTsl = (c, e) => numero(tslTomAcesInverso(Wn, Wn.vec3(...c), Wn.float(e)))
const dif = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])))

describe('A1 céu: o inverso do ACES devolve a cor da paleta (cor, não só cinza)', () => {
  it('sanidade: a réplica do ACES do three no cinza é a curva de sempre', () => {
    expect(acesThree([0.3, 0.3, 0.3], 1)[0]).toBeCloseTo(fit(0.3 / 0.6), 6)
  })
  // as paradas de ceu.js (topo e horizonte das 12h, 16h, 17h24, 18h18) e a noite
  const cores = [['topo 16h', '#2d79bf'], ['horizonte 12h', '#e3e0cf'], ['horizonte 16h', '#f7dfad'], ['horizonte 17h24', '#f7a865'],
    ['horizonte 18h18', '#ff5e7a'], ['topo 18h18', '#3a2a8a'], ['topo noite', '#0b1f52'], ['horizonte 6h', '#ff9eb0']]
  for (const [nome, h] of cores) {
    it(`${nome} ${h}: depois do ACES sai a cor da paleta (erro < 0,01 por canal), com a entrada dentro da gama`, () => {
      const c = rgb(h)
      for (const e of [E, 1.0]) {
        const x = inversoTsl(c, e)
        x.forEach((q) => { expect(Number.isFinite(q)).toBe(true); expect(q).toBeGreaterThanOrEqual(0) })
        expect(dif(acesThree(x, e), c)).toBeLessThan(0.01)
      }
    })
  }
  it('branco e cor acima de 1 (o disco do sol): finito, sem negativo, sai claro', () => {
    for (const c of [[1, 1, 1], [1.6, 1.4, 1.0], [0, 0, 0], [2, 0, 0]]) {
      const x = inversoTsl(c, E)
      x.forEach((q) => { expect(Number.isFinite(q)).toBe(true); expect(q).toBeGreaterThanOrEqual(0) })
    }
    expect(Math.min(...acesThree(inversoTsl([1, 1, 1], E), E))).toBeGreaterThan(0.97)
  })
})

describe('A2 névoa x céu no horizonte: o fundo enevoado casa com o céu como antes da etapa 2', () => {
  let cena, ceu, uHor
  beforeAll(() => {
    ligarPbr(true)
    uPbrTom.exposicao.value = E
    uPbrTom.ceuInverso.value = 1
    cena = new THREE.Scene()
    cena.fog = new THREE.Fog(0xffffff, 1, 2)
    ceu = criarCeu(cena, JSON.parse(JSON.stringify(PADRAO)))
    uHor = cena.children.find((o) => o.material?.userData?.tsl?.nome === 'ceu').material.uniforms.uHor
  })
  afterAll(() => ligarPbr(true))
  for (const hora of [12, 14, 16, 17.4]) {
    it(`${hora}h: a névoa na tela fica a menos de 1,5 x a distância de antes do céu logo acima`, () => {
      const cfg = JSON.parse(JSON.stringify(PADRAO))
      ceu.atualizar(hora, new THREE.Vector3(), 1 / 60, cfg)
      const H = uHor.value.toArray()
      const ceuTela = acesThree(inversoTsl(H, E), E) // o céu do PBR: inverso e depois o ACES
      const nevoaTela = acesThree(cena.fog.color.toArray(), E) // a névoa do three: só o ACES
      // antes (etapa 1): céu e névoa pelo mesmo ACES; a névoa é o horizonte puxado 25% para o topo (ceu.js)
      const T = cena.children.find((o) => o.material?.userData?.tsl?.nome === 'ceu').material.uniforms.uTopo.value.toArray()
      const N = H.map((x, i) => x + (T[i] - x) * 0.25)
      const antes = dif(acesThree(N, E), acesThree(H, E))
      expect(dif(nevoaTela, ceuTela)).toBeLessThanOrEqual(antes * 1.5)
      // a mesma cor para quem funde com o céu pela uNevoaCor (serras e telhados de longe, MeshBasic)
      expect(globais.uNevoaCor.value.toArray()).toEqual(cena.fog.color.toArray())
    })
  }
  it('sem PBR (ou com outro tom) a névoa é a de sempre: o horizonte puxado 25% para o topo', () => {
    const cfg = JSON.parse(JSON.stringify(PADRAO))
    for (const [pbr, inverso] of [[false, 1], [true, 0]]) {
      ligarPbr(pbr)
      uPbrTom.ceuInverso.value = inverso
      ceu.atualizar(16, new THREE.Vector3(), 1 / 60, cfg)
      const H = uHor.value.clone()
      const T = cena.children.find((o) => o.material?.userData?.tsl?.nome === 'ceu').material.uniforms.uTopo.value
      const N = H.clone().lerp(T, 0.25)
      expect(cena.fog.color.toArray()).toEqual(N.toArray())
      expect(globais.uNevoaCor.value.toArray()).toEqual(N.toArray())
    }
    uPbrTom.ceuInverso.value = 1
    ligarPbr(true)
  })
})

describe('A3 translucidez: a mesma luz nas duas faces da folha', () => {
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
  const peso = (s, v, n) => numero(pesoTranslucido(Wn, { s: Wn.vec3(...norm(s)), v: Wn.vec3(...norm(v)), n: Wn.vec3(...norm(n)) }))
  it('grama ao meio-dia, câmera de lado (sem contraluz): frente e verso acendem igual, e quase nada', () => {
    const s = [0.2, 0.95, 0.1], v = [1, 0.3, 0]
    // a grama: normal sempre (0, 1, 0); a face de trás o three vira (faceDirection = -1)
    const frente = peso(s, v, [0, 1, 0]), verso = peso(s, v, [0, -1, 0])
    expect(Math.abs(frente - verso)).toBeLessThan(0.02)
    expect(Math.max(frente, verso)).toBeLessThan(0.02)
  })
  it('folha de pé entre a câmera e o sol: acende, igual vista pelas duas faces', () => {
    const s = [-1, 0.3, 0], v = [1, 0.2, 0] // o sol do outro lado da folha
    for (const n of [[1, 0, 0], [0.7, 0.7, 0]]) {
      const a = peso(s, v, n), b = peso(s, v, n.map((x) => -x))
      expect(a).toBeGreaterThan(0.1)
      expect(Math.abs(a - b)).toBeLessThan(1e-9)
    }
  })
  it('o material PBR da grama (duas faces, translúcido) monta o shader WGSL com a conta nova', () => {
    const W = { ...TSL, ...WG }
    usarModulo(W)
    domFalso()
    ligarPbr(true)
    definirCarregadorPbr((url) => { const t = new THREE.Texture(); t.name = url; return t })
    const cena = new THREE.Scene()
    const mapa = { textura: new THREE.Texture(), uMapa: new THREE.Vector4(0, 0, 100, 1), uMapaTam: new THREE.Vector2(1, 1) }
    const toque = { tToque: { value: new THREE.Texture() }, uToqueCentro: { value: new THREE.Vector2() }, uToqueArea: { value: 10 } }
    const cfg = JSON.parse(JSON.stringify(PADRAO))
    cfg.grama.quantidade = 64
    criarGrama(cena, mapa, cfg, toque)
    const g = cena.getObjectByName('grama').children[0]
    const p = materialDoPintado(g.material, true)
    expect(p.translucidez).toBeGreaterThan(0)
    expect(montarWgsl(W, p, g.geometry).frag).toMatch(/sign\(/)
  })
  it('sol e câmera do mesmo lado da folha: só o termo de contraluz (que aqui é zero)', () => {
    const s = [1, 0.3, 0], v = [1, 0.2, 0.3]
    for (const n of [[1, 0, 0], [-1, 0, 0]]) expect(peso(s, v, n)).toBeLessThan(1e-9)
  })
})
