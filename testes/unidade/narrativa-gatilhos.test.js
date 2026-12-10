// Camada de narrativa, R3 e R4: condições sobre o estado, gatilhos genéricos (disparam na borda) e storylets
// (a cena disponível de maior prioridade).
import { describe, expect, it } from 'vitest'
import { avaliar, marcasLidas } from '../../src/narrativa/condicoes.js'
import { Gatilhos, avaliarGatilho } from '../../src/narrativa/gatilhos.js'
import { escolherCena, disponivel } from '../../src/narrativa/storylets.js'

const marcas = (m) => ({ ler: (k) => m[k] })

describe('narrativa: condições', () => {
  it('marca, igual, diferente, maiorOuIgual, menorQue', () => {
    const c = marcas({ a: true, n: 3, s: 'x' })
    expect(avaliar({ marca: 'a' }, c)).toBe(true)
    expect(avaliar({ marca: 'b' }, c)).toBe(false)
    expect(avaliar({ marca: 's', igual: 'x' }, c)).toBe(true)
    expect(avaliar({ marca: 's', diferente: 'x' }, c)).toBe(false)
    expect(avaliar({ marca: 'n', maiorOuIgual: 3 }, c)).toBe(true)
    expect(avaliar({ marca: 'n', menorQue: 3 }, c)).toBe(false)
    expect(avaliar({ marca: 'z', menorQue: 1 }, c)).toBe(true) // marca que não existe vale 0 na conta
  })

  it('todas, alguma, nao e hora (inclusive passando da meia-noite)', () => {
    const c = { ...marcas({ a: true }), hora: 23 }
    expect(avaliar({ todas: [{ marca: 'a' }, { nao: { marca: 'b' } }] }, c)).toBe(true)
    expect(avaliar({ alguma: [{ marca: 'b' }, { marca: 'c' }] }, c)).toBe(false)
    expect(avaliar({ hora: { de: 18, ate: 5 } }, c)).toBe(true)
    expect(avaliar({ hora: { de: 18, ate: 5 } }, { ...c, hora: 12 })).toBe(false)
    expect(avaliar({ hora: { de: 6, ate: 18 } }, { ...c, hora: 12 })).toBe(true)
    expect(avaliar(undefined, c)).toBe(true) // sem condição: sempre
  })

  it('lista as marcas que uma condição lê', () => {
    const lidas = marcasLidas({ todas: [{ marca: 'a' }, { nao: { marca: 'b' } }, { alguma: [{ marca: 'c', igual: 1 }] }] })
    expect([...lidas].sort()).toEqual(['a', 'b', 'c'])
  })
})

