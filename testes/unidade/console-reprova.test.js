// [leve-f1 R7] A suíte de regressão no Mac reprova erro do console, exceção e erro de validação da GPU.
// Antes (30/11/2026) o filtro usava ('[error]', '[exceção]', '[log error]') com o operador vírgula, que só devolve
// '[log error]': erro e exceção passavam como "console limpo", inclusive a tela preta da r187 no WebGPU.
import { describe, it, expect } from 'vitest'
import { reprovam } from '../../scripts/console-reprova.mjs'

describe('console da suíte de regressão', () => {
  it('reprova console.error', () => {
    expect(reprovam(['[error] algo quebrou'])).toEqual(['[error] algo quebrou'])
  })

  it('reprova exceção não tratada', () => {
    expect(reprovam(['[exceção] TypeError: x is undefined'])).toHaveLength(1)
  })

  it('reprova erro de validação da GPU como o Chrome o escreve (tela preta da r187, 29/11)', () => {
    const linhas = [
      '[error] THREE.WebGPURenderer: Uncaptured WebGPU GPUValidationError: Instance range (first: 0, count: 6) requires a larger buffer (384) than the bound buffer size (128) of the vertex buffer at slot 3 with stride 64.',
      '[error] WebGPU: [Invalid CommandBuffer from CommandEncoder "renderContext_1"] is invalid due to a previous error.',
    ]
    expect(reprovam(linhas)).toHaveLength(2)
  })

  it('continua reprovando log error e as mensagens próprias do jogo', () => {
    expect(reprovam(['[log error] x', '[log] material sem saída de luz', '[warning] 3 shaders não compilaram'])).toHaveLength(3)
  })

  it('não reprova aviso comum nem o que vem de fora do jogo', () => {
    expect(reprovam([
      '[warning] escultura leao: /arte/finais/marcos1932/leao-pe-jogo.glb não carregou, fica a procedural',
      '[log] pronto',
      '[error] Failed to load resource: favicon.ico 404',
      '[error] fonts.googleapis.com bloqueado',
    ])).toEqual([])
  })
})
