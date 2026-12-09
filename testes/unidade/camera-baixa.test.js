// ?camera=baixa (Joabe, 02/12/2026: "a camera mais baixa, na altura dele"): a lente na altura dos olhos do neto
// (1,36 m, olhos a ~1,22 m), quase reta, mais perto. Sem o parâmetro, a câmera de sempre.
import { describe, it, expect } from 'vitest'
import { cameraDaUrl, alturaDaLente } from '../../src/jogador/camera-url.js'

describe('?camera=baixa', () => {
  it('sem parâmetro não muda nada', () => {
    expect(cameraDaUrl('')).toBe(null)
    expect(cameraDaUrl('?pbr=1')).toBe(null)
  })
  it('baixa põe a lente na altura dos olhos do neto', () => {
    const c = cameraDaUrl('?pbr=1&camera=baixa')
    expect(c).not.toBe(null)
    const h = alturaDaLente(c)
    expect(h).toBeGreaterThan(1.1)
    expect(h).toBeLessThan(1.35)
    expect(c.distancia).toBeLessThan(5)
  })
  it('a câmera de sempre fica bem mais alta (~2,1 m)', () => {
    expect(alturaDaLente({ altura: 1.0, distancia: 5.0, pitch: 0.22 })).toBeGreaterThan(2)
  })
})