describe('narrativa: gatilhos (R3)', () => {
  const ctx = (x, z, extra = {}) => ({ jogador: { x, z }, atores: {}, hora: 12, horaAnterior: 12, teclas: new Set(), ...marcas({}), ...extra })

  it('área em círculo dispara uma vez ao entrar, não em todo quadro', () => {
    const g = new Gatilhos()
    const area = { tipo: 'area', centro: [0, 0], raio: 5 }
    expect(g.disparou('c', area, ctx(10, 0))).toBe(false)
    expect(g.disparou('c', area, ctx(3, 0))).toBe(true)
    expect(g.disparou('c', area, ctx(2, 0))).toBe(false)
    expect(g.disparou('c', area, ctx(20, 0))).toBe(false)
    expect(g.disparou('c', area, ctx(1, 1))).toBe(true) // saiu e entrou de novo
  })

  it('área em retângulo', () => {
    const r = { tipo: 'area', min: [0, 0], max: [4, 2] }
    expect(avaliarGatilho(r, ctx(1, 1))).toBe(true)
    expect(avaliarGatilho(r, ctx(5, 1))).toBe(false)
  })

  it('chegou perto de um ator', () => {
    const p = { tipo: 'perto', ator: 'pai', raio: 2 }
    expect(avaliarGatilho(p, ctx(0, 0, { atores: { pai: { x: 1, z: 1 } } }))).toBe(true)
    expect(avaliarGatilho(p, ctx(0, 0, { atores: { pai: { x: 5, z: 1 } } }))).toBe(false)
    expect(avaliarGatilho(p, ctx(0, 0))).toBe(false) // ator que não está no mundo
  })

  it('apertou a tecla, com área ou perto opcional', () => {
    const t = { tipo: 'tecla', tecla: 'KeyE', area: { centro: [0, 0], raio: 3 } }
    expect(avaliarGatilho(t, ctx(1, 0, { teclas: new Set(['KeyE']) }))).toBe(true)
    expect(avaliarGatilho(t, ctx(1, 0))).toBe(false)
    expect(avaliarGatilho(t, ctx(9, 0, { teclas: new Set(['KeyE']) }))).toBe(false)
    const tp = { tipo: 'tecla', tecla: 'KeyE', perto: { ator: 'mae', raio: 2 } }
    expect(avaliarGatilho(tp, ctx(0, 0, { teclas: new Set(['KeyE']), atores: { mae: { x: 1, z: 0 } } }))).toBe(true)
  })

  it('deu tal hora, inclusive cruzando a meia-noite', () => {
    const g = new Gatilhos()
    const h = { tipo: 'hora', hora: 0 }
    expect(g.disparou('h', h, ctx(0, 0, { horaAnterior: 23.5, hora: 23.9 }))).toBe(false)
    expect(g.disparou('h', h, ctx(0, 0, { horaAnterior: 23.9, hora: 0.1 }))).toBe(true)
    const h18 = { tipo: 'hora', hora: 18 }
    expect(avaliarGatilho(h18, ctx(0, 0, { horaAnterior: 17.95, hora: 18.02 }))).toBe(true)
    expect(avaliarGatilho(h18, ctx(0, 0, { horaAnterior: 18.02, hora: 18.1 }))).toBe(false)
  })

  it('condição sobre o estado dispara na borda', () => {
    const g = new Gatilhos()
    const c = { tipo: 'condicao', se: { marca: 'a' } }
    expect(g.disparou('k', c, ctx(0, 0))).toBe(false)
    expect(g.disparou('k', c, ctx(0, 0, marcas({ a: true })))).toBe(true)
    expect(g.disparou('k', c, ctx(0, 0, marcas({ a: true })))).toBe(false)
  })
})

describe('narrativa: storylets (R4)', () => {
  const area = { tipo: 'area', centro: [0, 0], raio: 5 }
  const cenas = [
    { nome: 'baixa', prioridade: 1, umaVez: true, quando: { gatilho: area }, passos: [] },
    { nome: 'alta', prioridade: 5, umaVez: true, quando: { gatilho: area }, passos: [] },
    { nome: 'trancada', prioridade: 9, quando: { gatilho: area, se: { marca: 'chave' } }, passos: [] },
    { nome: 'manual', prioridade: 99, passos: [] },
  ]

  it('escolhe a disponível de maior prioridade; a manual nunca dispara sozinha', () => {
    const m = {}
    const ctx = (x) => ({ jogador: { x, z: 0 }, atores: {}, hora: 12, horaAnterior: 12, teclas: new Set(), ler: (k) => m[k] })
    const g = new Gatilhos()
    expect(escolherCena(cenas, ctx(10), g)).toBeNull()
    expect(escolherCena(cenas, ctx(1), g).nome).toBe('alta')
  })

  it('cena umaVez já vista não volta; a trancada abre com a marca', () => {
    const m = { 'vista:alta': 1 }
    const ctx = (x) => ({ jogador: { x, z: 0 }, atores: {}, hora: 12, horaAnterior: 12, teclas: new Set(), ler: (k) => m[k] })
    expect(disponivel(cenas[1], ctx(0))).toBe(false)
    const g = new Gatilhos()
    g.disparou('baixa', area, ctx(10)); g.disparou('alta', area, ctx(10)); g.disparou('trancada', area, ctx(10))
    expect(escolherCena(cenas, ctx(1), g).nome).toBe('baixa')
    m.chave = true
    const g2 = new Gatilhos()
    expect(escolherCena(cenas, ctx(1), g2).nome).toBe('trancada')
  })

  it('empate de prioridade: a primeira da lista', () => {
    const dois = [
      { nome: 'p1', prioridade: 2, quando: { gatilho: area }, passos: [] },
      { nome: 'p2', prioridade: 2, quando: { gatilho: area }, passos: [] },
    ]
    const ctx = { jogador: { x: 0, z: 0 }, atores: {}, hora: 12, horaAnterior: 12, teclas: new Set(), ler: () => undefined }
    expect(escolherCena(dois, ctx, new Gatilhos()).nome).toBe('p1')
  })
})
