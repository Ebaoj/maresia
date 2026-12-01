// WebGPU como padrão do jogo (01/12/2026, decisão do Joabe: "aplica no webgpu e faz ele ser o padrao do jogo").
// O jogo abre no WebGPU; navegador sem WebGPU (sem navigator.gpu, ou sem adaptador) cai sozinho no WebGL, sem tela
// preta. Quem salvou o painel com o padrão antigo ('webgl') passa ao novo; quem escolheu de propósito fica.
import { describe, it, expect, vi } from 'vitest'
import { PADRAO, migrarPadroes } from '../../src/config.js'

vi.mock('../../src/materiais.js', async (original) => ({ ...(await original()), texturizar: (m) => m }))
const { escolherRenderizador } = await import('../../src/render/renderizador.js')

const gpuCom = { requestAdapter: async () => ({ features: new Set() }) }
const gpuSemAdaptador = { requestAdapter: async () => null }
const gpuQueFalha = { requestAdapter: async () => { throw new Error('sem driver') } }

describe('WebGPU como padrão (01/12/2026)', () => {
  it('o padrão é o WebGPU', () => {
    expect(PADRAO.desempenho.renderizador).toBe('webgpu')
  })

  it('com WebGPU no navegador, abre no WebGPU', async () => {
    expect(await escolherRenderizador('webgpu', gpuCom)).toBe('webgpu')
  })

  it('sem WebGPU no navegador, cai no WebGL', async () => {
    expect(await escolherRenderizador('webgpu', undefined)).toBe('webgl')
    expect(await escolherRenderizador('webgpu', gpuSemAdaptador)).toBe('webgl')
    expect(await escolherRenderizador('webgpu', gpuQueFalha)).toBe('webgl')
  })

  it('quem pediu WebGL fica no WebGL', async () => {
    expect(await escolherRenderizador('webgl', gpuCom)).toBe('webgl')
  })

  it('o painel salvo com o padrão antigo passa ao WebGPU', () => {
    const m = migrarPadroes({ desempenho: { renderizador: 'webgl' } })
    expect('renderizador' in m.desempenho).toBe(false)
  })
})
