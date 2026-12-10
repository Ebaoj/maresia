// Camada de narrativa, R11, R12 e R13: o testador de fluxo (percorre cenas e condições e acusa cena inalcançável,
// cena que não termina, marca lida e nunca escrita), ?cena=<nome>, o controle tomado e o jogo normal intocado.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { testarFluxo } from '../../src/narrativa/testador-fluxo.js'
import { validarCena } from '../../src/narrativa/validar.js'
import { CENAS, cenaPorNome } from '../../src/narrativa/catalogo.js'
import { cenaDaUrl, precisaNarrativa } from '../../src/narrativa/url.js'
import { ControleNarrativa, teclaDaCena } from '../../src/narrativa/controle.js'

const area = { tipo: 'area', centro: [0, 0], raio: 5 }

describe('narrativa: validar o formato da cena', () => {
  it('a cena de teste do catálogo está no formato', () => {
    for (const c of CENAS) expect(validarCena(c)).toEqual([])
  })

  it('acusa tipo de passo desconhecido, ator fora do elenco, esperar sinal sem limite e gatilho desconhecido', () => {
    const erros = validarCena({
      nome: 'ruim',
      quando: { gatilho: { tipo: 'telepatia' } },
      elenco: { a: {} },
      passos: [
        { tipo: 'dançar' },
        { tipo: 'fala', quem: 'z', texto: 'oi' },
        { tipo: 'esperar', sinal: 'x' },
        { tipo: 'camera', acao: 'voar' },
        { tipo: 'ator', ator: 'q', acao: 'ir', para: [0, 0] },
        { tipo: 'conversa', inicio: 'n', nos: { n: { falas: [['w', 'x']], vai: 'sumiu' } } },
      ],
    })
    const texto = erros.join('\n')
    expect(texto).toMatch(/dançar/)
    expect(texto).toMatch(/"z"/)
    expect(texto).toMatch(/limite/)
    expect(texto).toMatch(/voar/)
    expect(texto).toMatch(/"q"/)
    expect(texto).toMatch(/telepatia/)
    expect(texto).toMatch(/sumiu/)
    expect(texto).toMatch(/"w"/)
  })

  it('cena sem nome ou sem passos é recusada', () => {
    expect(validarCena({ passos: [] }).length).toBeGreaterThan(0)
    expect(validarCena({ nome: 'x' }).length).toBeGreaterThan(0)
  })
})

describe('narrativa: testador de fluxo (R12)', () => {
  it('o catálogo real passa sem erro', () => {
    const r = testarFluxo(CENAS)
    expect(r.erros).toEqual([])
  })

  it('cadeia de cenas: a segunda só abre depois da primeira, e as duas são alcançáveis', () => {
    const r = testarFluxo([
      { nome: 'um', umaVez: true, quando: { gatilho: area }, passos: [{ tipo: 'marcar', marca: 'chave' }] },
      { nome: 'dois', umaVez: true, quando: { gatilho: area, se: { marca: 'chave' } }, passos: [] },
      { nome: 'tres', umaVez: true, quando: { gatilho: { tipo: 'condicao', se: { marca: 'vista:dois' } } }, passos: [] },
    ])
    expect(r.erros).toEqual([])
    expect([...r.alcancaveis].sort()).toEqual(['dois', 'tres', 'um'])
  })

  it('acusa cena inalcançável (a condição nunca fica verdadeira)', () => {
    const r = testarFluxo([
      { nome: 'um', quando: { gatilho: area }, passos: [{ tipo: 'marcar', marca: 'a', valor: 1 }] },
      { nome: 'nunca', quando: { gatilho: area, se: { marca: 'a', igual: 2 } }, passos: [] },
    ])
    expect(r.erros.join('\n')).toMatch(/nunca.*inalcançável/)
  })

  it('a escolha de uma conversa abre caminho: a cena que depende dela é alcançável', () => {
    const r = testarFluxo([
      { nome: 'conv', umaVez: true, quando: { gatilho: area }, passos: [{ tipo: 'conversa', inicio: 'n', nos: { n: { falas: [], escolhas: [{ texto: 'sim', vai: null, marcar: { aceitou: true } }, { texto: 'não', vai: null }] } } }] },
      { nome: 'depois', quando: { gatilho: area, se: { marca: 'aceitou' } }, passos: [] },
    ])
    expect(r.erros).toEqual([])
    expect(r.alcancaveis.has('depois')).toBe(true)
  })

  it('acusa cena que não termina (conversa em laço) e marca lida e nunca escrita', () => {
    const r = testarFluxo([
      { nome: 'laco', quando: { gatilho: area }, passos: [{ tipo: 'conversa', inicio: 'n', nos: { n: { falas: [['jogador', 'de novo']], vai: 'n' } } }] },
      { nome: 'le', quando: { gatilho: area, se: { marca: 'fantasma' } }, passos: [] },
    ])
    const texto = r.erros.join('\n')
    expect(texto).toMatch(/laco.*não termina/)
    expect(texto).toMatch(/fantasma.*nunca é escrita/)
  })

  it('avisa marca escrita e nunca lida; cena sem gatilho conta como manual', () => {
    const r = testarFluxo([{ nome: 'solta', passos: [{ tipo: 'marcar', marca: 'orfa' }] }])
    expect(r.avisos.join('\n')).toMatch(/orfa/)
    expect(r.manuais).toEqual(['solta'])
    expect(r.erros).toEqual([])
  })

  it('acusa formato errado pelo validador', () => {
    const r = testarFluxo([{ nome: 'x', passos: [{ tipo: 'nada' }] }])
    expect(r.erros.join('\n')).toMatch(/nada/)
  })
})

