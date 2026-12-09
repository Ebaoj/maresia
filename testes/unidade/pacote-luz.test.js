// Pacote de luz da "mistura" (01/12/2026): testado ao vivo pelo Joabe no jogo do lab e aprovado para virar o padrão.
// Valores e porquês em ~/Projetos/maresia-pesquisa/biblia/04-pacote-luz.md. Tira a pincelada na tela (arcPintura),
// que custava metade do quadro no Mac (36 para 18 ms), e acalma céu, textura e gradação.
import { describe, it, expect } from 'vitest'
import { PADRAO, migrarPadroes } from '../../src/config.js'

// [chave, padrão de antes, padrão novo]
const PACOTE = [
  ['arcPintura', 0.85, 0],
  ['arcTela', 0.05, 0],
  ['arcTextura', 1.0, 0],
  ['arcCeu', 1.0, 0],
  ['arcCeuPincel', 1.0, 0],
  ['arcCeuCumulos', 0.75, 0],
  ['dof', true, false],
  ['arcGradeCal', 1.0, 0],
  ['arcContraste', 1.18, 1.0],
  ['arcDouradaContraste', 0.15, 0.08],
  ['arcNivelSombra', 0.34, 0.6],
  ['arcSombraFria', 0.6, 1.0],
  ['arcCorSombra', '#6b7190', '#6e6aa6'],
  ['brilho', 0.7, 0],
]

describe('pacote de luz da mistura (01/12/2026)', () => {
  it('é o padrão do jogo', () => {
    for (const [k, , novo] of PACOTE) expect([k, PADRAO.estilo[k]]).toEqual([k, novo])
  })

  it('o que o Joabe mandou manter fica igual (grão, reflexo de lente, desgaste, gradiente do céu)', () => {
    expect(PADRAO.estilo.arcGrao).toBe(0.04)
    expect(PADRAO.estilo.reflexoLente).toBe(1.0)
    expect(PADRAO.estilo.arcDesgaste).toBe(1.0)
    expect(PADRAO.estilo.arcCeuPintado).toBe(1.0)
  })

  it('quem salvou o painel com o padrão antigo passa ao novo', () => {
    const salvo = { estilo: Object.fromEntries(PACOTE.map(([k, antigo]) => [k, antigo])) }
    const migrado = migrarPadroes(salvo)
    for (const [k] of PACOTE) expect([k, k in migrado.estilo]).toEqual([k, false])
  })

  it('quem mexeu de propósito numa chave do pacote não perde o ajuste', () => {
    const migrado = migrarPadroes({ estilo: { arcPintura: 0.5, arcCorSombra: '#123456' } })
    expect(migrado.estilo.arcPintura).toBe(0.5)
    expect(migrado.estilo.arcCorSombra).toBe('#123456')
  })
})
