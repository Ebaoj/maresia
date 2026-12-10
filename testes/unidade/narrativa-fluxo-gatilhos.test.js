// Revisão da narrativa, S3 (R3, R12): o testador dava como alcançável cena que o jogo nunca dispara: "perto" de um ator
// que não existe no mundo nem em cena nenhuma, e área vazia. Gatilho "hora" fora de 0 a 24 disparava na meia-noite.
import { describe, expect, it } from 'vitest'
import { testarFluxo } from '../../src/narrativa/testador-fluxo.js'
import { validarCena } from '../../src/narrativa/validar.js'
import { avaliarGatilho } from '../../src/narrativa/gatilhos.js'

const base = (nome, gatilho, extra = {}) => ({ nome, quando: { gatilho }, passos: [{ tipo: 'marcar', marca: 'q', valor: true }], ...extra })

describe('narrativa: gatilhos que nunca disparam (revisão S3)', () => {
  it('perto de ator que não existe no mundo nem no elenco de cena nenhuma: inalcançável', () => {
    const r = testarFluxo([base('perto', { tipo: 'perto', ator: 'ninguem', raio: 2 })])
    expect(r.erros.join('\n')).toMatch(/perto.*inalcançável.*ninguem/)
  })

  it('tecla com perto de ator que não existe: inalcançável', () => {
    const r = testarFluxo([base('tp', { tipo: 'tecla', tecla: 'KeyE', perto: { ator: 'ninguem', raio: 2 } })])
    expect(r.erros.join('\n')).toMatch(/tp.*inalcançável/)
  })

  it('perto de ator que o mundo tem, ou que fica no mundo depois de uma cena (sem sai), é alcançável', () => {
    const r = testarFluxo([base('perto', { tipo: 'perto', ator: 'pai', raio: 2 })], { atoresDoMundo: ['pai'] })
    expect(r.erros).toEqual([])
    const r2 = testarFluxo([
      { nome: 'chega', quando: { gatilho: { tipo: 'area', centro: [0, 0], raio: 3 } }, elenco: { mae: { em: [0, 0] } }, passos: [] },
      base('perto', { tipo: 'perto', ator: 'mae', raio: 2 }),
    ])
    expect(r2.erros).toEqual([])
    const r3 = testarFluxo([
      { nome: 'chega', quando: { gatilho: { tipo: 'area', centro: [0, 0], raio: 3 } }, elenco: { mae: { em: [0, 0], sai: true } }, passos: [] },
      base('perto', { tipo: 'perto', ator: 'mae', raio: 2 }),
    ])
    expect(r3.erros.join('\n')).toMatch(/inalcançável/) // a mãe sai no fim da cena dela
  })

  it('área vazia (min maior que max, raio zero ou negativo) é acusada', () => {
    const r = testarFluxo([
      base('ret', { tipo: 'area', min: [5, 5], max: [0, 0] }),
      base('circ', { tipo: 'area', centro: [0, 0], raio: 0 }),
      base('tecla', { tipo: 'tecla', tecla: 'KeyE', area: { centro: [0, 0], raio: -1 } }),
    ])
    const t = r.erros.join('\n')
    expect(t).toMatch(/"ret".*área vazia/)
    expect(t).toMatch(/"circ".*área vazia/)
    expect(t).toMatch(/"tecla".*área vazia/)
  })

  it('hora fora de 0 a menos de 24 é recusada pelo validador e nunca dispara no jogo', () => {
    expect(validarCena(base('h', { tipo: 'hora', hora: 25 })).join('\n')).toMatch(/hora.*0.*24/)
    expect(validarCena(base('h', { tipo: 'hora', hora: -1 })).join('\n')).toMatch(/hora.*0.*24/)
    expect(validarCena(base('h', { tipo: 'hora', hora: 23.5 }))).toEqual([])
    const ctx = (antes, agora) => ({ jogador: { x: 0, z: 0 }, atores: {}, hora: agora, horaAnterior: antes, teclas: new Set(), ler: () => undefined })
    expect(avaliarGatilho({ tipo: 'hora', hora: 25 }, ctx(23.9, 0.1))).toBe(false)
    expect(avaliarGatilho({ tipo: 'hora', hora: 24 }, ctx(23.9, 0.1))).toBe(false)
  })
})
