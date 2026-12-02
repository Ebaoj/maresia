// Gera o cabelo do neto (node bancada/cabelo-gerar.mjs -> bancada/ref/cabelo.json). 01/12/2026; 02/12 pelas folhas novas
// (máscaras de ref/folha-mascaras.py: frente, perfil e costas da folha de 5 vistas, e a vista de cima do cabelo separado).
// 1. O volume: o "casco visual" do cabelo, isto é, os pontos do espaço que caem dentro do cabelo na vista de perfil e
//    dentro do cabelo na de frente ou na de costas (máscaras tiradas da folha da cabeça).
// 2. Por cima, os cachos em vírgula: arcos de tubo afinando na ponta, espalhados pela casca, cada um num plano
//    quase tangente, saindo um pouco para fora. É isso que dá o contorno recortado da folha.
// 3. Tudo vira um campo de ocupação suave numa grade e a malha sai pelo surface nets (sdf-malha.js).
import { readFileSync, writeFileSync } from 'node:fs'
import { malhaDoCampo } from './sdf-malha.js'
import { S, FX0, PY0, SX0, pontoCabeca, TOPO, BASE } from './cabeca-forma.js'

const dir = new URL('./ref/', import.meta.url)
const meta = JSON.parse(readFileSync(new URL('cabelo-mascaras.json', dir)))
const bin = readFileSync(new URL('cabelo-mascaras.bin', dir))
const H = meta.h
const vistas = {}
let off = 0
for (const k of meta.ordem) { const { w, x0 } = meta.vistas[k]; vistas[k] = { w, x0, d: bin.subarray(off, off + w * H) }; off += w * H }
const CIMA = { ...meta.cima, d: bin.subarray(off, off + meta.cima.n * meta.cima.n) }
// px e py em coordenadas da folha de 5 vistas
const em = (k, px, py) => {
  const v = vistas[k]; px = Math.round(px) - v.x0; py = Math.round(py)
  if (px < 0 || py < 0 || px >= v.w || py >= H) return 0
  return v.d[py * v.w + px]
}
// de cima (o cabelo separado): o contorno de cima corta as quinas que frente e perfil não veem
const emCima = (fx, sx) => {
  const i = Math.round(fx) - CIMA.fx0, j = Math.round(sx) - CIMA.sx0
  if (i < 0 || j < 0 || i >= CIMA.n || j >= CIMA.n) return 0
  return CIMA.d[j * CIMA.n + i]
}
const CXB = meta.cxCostas

// semente fixa: o mesmo cabelo toda vez
let semente = 7
const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647 }

// ---------------------------------------------------------------- grade de ocupação
const h = Number(process.env.H_GRADE || 0.0036) // 2,5 mm davam 150 mil triângulos; 3,6 mm com mechas maiores: 68 mil
const lim = [-0.15, -0.03, -0.15, 0.15, 0.28, 0.14]
const nx = Math.ceil((lim[3] - lim[0]) / h) + 1, ny = Math.ceil((lim[4] - lim[1]) / h) + 1, nz = Math.ceil((lim[5] - lim[2]) / h) + 1
const occ = new Float32Array(nx * ny * nz)
const I = (i, j, k) => (k * ny + j) * nx + i
const posDe = (i, j, k) => [lim[0] + i * h, lim[1] + j * h, lim[2] + k * h]
const folha = (x, y, z) => ({ fx: FX0 + x / S, py: PY0 - y / S, sx: SX0 + z / S, fxb: CXB - x / S })

