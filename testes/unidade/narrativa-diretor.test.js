// Camada de narrativa, R5, R6 e R7: o diretor de cena toca uma cena que é DADO (lista de passos), em tempo
// simulado, sem GPU. Teste do fim: toda cena termina, devolve o controle, fecha a fala, volta a câmera e devolve o
// relógio. Pular aplica os efeitos que ficam.
import { describe, expect, it } from 'vitest'
import { Diretor } from '../../src/narrativa/diretor.js'
import { Elenco } from '../../src/narrativa/elenco.js'
import { EstadoHistoria } from '../../src/narrativa/estado.js'
import { CENAS } from '../../src/narrativa/catalogo.js'

function portasFalsas({ pausado = false } = {}) {
  const log = []
  const jogador = { x: 0, y: 0, z: 0, yaw: 0 }
  const elenco = new Elenco({ jogador: () => jogador })
  const relogio = { _p: pausado, h: 12, pausado() { return this._p }, parar(p) { this._p = p; log.push(`relogio.parar:${p}`) }, definir(h) { this.h = h; log.push(`relogio.definir:${h}`) } }
  const portas = {
    log,
    jogador,
    elenco,
    relogio,
    estado: new EstadoHistoria({ armazenamento: null }),
    camera: {
      enquadrar: (p, o) => log.push(`camera.enquadrar:${p.length}:${o.duracao}`),
      mover: (a, b, d) => log.push(`camera.mover:${d}`),
      cortar: () => log.push('camera.cortar'),
      olharPara: (p, d) => log.push(`camera.olhar:${d}`),
      voltar: (d) => log.push(`camera.voltar:${d}`),
    },
    hud: {
      fala: (f) => log.push(`fala:${f.nome}:${f.texto}`),
      escolhas: (o) => log.push(`escolhas:${o.map((x) => x.texto).join('|')}`),
      papel: (p) => log.push(`papel:${p.titulo}`),
      fechar: () => log.push('hud.fechar'),
    },
    controle: { tomado: false, tomar() { this.tomado = true; log.push('controle.tomar') }, devolver() { this.tomado = false; log.push('controle.devolver') } },
    resolver: (nome) => (nome === 'jogador' ? jogador : elenco.posicao(nome)),
  }
  return portas
}

// roda em tempo simulado; avança falas sozinho depois de `avancarEm` segundos parados nelas
function rodar(d, { dt = 1 / 30, maxS = 300, avancarEm = 0.3, escolha = 0, aoQuadro } = {}) {
  let parado = 0
  let ultimo = null
  for (let t = 0; t < maxS && d.emAndamento; t += dt) {
    aoQuadro?.(t)
    d.atualizar(dt)
    d.portas.elenco.atualizar(dt)
    if (d.esperando === 'avancar' || d.esperando === 'escolha') {
      if (ultimo !== d.passoAtual) { ultimo = d.passoAtual; parado = 0 }
      parado += dt
      if (parado >= avancarEm) { parado = 0; ultimo = null; if (d.esperando === 'escolha') d.escolher(escolha); else d.avancar() }
    }
  }
}

const CENA = {
  nome: 'ordem',
  elenco: { a: { nome: 'A', em: { relativo: [-1, -4] } }, b: { nome: 'B', em: { relativo: [1, -4] } } },
  passos: [
    { tipo: 'sinal', nome: 's1' },
    { tipo: 'camera', acao: 'enquadrar', alvos: ['a', 'b'], duracao: 1 },
    { tipo: 'ator', ator: 'a', acao: 'ir', para: { relativo: [0, -2] } },
    { tipo: 'sinal', nome: 's2' },
    { tipo: 'fala', quem: 'a', texto: 'um' },
    { tipo: 'hora', definir: 18, parar: true },
    { tipo: 'esperar', segundos: 0.5 },
    { tipo: 'fala', quem: 'b', texto: 'dois' },
    { tipo: 'marcar', marca: 'm', valor: true },
    { tipo: 'marcar', marca: 'n', somar: 2 },
    { tipo: 'sinal', nome: 's3' },
  ],
}

