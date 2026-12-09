// Hachura dos cantos desligada (02/12/2026, pedido do Joabe, junto com a sombra de contato): sem nenhum dos dois, a
// passada de oclusão (meia resolução, 12 amostras por pixel) não roda
import { describe, it, expect } from 'vitest'
import { PADRAO, migrarPadroes } from '../../src/config.js'
import { precisaOclusao } from '../../src/pos/oclusao-usada.js'

describe('hachura dos cantos desligada', () => {
  it('o padrão é 0 e o 1,0 salvo no navegador é descartado', () => {
    expect(PADRAO.estilo.hachuraOclusao).toBe(0)
    expect('hachuraOclusao' in migrarPadroes({ estilo: { hachuraOclusao: 1.0 } }).estilo).toBe(false)
  })
  it('com o padrão (visual Arcane, sem sombra de contato nem hachura) a passada não roda', () => {
    expect(PADRAO.estilo.visual).toBe('arcane')
    expect(precisaOclusao(PADRAO.estilo)).toBe(false)
  })
  it('roda se alguém religar a sombra de contato ou a hachura no painel', () => {
    expect(precisaOclusao({ ...PADRAO.estilo, arcOclusao: 0.55 })).toBe(true)
    expect(precisaOclusao({ ...PADRAO.estilo, hachuraOclusao: 1 })).toBe(true)
  })
  it('fora do visual Arcane vale a oclusão comum', () => {
    expect(precisaOclusao({ ...PADRAO.estilo, visual: 'quadrinho', oclusao: 0.3 })).toBe(true)
    expect(precisaOclusao({ ...PADRAO.estilo, visual: 'quadrinho', oclusao: 0 })).toBe(false)
  })
})
