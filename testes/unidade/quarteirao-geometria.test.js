// A geometria das casas de 1932 (Fase 1 do plano de performance, 25/10/2026; porta para o motor atual em 09/12/2026).
//
// Antes, cada peça da casa virava uma geometria nova (BoxGeometry, toNonIndexed, clone) e as pilhas eram juntadas no
// fim com mergeGeometries: milhares de alocações por bloco, e o bloco inteiro era montado dentro de um quadro (150 a
// 300 ms na T4). Agora cada pilha escreve direto nos seus arrays (src/mundo/casa1932.js).
//
// Este teste prende a equivalência: a geometria nova tem de ser IGUAL, número a número (float32), à que o caminho
// antigo produzia (posição, normal, cor e o chão da casa), e o bloco inteiro (as casas juntas, transladadas para o
// centro do bloco, com a esfera de limites) também. Se a refatoração mudar um vértice, a casa muda na tela.
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { pilhasVazias, montarCasa, gerarBlocoInteiro, PILHAS } from '../../src/mundo/casa1932.js'
import { criarAleatorio } from '../../src/utils.js'

// A pilha de antes (quarteirao.js até f7764ae): geometria nova por peça e junção no fim
class PilhaAntiga {
  constructor() { this.geos = []; this.chao = 0 }
  add(geo, matriz, hex) {
    if (!geo) return
    const g = (geo.index ? geo.toNonIndexed() : geo.clone())
    g.deleteAttribute('uv')
    g.applyMatrix4(matriz)
    const cor = new THREE.Color().set(hex)
    const n = g.attributes.position.count
    const c = new Float32Array(n * 3)
    const ch = new Float32Array(n).fill(this.chao)
    for (let i = 0; i < n; i++) { c[i * 3] = cor.r; c[i * 3 + 1] = cor.g; c[i * 3 + 2] = cor.b }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    g.setAttribute('aChao', new THREE.BufferAttribute(ch, 1))
    this.geos.push(g)
  }
  caixa(base, x, y, z, sx, sy, sz, hex) {
    this.add(new THREE.BoxGeometry(sx, sy, sz), new THREE.Matrix4().copy(base).multiply(new THREE.Matrix4().makeTranslation(x, y, z)), hex)
  }
  junte() { return this.geos.length ? mergeGeometries(this.geos) : null }
}

const pilhasAntigas = () => ({
  reboco: new PilhaAntiga(), pecas: new PilhaAntiga(), interior: new PilhaAntiga(), aceso: new PilhaAntiga(), telhas: new PilhaAntiga(),
})

// lotes variados: frente para z e para x, giro, chão alto, larguras de 3 a 11 m (o lote estreito de 1932 entra)
function lote(i, simples) {
  const frente = i % 3 === 0 ? [1, 0] : [0, 1]
  return { x: 10 + i * 12.3, z: 20 + (i % 4) * 9.7, w: 3 + (i % 9), d: 8 + (i % 4), frente, rot: (i % 5) * 0.03, cor: i % 2 ? '#efe6d2' : '#c98d6a', chao: 0.3 * (i % 3), y: 0, h: simples ? 3.4 : 5 }
}

// igual número a número; devolve quantos diferem
function diferencas(a, b) {
  expect(a.length).toBe(b.length)
  let n = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++
  return n
}

describe('a geometria das casas (pilha direta contra a pilha de antes)', () => {
  for (const simples of [false, true]) {
    it(`a casa ${simples ? 'do morro' : 'do casario'} sai igual, pilha por pilha, float a float`, () => {
      for (let i = 0; i < 12; i++) {
        const it = lote(i, simples)
        const novas = pilhasVazias()
        montarCasa(it, criarAleatorio(1932 + i * 7919), simples, novas)
        const antigas = pilhasAntigas()
        montarCasa(it, criarAleatorio(1932 + i * 7919), simples, antigas)
        for (const chave of PILHAS) {
          const g = antigas[chave].junte()
          const p = novas[chave]
          if (!g) { expect(p.n).toBe(0); continue }
          expect(p.n).toBe(g.attributes.position.count)
          expect(diferencas(p.pPos.subarray(0, p.n * 3), g.attributes.position.array)).toBe(0)
          expect(diferencas(p.pNor.subarray(0, p.n * 3), g.attributes.normal.array)).toBe(0)
          expect(diferencas(p.pCor.subarray(0, p.n * 3), g.attributes.color.array)).toBe(0)
          expect(diferencas(p.pChao.subarray(0, p.n), g.attributes.aChao.array)).toBe(0)
        }
      }
    })
  }

  it('o bloco inteiro (casas juntas, centro do bloco, esfera) sai igual ao caminho de antes', () => {
    for (const simples of [false, true]) {
      const casas = []
      for (let i = 0; i < 7; i++) casas.push({ it: lote(i, simples), semente: 1932 + i * 7919, simples })
      const cx = 48, cz = 48
      // antes: todas as casas nas pilhas, junção, esfera, translate para o centro do bloco (quarteirao.js montarBloco)
      const antigas = pilhasAntigas()
      for (const c of casas) montarCasa({ ...c.it }, criarAleatorio(c.semente), simples, antigas)
      const dados = gerarBlocoInteiro(casas.map((c) => ({ ...c, it: { ...c.it } })), cx, cz)
      for (const chave of PILHAS) {
        const g = antigas[chave].junte()
        if (!g) { expect(dados[chave]).toBeUndefined(); continue }
        g.computeBoundingSphere()
        g.translate(-cx, 0, -cz)
        const d = dados[chave]
        expect(d.n).toBe(g.attributes.position.count)
        // no tamanho exato (o worker transfere a memória; sem folga no fim)
        expect(d.pos.length).toBe(d.n * 3)
        expect(d.chao.length).toBe(d.n)
        expect(diferencas(d.pos, g.attributes.position.array)).toBe(0)
        expect(diferencas(d.nor, g.attributes.normal.array)).toBe(0)
        expect(diferencas(d.cor, g.attributes.color.array)).toBe(0)
        expect(diferencas(d.chao, g.attributes.aChao.array)).toBe(0)
        expect(d.esfera.centro).toEqual(g.boundingSphere.center.toArray())
        expect(d.esfera.raio).toBe(g.boundingSphere.radius)
      }
    }
  })
})
