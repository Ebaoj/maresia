// Ampliar com qualidade (01/12/2026, decisão do Joabe): com menos pixels que a tela (resolução abaixo de 1, pelo painel,
// pelo ?leve ou pelo governador), o WebGPU desenha a cena pequena e amplia com o FSR 1 do three (pos/ampliar-gpu.js)
// em vez de deixar o navegador esticar a imagem. Só as regras, sem three, para o teste (testes/unidade/ampliar.test.js).

export const MODOS_AMPLIAR = ['fsr1', 'bilinear']

// o modo em uso: só no WebGPU, só com menos pixels que a tela, e não no bilinear (o navegador estica, como era)
export function modoAmpliar(cfg, webgpu, resolucao) {
  const m = cfg.desempenho.ampliar
  if (!webgpu || !(resolucao < 1) || m === 'bilinear' || !MODOS_AMPLIAR.includes(m)) return null
  return m
}

// o pixel ratio da tela: ampliando, a tela fica cheia (1 = pixel CSS) e só os alvos do pós ficam pequenos
export function pixelRatioTela(modo, resolucao) {
  return modo ? 1 : resolucao
}
