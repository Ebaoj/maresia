// Parados classificados uma vez (02/12/2026, maresia-busca): comParados (cache-sombra-gpu.js) separava os ~6 mil
// parados em normais, grandes (recorte) e de muito longe a cada refazer da sombra de perto (1,6 ms). A separação fica
// guardada e só é refeita quando o conjunto de parados muda de tamanho.
import { describe, it, expect } from 'vitest'
import { classificarParados } from '../../src/render/cache-sombra-gpu.js'

const obj = (id, extra = {}) => ({ id, userData: {}, ...extra })

describe('parados classificados', () => {
  it('separa normais, grandes e de muito longe, na ordem', () => {
    const a = obj(1), b = obj(2), c = obj(3, { userData: { muitoLonge: true } }), d = obj(4)
    const recorte = { grande: (o) => o === b }
    const r = classificarParados(new Set([a, b, c, d]), recorte)
    expect(r.normais).toEqual([a, d])
    expect(r.grandes).toEqual([b])
  })
  it('sem recorte, todo parado que não é de muito longe é normal', () => {
    const a = obj(1), b = obj(2)
    expect(classificarParados(new Set([a, b]), null).normais).toEqual([a, b])
  })
  it('a mesma lista e o mesmo recorte devolvem o mesmo resultado guardado; conjunto maior refaz', () => {
    const s = new Set([obj(1), obj(2)])
    let chamadas = 0
    const recorte = { grande: () => { chamadas++; return false } }
    const r1 = classificarParados(s, recorte)
    const r2 = classificarParados(s, recorte)
    expect(r2).toBe(r1)
    expect(chamadas).toBe(2)
    s.add(obj(3))
    const r3 = classificarParados(s, recorte)
    expect(r3).not.toBe(r1)
    expect(r3.normais.length).toBe(3)
  })
})
