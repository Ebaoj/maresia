// 02/12/2026, Joabe: o neto do Tripo (u10) e a câmera na altura dele viram o padrão ("2. sim").
// Quem já salvou o painel com o padrão antigo passa ao novo (PADRAO_MUDOU), inclusive os números do PBR
// que mudaram de manhã (o 1,0 com AgX saía lavado).
import { describe, it, expect } from 'vitest'
import { PADRAO, migrarPadroes } from '../../src/config.js'
import { alturaDaLente } from '../../src/jogador/camera-url.js'

describe('padrão: neto do Tripo e câmera baixa', () => {
  it('o jogo abre com o neto do Tripo u10', () => {
    expect(PADRAO.personagem.modeloJogador).toBe('neto-tripo-u10')
  })
  it('a câmera padrão fica na altura dos olhos do neto', () => {
    const c = { altura: PADRAO.camera.altura, distancia: PADRAO.camera.distancia, pitch: PADRAO.camera.inclinacao }
    const h = alturaDaLente(c)
    expect(h).toBeGreaterThan(1.1)
    expect(h).toBeLessThan(1.35)
  })
  it('o salvo com o padrão antigo passa ao novo', () => {
    const salvo = migrarPadroes({
      personagem: { modeloJogador: 'neto-v6' },
      camera: { altura: 1.0, distancia: 5.0 },
      estilo: { pbrExposicao: 1.0, pbrTom: 'agx', pbrAmbiente: 1.0, pbrCeu: 1.0 },
    })
    expect(salvo.personagem.modeloJogador).toBeUndefined()
    expect(salvo.camera.altura).toBeUndefined()
    expect(salvo.camera.distancia).toBeUndefined()
    expect(salvo.estilo).toEqual({})
  })
  it('o que a pessoa escolheu diferente do padrão antigo fica', () => {
    const salvo = migrarPadroes({ personagem: { modeloJogador: 'neto-vestido' }, camera: { distancia: 8 } })
    expect(salvo.personagem.modeloJogador).toBe('neto-vestido')
    expect(salvo.camera.distancia).toBe(8)
  })
})
