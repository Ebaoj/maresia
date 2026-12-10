// Camada de narrativa, R1 e R2 (docs/specs/2026-12-10-camada-narrativa.md): estado único da história, save no
// localStorage separado do painel, campo versao e migrações em cadeia.
import { describe, expect, it } from 'vitest'
import { EstadoHistoria, migrar, VERSAO, CHAVE, MIGRACOES } from '../../src/narrativa/estado.js'

function armazenamentoFalso(inicial = {}) {
  const m = new Map(Object.entries(inicial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    mapa: m,
  }
}

describe('narrativa: estado da história (R1)', () => {
  it('marca, soma, salva e lê de volta noutro estado com o mesmo armazenamento', () => {
    const arm = armazenamentoFalso({ 'maresia.config.v8': '{"tempo":{"hora":15}}' })
    const e = new EstadoHistoria({ armazenamento: arm })
    e.marcar('a')
    e.somar('n')
    e.somar('n')
    e.marcar('nome', 'texto')
    e.salvar()
    const outro = new EstadoHistoria({ armazenamento: arm })
    expect(outro.carregar().ok).toBe(true)
    expect(outro.ler('a')).toBe(true)
    expect(outro.ler('n')).toBe(2)
    expect(outro.ler('nome')).toBe('texto')
    expect(outro.ler('nunca')).toBeUndefined()
    // a chave do painel não muda; a da história é outra
    expect(arm.getItem('maresia.config.v8')).toBe('{"tempo":{"hora":15}}')
    expect(CHAVE).toBe('maresia.historia')
    expect(CHAVE).not.toBe('maresia.config.v8')
    expect(JSON.parse(arm.getItem(CHAVE)).versao).toBe(VERSAO)
  })

  it('sem armazenamento (aba privada) segue funcionando, só não lembra', () => {
    const e = new EstadoHistoria({ armazenamento: null })
    expect(e.carregar().ok).toBe(true)
    e.marcar('x')
    expect(() => e.salvar()).not.toThrow()
    expect(e.ler('x')).toBe(true)
  })

  it('zerar apaga as marcas e o save', () => {
    const arm = armazenamentoFalso()
    const e = new EstadoHistoria({ armazenamento: arm })
    e.marcar('a')
    e.salvar()
    e.zerar()
    expect(e.ler('a')).toBeUndefined()
    expect(arm.getItem(CHAVE)).toBeNull()
  })
})

describe('narrativa: versão do save e migrações (R2)', () => {
  it('save sem versao vale como 0 e migra para a atual', () => {
    const r = migrar({ marcas: { a: true } })
    expect(r.ok).toBe(true)
    expect(r.save.versao).toBe(VERSAO)
    expect(r.save.marcas.a).toBe(true)
    expect(r.aplicadas[0]).toBe(0)
  })

  it('cada migração real existe da 0 até a atual', () => {
    for (let v = 0; v < VERSAO; v++) expect(typeof MIGRACOES[v]).toBe('function')
  })

  it('aplica a cadeia v0, v1, v2 até a v3, em ordem', () => {
    const ordem = []
    const mig = {
      0: (s) => { ordem.push(0); return { versao: 1, marcas: { ...(s.marcas || {}) } } },
      1: (s) => { ordem.push(1); return { versao: 2, marcas: { ...s.marcas, b: 1 } } },
      2: (s) => { ordem.push(2); return { versao: 3, marcas: { ...s.marcas, b: s.marcas.b + 1 } } },
    }
    const r = migrar({ marcas: { a: true } }, 3, mig)
    expect(r.ok).toBe(true)
    expect(ordem).toEqual([0, 1, 2])
    expect(r.aplicadas).toEqual([0, 1, 2])
    expect(r.save).toEqual({ versao: 3, marcas: { a: true, b: 2 } })
    // começando do meio da cadeia, só o que falta
    ordem.length = 0
    const r2 = migrar({ versao: 2, marcas: { b: 5 } }, 3, mig)
    expect(ordem).toEqual([2])
    expect(r2.save.marcas.b).toBe(6)
  })

  it('migração que falta na cadeia recusa com motivo', () => {
    const r = migrar({ versao: 1, marcas: {} }, 3, { 0: (s) => s, 2: (s) => s })
    expect(r.ok).toBe(false)
    expect(r.motivo).toMatch(/migra/i)
  })

  it('save mais novo que o jogo é recusado e não é sobrescrito', () => {
    const futuro = JSON.stringify({ versao: VERSAO + 5, marcas: { a: true } })
    const arm = armazenamentoFalso({ [CHAVE]: futuro })
    const e = new EstadoHistoria({ armazenamento: arm })
    const r = e.carregar()
    expect(r.ok).toBe(false)
    expect(r.motivo).toMatch(/mais novo/i)
    e.marcar('b')
    e.salvar()
    expect(arm.getItem(CHAVE)).toBe(futuro)
  })

  it('save estragado (não é JSON) começa do zero e guarda o texto à parte', () => {
    const arm = armazenamentoFalso({ [CHAVE]: '{isto não é json' })
    const e = new EstadoHistoria({ armazenamento: arm })
    const r = e.carregar()
    expect(r.ok).toBe(true)
    expect(r.estragado).toBe(true)
    expect(arm.getItem(CHAVE + '.estragado')).toBe('{isto não é json')
    expect(e.ler('qualquer')).toBeUndefined()
  })

  it('carregar um save antigo grava na versão atual ao salvar', () => {
    const arm = armazenamentoFalso({ [CHAVE]: JSON.stringify({ marcas: { a: 1 } }) })
    const e = new EstadoHistoria({ armazenamento: arm })
    e.carregar()
    e.salvar()
    expect(JSON.parse(arm.getItem(CHAVE))).toEqual({ versao: VERSAO, marcas: { a: 1 } })
  })
})
