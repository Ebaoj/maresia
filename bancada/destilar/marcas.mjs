// Marcas novas pelo mapa de resto (02/12/2026): o relevo de frente do Tripo menos o nosso (resto.mjs), espelhado
// (média de x e -x) e borrado; a cada passo, o maior desvio vira uma gaussiana (fx, h, rx, ry, a) com os raios
// escolhidos numa grade pelo menor resíduo na janela, em par (x e -x) fora do meio. Para quando o maior desvio
// fica abaixo de LIMITE mm. As marcas entram em MARCAS (somadas às que já existem) com um nome pela região.
// node bancada/destilar/marcas.mjs [n=14] [limite=1.2]
import { prepararContexto, avaliar } from './objetivo.mjs'
import { mapasRelevo, regiao } from './resto.mjs'
import { escrever } from './escrever-forma.mjs'
import { readFileSync } from 'node:fs'

const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const { TABELAS, montarTripo } = await import(ARQ.href + '?' + Date.now())
const N = Number(process.argv[2] ?? 14), LIMITE = Number(process.argv[3] ?? 1.2)
const ctx = prepararContexto()
const D = structuredClone(TABELAS)
const R = avaliar(montarTripo(D), ctx, { nu: 160, nv: 210, densidadeO: 5 })
const M = mapasRelevo(montarTripo(D), ctx, R.malha).frente
const nx = M.nx, ny = M.ny, cel = 2, x0 = -110, h0 = 240
const X = (a) => x0 + (a + 0.5) * cel, H = (b) => h0 - (b + 0.5) * cel
// espelha e borra
let d = new Float32Array(nx * ny).fill(NaN)
for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
  const v1 = M.dif[b * nx + a], v2 = M.dif[b * nx + (nx - 1 - a)]
  const ok1 = Number.isFinite(v1), ok2 = Number.isFinite(v2)
  // só onde a nossa frente e a dele são a mesma pele (diferença até 12 mm; acima disso é borda ou orelha)
  if (ok1 && ok2 && Math.abs(v1) < 12 && Math.abs(v2) < 12) d[b * nx + a] = (v1 + v2) / 2
}
const borra = (src) => { const o = new Float32Array(src.length).fill(NaN); for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
  let s = 0, w = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const aa = a + i, bb = b + j; if (aa < 0 || bb < 0 || aa >= nx || bb >= ny) continue; const v = src[bb * nx + aa]; if (!Number.isFinite(v)) continue; const g = Math.exp(-(i * i + j * j) / 2); s += g * v; w += g }
  if (w > 2 && Number.isFinite(src[b * nx + a])) o[b * nx + a] = s / w } return o }
d = borra(d)
// zona do rosto: de 6 mm acima do queixo até a testa (h < 175), meia largura até 70 mm
const zona = (x, h) => h > 6 && h < 175 && Math.abs(x) < 70
const novas = []
for (let k = 0; k < N; k++) {
  let mx = 0, ia = -1, ib = -1
  for (let b = 0; b < ny; b++) for (let a = Math.floor(nx / 2); a < nx; a++) { const v = d[b * nx + a]; if (Number.isFinite(v) && zona(X(a), H(b)) && Math.abs(v) > Math.abs(mx)) { mx = v; ia = a; ib = b } }
  if (Math.abs(mx) < LIMITE) break
  const fx = X(ia), h = H(ib), par = fx > 5
  let melhor = null
  for (const rx of [3, 4, 6, 8, 11, 15, 20, 26]) for (const ry of [3, 4, 6, 8, 11, 15, 20, 26]) {
    let num = 0, den = 0
    const g = (x, hh) => Math.exp(-(((x - fx) / rx) ** 2) - ((hh - h) / ry) ** 2) + (par ? Math.exp(-(((x + fx) / rx) ** 2) - ((hh - h) / ry) ** 2) : 0)
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const v = d[b * nx + a]; if (!Number.isFinite(v)) continue; const x = X(a), hh = H(b); if (Math.abs(hh - h) > 2.5 * ry || Math.abs(Math.abs(x) - Math.abs(fx)) > 2.5 * rx) continue; const q = g(x, hh); num += q * v; den += q * q }
    if (den < 1e-6) continue
    const A = num / den
    let e = 0
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const v = d[b * nx + a]; if (!Number.isFinite(v)) continue; const x = X(a), hh = H(b); if (Math.abs(hh - h) > 2.5 * 26 || Math.abs(Math.abs(x) - Math.abs(fx)) > 2.5 * 26) continue; e += (v - A * g(x, hh)) ** 2 - v * v }
    if (!melhor || e < melhor.e) melhor = { rx, ry, A, e }
  }
  const { rx, ry, A } = melhor
  for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const x = X(a), hh = H(b); const q = Math.exp(-(((x - fx) / rx) ** 2) - ((hh - h) / ry) ** 2) + (par ? Math.exp(-(((x + fx) / rx) ** 2) - ((hh - h) / ry) ** 2) : 0); if (Number.isFinite(d[b * nx + a])) d[b * nx + a] -= A * q }
  const nome = regiao(fx, h, 120)
  novas.push({ nome, fx: Math.round(fx * 10) / 10, h: Math.round(h * 10) / 10, rx, ry, a: Math.round(A * 100) / 100, par })
  console.log(`marca ${k + 1}: ${nome} x ${fx.toFixed(0)} h ${h.toFixed(0)} rx ${rx} ry ${ry} a ${A.toFixed(2)} mm (pico ${mx.toFixed(2)})`)
}
for (const m of novas) { const { par, ...r } = m; D.MARCAS.push(r); if (par) D.MARCAS.push({ ...r, fx: -r.fx }) }
const notaAtual = readFileSync(ARQ, 'utf8').split('\n').filter((l) => /^\/\/ (Ajust|Tabelas ajustadas)/.test(l)).map((l) => l.slice(3)).join('\n')
escrever(D, ARQ, (notaAtual ? notaAtual + '\n' : '') + `Marcas do rosto pelo mapa de resto (marcas.mjs): ${novas.length} gaussianas (${D.MARCAS.length} com os pares).`)
