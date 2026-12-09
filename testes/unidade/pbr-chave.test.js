// Chave de teste ?pbr=1 (docs/specs/2026-12-02-pbr-chave.md): no WebGPU, o toon pintado vira material PBR com textura
// realista e o pós vira só exposição + tone mapping. Sem a chave, nada muda. Sem GPU: só a montagem dos materiais e a
// lista de passes (o shader em si só se vê no Mac, eval de uso da spec).
import { describe, expect, it, beforeAll } from 'vitest'
import { existsSync, readdirSync } from 'node:fs'
import * as THREE from 'three'
import * as WG from 'three/webgpu'
import * as TSL from 'three/tsl'
import { usarModulo } from '../../src/render/gpu/comum.js'
import { lerChavePbr, TEXTURAS_PBR, conjuntoPbr, definirCarregadorPbr } from '../../src/render/pbr.js'
import { materialDoPintado, passosPbr } from '../../src/render/pbr-tsl.js'
import { toon, toonVertice } from '../../src/materiais.js'
import { materialMetal } from '../../src/mundo/marcos1932/metal.js'
import { PADRAO } from '../../src/config.js'
import { montarSecoes } from '../../src/ui/painel/secoes.js'
import { guiFalsa, fichas } from './apoio/gui-falsa.js'

const W = { ...WG, ...TSL }
const PINTADAS = ['areia', 'cal', 'folha', 'madeira', 'palha', 'pedra', 'telha', 'tronco', 'vela']
const raiz = new URL('../../public/', import.meta.url)

beforeAll(() => {
  usarModulo(W)
  // materialMetal() chama texturizar(), que carrega a textura pintada por <img>: um documento falso basta (não carrega)
  if (!globalThis.document) {
    globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {}, set src(v) {} }) }
  }
  definirCarregadorPbr((url) => { const t = new THREE.Texture(); t.name = url; t.colorSpace = THREE.NoColorSpace; return t })
})

// texturizar() carrega a textura pintada pelo TextureLoader (precisa do DOM): aqui o mesmo campo, com texturas falsas
function texturizado(cor, { topo, lado = topo, alt = null }) {
  const m = toon(cor, { semCache: true })
  const tx = () => new THREE.Texture()
  m.userData.texPintada = { topo: tx(), lado: tx(), tam: 2, contraste: 1, massa: 0.5, alt: alt ? tx() : null, tamAlt: 2, nomes: { topo, lado, alt } }
  return m
}

describe('chave ?pbr=1', () => {
  it('liga com pbr=1 (ou pbr sem valor); sem parâmetro também, desde 02/12 (pbr-padrao.test.js)', () => {
    expect(lerChavePbr('?pbr=1')).toBe(true)
    expect(lerChavePbr('?qualidade=alto&pbr=1&netoTripo=pbr')).toBe(true)
    expect(lerChavePbr('?pbr')).toBe(true)
    expect(lerChavePbr('')).toBe(true)
    expect(lerChavePbr('?pbr=0')).toBe(false)
    expect(lerChavePbr('?netoTripo=pbr')).toBe(true)
  })
})

