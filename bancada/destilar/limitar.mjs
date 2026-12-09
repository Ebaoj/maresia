// Trava as tabelas ajustadas onde o anel não descreve a fatia (02/12/2026): embaixo do queixo a fatia junta o queixo
// e o pescoço, e o ajuste da fatia chegou a pôr o PERFIL 9 cm à frente. O PERFIL não passa do medido + 3 mm, o PLANO
// não passa do PERFIL, CHATO e CHATO_NUCA ficam entre 1,4 e 4,5, LARGO_BOSSA até 0,9 da LARGURA.
// node bancada/destilar/limitar.mjs medidas.json
import { readFileSync } from 'node:fs'
import { escrever, inicial } from './escrever-forma.mjs'
const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const { TABELAS } = await import(ARQ.href + '?' + Date.now())
const D = structuredClone(TABELAS), med = inicial(JSON.parse(readFileSync(process.argv[2])))
const de = (t, h) => { let m = t[0]; for (const q of t) if (Math.abs(q[0] - h) < Math.abs(m[0] - h)) m = q; return m[1] }
let n = 0
for (let i = 1; i < D.PERFIL.length - 1; i++) {
  const h = D.PERFIL[i][0], lim = de(med.PERFIL, h) + 3
  if (D.PERFIL[i][1] > lim) { D.PERFIL[i][1] = lim; n++ }
  if (D.PLANO[i][1] > D.PERFIL[i][1]) D.PLANO[i][1] = D.PERFIL[i][1]
  for (const k of ['CHATO', 'CHATO_NUCA']) D[k][i][1] = Math.max(1.4, Math.min(4.5, D[k][i][1]))
  D.LARGO_BOSSA[i][1] = Math.min(D.LARGO_BOSSA[i][1], 0.9 * Math.max(1, D.LARGURA[i][1]))
}
const nota = readFileSync(ARQ, 'utf8').split('\n').filter((l) => /^\/\/ (Ajust|Tabelas ajustadas|Marcas)/.test(l)).map((l) => l.slice(3)).join('\n')
escrever(D, ARQ, nota + `\nTravas (limitar.mjs): ${n} nós do PERFIL presos no medido + 3 mm.`)
console.log('presos', n)
