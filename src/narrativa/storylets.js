// Storylets (docs/specs/2026-12-10-camada-narrativa.md, R4): cada cena diz quando pode acontecer (gatilho + condição
// `se`) e com que prioridade; o sistema escolhe a disponível. Cena sem `quando.gatilho` é manual (só ?cena= ou chamada).
// Cena `umaVez` já vista (marca vista:<nome>, que o diretor soma no fim) não volta.

import { avaliar } from './condicoes.js'

export function disponivel(cena, ctx) {
  if (cena.umaVez && ctx.ler(`vista:${cena.nome}`)) return false
  return avaliar(cena.quando?.se, ctx)
}

// todas as cenas com gatilho são avaliadas (a memória de borda de cada uma fica em dia), e a escolhida é a de maior
// prioridade entre as que dispararam e estão disponíveis; empate fica com a primeira da lista
export function escolherCena(cenas, ctx, gatilhos) {
  let melhor = null
  for (const c of cenas) {
    const g = c.quando?.gatilho
    if (!g) continue
    if (!gatilhos.disparou(c.nome, g, ctx)) continue
    if (!disponivel(c, ctx)) continue
    if (!melhor || (c.prioridade ?? 0) > (melhor.prioridade ?? 0)) melhor = c
  }
  return melhor
}
