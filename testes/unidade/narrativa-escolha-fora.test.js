// Revisão da narrativa, S2 (R10): tecla de escolha sem opção na tela é ignorada. Antes, apertar 9 com 2 opções
// escolhia a opção 2 (o índice era preso dentro da lista).
import { describe, expect, it } from 'vitest'
import { Diretor } from '../../src/narrativa/diretor.js'
import { RoteiroJson, AdaptadorInk } from '../../src/narrativa/roteiro.js'
import { teclaDaCena } from '../../src/narrativa/controle.js'
import { portasFalsas } from './narrativa-apoio-portas.js'

const CONVERSA = { tipo: 'conversa', inicio: 'a', nos: { a: { falas: [], escolhas: [{ texto: 'um', marcar: { e: 1 } }, { texto: 'dois', marcar: { e: 2 } }] } } }

describe('narrativa: escolha fora das opções (revisão S2)', () => {
  it('Digit9 com 2 opções não escolhe nada; Digit2 escolhe a segunda', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({ nome: 'c', passos: [CONVERSA] })
    expect(d.esperando).toBe('escolha')
    expect(teclaDaCena('Digit9', d)).toBe(true) // consumida (não vai para o jogo), mas sem efeito
    expect(d.esperando).toBe('escolha')
    expect(p.estado.ler('e')).toBeUndefined()
    teclaDaCena('Digit2', d)
    expect(p.estado.ler('e')).toBe(2)
  })

  it('o roteiro em JSON e o adaptador do ink recusam índice fora da lista', () => {
    const m = {}
    const est = { ler: (k) => m[k], marcar: (k, v) => { m[k] = v } }
    const r = new RoteiroJson(CONVERSA, est)
    expect(r.proxima().tipo).toBe('escolhas')
    expect(r.escolher(5)).toBe(false)
    expect(r.escolher(-1)).toBe(false)
    expect(r.proxima().tipo).toBe('escolhas') // continua esperando a escolha
    expect(m.e).toBeUndefined()
    let escolhido = null
    const story = { canContinue: false, currentChoices: [{ text: 'x', index: 0 }], variablesState: {}, ChooseChoiceIndex: (i) => { escolhido = i } }
    const ink = new AdaptadorInk(story, est)
    expect(ink.escolher(3)).toBe(false)
    expect(escolhido).toBeNull()
    expect(ink.escolher(0)).toBe(true)
    expect(escolhido).toBe(0)
  })
})
