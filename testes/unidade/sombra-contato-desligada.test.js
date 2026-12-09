// Sombra de contato desligada (01/12/2026, pedido do Joabe): o padrão é 0 e quem tinha o 0,55 antigo salvo no
// navegador passa a abrir com 0
import { describe, it, expect } from 'vitest'
import { PADRAO, migrarPadroes } from '../../src/config.js'

describe('sombra de contato desligada', () => {
  it('o padrão é 0', () => { expect(PADRAO.estilo.arcOclusao).toBe(0) })
  it('o 0,55 salvo no navegador é descartado', () => {
    const salvo = migrarPadroes({ estilo: { arcOclusao: 0.55 } })
    expect('arcOclusao' in salvo.estilo).toBe(false)
  })
  it('um valor escolhido à mão no painel (diferente do antigo) fica', () => {
    expect(migrarPadroes({ estilo: { arcOclusao: 0.3 } }).estilo.arcOclusao).toBe(0.3)
  })
})
