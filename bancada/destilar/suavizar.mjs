// Suaviza as tabelas (gaussiana nos nós, as pontas presas) para tirar as listras horizontais que o ajuste fatia a
// fatia deixa (cada fatia ajustada sozinha tem ruído de ~0,5 mm, e a luz mostra isso como faixas). O perfil e o
// plano levam menos (o nariz e a boca moram neles). Mostra a distância antes e depois. 02/12/2026.
// node bancada/destilar/suavizar.mjs [força=1]
import { readFileSync } from 'node:fs'
import { escrever } from './escrever-forma.mjs'
import { prepararContexto, avaliar, resumo } from './objetivo.mjs'
const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const { TABELAS, montarTripo } = await import(ARQ.href + '?' + Date.now())
const F = Number(process.argv[2] ?? 1)
const SIG = { PERFIL: 0.6, PLANO: 0.8, LARGURA: 1.5, MEIO: 2, NUCA: 1.2, CHATO: 2, CHATO_NUCA: 2, LARGO_BOSSA: 1.5 }
const ctx = prepararContexto()
const antes = resumo(avaliar(montarTripo(TABELAS), ctx, { nu: 160, nv: 210, densidadeO: 20 }))
const D = structuredClone(TABELAS)
for (const [k, s0] of Object.entries(SIG)) {
  const s = s0 * F, t = TABELAS[k], o = D[k]
  for (let i = 2; i < t.length - 2; i++) { // os dois nós de cada ponta ficam (o polo)
    let a = 0, w = 0
    for (let j = Math.max(1, i - 4); j <= Math.min(t.length - 2, i + 4); j++) { const g = Math.exp(-((j - i) ** 2) / (2 * s * s)); a += g * t[j][1]; w += g }
    o[i][1] = a / w
  }
}
for (let i = 0; i < D.PLANO.length; i++) D.PLANO[i][1] = Math.min(D.PLANO[i][1], D.PERFIL[i][1])
const depois = resumo(avaliar(montarTripo(D), ctx, { nu: 160, nv: 210, densidadeO: 20 }))
const nota = readFileSync(ARQ, 'utf8').split('\n').filter((l) => /^\/\/ (Ajust|Tabelas ajustadas|Marcas|Travas)/.test(l)).map((l) => l.slice(3)).join('\n')
escrever(D, ARQ, nota + `\nSuavizado (suavizar.mjs, força ${F}): chamfer ${antes.chamfer.toFixed(2)} -> ${depois.chamfer.toFixed(2)} mm, p95 ${antes.p95.toFixed(2)} -> ${depois.p95.toFixed(2)} mm.`)
console.log('antes', antes.chamfer.toFixed(3), antes.p95.toFixed(2), 'depois', depois.chamfer.toFixed(3), depois.p95.toFixed(2))
