// Fecha o polo de cima como uma cúpula (02/12/2026): do último nó medido (h0) até o alto do crânio (TOPO), a meia
// largura e a profundidade caem como sqrt((TOPO - h)/(TOPO - h0)) (um círculo visto de lado), em vez de uma ponta de
// Catmull-Rom (que deixava um anel no alto, visto de cima).
import { readFileSync } from 'node:fs'
import { escrever } from './escrever-forma.mjs'
const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const { TABELAS } = await import(ARQ.href + '?' + Date.now())
const D = structuredClone(TABELAS)
const h0 = 220, topo = 230
D.TOPO = topo
const de = (t, h) => t.find((q) => q[0] === h)?.[1]
const meio = de(D.MEIO, h0)
for (const k of ['PERFIL', 'PLANO', 'LARGURA', 'MEIO', 'NUCA', 'CHATO', 'CHATO_NUCA', 'LARGO_BOSSA']) {
  const t = D[k].filter((q) => q[0] <= h0 - 2 || q[0] === h0)
  const v0 = (() => { const a = D[k].filter((q) => q[0] <= h0); const b = a[a.length - 1]; return b[1] })()
  for (const h of [223, 226, 228, 229.2, topo]) {
    const f = Math.sqrt(Math.max(0, (topo - h) / (topo - h0)))
    let v
    if (k === 'LARGURA') v = v0 * f
    else if (k === 'PERFIL' || k === 'PLANO' || k === 'NUCA') v = meio + (v0 - meio) * f
    else if (k === 'MEIO') v = meio
    else v = v0
    t.push([h, v])
  }
  D[k] = t
}
const nota = readFileSync(ARQ, 'utf8').split('\n').filter((l) => /^\/\/ (Ajust|Tabelas ajustadas|Marcas|Travas|Suavizado)/.test(l)).map((l) => l.slice(3)).join('\n')
escrever(D, ARQ, nota + '\nPolo de cima em cúpula (polo.mjs).')