// o casco de duas vistas sai quadrado nas quinas (frente e perfil não veem a diagonal): em cada linha a seção é
// uma superelipse com a largura da frente e o fundo do perfil
const extensao = (k) => {
  const v = vistas[k], e = []
  for (let py = 0; py < H; py++) { let a = -1, b = -1; for (let px = 0; px < v.w; px++) if (v.d[py * v.w + px]) { if (a < 0) a = px + v.x0; b = px + v.x0 } e.push([a, b]) }
  return e
}
const EF = extensao('frente'), ES = extensao('perfil')
const naSecao = (f) => {
  const py = Math.round(f.py); if (py < 0 || py >= H) return false
  const [a, b] = EF[py], [c, d] = ES[py]; if (a < 0 || c < 0) return false
  const u = (f.fx - (a + b) / 2) / ((b - a) / 2 + 1), w = (f.sx - (c + d) / 2) / ((d - c) / 2 + 1)
  return Math.pow(Math.abs(u), Number(process.env.EXP_SECAO || 2.4)) + Math.pow(Math.abs(w), Number(process.env.EXP_SECAO || 2.4)) <= 1
}
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const [x, y, z] = posDe(i, j, k)
  const f = folha(x, y, z)
  const lado = em('perfil', f.sx, f.py)
  if (lado !== 2) continue
  if (!naSecao(f)) continue
  if (!process.env.SEM_CIMA && !emCima(f.fx, f.sx)) continue
  const fr = em('frente', f.fx, f.py), co = em('costas', f.fxb, f.py)
  // cabelo se a frente vê cabelo, ou se é a parte de trás (que a frente não vê) e as costas veem cabelo
  // a orelha fica por cima do cabelo: onde a frente vê pele, nada de cabelo até a nuca começar
  if (fr === 1 && z > -0.05) continue
  if (fr === 2 || (z < 0 && co === 2) || (fr === 0 && co === 2)) occ[I(i, j, k)] = 1
}
// suaviza (3 passadas de caixa = quase gaussiana)
function borrar(a) {
  const b = new Float32Array(a.length)
  for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let s = 0, c = 0
      for (let t = -3; t <= 3; t++) {
        const ii = i + t * di, jj = j + t * dj, kk = k + t * dk
        if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz) continue
        s += a[I(ii, jj, kk)]; c++
      }
      b[I(i, j, k)] = s / c
    }
    a.set(b)
  }
}
borrar(occ)
borrar(occ)

