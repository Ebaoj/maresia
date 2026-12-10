// ?cena=<nome> e a decisão de carregar a narrativa (docs/specs/2026-12-10-camada-narrativa.md, R11 e R13).
// Este arquivo é o único da narrativa que o main.js importa direto: é pequeno (o catálogo é só JSON). A máquina
// (narrativa/jogo.js: diretor, câmera de cinema, elenco, balões) entra por import dinâmico, e só quando precisa.

import { CENAS } from './catalogo.js'

export function cenaDaUrl(busca = globalThis.location?.search) {
  const n = new URLSearchParams(busca || '').get('cena')
  return n ? n : null
}

// sem ?cena e sem cena com gatilho no catálogo, o jogo fica exatamente como era: a narrativa nem carrega
export function precisaNarrativa(busca = globalThis.location?.search, cenas = CENAS) {
  return !!cenaDaUrl(busca) || cenas.some((c) => !!c.quando?.gatilho)
}