describe('narrativa: ?cena e o jogo normal (R11, R13)', () => {
  it('lê o nome da cena da URL', () => {
    expect(cenaDaUrl('?cena=teste-dois-bonecos')).toBe('teste-dois-bonecos')
    expect(cenaDaUrl('?hora=8&cena=x')).toBe('x')
    expect(cenaDaUrl('')).toBeNull()
    expect(cenaDaUrl('?cena=')).toBeNull()
    expect(cenaPorNome('teste-dois-bonecos')?.nome).toBe('teste-dois-bonecos')
    expect(cenaPorNome('nao-existe')).toBeNull()
  })

  it('sem ?cena e sem cena com gatilho no catálogo, a narrativa não é carregada', () => {
    expect(CENAS.some((c) => c.quando?.gatilho)).toBe(false) // hoje o catálogo só tem a cena de teste, manual
    expect(precisaNarrativa('')).toBe(false)
    expect(precisaNarrativa('?hora=8&inicio=praia')).toBe(false)
    expect(precisaNarrativa('?cena=teste-dois-bonecos')).toBe(true)
    expect(precisaNarrativa('', [{ nome: 'g', quando: { gatilho: area }, passos: [] }])).toBe(true)
  })

  it('o main.js só carrega a máquina da narrativa por import dinâmico', () => {
    const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8')
    expect(main).not.toMatch(/^import[^\n]*narrativa\/jogo/m)
    expect(main).toMatch(/import\('\.\/narrativa\/jogo\.js'\)/)
  })

  it('com o controle tomado, o jogador recebe teclas vazias; devolvido, as de verdade', () => {
    const c = new ControleNarrativa()
    const teclas = { frente: true, tras: false, esquerda: false, direita: true, correr: true, girarEsq: false, girarDir: false }
    expect(c.teclas(teclas)).toBe(teclas)
    c.tomar()
    expect(Object.values(c.teclas(teclas)).some(Boolean)).toBe(false)
    expect(Object.keys(c.teclas(teclas)).sort()).toEqual(Object.keys(teclas).sort())
    c.devolver()
    expect(c.teclas(teclas)).toBe(teclas)
  })

  it('teclas na cena: E, Espaço e Enter avançam, 1 a 9 escolhem, Esc pula; fora da cena nada é consumido', () => {
    const feito = []
    const d = { emAndamento: true, avancar: () => feito.push('avancar'), escolher: (i) => feito.push(`escolher:${i}`), pular: () => feito.push('pular') }
    expect(teclaDaCena('KeyE', d)).toBe(true)
    expect(teclaDaCena('Space', d)).toBe(true)
    expect(teclaDaCena('Enter', d)).toBe(true)
    expect(teclaDaCena('Digit2', d)).toBe(true)
    expect(teclaDaCena('Escape', d)).toBe(true)
    expect(teclaDaCena('KeyH', d)).toBe(false) // o painel continua abrindo
    expect(feito).toEqual(['avancar', 'avancar', 'avancar', 'escolher:1', 'pular'])
    expect(teclaDaCena('KeyE', { ...d, emAndamento: false })).toBe(false)
  })
})
