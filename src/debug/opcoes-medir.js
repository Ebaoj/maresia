// ?medir na URL (docs/specs/2026-12-10-medidor-repetivel.md). Fica num arquivo sem imports porque o main.js o
// importa de forma estática: as contas e o quadro do resultado (medicao-conta.js, medir-ao-vivo.js) vão só no pedaço
// carregado com ?medir.
// ?medir liga; ?medir=60 dá os segundos (10 a 1800); ?semente= muda a semente (padrão 1932). Sem ?medir: null.
export function lerOpcoesMedir(search) {
  const q = new URLSearchParams(search || '')
  if (!q.has('medir')) return null
  const n = Number.parseFloat(q.get('medir'))
  const segundos = Number.isFinite(n) ? Math.min(1800, Math.max(10, Math.round(n))) : 120
  const s = Number.parseInt(q.get('semente'), 10)
  return { segundos, semente: Number.isFinite(s) ? s : 1932 }
}
