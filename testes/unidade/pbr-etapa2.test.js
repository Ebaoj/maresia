// Segunda etapa do PBR (docs/specs/2026-12-02-pbr-etapa2.md): grama, árvores e coqueiros, fachadas, areia fina, céu,
// mar e partículas também físicos com o PBR ligado; com ?pbr=0 o mesmo material de antes. Sem GPU: só a montagem dos
// materiais e as contas em JS (o shader em si só se vê no Mac, eval de uso da spec, e na bancada-pbr2.html).
import { describe, expect, it, beforeAll, afterAll } from 'vitest'
import * as THREE from 'three'
import * as WG from 'three/webgpu'
import * as TSL from 'three/tsl'
import { usarModulo, ref } from '../../src/render/gpu/comum.js'
import { definirCarregadorPbr, ligarPbr, tomAces, tomAcesInverso } from '../../src/render/pbr.js'
import { materialDoPintado } from '../../src/render/pbr-tsl.js'
import { PADRAO } from '../../src/config.js'
import { domFalso } from './apoio/dom-falso.js'
import { criarGrama, coresGramaPbr } from '../../src/mundo/grama.js'
import { materiaisArvores } from '../../src/mundo/vento-arvores.js'
import { pecasDoCoqueiro } from '../../src/mundo/vegetacao.js'
import { materialPredio } from '../../src/materiais.js'
import { areiaTsl, coresAreiaPbr } from '../../src/mundo/areia.js'
import { criarCeu } from '../../src/mundo/ceu.js'
import { criarMar } from '../../src/mundo/mar.js'
import { particulasTsl } from '../../src/mundo/particulas.js'
import { globais } from '../../src/globais.js'
import { uPbrTom } from '../../src/render/pbr.js'
import { criarW, numero } from './apoio/tsl-numerico.js'
import { montarWgsl } from './apoio/wgsl.js'

const W = { ...TSL, ...WG }
W.atan2 ??= (y, x) => W.atan(y, x) // como em renderizador.js
const cfgBase = () => JSON.parse(JSON.stringify(PADRAO))
const sat = (c) => c.getHSL({}).s
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
// roda uma função do jogo com o W de números (apoio/tsl-numerico.js); o ref() também lê números enquanto isso
// (um W por peça: ela guarda os nós das variáveis na primeira montagem; o teste muda o ambiente e roda de novo)
function comNumeros(ambiente, f) {
  const Wn = criarW(ambiente)
  return (valores) => {
    Object.assign(ambiente, valores)
    usarModulo(Wn)
    try { return f(Wn) } finally { usarModulo(W) }
  }
}
const ehPintado = (p) => p instanceof W.MeshToonNodeMaterial && !(p instanceof W.MeshStandardNodeMaterial) && !p.isMaterialPbr

beforeAll(() => {
  usarModulo(W)
  domFalso()
  definirCarregadorPbr((url) => { const t = new THREE.Texture(); t.name = url; return t })
})
afterAll(() => ligarPbr(true))

function grama() {
  const cena = new THREE.Scene()
  const mapa = { textura: new THREE.Texture(), uMapa: new THREE.Vector4(0, 0, 100, 1), uMapaTam: new THREE.Vector2(1, 1) }
  const toque = { tToque: { value: null }, uToqueCentro: { value: new THREE.Vector2() }, uToqueArea: { value: 10 } }
  const cfg = cfgBase()
  cfg.grama.quantidade = 64
  criarGrama(cena, mapa, cfg, toque)
  return cena.getObjectByName('grama').children[0].material
}

describe('R1 grama', () => {
  it('com PBR: físico, translúcido, cor contínua (corPbr) e aspereza de folha', () => {
    const m = grama()
    const p = materialDoPintado(m, true)
    expect(p.isMaterialPbr).toBe(true)
    expect(p.translucidez ?? 0).toBeGreaterThan(0)
    expect(p.roughness).toBeGreaterThanOrEqual(0.85)
    expect(typeof m.userData.tsl.corPbr).toBe('function')
    expect(typeof m.userData.tsl.posicao).toBe('function') // o vento e o toque seguem
  })
  it('corPbr (o que sai na tela): degradê contínuo da base à ponta, nas cores do PBR, não nas pintadas', () => {
    const m = grama()
    const u = m.userData.uniformes
    const conta = comNumeros({}, (Wn) => numero(m.userData.tsl.corPbr({ W: Wn })))
    const cor = (alt, tom) => conta({ vAltG: alt, vTomG: tom })
    // nas pontas, as cores do PBR (base e ponta, nos dois tons)
    const igual = (a, b) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 9))
    igual(cor(0, 0), u.uBase1Pbr.value.toArray())
    igual(cor(0, 1), u.uBase2Pbr.value.toArray())
    igual(cor(1, 0), u.uPonta1Pbr.value.toArray())
    igual(cor(1, 1), u.uPonta2Pbr.value.toArray())
    // sem degrau: de 1/40 em 1/40 da altura a cor anda pouco (as 3 faixas pulavam um terço de uma vez)
    let maior = 0
    for (let i = 1; i <= 40; i++) maior = Math.max(maior, ...cor(i / 40, 0.5).map((x, k) => Math.abs(x - cor((i - 1) / 40, 0.5)[k])))
    const total = Math.max(...cor(1, 0.5).map((x, k) => Math.abs(x - cor(0, 0.5)[k])))
    expect(maior).toBeLessThan(total * 0.1)
  })
  it('as cores do PBR são menos saturadas que as pintadas; as pintadas não mudam', () => {
    const m = grama()
    const u = m.userData.uniformes || {}
    expect(['uBase1', 'uBase2', 'uPonta1', 'uPonta2'].map((k) => u[k]?.value.getHexString())).toEqual(['4a5a36', '58663a', '9c9f62', 'bdb27a'])
    const pin = ['#4a5a36', '#58663a', '#9c9f62', '#bdb27a'].map((h) => new THREE.Color(h))
    const pbr = coresGramaPbr(pin)
    expect(pbr).toHaveLength(4)
    pbr.forEach((c, i) => expect(sat(c)).toBeLessThan(sat(pin[i]) * 0.8))
  })
  it('sem PBR: o MaterialPintado de sempre', () => {
    expect(ehPintado(materialDoPintado(grama(), false))).toBe(true)
  })
})

