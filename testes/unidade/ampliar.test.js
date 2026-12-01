// Ampliar com qualidade (01/12/2026, decisão do Joabe: "aplica no webgpu e faz ele ser o padrao do jogo"): quando o
// jogo desenha com menos pixels que a tela (resolução abaixo de 1, pelo painel, pelo ?leve ou pelo governador), o
// WebGPU desenha a cena pequena e amplia com o FSR 1 do three (borda + nitidez) em vez de deixar o navegador esticar
// a imagem (bilinear, mole). Pedido completo: ~/Projetos/maresia-pesquisa/biblia/PEDIDO-2-webgpu-nitidez.md.
import { describe, it, expect } from 'vitest'
import { PADRAO } from '../../src/config.js'
import { modoAmpliar, pixelRatioTela } from '../../src/render/ampliar.js'

const cfg = (ampliar) => ({ desempenho: { ampliar } })

describe('ampliar com qualidade (01/12/2026)', () => {
  // 01/12/2026 13:25: o Joabe achou a nitidez "esquisita, pontuda" no Mac; nitidez fora por ora, o FSR 1 fica como opção
  it('o padrão é o bilinear de antes (o FSR 1 fica como opção)', () => {
    expect(PADRAO.desempenho.ampliar).toBe('bilinear')
  })

  it('no WebGPU com menos pixels que a tela, amplia pelo modo escolhido', () => {
    expect(modoAmpliar(cfg('fsr1'), true, 0.6)).toBe('fsr1')
    expect(modoAmpliar(cfg('fsr1'), true, 0.85)).toBe('fsr1')
  })

  it('em resolução cheia não amplia nada', () => {
    expect(modoAmpliar(cfg('fsr1'), true, 1.0)).toBe(null)
    expect(modoAmpliar(cfg('fsr1'), true, 1.25)).toBe(null)
  })

  it('no WebGL, ou com o modo bilinear, fica como era (o navegador estica)', () => {
    expect(modoAmpliar(cfg('fsr1'), false, 0.6)).toBe(null)
    expect(modoAmpliar(cfg('bilinear'), true, 0.6)).toBe(null)
  })

  it('ampliando, a tela fica em resolução cheia e só a cena desenha pequena', () => {
    expect(pixelRatioTela('fsr1', 0.6)).toBe(1)
    expect(pixelRatioTela(null, 0.6)).toBe(0.6)
    expect(pixelRatioTela(null, 1.25)).toBe(1.25)
  })
})
