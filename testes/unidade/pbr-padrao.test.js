// PBR é o visual padrão desde 02/12/2026 (decisão do Joabe: "faço do PBR o padrão do jogo?" "sim").
// O pintado continua por ?pbr=0, para comparar.
import { describe, it, expect } from 'vitest'
import { lerChavePbr } from '../../src/render/pbr.js'

describe('PBR é o padrão', () => {
  it('sem parâmetro o jogo abre em PBR', () => {
    expect(lerChavePbr('')).toBe(true)
    expect(lerChavePbr('?hora=15&qualidade=alto')).toBe(true)
  })
  it('?pbr=0 (ou nao) abre o pintado', () => {
    expect(lerChavePbr('?pbr=0')).toBe(false)
    expect(lerChavePbr('?pbr=nao')).toBe(false)
    expect(lerChavePbr('?hora=9&pbr=0')).toBe(false)
  })
  it('?pbr=1 continua valendo', () => {
    expect(lerChavePbr('?pbr=1')).toBe(true)
    expect(lerChavePbr('?pbr')).toBe(true)
  })
})
