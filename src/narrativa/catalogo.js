// O catálogo das cenas do jogo (docs/specs/2026-12-10-camada-narrativa.md). Cada cena é um arquivo JSON em
// src/narrativa/cenas/. Cena sem `quando.gatilho` é manual: só toca por ?cena=<nome> ou por chamada.
// Hoje só há a cena de teste (manual): sem ?cena, o jogo não carrega a narrativa (url.js, R13).
// Cena nova: o arquivo em cenas/, uma linha aqui, e o testador de fluxo (scripts/testar-fluxo.mjs) verde.

import testeDoisBonecos from './cenas/teste-dois-bonecos.json'

export const CENAS = [testeDoisBonecos]

export function cenaPorNome(nome, cenas = CENAS) {
  return cenas.find((c) => c.nome === nome) ?? null
}