describe('narrativa: diretor de cena (R5)', () => {
  it('toca os passos em ordem, com os sinais na ordem do arquivo, e o último passo executa', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar(CENA)
    rodar(d)
    const sinais = d.eventos.filter((e) => e.startsWith('sinal:'))
    expect(sinais).toEqual(['sinal:s1', 'sinal:s2', 'sinal:s3'])
    expect(d.eventos[0]).toBe('inicio:ordem')
    expect(d.eventos.at(-1)).toBe('fim:ordem')
    expect(d.ultimoPasso).toBe(CENA.passos.length - 1)
    const ordem = p.log.filter((l) => /^(fala|camera\.enquadrar|relogio\.definir)/.test(l))
    expect(ordem).toEqual(['camera.enquadrar:2:1', 'fala:A:um', 'relogio.definir:18', 'fala:B:dois'])
    expect(p.estado.ler('m')).toBe(true)
    expect(p.estado.ler('n')).toBe(2)
  })

  it('o ator anda até o ponto antes da fala seguinte (o passo ir espera chegar)', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar(CENA)
    let naFala = null
    rodar(d, { aoQuadro: () => { if (naFala === null && p.log.includes('fala:A:um')) naFala = { ...p.elenco.posicao('a') } } })
    expect(Math.hypot(naFala.x - 0, naFala.z - -2)).toBeLessThan(0.15)
  })

  it('passo paralelo não espera; esperar sinal termina pelo sinal ou pelo limite', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({
      nome: 'par',
      passos: [
        { tipo: 'esperar', segundos: 5, paralelo: true },
        { tipo: 'sinal', nome: 'logo' },
        { tipo: 'esperar', sinal: 'nunca', limite: 1 },
        { tipo: 'sinal', nome: 'depois' },
      ],
    })
    d.atualizar(0.01)
    expect(d.eventos).toContain('sinal:logo')
    expect(d.eventos).not.toContain('sinal:depois')
    rodar(d)
    expect(d.eventos).toContain('sinal:depois')
    expect(d.emAndamento).toBe(false)
  })

  it('sinal de fora libera o passo que espera por ele', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({ nome: 'fora', passos: [{ tipo: 'esperar', sinal: 'porta', limite: 30 }, { tipo: 'marcar', marca: 'ok' }] })
    d.atualizar(0.1)
    expect(d.emAndamento).toBe(true)
    d.sinal('porta')
    d.atualizar(0.1)
    expect(p.estado.ler('ok')).toBe(true)
    expect(d.emAndamento).toBe(false)
  })

  it('conversa com escolha passa pelas falas e aplica a marca da escolha', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({
      nome: 'conv',
      elenco: { a: { nome: 'A', em: [0, -3] } },
      passos: [{ tipo: 'conversa', inicio: 'x', nos: { x: { falas: [['a', 'Vai?']], escolhas: [{ texto: 'Sim', vai: null, marcar: { foi: true } }, { texto: 'Não', vai: null }] } } }],
    })
    rodar(d, { escolha: 0 })
    expect(p.log).toContain('fala:A:Vai?')
    expect(p.log).toContain('escolhas:Sim|Não')
    expect(p.estado.ler('foi')).toBe(true)
  })

  it('conversa em ink sem o inkjs instalado avisa e segue (não trava a cena)', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({ nome: 'ink', passos: [{ tipo: 'conversa', ink: 'qualquer' }, { tipo: 'marcar', marca: 'passou' }] })
    rodar(d)
    expect(d.eventos.some((e) => e.startsWith('aviso:'))).toBe(true)
    expect(p.estado.ler('passou')).toBe(true)
  })
})

describe('narrativa: teste do fim (R6)', () => {
  it.each(CENAS.map((c) => [c.nome, c]))('a cena %s termina e devolve tudo', (_nome, cena) => {
    const p = portasFalsas({ pausado: false })
    const d = new Diretor(p)
    let fim = null
    d.onFim = (motivo) => { fim = motivo }
    d.tocar(cena)
    expect(p.controle.tomado).toBe(true)
    rodar(d)
    expect(d.emAndamento).toBe(false)
    expect(fim).toBe('terminou')
    expect(p.controle.tomado).toBe(false)
    expect(p.log.at(-1)).toBe('controle.devolver')
    expect(p.log).toContain('hud.fechar')
    expect(p.log.some((l) => l.startsWith('camera.voltar'))).toBe(true)
    expect(p.relogio.pausado()).toBe(false) // a cena pode parar o relógio; no fim ele volta a andar
    expect(p.estado.ler(`vista:${cena.nome}`)).toBe(1)
  })

  it('cena que estoura o limite termina à força e devolve o controle', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    let fim = null
    d.onFim = (m) => { fim = m }
    d.tocar({ nome: 'longa', limite: 2, passos: [{ tipo: 'fala', texto: 'ninguém aperta E' }, { tipo: 'marcar', marca: 'fim' }] })
    for (let i = 0; i < 100; i++) d.atualizar(1 / 30)
    expect(d.emAndamento).toBe(false)
    expect(fim).toBe('estourou')
    expect(p.controle.tomado).toBe(false)
    expect(p.estado.ler('fim')).toBe(true) // os efeitos que ficam foram aplicados
  })

  it('relógio que já estava parado antes da cena continua parado depois', () => {
    const p = portasFalsas({ pausado: true })
    const d = new Diretor(p)
    d.tocar({ nome: 'rel', passos: [{ tipo: 'hora', parar: false }, { tipo: 'esperar', segundos: 0.1 }] })
    rodar(d)
    expect(p.relogio.pausado()).toBe(true)
  })

  it('tocar outra cena no meio termina a primeira antes (o controle não fica preso)', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({ nome: 'um', passos: [{ tipo: 'fala', texto: 'a' }] })
    d.tocar({ nome: 'dois', passos: [{ tipo: 'marcar', marca: 'dois' }] })
    rodar(d)
    expect(p.log.filter((l) => l === 'controle.tomar').length).toBe(p.log.filter((l) => l === 'controle.devolver').length)
    expect(p.controle.tomado).toBe(false)
  })
})

describe('narrativa: pular cena (R7)', () => {
  it('pular no primeiro passo deixa as mesmas marcas e a mesma hora que tocar até o fim', () => {
    const a = portasFalsas()
    const d1 = new Diretor(a)
    d1.tocar(CENA)
    rodar(d1)
    const b = portasFalsas()
    const d2 = new Diretor(b)
    let fim = null
    d2.onFim = (m) => { fim = m }
    d2.tocar(CENA)
    d2.atualizar(1 / 30)
    d2.pular()
    expect(d2.emAndamento).toBe(false)
    expect(fim).toBe('pulou')
    expect(b.estado.marcas).toEqual(a.estado.marcas)
    expect(b.relogio.h).toBe(18)
    expect(b.controle.tomado).toBe(false)
    expect(b.log).toContain('camera.voltar:0') // pulou: corte seco de volta ao jogador
    // o ator foi para onde ia
    const pa = b.elenco.posicao('a')
    expect(Math.hypot(pa.x - 0, pa.z - -2)).toBeLessThan(0.01)
    expect(d2.eventos).toContain('sinal:s3')
  })
})