// ---------------------------------------------------------------- cachos
// pontos da casca (ocupação perto de 0,5) com espaçamento mínimo; a normal sai do gradiente
const casca = []
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const o = occ[I(i, j, k)]
  if (o < 0.4 || o > 0.6) continue
  const g = [occ[I(i - 1, j, k)] - occ[I(i + 1, j, k)], occ[I(i, j - 1, k)] - occ[I(i, j + 1, k)], occ[I(i, j, k - 1)] - occ[I(i, j, k + 1)]]
  const l = Math.hypot(...g) || 1
  casca.push({ p: posDe(i, j, k), n: g.map((v) => v / l) })
}
for (let a = casca.length - 1; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); [casca[a], casca[b]] = [casca[b], casca[a]] }
const cachos = []
const FATOR = Number(process.env.FATOR || 1.25) // tamanho das mechas (cachos grandes em C, como a folha)
const ESP = 0.017 * Number(process.env.ESPACO || 1.15)
for (const c of casca) {
  if (cachos.some((q) => Math.hypot(q.p[0] - c.p[0], q.p[1] - c.p[1], q.p[2] - c.p[2]) < ESP)) continue
  cachos.push(c)
}
// cada mecha: uma fita larga e chata que sai da raiz descendo pela casca e enrola para fora na ponta (a vírgula)
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }
function somarCacho(c) {
  const n = c.n
  // desce pela casca, com um desvio para os lados
  let t = [rnd() - 0.5, -0.9 - 0.4 * rnd(), rnd() - 0.5]
  const dn = t[0] * n[0] + t[1] * n[1] + t[2] * n[2]
  t = norm(t.map((v, i) => v - dn * n[i]))
  const L = (0.022 + rnd() * 0.016) * FATOR       // comprimento
  const larg = (0.0085 + rnd() * 0.004) * FATOR   // meia largura da fita
  const esp = (0.0032 + rnd() * 0.001) * Math.sqrt(FATOR)    // meia espessura
  const volta = 2.6 + rnd() * 1.4       // quanto a ponta enrola (rad)
  let p = c.p.map((v, i) => v - n[i] * 0.003)
  let d = t.slice(), nn = n.slice()
  const b = norm(cruz(n, t))
  const passos = 26, ds = L / passos
  for (let s = 0; s <= passos; s++) {
    const f = s / passos
    // a fita afina na ponta e fica mais estreita
    const w = larg * (1 - 0.85 * f * f), e = esp * (1 - 0.6 * f)
    carimbar(p, d, nn, b, w, e, ds)
    // gira a direção em volta de b: começa reta, enrola no fim (para fora da cabeça)
    const giro = volta / passos * (0.25 + 1.5 * f)
    const cs = Math.cos(giro), sn = Math.sin(giro)
    const d2 = d.map((v, i) => v * cs + nn[i] * sn), n2 = nn.map((v, i) => nn[i] * cs - d[i] * sn)
    d = norm(d2); nn = norm(n2)
    p = p.map((v, i) => v + d[i] * ds)
  }
}
// carimbo elíptico: largo em b, fino na normal da fita, curto ao longo dela
function carimbar(p, d, nn, b, w, e, ds) {
  const r = Math.max(w, e, ds) + 2 * h
  const i0 = Math.floor((p[0] - r - lim[0]) / h), i1 = Math.ceil((p[0] + r - lim[0]) / h)
  const j0 = Math.floor((p[1] - r - lim[1]) / h), j1 = Math.ceil((p[1] + r - lim[1]) / h)
  const k0 = Math.floor((p[2] - r - lim[2]) / h), k1 = Math.ceil((p[2] + r - lim[2]) / h)
  for (let k = Math.max(0, k0); k <= Math.min(nz - 1, k1); k++) for (let j = Math.max(0, j0); j <= Math.min(ny - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) {
    const q = posDe(i, j, k)
    // não cobre o rosto: à frente, onde a folha de frente mostra pele, não entra cabelo
    const fq = folha(...q)
    if (q[2] > -0.05 && em('frente', fq.fx, fq.py) === 1) continue
    const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
    const a = (v[0] * b[0] + v[1] * b[1] + v[2] * b[2]) / w
    const c = (v[0] * nn[0] + v[1] * nn[1] + v[2] * nn[2]) / e
    const l = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (ds * 1.2)
    const dist = (Math.sqrt(a * a + c * c + l * l) - 1) * Math.min(w, e)
    const o = Math.min(1, Math.max(0, 0.5 - dist / (1.2 * h)))
    const idx = I(i, j, k)
    if (o > occ[idx]) occ[idx] = o
  }
}
// a casca afunda um pouco por baixo das mechas (ENCOLHE), para o contorno ser feito pelos cachos e não pelo casco
const ENC = Number(process.env.ENCOLHE || 0.06)
if (ENC) for (let i = 0; i < occ.length; i++) occ[i] = Math.max(0, occ[i] - ENC)
for (const c of cachos) somarCacho(c)

// ---------------------------------------------------------------- trava do couro cabeludo
// Amostra o crânio em 32 x 16 manchas acima da linha do cabelo, ponderadas pela área, e conta as que não têm cabelo
// FORA do crânio ao longo da normal (até 0,22 da altura do crânio). Cabelo dentro do crânio não cobre. Acima de 5%: reprova.
const ocupa = (p) => {
  const i = Math.round((p[0] - lim[0]) / h), j = Math.round((p[1] - lim[1]) / h), k = Math.round((p[2] - lim[2]) / h)
  if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return 0
  return occ[I(i, j, k)]
}
// linha do cabelo por ângulo (0 = frente, pi = nuca), em py da folha: testa 200, têmpora, acima da orelha, nuca
const linhaCabelo = (th) => { const a = Math.abs(th) / Math.PI; return a < 0.2 ? 200 + 150 * a : a < 0.5 ? 230 + 250 * (a - 0.2) : 305 + 250 * (a - 0.5) }
let total = 0, exposto = 0
const altCranio = (BASE - TOPO) * S
for (let jv = 0; jv < 16; jv++) for (let iu = 0; iu < 32; iu++) {
  const u = (iu + 0.5) / 32, py = TOPO + (jv + 0.5) / 16 * (360 - TOPO), v = (py - TOPO) / (BASE - TOPO)
  let th = u * 2 * Math.PI; if (th > Math.PI) th -= 2 * Math.PI
  if (py > linhaCabelo(th) - 4) continue
  const p = pontoCabeca(u, v), du = 1 / 64, dv = 0.004
  const pu = pontoCabeca(u + du, v), pv = pontoCabeca(u, v + dv)
  const a1 = pu.map((x, i) => x - p[i]), a2 = pv.map((x, i) => x - p[i])
  let n = [a1[1] * a2[2] - a1[2] * a2[1], a1[2] * a2[0] - a1[0] * a2[2], a1[0] * a2[1] - a1[1] * a2[0]]
  const area = Math.hypot(...n); n = n.map((x) => x / (area || 1))
  if (n[0] * p[0] + n[1] * (p[1] - 0.1) + n[2] * p[2] < 0) n = n.map((x) => -x) // para fora
  total += area
  let coberto = false
  for (let t = 0.002; t <= 0.22 * altCranio; t += h * 0.5) if (ocupa(p.map((x, i) => x + n[i] * t)) > 0.5) { coberto = true; break }
  if (!coberto) exposto += area
}
const fracExposta = exposto / total
console.log('couro cabeludo exposto', (100 * fracExposta).toFixed(1) + '%', fracExposta > 0.05 ? 'REPROVADO' : 'ok')

// ---------------------------------------------------------------- malha
const amostra = (x, y, z) => {
  const fx = (x - lim[0]) / h, fy = (y - lim[1]) / h, fz = (z - lim[2]) / h
  const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(ny - 2, Math.floor(fy))), k = Math.max(0, Math.min(nz - 2, Math.floor(fz)))
  const u = fx - i, v = fy - j, w = fz - k
  const L = (a, b, t) => a + (b - a) * t
  const c = (ii, jj, kk) => occ[I(ii, jj, kk)]
  const o = L(L(L(c(i, j, k), c(i + 1, j, k), u), L(c(i, j + 1, k), c(i + 1, j + 1, k), u), v),
    L(L(c(i, j, k + 1), c(i + 1, j, k + 1), u), L(c(i, j + 1, k + 1), c(i + 1, j + 1, k + 1), u), v), w)
  return (0.5 - o) * h * 3 // "distância" aproximada: negativa dentro
}
const m = malhaDoCampo(amostra, lim, h)
const r4 = (a) => Array.from(a, (v) => Math.round(v * 1e5) / 1e5)
// fresta: quanto cabelo há logo à frente da superfície (no fundo entre dois cachos fica escuro, no alto do cacho, claro)
const nv = m.posicoes.length / 3, fresta = new Array(nv)
for (let i = 0; i < nv; i++) {
  const p = [m.posicoes[3 * i], m.posicoes[3 * i + 1], m.posicoes[3 * i + 2]], n = [m.normais[3 * i], m.normais[3 * i + 1], m.normais[3 * i + 2]]
  const l = Math.hypot(...n) || 1
  let soma = 0
  for (const d of [0.004, 0.008, 0.013]) soma += Math.min(1, Math.max(0, 0.5 - amostra(p[0] + n[0] / l * d, p[1] + n[1] / l * d, p[2] + n[2] / l * d) / (3 * h)))
  fresta[i] = Math.round(soma / 3 * 100) / 100
}
writeFileSync(new URL('cabelo.json', dir), JSON.stringify({ cachos: cachos.length, couroExposto: Math.round(fracExposta * 1000) / 1000, posicoes: r4(m.posicoes), normais: r4(m.normais), fresta, indices: Array.from(m.indices) }))
console.log('cachos', cachos.length, 'triângulos', m.indices.length / 3)
