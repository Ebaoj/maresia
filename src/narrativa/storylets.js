// Storylets (docs/specs/2026-12-10-camada-narrativa.md, R3 e R4): cada cena diz quando pode acontecer (gatilho +
// condição `se`) e com que prioridade; o sistema escolhe a disponível. Cena sem `quando.gatilho` é manual (só ?cena=
// ou chamada). Cena `umaVez` já vista (marca vista:<nome>, que o diretor soma no fim) não volta.
//
// Decisão do orquestrador (10/12/2026, revisão S4): a cena dispara quando PASSA a estar disponível (gatilho verdadeiro
// E condição verdadeira E não vista), o que inclui a condição virar verdadeira com o jogador já dentro da área. As que
// disparam juntas, ou durante outra cena, entram numa fila (prioridade maior primeiro; empate, a ordem da lista) e
// tocam em seguida, uma por vez, se ainda estiverem disponíveis quando chegar a vez.

import { avaliar } from './condicoes.js'

export function disponivel(cena, ctx) {
  if (cena.umaVez && ctx.ler(`vista:${cena.nome}`)) return false
  return avaliar(cena.quando?.se, ctx)
}

// chamar em todo quadro (também durante uma cena, com ocupado = true, para nada se perder). Devolve a cena que deve
// tocar agora, ou null. A fila mora em gatilhos.fila (o mesmo objeto que guarda a memória das bordas).
export function escolherCena(cenas, ctx, gatilhos, ocupado = false) {
  const fila = (gatilhos.fila ||= [])
  for (const c of cenas) {
    const g = c.quando?.gatilho
    if (!g) continue
    if (gatilhos.disparou(c.nome, g, ctx, disponivel(c, ctx)) && !fila.includes(c)) fila.push(c)
  }
  if (fila.length > 1) fila.sort((a, b) => (b.prioridade ?? 0) - (a.prioridade ?? 0) || cenas.indexOf(a) - cenas.indexOf(b))
  if (ocupado) return null
  while (fila.length) {
    const c = fila.shift()
    if (disponivel(c, ctx)) return c
  }
  return null
}