describe('material pintado -> PBR', () => {
  it('com a chave: MeshStandardNodeMaterial que mantém cor, mapa, cor por vértice e o original', () => {
    const mapa = new THREE.Texture()
    const m = toon('#c08040', { semCache: true, map: mapa, transparent: true, opacity: 0.5, alphaTest: 0.3, side: THREE.DoubleSide })
    const p = materialDoPintado(m, true)
    expect(p).toBeInstanceOf(W.MeshStandardNodeMaterial)
    expect(p.isMaterialPbr).toBe(true)
    expect(p.color).toBe(m.color) // o mesmo objeto: quem muda a cor do original muda as duas
    expect(p.map).toBe(mapa)
    expect(p.opacity).toBe(0.5)
    expect(p.transparent).toBe(true)
    expect(p.alphaTest).toBe(0.3)
    expect(p.side).toBe(THREE.DoubleSide)
    expect(p.original).toBe(m)
    expect(p.roughness).toBeCloseTo(0.85)
    expect(p.metalness).toBe(0)
    const v = materialDoPintado(toonVertice({ semCache: true }), true)
    expect(v.vertexColors).toBe(true)
    // a virtual geometry clona o material (new this.constructor().copy(this)): o original vai junto
    const clone = new p.constructor().copy(p)
    expect(clone.original).toBe(m)
    expect(clone.isMaterialPbr).toBe(true)
  })

  it('sem a chave: o MaterialPintado de sempre', () => {
    const m = toon('#c08040', { semCache: true })
    const p = materialDoPintado(m, false)
    expect(p).toBeInstanceOf(W.MeshToonNodeMaterial)
    expect(p).not.toBeInstanceOf(W.MeshStandardNodeMaterial)
    expect(p.isMaterialPbr).toBeFalsy()
    expect(p.original).toBe(m)
  })

  it('o metal das esculturas fica metálico', () => {
    const p = materialDoPintado(materialMetal('#333333'), true)
    expect(p.metalness).toBeGreaterThan(0.5)
  })

  it('material texturizado guarda o conjunto realista de topo, lado e alt', () => {
    const p = materialDoPintado(texturizado('#ffffff', { topo: 'telha', lado: 'cal', alt: 'vela' }), true)
    expect(p.pbrTex.topo.nome).toBe('telha')
    expect(p.pbrTex.lado.nome).toBe('cal')
    expect(p.pbrTex.alt.nome).toBe('vela')
    expect(p.pbrTex.topo.cor.name).toContain('texturas-pbr/telha/cor.jpg')
    // as três cruas: a cor vira linear no shader (com a textura em sRGB a amostra saía preta na bancada do WebGPU)
    expect(p.pbrTex.topo.cor.colorSpace).toBe(THREE.NoColorSpace)
    expect(p.pbrTex.topo.aspereza.colorSpace).toBe(THREE.NoColorSpace)
    expect(p.pbrTex.topo.normal.colorSpace).toBe(THREE.NoColorSpace)
    // sem textura pintada: sem conjunto (só a luz física)
    expect(materialDoPintado(toon('#123456', { semCache: true }), true).pbrTex).toBeNull()
  })
})

describe('texturas realistas', () => {
  it('cobre as 9 texturas pintadas do jogo', () => {
    const noDisco = readdirSync(new URL('texturas/', raiz)).filter((f) => f.endsWith('.jpg')).map((f) => f.replace('.jpg', '')).sort()
    expect(noDisco).toEqual(PINTADAS)
    expect(Object.keys(TEXTURAS_PBR).sort()).toEqual(PINTADAS)
  })

  it('cada uma tem cor, aspereza e normal no disco, média de cor positiva e tamanho em metros', () => {
    for (const nome of PINTADAS) {
      for (const f of ['cor', 'aspereza', 'normal']) expect(existsSync(new URL(`texturas-pbr/${nome}/${f}.jpg`, raiz)), `${nome}/${f}`).toBe(true)
      const t = TEXTURAS_PBR[nome]
      expect(t.media.every((c) => c > 0)).toBe(true)
      expect(t.metros).toBeGreaterThan(0)
    }
    expect(existsSync(new URL('texturas-pbr/FONTES.md', raiz))).toBe(true)
  })

  it('o mesmo conjunto (mesmas texturas) para o mesmo nome', () => {
    expect(conjuntoPbr('pedra')).toBe(conjuntoPbr('pedra'))
    expect(conjuntoPbr('nao-existe')).toBeNull()
  })
})

describe('pós com a chave', () => {
  it('sem filtro de quadrinho, pincelada, brilho, oclusão nem profundidade de campo; termina no tom', () => {
    const passos = passosPbr({ smaa: true }, { estabLigado: true })
    expect(passos[0]).toBe('cena')
    expect(passos.at(-1)).toBe('tom')
    for (const p of ['tela', 'pintura', 'brilho', 'oclusao', 'dof']) expect(passos).not.toContain(p)
    expect(passos).toContain('smaa')
    expect(passosPbr({ smaa: false }, { estabLigado: false })).toEqual(['cena', 'tom'])
  })
})

describe('configuração e painel', () => {
  it('os números do PBR estão no PADRAO e no painel', () => {
    const chaves = ['pbrExposicao', 'pbrTom', 'pbrAmbiente', 'pbrCeu', 'pbrTexForca', 'pbrRelevo']
    for (const k of chaves) expect(PADRAO.estilo, k).toHaveProperty(k)
    const cfg = JSON.parse(JSON.stringify(PADRAO))
    const g = guiFalsa('raiz')
    montarSecoes(g, cfg)
    const ligadas = fichas(g, cfg).map((f) => f.ligacao)
    for (const k of chaves) expect(ligadas.some((l) => l.includes(k)), k).toBe(true)
  })
})
