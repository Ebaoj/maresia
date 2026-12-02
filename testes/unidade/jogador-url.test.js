// ?jogador=<modelo> (02/12/2026): troca o corpo do jogador só nesta abertura, sem gravar no salvo
import { describe, it, expect } from 'vitest'
import { aplicarJogadorDaUrl, MODELOS_JOGADOR, PADRAO } from '../../src/config.js'

const novo = () => JSON.parse(JSON.stringify(PADRAO))

describe('modelo do jogador pela URL (?jogador=)', () => {
  it('sem ?jogador fica o que estava', () => {
    const cfg = novo()
    cfg.personagem.modeloJogador = 'neto-tripo'
    expect(aplicarJogadorDaUrl(cfg, '')).toBe(false)
    expect(cfg.personagem.modeloJogador).toBe('neto-tripo')
  })
  it('?jogador=neto-tripo-u10 escolhe o neto novo do Tripo', () => {
    const cfg = novo()
    expect(aplicarJogadorDaUrl(cfg, '?jogador=neto-tripo-u10&pbr=1')).toBe(true)
    expect(cfg.personagem.modeloJogador).toBe('neto-tripo-u10')
  })
  it('modelo que não existe é ignorado', () => {
    const cfg = novo()
    expect(aplicarJogadorDaUrl(cfg, '?jogador=qualquer')).toBe(false)
    expect(cfg.personagem.modeloJogador).toBe(PADRAO.personagem.modeloJogador)
  })
  it('a lista de modelos tem o u10 e o padrão', () => {
    expect(MODELOS_JOGADOR).toContain('neto-tripo-u10')
    expect(MODELOS_JOGADOR).toContain(PADRAO.personagem.modeloJogador)
  })
})

describe('o modelo da URL não vai para o salvo', () => {
  it('paraSalvar devolve o modelo de antes da URL', async () => {
    const { paraSalvar } = await import('../../src/config.js')
    const cfg = novo()
    cfg.personagem.modeloJogador = 'neto-tripo'
    aplicarJogadorDaUrl(cfg, '?jogador=neto-tripo-u10')
    expect(cfg.personagem.modeloJogador).toBe('neto-tripo-u10')
    expect(paraSalvar(cfg).personagem.modeloJogador).toBe('neto-tripo')
    expect(paraSalvar(novo()).personagem.modeloJogador).toBe(PADRAO.personagem.modeloJogador)
  })
})
