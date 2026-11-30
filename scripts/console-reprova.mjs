// Quais linhas do console reprovam a suíte de regressão (scripts/rodar-cenarios-local.mjs). Cada linha chega como
// `[tipo] texto`: o tipo do console (error, warning, log...) ou `exceção` para erro não tratado.
// O Chrome pede o favicon sozinho e a fonte do Google às vezes não entra: essas não contam.
export const EXTERNOS = ['favicon.ico', 'fonts.googleapis.com', 'fonts.gstatic.com', 'localStorage']

// Os erros de validação da GPU chegam como `[error]` ("THREE.WebGPURenderer: Uncaptured WebGPU GPUValidationError" e
// "WebGPU: ..."), então reprovam pelo prefixo.
const PREFIXOS = ['[error]', '[exceção]', '[log error]']
const DO_JOGO = ['sem saída de luz', 'não compilaram', 'Congelado e movido']

export function reprovam(avisos) {
  return avisos.filter((a) => !EXTERNOS.some((e) => a.includes(e)))
    .filter((a) => PREFIXOS.some((p) => a.startsWith(p)) || DO_JOGO.some((t) => a.includes(t)))
}
