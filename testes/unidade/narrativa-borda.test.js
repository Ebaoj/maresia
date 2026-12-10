// Revisão da narrativa, S4 (R3, R4; decisão do orquestrador em 10/12/2026): a cena dispara quando PASSA a estar
// disponível (gatilho e condição juntos), e as que dispararam juntas, ou durante outra cena, esperam numa fila por
// prioridade. Antes, a borda do gatilho era gasta por cena que não tocou.
import { describe, expect, it } from 'vitest'
import { Gatilhos } from '../../src/narrativa/gatilhos.js'
import { escolherCena } from '../../src/narrativa/storylets.js'

const area = { tipo: 'area', centro: [0, 0], raio: 5 }
const contexto = (marcas) => (x, extra = {}) => ({ jogador: { x, z: 0 }, atores: {}, hora: 12, horaAnterior: 12, teclas: new Set(), ler: (k) => marcas[k], ...extra })

// toca sem demora: a cena escolhida conta como vista na hora (o diretor faria isso no fim)
function rodar(cenas, marcas, g, xs, ocupadoEm = () => false) {
  const ctx = contexto(marcas)
  const tocou = []
  xs.forEach((x, i) => {
    const c = escolherCena(cenas, ctx(x), g, ocupadoEm(i))
    if (c) { tocou.push(c.nome); marcas[`vista:${c.nome}`] = (marcas[`vista:${c.nome}`] || 0) + 1; for (const p of c.passos) if (p.tipo === 'marcar') marcas[p.marca] = p.valor ?? true }
  })
  return tocou
}

describe('narrativa: bordas dos gatilhos e fila (revisão S4)', () => {
  it('duas cenas umaVez na mesma área: toca a de prioridade 5 e depois a de 1, com o jogador parado dentro', () => {
    const cenas = [
      { nome: 'baixa', prioridade: 1, umaVez: true, quando: { gatilho: area }, passos: [] },
      { nome: 'alta', prioridade: 5, umaVez: true, quando: { gatilho: area }, passos: [] },
    ]
    expect(rodar(cenas, {}, new Gatilhos(), [20, 0, 0, 0, 0, 0])).toEqual(['alta', 'baixa'])
  })

  it('a condição vira verdadeira com o jogador já dentro da área: a cena dispara', () => {
    const marcas = {}
    const cenas = [{ nome: 'c', quando: { gatilho: area, se: { marca: 'k' } }, passos: [] }]
    const g = new Gatilhos()
    expect(rodar(cenas, marcas, g, [20, 0, 0])).toEqual([])
    marcas.k = true
    expect(rodar(cenas, marcas, g, [0, 0, 0, 0])).toEqual(['c'])
  })

  it('cena repetível não toca de novo enquanto o jogador fica dentro; sai e volta, toca', () => {
    const cenas = [{ nome: 'r', quando: { gatilho: area }, passos: [] }]
    expect(rodar(cenas, {}, new Gatilhos(), [20, 0, 0, 0, 20, 0, 0])).toEqual(['r', 'r'])
  })

  it('o que dispara durante uma cena espera na fila e toca quando ela acaba', () => {
    const cenas = [{ nome: 'meia-noite', quando: { gatilho: { tipo: 'hora', hora: 0 } }, passos: [] }]
    const marcas = {}
    const g = new Gatilhos()
    const ctx = contexto(marcas)
    expect(escolherCena(cenas, ctx(0, { horaAnterior: 23.9, hora: 0.1 }), g, true)).toBeNull() // ocupado
    expect(escolherCena(cenas, ctx(0, { horaAnterior: 0.1, hora: 0.2 }), g, true)).toBeNull()
    expect(escolherCena(cenas, ctx(0, { horaAnterior: 0.2, hora: 0.3 }), g, false)?.nome).toBe('meia-noite')
    expect(escolherCena(cenas, ctx(0, { horaAnterior: 0.3, hora: 0.4 }), g, false)).toBeNull()
  })

  it('cena da fila que deixou de estar disponível sai sem tocar', () => {
    const cenas = [
      { nome: 'fecha', prioridade: 5, umaVez: true, quando: { gatilho: area }, passos: [{ tipo: 'marcar', marca: 'porta', valor: true }] },
      { nome: 'abre', prioridade: 1, umaVez: true, quando: { gatilho: area, se: { nao: { marca: 'porta' } } }, passos: [] },
    ]
    expect(rodar(cenas, {}, new Gatilhos(), [20, 0, 0, 0])).toEqual(['fecha'])
  })

  it('a fila respeita a prioridade e, no empate, a ordem da lista', () => {
    const cenas = [
      { nome: 'p1', prioridade: 2, umaVez: true, quando: { gatilho: area }, passos: [] },
      { nome: 'p0', prioridade: 0, umaVez: true, quando: { gatilho: area }, passos: [] },
      { nome: 'p2', prioridade: 2, umaVez: true, quando: { gatilho: area }, passos: [] },
    ]
    expect(rodar(cenas, {}, new Gatilhos(), [0, 0, 0, 0])).toEqual(['p1', 'p2', 'p0'])
  })
})
