// Revisão da narrativa, S5 (R2): migração que lança derrubava o carregar() (e o jogo não abria com ?cena); versao
// inválida (-1) deixava o save "recusado" para sempre e a história nunca mais era gravada.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EstadoHistoria, CHAVE, VERSAO } from '../../src/narrativa/estado.js'

function arm(inicial) {
  const m = new Map(Object.entries(inicial))
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }
}

let aviso
beforeEach(() => { aviso = vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => aviso.mockRestore())

describe('narrativa: save ruim (revisão S5)', () => {
  it('migração que lança: não derruba, guarda o save à parte, começa do zero, avisa e volta a gravar', () => {
    const texto = JSON.stringify({ marcas: 'x' })
    const a = arm({ [CHAVE]: texto })
    const e = new EstadoHistoria({ armazenamento: a, versao: 1, migracoes: { 0: (s) => ({ versao: 1, marcas: Object.fromEntries(s.marcas.map((m) => [m, true])) }) } })
    let r
    expect(() => { r = e.carregar() }).not.toThrow()
    expect(r.ok).toBe(true)
    expect(r.estragado).toBe(true)
    expect(a.getItem(`${CHAVE}.estragado`)).toBe(texto)
    expect(e.marcas).toEqual({})
    expect(aviso).toHaveBeenCalled()
    e.marcar('b')
    e.salvar()
    expect(JSON.parse(a.getItem(CHAVE))).toEqual({ versao: 1, marcas: { b: true } })
  })

  it.each([[-1], [1.5], ['2'], [null], [{}]])('versao inválida (%j) é save estragado, e a gravação volta a funcionar', (v) => {
    const texto = JSON.stringify({ versao: v, marcas: { a: true } })
    const a = arm({ [CHAVE]: texto })
    const e = new EstadoHistoria({ armazenamento: a })
    const r = e.carregar()
    expect(r.ok).toBe(true)
    expect(r.estragado).toBe(true)
    expect(e.recusado).toBe(false)
    expect(a.getItem(`${CHAVE}.estragado`)).toBe(texto)
    e.marcar('b')
    e.salvar()
    expect(JSON.parse(a.getItem(CHAVE))).toEqual({ versao: VERSAO, marcas: { b: true } })
  })

  it('save que é JSON mas não é objeto (número, lista) também é estragado', () => {
    for (const texto of ['42', '[1,2]', '"oi"']) {
      const a = arm({ [CHAVE]: texto })
      const e = new EstadoHistoria({ armazenamento: a })
      const r = e.carregar()
      expect(r.estragado).toBe(true)
      expect(a.getItem(`${CHAVE}.estragado`)).toBe(texto)
    }
  })

  it('save sem versao continua valendo como versão 0 (não é estragado)', () => {
    const a = arm({ [CHAVE]: JSON.stringify({ marcas: { a: 1 } }) })
    const e = new EstadoHistoria({ armazenamento: a })
    const r = e.carregar()
    expect(r.estragado).toBeFalsy()
    expect(e.ler('a')).toBe(1)
  })
})
