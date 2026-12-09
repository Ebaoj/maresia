// Ajuste das tabelas fatia a fatia (02/12/2026). Cada anel da nossa superfície é uma fatia horizontal exata (o motor
// só mexe em x e z dentro do anel), então, sem as marcas, o anel de altura h é uma curva 2D com 8 números:
// LARGURA, MEIO, PLANO, NUCA, CHATO, CHATO_NUCA, PERFIL e LARGO_BOSSA. Para cada fatia de 2 mm da pele de fora do
// Tripo (sem a orelha) esses 8 números são ajustados por Nelder-Mead (escrito aqui), minimizando a distância média
// dos pontos do Tripo à curva (mais um termo fraco da curva aos pontos, limitado a 4 mm, porque a fatia tem buracos:
// a sobrancelha é cabelo, a orelha sai). Depois as tabelas são suavizadas (mediana de 5 e média 1-2-3-2-1) e
// amostradas a cada 4 mm, e reescritas em cabeca-forma-tripo.js (marcas, orelha, pescoço e rosto ficam como estão).
// node bancada/destilar/ajustar-fatias.mjs medidas.json
import { readFileSync } from 'node:fs'
import { prepararAlvo } from './alvo.mjs'
import { escrever } from './escrever-forma.mjs'

const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const { TABELAS } = await import(ARQ.href + '?' + Date.now())
const medidas = JSON.parse(readFileSync(process.argv[2]))
const A = prepararAlvo()

const NT = 240
function anel([W, M, PL, NU, n, nb, PE, L]) {
  const c = []
  for (let k = 0; k < NT; k++) {
    const th = (k / NT) * Math.PI * 2, s = Math.sin(th), co = Math.cos(th), fr = co >= 0
    const nn = fr ? n : nb, ex = 2 / nn
    const fx = W * Math.sign(s) * Math.pow(Math.abs(s), ex)
    let sx = fr ? M + (PL - M) * Math.pow(Math.abs(co), ex) : M - (M - NU) * Math.pow(Math.abs(co), ex)
    if (fr) { const q = Math.min(1, Math.abs(fx) / L); sx += (PE - PL) * (q < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * q) : 0) }
    c.push([fx, sx])
  }
  return c
}
function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz
  let t = l > 0 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = Math.max(0, Math.min(1, t))
  const qx = a[0] + t * dx - px, qz = a[1] + t * dz - pz
  return Math.sqrt(qx * qx + qz * qz)
}
function custo(p, F) {
  const [W, M, PL, NU, n, nb, PE, L] = p
  if (W < 1 || PL < M || NU > M || n < 1.3 || n > 6 || nb < 1.3 || nb > 6 || PE < PL || L < 2 || L > W) return 1e9
  const c = anel(p)
  let s1 = 0
  for (const [x, z] of F) { let m = 1e9; for (let k = 0; k < NT; k++) { const d = distSeg(x, z, c[k], c[(k + 1) % NT]); if (d < m) m = d } s1 += Math.min(m, 15) }
  let s2 = 0
  for (const [x, z] of c) { let m = 1e9; for (const q of F) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < m) m = d } s2 += Math.min(m, 4) }
  return s1 / F.length + 0.3 * s2 / NT
}
function nelderMead(f, x0, passo, it = 500) {
  const n = x0.length
  let S = [x0.slice()]; for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += passo[i]; S.push(x) }
  let V = S.map(f)
  for (let k = 0; k < it; k++) {
    const o = [...S.keys()].sort((a, b) => V[a] - V[b]); S = o.map((i) => S[i]); V = o.map((i) => V[i])
    const c = Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += S[i][j] / n
    const r = c.map((v, j) => v + (v - S[n][j])), fr = f(r)
    if (fr < V[0]) { const e = c.map((v, j) => v + 2 * (v - S[n][j])), fe = f(e); if (fe < fr) { S[n] = e; V[n] = fe } else { S[n] = r; V[n] = fr } }
    else if (fr < V[n - 1]) { S[n] = r; V[n] = fr }
    else { const ct = c.map((v, j) => v + 0.5 * (S[n][j] - v)), fc = f(ct)
      if (fc < V[n]) { S[n] = ct; V[n] = fc } else for (let i = 1; i <= n; i++) { S[i] = S[i].map((v, j) => S[0][j] + 0.5 * (v - S[0][j])); V[i] = f(S[i]) } }
  }
  const o = V.indexOf(Math.min(...V)); return { x: S[o], v: V[o] }
}

const res = []
for (const m of medidas) {
  const y = m.h / 1000, F = []
  for (let i = 0; i < A.pts.length / 3; i++) if (!A.orelha[i] && Math.abs(A.pts[i * 3 + 1] - y) <= 0.0011) F.push([A.pts[i * 3] * 1000, A.pts[i * 3 + 2] * 1000])
  // os dois lados espelhados (x e -x) contam: o anel é simétrico
  if (F.length < 12 || m.PERFIL === null) continue
  const Fs = F.filter((_, i) => i % 2 === 0)
  const x0 = [m.LARGURA, m.MEIO, Math.min(m.PLANO, m.PERFIL), m.NUCA, m.CHATO, m.CHATO_NUCA, m.PERFIL, Math.min(m.LARGO_BOSSA, m.LARGURA * 0.9)]
  const f = (p) => custo(p, Fs)
  let r = nelderMead(f, x0, [3, 5, 3, 3, 0.3, 0.3, 2, 4], 400)
  r = nelderMead(f, r.x, [1, 2, 1, 1, 0.1, 0.1, 1, 2], 300)
  res.push({ h: m.h, p: r.x, antes: f(x0), depois: r.v })
  if (m.h % 20 === 0) console.log(`h ${m.h}: ${f(x0).toFixed(2)} -> ${r.v.toFixed(2)} mm`, r.x.map((v) => v.toFixed(1)).join(' '))
}
const nomes = ['LARGURA', 'MEIO', 'PLANO', 'NUCA', 'CHATO', 'CHATO_NUCA', 'PERFIL', 'LARGO_BOSSA']
const D = structuredClone(TABELAS)
const base = res[0].h, topo = res[res.length - 1].h
for (const [j, k] of nomes.entries()) {
  const med = res.map((r, i) => { const v = res.slice(Math.max(0, i - 2), i + 3).map((q) => q.p[j]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] })
  const sv = res.map((r, i) => { let s = 0, w = 0; for (let d = -2; d <= 2; d++) { const q = i + d; if (q < 0 || q >= res.length) continue; const pp = 3 - Math.abs(d); s += pp * med[q]; w += pp } return [r.h, s / w] })
  const nos = sv.filter(([h]) => (h - base) % 4 === 0)
  D[k] = [D[k][0], ...nos, D[k][D[k].length - 1]]
}
D.TOPO = Math.max(D.TOPO, topo + 1); D.BASE = Math.min(D.BASE, base - 2)
D.PERFIL[0][0] = D.BASE; D.PERFIL[D.PERFIL.length - 1][0] = D.TOPO
for (const k of nomes) { D[k][0][0] = D.BASE; D[k][D[k].length - 1][0] = D.TOPO }
const ma = res.reduce((s, r) => s + r.antes, 0) / res.length, md = res.reduce((s, r) => s + r.depois, 0) / res.length
escrever(D, ARQ, process.env.NOTA ?? `Tabelas ajustadas fatia a fatia (ajustar-fatias.mjs): distância 2D média da fatia ${ma.toFixed(2)} -> ${md.toFixed(2)} mm.`)
console.log('média por fatia', ma.toFixed(2), '->', md.toFixed(2), 'mm')
