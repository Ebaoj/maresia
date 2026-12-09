// Cores do Tripo amostradas na textura de cor base (mediana dos triângulos de cada região, pelo centro). 02/12/2026.
// Não cola a textura: só tira a cor base de pele, lábio, íris, sobrancelha e cabelo, para o shader pintar em código.
import { prepararAlvo } from './alvo.mjs'
export function coresTripo() {
  const A = prepararAlvo(), c = A.cab, P = c.pos
  const grupos = { pele: [], labio: [], iris: [], branco: [], sobrancelha: [], cabelo: [] }
  for (const [n, t] of c.tris.entries()) {
    const x = Math.abs((P[t[0] * 3] + P[t[1] * 3] + P[t[2] * 3]) / 3) * 1000, h = (P[t[0] * 3 + 1] + P[t[1] * 3 + 1] + P[t[2] * 3 + 1]) / 3 * 1000, z = (P[t[0] * 3 + 2] + P[t[1] * 3 + 2] + P[t[2] * 3 + 2]) / 3 * 1000
    const k = c.cores[n], cab = c.cls[n]
    const deOlho = Math.hypot((x - 37) / 18, (h - 104) / 7)
    if (cab) { if (h > 122 && h < 138 && x > 8 && x < 60 && z > 90) grupos.sobrancelha.push(k); else if (h > 150) grupos.cabelo.push(k); continue }
    if (deOlho < 1 && z > 85) { if (Math.hypot(x - 37, h - 104) < 5) grupos.iris.push(k); else if (Math.hypot(x - 37, h - 104) > 9) grupos.branco.push(k) }
    else if (x < 22 && h > 38 && h < 52 && z > 105) grupos.labio.push(k)
    else if (x > 20 && x < 55 && h > 60 && h < 90 && z > 80) grupos.pele.push(k)
  }
  const med = (l) => [0, 1, 2].map((i) => { const v = l.map((q) => q[i]).sort((a, b) => a - b); return Math.round(v[Math.floor(v.length / 2)] * 1000) / 1000 })
  return Object.fromEntries(Object.entries(grupos).map(([k, l]) => [k, { n: l.length, cor: l.length ? med(l) : null }]))
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(coresTripo()))
