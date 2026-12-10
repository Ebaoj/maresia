// Condições sobre o estado da história (docs/specs/2026-12-10-camada-narrativa.md, formato na seção 6).
// ctx: { ler(marca), hora }. Sem condição = sempre verdadeira. Marca que não existe vale 0 nas contas.
//   { "marca": m }                         a marca é verdadeira
//   { "marca": m, "igual": v }             (também diferente, maiorOuIgual, menorQue)
//   { "todas": [...] } { "alguma": [...] } { "nao": c }
//   { "hora": { "de": 18, "ate": 5 } }     a hora do jogo está no intervalo (passa da meia-noite se de > ate).
//                                          Sem hora no ctx (o testador de fluxo), vale verdadeira: toda hora chega.

export function avaliar(c, ctx) {
  if (c === undefined || c === null) return true
  if (Array.isArray(c.todas)) return c.todas.every((x) => avaliar(x, ctx))
  if (Array.isArray(c.alguma)) return c.alguma.some((x) => avaliar(x, ctx))
  if (c.nao !== undefined) return !avaliar(c.nao, ctx)
  if (c.hora) {
    const h = ctx.hora
    if (h === undefined || h === null) return true
    const { de = 0, ate = 24 } = c.hora
    return de <= ate ? h >= de && h < ate : h >= de || h < ate
  }
  if (typeof c.marca === 'string') {
    const v = ctx.ler(c.marca)
    if ('igual' in c) return v === c.igual
    if ('diferente' in c) return v !== c.diferente
    const n = Number(v) || 0
    if ('maiorOuIgual' in c) return n >= c.maiorOuIgual
    if ('menorQue' in c) return n < c.menorQue
    return !!v
  }
  return false
}

export function marcasLidas(c, saida = new Set()) {
  if (!c || typeof c !== 'object') return saida
  if (typeof c.marca === 'string') saida.add(c.marca)
  for (const x of c.todas || []) marcasLidas(x, saida)
  for (const x of c.alguma || []) marcasLidas(x, saida)
  if (c.nao) marcasLidas(c.nao, saida)
  return saida
}