describe('R2 árvores e coqueiros', () => {
  it('cartões e corpo das árvores: translucidez na folha, sem o halo pintado, vento igual', () => {
    const { cartoes, corpo } = materiaisArvores()
    const pc = materialDoPintado(cartoes, true)
    expect(pc.translucidez ?? 0).toBeGreaterThan(0)
    expect(pc.roughness).toBeCloseTo(0.7)
    const pb = materialDoPintado(corpo, true)
    expect(pb.translucidez ?? 0).toBeGreaterThan(0)
    expect(pb.translucidezAlt).toBe(true) // só a folhagem (aTexAlt), não o tronco
    for (const m of [cartoes, corpo]) {
      expect(typeof m.userData.tsl.corPbr).toBe('function')
      expect(typeof m.userData.tsl.posicao).toBe('function')
      expect(ehPintado(materialDoPintado(m, false))).toBe(true)
    }
  })
  it('copa do coqueiro translúcida; tronco não', () => {
    const { matCopa, matTronco } = pecasDoCoqueiro(cfgBase())
    expect(materialDoPintado(matCopa, true).translucidez ?? 0).toBeGreaterThan(0)
    expect(materialDoPintado(matTronco, true).translucidez || 0).toBe(0)
    expect(typeof matCopa.userData.tsl.posicao).toBe('function')
    expect(ehPintado(materialDoPintado(matCopa, false))).toBe(true)
  })
})

describe('R3 fachadas', () => {
  it('o vidro desenhado ganha aspereza própria; as janelas acesas seguem', () => {
    const m = materialPredio({})
    const tsl = m.userData.tsl
    expect(typeof tsl.superficiePbr).toBe('function')
    expect(typeof tsl.emissivo).toBe('function')
    const s = tsl.superficiePbr({ W }, { aspereza: W.float(0.85) })
    expect(s.aspereza?.isNode).toBe(true)
    // o efeito: no vidro (vidroPbr = 1) a aspereza é a do vidro; fora dele, a do reboco que entrou
    const tslN = materialPredio({}).userData.tsl // outro prédio: este já guardou os nós do W de verdade
    const conta = comNumeros({}, (Wn) => numero(tslN.superficiePbr({ W: Wn }, { aspereza: Wn.float(0.85) }).aspereza))
    const asp = (vidro) => conta({ vidroPbr: vidro })
    expect(asp(1)).toBeCloseTo(0.06, 6)
    expect(asp(0)).toBeCloseTo(0.85, 6)
    expect(asp(0.5)).toBeLessThan(0.85)
    expect(materialDoPintado(m, true).isMaterialPbr).toBe(true)
    expect(ehPintado(materialDoPintado(m, false))).toBe(true)
  })
})

describe('R4 areia fina', () => {
  it('albedo de areia (mais escuro que a tinta) e aspereza pela umidade', () => {
    const pin = ['#f6d9a0', '#d6ab72', '#b8874f'].map((h) => new THREE.Color(h))
    const pbr = coresAreiaPbr(pin)
    expect(pbr).toHaveLength(3)
    pbr.forEach((c, i) => expect(lum(c)).toBeLessThan(lum(pin[i]) * 0.75))
    const uM = new Proxy({}, { get: (t, k) => (t[k] ??= { value: k.startsWith('t') ? new THREE.Texture() : 0 }) })
    const tsl = areiaTsl(uM)
    expect(typeof tsl.corPbr).toBe('function')
    expect(tsl.superficiePbr({ W }, { aspereza: W.float(0.85) }).aspereza?.isNode).toBe(true)
    // o efeito: rente à água (altura 0) a areia molhada é lisa; no alto da praia, fosca (pelo menos 0,9)
    const tslN = areiaTsl(uM)
    const conta = comNumeros({}, (Wn) => numero(tslN.superficiePbr({ W: Wn }, { aspereza: Wn.float(conta.entrada) }).aspereza))
    const asp = (altura, entrada = 0.6) => { conta.entrada = entrada; return conta({ vAlturaA: altura, vPraia: 1 }) }
    expect(asp(0)).toBeLessThan(0.4)
    expect(asp(0.3)).toBeGreaterThanOrEqual(0.9)
    expect(asp(0.3, 0.95)).toBeCloseTo(0.95, 6)
    expect(asp(0.1)).toBeGreaterThan(asp(0.02))
  })
})

