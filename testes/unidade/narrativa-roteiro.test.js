// Camada de narrativa, R14: a conversa tem uma interface só (fala, escolhas, fim, marcas). O roteiro em JSON do
// próprio jogo e o adaptador do ink passam pelo MESMO teste. O ink real (inkjs) não está instalado (D1 da spec):
// aqui ele é um Story falso com a mesma API pública do inkjs.
import { describe, expect, it } from 'vitest'
import { RoteiroJson, AdaptadorInk, caminhosDaConversa } from '../../src/narrativa/roteiro.js'

const CONVERSA = {
  inicio: 'oi',
  nos: {
    oi: {
      falas: [['a', 'Oi.'], ['b', 'Oi, tudo bem?']],
      escolhas: [
        { texto: 'Perguntar', vai: 'pergunta', marcar: { perguntou: 1 } },
        { texto: 'Sair', vai: null },
      ],
    },
    pergunta: { falas: [['a', 'Por quê?']], vai: null },
  },
}

// o inkjs: canContinue, Continue(), currentTags, currentChoices[{text,index}], ChooseChoiceIndex(i), variablesState
class StoryFalso {
  constructor() {
    this.nos = {
      oi: { linhas: [['Oi.', ['quem:a']], ['b: Oi, tudo bem?', []]], escolhas: [['Perguntar', 'pergunta', { perguntou: 1 }], ['Sair', null]] },
      pergunta: { linhas: [['Por quê?', ['quem:a']]], escolhas: [] },
    }
    this.no = 'oi'
    this.i = 0
    this.currentTags = []
    this.currentChoices = []
    this.variablesState = { perguntou: 0 }
  }
  get canContinue() { return !!this.no && this.i < this.nos[this.no].linhas.length }
  Continue() {
    const [texto, tags] = this.nos[this.no].linhas[this.i++]
    this.currentTags = tags
    this.currentChoices = this.canContinue ? [] : this.nos[this.no].escolhas.map(([text], index) => ({ text, index }))
    return texto + '\n'
  }
  ChooseChoiceIndex(i) {
    const [, vai, vars] = this.nos[this.no].escolhas[i]
    Object.assign(this.variablesState, vars || {})
    this.no = vai
    this.i = 0
    this.currentChoices = []
  }
}

function estadoFalso() {
  const m = {}
  return { m, ler: (k) => m[k], marcar: (k, v = true) => { m[k] = v } }
}

// percorre a conversa escolhendo pela lista; devolve o que apareceu
function percorrer(r, escolhas) {
  const saida = []
  for (let n = 0; n < 50; n++) {
    const p = r.proxima()
    if (p.tipo === 'fim') { saida.push('fim'); break }
    if (p.tipo === 'fala') saida.push(`${p.quem}:${p.texto}`)
    if (p.tipo === 'escolhas') { saida.push(p.opcoes.map((o) => o.texto).join('|')); r.escolher(escolhas.shift()) }
  }
  return saida
}

const fontes = {
  json: (estado) => new RoteiroJson(CONVERSA, estado),
  ink: (estado) => new AdaptadorInk(new StoryFalso(), estado, ['perguntou']),
}

describe.each(Object.keys(fontes))('narrativa: conversa pela fonte %s (R14)', (qual) => {
  it('falas com quem fala, escolhas, e a marca da escolha vai para o estado', () => {
    const e = estadoFalso()
    const saida = percorrer(fontes[qual](e), [0])
    expect(saida).toEqual(['a:Oi.', 'b:Oi, tudo bem?', 'Perguntar|Sair', 'a:Por quê?', 'fim'])
    expect(e.ler('perguntou')).toBe(1)
  })

  it('o outro caminho termina sem a marca', () => {
    const e = estadoFalso()
    const saida = percorrer(fontes[qual](e), [1])
    expect(saida).toEqual(['a:Oi.', 'b:Oi, tudo bem?', 'Perguntar|Sair', 'fim'])
    expect(e.ler('perguntou') ?? 0).toBe(0)
  })
})

describe('narrativa: caminhos de uma conversa em JSON (para o testador de fluxo)', () => {
  it('lista cada caminho com as marcas e se termina', () => {
    const c = caminhosDaConversa(CONVERSA)
    expect(c).toHaveLength(2)
    expect(c.every((k) => k.termina)).toBe(true)
    expect(c.find((k) => k.escolhas[0] === 0).marcas).toEqual({ perguntou: 1 })
  })

  it('laço sem saída e nó que não existe não terminam', () => {
    const laco = { inicio: 'a', nos: { a: { falas: [], escolhas: [{ texto: 'de novo', vai: 'a' }] } } }
    expect(caminhosDaConversa(laco).some((k) => !k.termina)).toBe(true)
    const furo = { inicio: 'a', nos: { a: { falas: [], vai: 'nao-existe' } } }
    expect(caminhosDaConversa(furo).some((k) => !k.termina)).toBe(true)
  })
})