describe('R5 céu', () => {
  it('inverso do ACES: o cinza volta igual depois do tom', () => {
    for (const e of [0.8, 1.0]) {
      for (const x of [0.02, 0.1, 0.3, 0.5, 0.7, 0.9]) expect(tomAces(tomAcesInverso(x, e), e)).toBeCloseTo(x, 3)
    }
  })
  it('com PBR o céu marca ceuPbr (sem pincelada, cor pelo inverso do tom); sem PBR, não', () => {
    const material = (pbr) => {
      ligarPbr(pbr)
      const cena = new THREE.Scene()
      criarCeu(cena, cfgBase())
      const ceu = cena.children.find((o) => o.material?.userData?.tsl?.nome === 'ceu')
      return ceu.material.userData.tsl.material({ W, ref, original: ceu.material, objeto: ceu })
    }
    expect(material(true).userData.ceuPbr).toBe(true)
    expect(material(false).userData.ceuPbr).toBeFalsy()
  })
  it('no shader de verdade: com PBR a cor passa pelo inverso do tom e não tem pincelada nem grão; sem PBR, o contrário', () => {
    const shader = (pbr) => {
      ligarPbr(pbr)
      const cena = new THREE.Scene()
      criarCeu(cena, cfgBase())
      const ceu = cena.children.find((o) => o.material?.userData?.tsl?.nome === 'ceu')
      return montarWgsl(W, ceu.material.userData.tsl.material({ W, ref, original: ceu.material, objeto: ceu }), ceu.geometry)
    }
    // números que só a pincelada usa: grão (700), riscos de pincel seco (+51, +61) e o traço fino (38)
    const pincel = (frag) => ['700.0', '51.0', '61.0', '38.0'].filter((l) => new RegExp(`[^0-9.]${l.replace('.', '\\.')}[^0-9]`).test(frag))
    const comPbr = shader(true), semPbr = shader(false)
    expect(comPbr.le(uPbrTom.exposicao)).toBe(true)
    expect(comPbr.le(uPbrTom.ceuInverso)).toBe(true)
    expect(pincel(comPbr.frag)).toEqual([])
    expect(semPbr.le(uPbrTom.exposicao)).toBe(false)
    expect(pincel(semPbr.frag)).toEqual(['700.0', '51.0', '61.0', '38.0'])
  })
})

describe('R6 mar', () => {
  const mar = (pbr) => {
    ligarPbr(pbr)
    const mapa = { textura: new THREE.Texture(), uMapa: new THREE.Vector4(0, 0, 100, 1), uMapaTam: new THREE.Vector2(1, 1) }
    const toque = { tOnda: { value: new THREE.Texture() }, uOndaCentro: { value: new THREE.Vector2() }, uOndaArea: { value: 10 } }
    const m = criarMar(new THREE.Scene(), mapa, cfgBase(), toque).malha
    return m.material.userData.tsl.material({ W, ref, original: m.material, objeto: m })
  }
  it('com PBR: Standard liso (fresnel e reflexo do ambiente do three)', () => {
    const m = mar(true)
    expect(m).toBeInstanceOf(W.MeshStandardNodeMaterial)
    expect(m.roughness).toBeLessThan(0.2)
    expect(m.normalNode).toBeTruthy()
  })
  it('sem PBR: o MeshBasicNodeMaterial de sempre', () => {
    const m = mar(false)
    expect(m).toBeInstanceOf(W.MeshBasicNodeMaterial)
    expect(m).not.toBeInstanceOf(W.MeshStandardNodeMaterial)
  })
})

describe('R7 partículas', () => {
  it('com PBR a cor passa pela luz da cena; sem PBR, não', () => {
    expect(particulasTsl(W, { value: 800 }, true).userData.pbrLuz).toBe(true)
    expect(particulasTsl(W, { value: 800 }, false).userData.pbrLuz).toBeFalsy()
  })
  it('no shader de verdade: com PBR a cor do grão lê a luz da cena (ambiente, sol, noite); sem PBR, não', () => {
    const com = montarWgsl(W, particulasTsl(W, { value: 800 }, true))
    const sem = montarWgsl(W, particulasTsl(W, { value: 800 }, false))
    for (const u of [globais.uAmbiente, globais.uSolCor, globais.uNoite]) {
      expect(com.le(u)).toBe(true)
      expect(sem.le(u)).toBe(false)
    }
  })
})
