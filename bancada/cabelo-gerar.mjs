// Gera o cabelo do neto (node bancada/cabelo-gerar.mjs -> bancada/ref/cabelo.json). 01/12/2026; 02/12 pelas folhas novas
// (máscaras de ref/folha-mascaras.py: frente, perfil e costas da folha de 5 vistas, e a vista de cima do cabelo separado).
// 02/12, 3ª versão (o Joabe reprovou a vista de cima: "pedra", massa larga de calombos): poucas mechas GRANDES.
// 1. O volume: o "casco visual" do cabelo (perfil E (frente OU costas) E de cima, seção em superelipse), como antes.
// 2. Por baixo, uma casca escura lisa: o casco afundado 1,2 cm, unido ao crânio + 4 mm (nunca deixa o couro à mostra).
//    É a sombra entre as mechas.
// 3. Por cima, ~130 mechas em FITA larga e chata (2,5 a 3,5 cm), malha direta (uma seção chata varrida ao longo da
//    curva, sem surface nets: borda limpa). Cada uma nasce afundada no casco, corre pela casca na direção de um campo
//    de fluxo que sai do redemoinho no alto e desce para fora (com um giro, as rosetas da folha) e enrola para fora
//    em C, quase uma volta. O raio do C sai da espessura do cabelo naquele ponto: o alto do cacho toca o casco, então
//    a silhueta segue a da folha. Cada vértice leva uv = (ao longo, através) e aFita = (sorteio, tipo) para a tinta.
import { readFileSync, writeFileSync } from 'node:fs'
import { malhaDoCampo } from './sdf-malha.js'
import { NETO } from './cabeca-forma.js'
// FORMA=tripo (02/12/2026): o cabelo da cabeça destilada do Tripo (cabeca-forma-tripo.js). O volume vem do casco
// destilado (ref/destilar-cabelo-tripo.json, de destilar/cabelo-tripo.mjs: raio do cabelo do Tripo por direção) e a
// direção de cada mecha começa no eixo médio dos cachos do Tripo ali (o campo), misturado com o fluxo do redemoinho.
// Saída: ref/cabelo-tripo.json. Sem FORMA, é o neto das folhas (ref/cabelo.json), como antes.
const TRIPO = process.env.FORMA === 'tripo'
const F = TRIPO ? (await import('./cabeca-forma-tripo.js')).TRIPO : NETO
const { S, PY0, SX0, TOPO, BASE, LARGURA, MEIO, PLANO, NUCA, CHATO } = F
const FX0 = TRIPO ? 0 : 337.5, pontoCabeca = F.pontoCabeca
const HT = TRIPO ? JSON.parse(readFileSync(new URL('./ref/destilar-cabelo-tripo.json', import.meta.url))) : null
// célula do casco destilado e o raio do casco ali (bilinear nas células)
const celTripo = (x, y, z) => {
  const d = [x - HT.centro[0], y - HT.centro[1], z - HT.centro[2]], r = Math.hypot(...d) || 1e-9
  const az = (Math.atan2(d[0], d[2]) * 180 / Math.PI + 360) % 360, el = Math.asin(Math.max(-1, Math.min(1, d[1] / r))) * 180 / Math.PI + 90
  return { a: az / HT.passo - 0.5, e: el / HT.passo - 0.5, r }
}
const amHT = (campo, a, e) => {
  const a0 = Math.floor(a), e0 = Math.max(0, Math.min(HT.ne - 2, Math.floor(e))), u = a - a0, v = Math.max(0, Math.min(1, e - e0))
  const c = (i, j) => campo[j * HT.na + ((i % HT.na) + HT.na) % HT.na]
  return (c(a0, e0) * (1 - u) + c(a0 + 1, e0) * u) * (1 - v) + (c(a0, e0 + 1) * (1 - u) + c(a0 + 1, e0 + 1) * u) * v
}
const temCabelo = (x, y, z) => { const c = celTripo(x, y, z); return amHT(HT.tem, c.a, c.e) > 0.5 }

const dir = new URL('./ref/', import.meta.url)
const meta = JSON.parse(readFileSync(new URL('cabelo-mascaras.json', dir)))
const bin = readFileSync(new URL('cabelo-mascaras.bin', dir))
const H = meta.h
const vistas = {}
let off = 0
for (const k of meta.ordem) { const { w, x0 } = meta.vistas[k]; vistas[k] = { w, x0, d: bin.subarray(off, off + w * H) }; off += w * H }
const CIMA = { ...meta.cima, d: bin.subarray(off, off + meta.cima.n * meta.cima.n) }
const em = (k, px, py) => {
  const v = vistas[k]; px = Math.round(px) - v.x0; py = Math.round(py)
  if (px < 0 || py < 0 || px >= v.w || py >= H) return 0
  return v.d[py * v.w + px]
}
const emCima = (fx, sx) => {
  const i = Math.round(fx) - CIMA.fx0, j = Math.round(sx) - CIMA.sx0
  if (i < 0 || j < 0 || i >= CIMA.n || j >= CIMA.n) return 0
  return CIMA.d[j * CIMA.n + i]
}
const CXB = meta.cxCostas
const E = (k, d) => Number(process.env[k] ?? d) // ajustes por ambiente, para as rodadas de conferência

let semente = Number(E('SEMENTE', 11))
const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647 }
const entre = (a, b) => a + (b - a) * rnd()

// ---------------------------------------------------------------- grade
const h = 0.004
const lim = TRIPO ? [-0.17, 0.0, -0.17, 0.17, 0.32, 0.17] : [-0.15, -0.03, -0.15, 0.15, 0.28, 0.14]
const nx = Math.ceil((lim[3] - lim[0]) / h) + 1, ny = Math.ceil((lim[4] - lim[1]) / h) + 1, nz = Math.ceil((lim[5] - lim[2]) / h) + 1
const N = nx * ny * nz
const I = (i, j, k) => (k * ny + j) * nx + i
const posDe = (i, j, k) => [lim[0] + i * h, lim[1] + j * h, lim[2] + k * h]
const celDe = (p) => [Math.round((p[0] - lim[0]) / h), Math.round((p[1] - lim[1]) / h), Math.round((p[2] - lim[2]) / h)]
const dentroGrade = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz
const folha = (x, y, z) => ({ fx: FX0 + x / S, py: PY0 - y / S, sx: SX0 + z / S, fxb: CXB - x / S })

// ---------------------------------------------------------------- 1. o casco visual do cabelo
const extensao = (k) => {
  const v = vistas[k], e = []
  for (let py = 0; py < H; py++) { let a = -1, b = -1; for (let px = 0; px < v.w; px++) if (v.d[py * v.w + px]) { if (a < 0) a = px + v.x0; b = px + v.x0 } e.push([a, b]) }
  return e
}
const EF = extensao('frente'), ES = extensao('perfil')
const EXP = E('EXP_SECAO', 2.4)
const naSecao = (f) => {
  const py = Math.round(f.py); if (py < 0 || py >= H) return false
  const [a, b] = EF[py], [c, d] = ES[py]; if (a < 0 || c < 0) return false
  const u = (f.fx - (a + b) / 2) / ((b - a) / 2 + 1), w = (f.sx - (c + d) / 2) / ((d - c) / 2 + 1)
  return Math.pow(Math.abs(u), EXP) + Math.pow(Math.abs(w), EXP) <= 1
}
let occ = new Float32Array(N)
if (TRIPO) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  // o casco destilado: dentro do raio do cabelo do Tripo, só nas direções onde ele tem cabelo
  const [x, y, z] = posDe(i, j, k), c = celTripo(x, y, z)
  if (amHT(HT.tem, c.a, c.e) > 0.5 && c.r <= amHT(HT.casco, c.a, c.e)) occ[I(i, j, k)] = 1
}
else for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const [x, y, z] = posDe(i, j, k)
  const f = folha(x, y, z)
  if (em('perfil', f.sx, f.py) !== 2) continue
  if (!naSecao(f)) continue
  if (!emCima(f.fx, f.sx)) continue
  const fr = em('frente', f.fx, f.py), co = em('costas', f.fxb, f.py)
  if (fr === 1 && z > -0.05) continue
  if (fr === 2 || (z < 0 && co === 2) || (fr === 0 && co === 2)) occ[I(i, j, k)] = 1
}
function borrar(a, r = 2) {
  const b = new Float32Array(a.length)
  for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let s = 0, c = 0
      for (let t = -r; t <= r; t++) {
        const ii = i + t * di, jj = j + t * dj, kk = k + t * dk
        if (!dentroGrade(ii, jj, kk)) continue
        s += a[I(ii, jj, kk)]; c++
      }
      b[I(i, j, k)] = s / c
    }
    a.set(b)
  }
}
borrar(occ, 2)
const B = new Uint8Array(N); for (let i = 0; i < N; i++) B[i] = occ[i] > 0.5 ? 1 : 0

// distância (chanfro 3-4-5, em metros) até fora de um conjunto
function distancia(dentro) {
  const D = new Float32Array(N)
  for (let i = 0; i < N; i++) D[i] = dentro[i] ? 1e9 : 0
  const viz = []
  for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const n = Math.abs(di) + Math.abs(dj) + Math.abs(dk); if (!n) continue
    viz.push([di, dj, dk, [0, 3, 4, 5][n] / 3 * h])
  }
  const ida = viz.filter(([di, dj, dk]) => dk < 0 || (dk === 0 && (dj < 0 || (dj === 0 && di < 0))))
  const volta = viz.filter((v) => !ida.includes(v))
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = I(i, j, k); if (!D[a]) continue
    for (const [di, dj, dk, c] of ida) { const ii = i + di, jj = j + dj, kk = k + dk; const v = dentroGrade(ii, jj, kk) ? D[I(ii, jj, kk)] : 0; if (v + c < D[a]) D[a] = v + c }
  }
  for (let k = nz - 1; k >= 0; k--) for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const a = I(i, j, k); if (!D[a]) continue
    for (const [di, dj, dk, c] of volta) { const ii = i + di, jj = j + dj, kk = k + dk; const v = dentroGrade(ii, jj, kk) ? D[I(ii, jj, kk)] : 0; if (v + c < D[a]) D[a] = v + c }
  }
  return D
}
const DB = distancia(B) // profundidade dentro do casco

// o crânio (sem nariz e marcas: só a seção) para saber a espessura do cabelo
function noCranio(x, y, z) {
  const py = PY0 - y / S
  if (py < TOPO || py > BASE) return false
  const fx = x / S, sx = SX0 + z / S
  const W = LARGURA(py), M = MEIO(py)
  if (W <= 0) return false
  if (sx >= M) { const n = CHATO(py), p = PLANO(py) - M; return p > 0 && Math.pow(Math.abs(fx) / W, n) + Math.pow((sx - M) / p, n) <= 1 }
  const p = M - NUCA(py), n = F.CHATO_NUCA ? F.CHATO_NUCA(py) : 2; return p > 0 && Math.pow(Math.abs(fx) / W, n) + Math.pow((M - sx) / p, n) <= 1
}
const C = new Uint8Array(N)
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (noCranio(...posDe(i, j, k))) C[I(i, j, k)] = 1
const foraC = new Uint8Array(N); for (let i = 0; i < N; i++) foraC[i] = C[i] ? 0 : 1
const DC = distancia(foraC) // distância até o crânio (0 dentro)

// ---------------------------------------------------------------- 2. a casca escura por baixo
const AFUNDA = E('AFUNDA', 0.012), SOBRE_CRANIO = E('SOBRE_CRANIO', 0.004)
const casca = new Float32Array(N)
for (let i = 0; i < N; i++) if (B[i] && (DB[i] > AFUNDA || DC[i] < SOBRE_CRANIO)) casca[i] = 1
borrar(casca, 1)
const amostraDe = (campo) => (x, y, z) => {
  const fx = (x - lim[0]) / h, fy = (y - lim[1]) / h, fz = (z - lim[2]) / h
  const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(ny - 2, Math.floor(fy))), k = Math.max(0, Math.min(nz - 2, Math.floor(fz)))
  const u = fx - i, v = fy - j, w = fz - k
  const L = (a, b, t) => a + (b - a) * t
  const c = (ii, jj, kk) => campo[I(ii, jj, kk)]
  return L(L(L(c(i, j, k), c(i + 1, j, k), u), L(c(i, j + 1, k), c(i + 1, j + 1, k), u), v),
    L(L(c(i, j, k + 1), c(i + 1, j, k + 1), u), L(c(i, j + 1, k + 1), c(i + 1, j + 1, k + 1), u), v), w)
}
const amCasca = amostraDe(casca)
const HC = 0.007 // a casca não precisa de detalhe: grade mais grossa
const mc = malhaDoCampo((x, y, z) => (0.5 - amCasca(x, y, z)) * HC * 3, lim, HC)

// ---------------------------------------------------------------- 3. as mechas
// para levar as mechas à casca: o casco mais borrado (as quinas do casco de máscaras jogavam pontos de uma face para
// outra e faziam lascas espetadas)
const occS = occ.slice(); borrar(occS, 3)
const amOcc = amostraDe(occS)
const gradOcc = (p) => {
  const e = h
  const g = [amOcc(p[0] - e, p[1], p[2]) - amOcc(p[0] + e, p[1], p[2]), amOcc(p[0], p[1] - e, p[2]) - amOcc(p[0], p[1] + e, p[2]), amOcc(p[0], p[1], p[2] - e) - amOcc(p[0], p[1], p[2] + e)]
  const l = Math.hypot(...g) || 1
  return g.map((v) => v / l)
}
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const pesc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }
const soma = (a, b, s = 1) => a.map((v, i) => v + b[i] * s)
const girar = (v, eixo, ang) => { // Rodrigues
  const c = Math.cos(ang), s = Math.sin(ang), k = pesc(eixo, v), x = cruz(eixo, v)
  return v.map((vi, i) => vi * c + x[i] * s + eixo[i] * k * (1 - c))
}

// pontos da casca de fora (o contorno do casco), com espaçamento mínimo, fora do crânio e com cabelo de verdade por baixo
let ymax = -1
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (B[I(i, j, k)]) ymax = Math.max(ymax, posDe(i, j, k)[1])
const REDEMOINHO = [0, ymax, E('REDEMOINHO_Z', -0.02)]
const cand = []
for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
  const a = I(i, j, k)
  if (!B[a] || DB[a] > 1.5 * h) continue
  if (DC[a] < 0.0015) continue // a borda do casco que cai dentro da cabeça (o corte do rosto)
  cand.push(posDe(i, j, k))
}
for (let a = cand.length - 1; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); [cand[a], cand[b]] = [cand[b], cand[a]] }
const ESP = E('ESPACO', TRIPO ? 0.03 : 0.023) // o Tripo tem menos cachos, maiores e mais soltos
const raizes = []
for (const p of cand) if (!raizes.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < ESP)) raizes.push(p)
// do redemoinho para fora: as de cima primeiro, as de baixo por cima delas (telhas)
raizes.sort((a, b) => Math.hypot(...soma(a, REDEMOINHO, -1)) - Math.hypot(...soma(b, REDEMOINHO, -1)))

const pos = [], nor = [], uv = [], fita = [], idx = []
const marcar = new Uint8Array(N) // o que as mechas ocupam (para a trava do couro cabeludo)
const SEC = 4, PASSOS = Number(E('PASSOS', 20))
const GIRO = E('GIRO', 0.5) // o giro das rosetas em volta do redemoinho (rad)
const MISTURA = E('MISTURA', 0.65) // quanto a direção do Tripo pesa contra o fluxo do redemoinho
const LARG = E('LARG', 1), COMP = E('COMP', 1), ERGUE = E('ERGUE', 1), NIVEL = E('NIVEL', -0.003), ANTES = E('ANTES', 0.35)
// leva um ponto até a casca (occ = 0,5) e dá a normal ali
const naCasca = (p) => {
  let q = p.slice()
  for (let it = 0; it < 6; it++) {
    const g = gradOcc(q), e = h
    const gm = Math.hypot(amOcc(q[0] - e, q[1], q[2]) - amOcc(q[0] + e, q[1], q[2]), amOcc(q[0], q[1] - e, q[2]) - amOcc(q[0], q[1] + e, q[2]), amOcc(q[0], q[1], q[2] - e) - amOcc(q[0], q[1], q[2] + e)) / (2 * e)
    const dv = (amOcc(...q) - 0.5) / Math.max(gm, 5)
    q = soma(q, g, Math.max(-0.01, Math.min(0.01, dv)))
  }
  return { p: q, n: gradOcc(q) }
}
let nMechas = 0
for (const a of raizes) {
  const { p: a0, n } = naCasca(a)
  // espessura do cabelo ali: anda para dentro até o crânio
  let T = 0
  for (let t = 0; t < 0.06; t += h * 0.5) { const c = celDe(soma(a0, n, -t)); if (!dentroGrade(...c) || C[I(...c)]) break; T = t }
  if (T < 0.003) continue
  // direção: sai do redemoinho, na casca, com o giro da roseta; perto do redemoinho, qualquer uma
  let t0 = soma(a0, REDEMOINHO, -1)
  t0 = soma(t0, n, -pesc(t0, n))
  if (Math.hypot(...t0) < 1e-4) t0 = cruz(n, [1, 0, 0])
  t0 = norm(girar(norm(t0), n, GIRO + entre(-0.4, 0.4)))
  if (TRIPO) { // o eixo dos cachos do Tripo mais perto (até 2 cm), no sentido que concorda com o fluxo
    let mel = null, md = 0.02
    for (const l of HT.campo) { const dd = Math.hypot(l.p[0] - a0[0], l.p[1] - a0[1], l.p[2] - a0[2]); if (dd < md) { md = dd; mel = l } }
    if (mel) { let d = mel.d; if (pesc(d, t0) < 0) d = d.map((x) => -x); const m = soma(t0.map((x) => x * (1 - MISTURA)), d, MISTURA); const mt = soma(m, n, -pesc(m, n)); if (Math.hypot(...mt) > 1e-3) t0 = norm(mt) }
  }
  const b0 = norm(cruz(n, t0))
  // a mecha é um C (crescente) deitado na casca: corre ao longo do fluxo e vai virando (a espiral aperta no fim),
  // larga no meio e fina nas pontas; a ponta e a borda de fora se erguem da casca (o gancho que recorta a silhueta)
  const Lt = entre(0.06, 0.085) * COMP * Math.min(1, 0.55 + T / 0.03)
  const VIRA = entre(3.4, 5.0) * (rnd() < 0.8 ? 1 : -1)
  const wmax = entre(0.0135, 0.0185) * LARG * Math.min(1, 0.6 + T / 0.03)
  const ergue = entre(0.004, 0.011) * ERGUE * Math.min(1, T / 0.02)
  const inclina = entre(0.08, 0.3) * Math.sign(VIRA)
  const tb = 0.0018
  const sorteio = rnd()
  // linha do meio no plano da casca (x ao longo de t0, y ao longo de b0), depois levada para a casca
  const linha = []
  // a raiz fica um pouco antes do ponto sorteado (rio acima): assim o redemoinho também fica coberto
  let x = -ANTES * Lt, y = 0
  for (let s = 0; s <= PASSOS; s++) {
    const u = s / PASSOS
    linha.push(naCasca(soma(soma(a0, t0, x), b0, y)))
    const ang = VIRA * Math.pow(u, 1.5)
    x += Math.cos(ang) * Lt / PASSOS; y += Math.sin(ang) * Lt / PASSOS
  }
  const base = pos.length / 3, M = linha.length
  for (let s = 0; s < M; s++) {
    const u = s / (M - 1)
    const { p: c0, n: nn } = linha[s]
    const prox = linha[Math.min(M - 1, s + 1)].p, ant = linha[Math.max(0, s - 1)].p
    let Tt = soma(prox, ant, -1); Tt = norm(soma(Tt, nn, -pesc(Tt, nn)))
    let lado = norm(cruz(nn, Tt))
    // a borda de fora do C se ergue (a fita inclina) e a mecha sobe ao longo do caminho
    const beta = inclina * u
    lado = norm(soma(lado.map((v) => v * Math.cos(beta)), nn, Math.sin(beta) * Math.sign(VIRA) * -1))
    const cima = norm(cruz(lado, Tt))
    const alt = NIVEL + ergue * Math.sin(Math.PI * Math.min(1, u * 0.8)) * Math.min(1, 1.6 * u)
    const c = soma(c0, nn, alt)
    const w = wmax * (0.12 + 0.88 * Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * u)), 0.7)) * (0.45 + 0.55 * Math.min(1, u / 0.15))
    // a fita não pode ser mais larga que o raio da curva (senão a borda de dentro se cruza e vira um leque)
    const raio = Lt / (1.5 * Math.abs(VIRA) * Math.sqrt(Math.max(u, 1e-3)))
    const wc = Math.min(w, 0.75 * raio)
    const e = tb * (1 - 0.4 * u)
    for (let q = 0; q < SEC; q++) {
      const ang = q / SEC * Math.PI * 2
      const ca = Math.cos(ang), sa = Math.sin(ang)
      const v = soma(soma(c, lado, ca * wc), cima, sa * e)
      pos.push(...v); uv.push(u, ca * Math.sign(VIRA)); fita.push(sorteio, 0) // através: + = o lado de dentro do C
    }
    for (let q = -1; q <= 1.001; q += 0.2) { const cc = celDe(soma(c, lado, q * wc)); if (dentroGrade(...cc)) marcar[I(...cc)] = 1 }
  }
  for (let s = 0; s < M - 1; s++) for (let q = 0; q < SEC; q++) {
    const a0_ = base + s * SEC + q, a1 = base + s * SEC + (q + 1) % SEC, b0_ = a0_ + SEC, b1 = a1 + SEC
    idx.push(a0_, b0_, a1, a1, b0_, b1)
  }
  for (const [s, inv] of [[0, true], [M - 1, false]]) for (let q = 1; q < SEC - 1; q++) {
    const r0 = base + s * SEC
    if (inv) idx.push(r0, r0 + q + 1, r0 + q); else idx.push(r0, r0 + q, r0 + q + 1)
  }
  nMechas++
}
// as normais das fitas (média das faces)
{
  const nv = pos.length / 3, nn = new Float32Array(nv * 3)
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]]
    const pa = pos.slice(3 * a, 3 * a + 3), pb = pos.slice(3 * b, 3 * b + 3), pc = pos.slice(3 * c, 3 * c + 3)
    const f = cruz(soma(pb, pa, -1), soma(pc, pa, -1))
    for (const v of [a, b, c]) for (let i = 0; i < 3; i++) nn[3 * v + i] += f[i]
  }
  for (let v = 0; v < nv; v++) { const l = Math.hypot(nn[3 * v], nn[3 * v + 1], nn[3 * v + 2]) || 1; nor.push(nn[3 * v] / l, nn[3 * v + 1] / l, nn[3 * v + 2] / l) }
}
// junta a casca escura (tipo 1)
{
  const base = pos.length / 3
  pos.push(...mc.posicoes); nor.push(...mc.normais)
  for (let i = 0; i < mc.posicoes.length / 3; i++) { uv.push(0, 0); fita.push(0, 1) }
  for (const i of mc.indices) idx.push(i + base)
}

// ---------------------------------------------------------------- trava do couro cabeludo
// 32 x 16 manchas do crânio acima da linha do cabelo, ponderadas pela área; coberta se há cabelo (casca ou fita) FORA do
// crânio ao longo da normal (até 0,22 da altura do crânio). Acima de 5%: reprova.
const ocupa = (p) => { const c = celDe(p); if (!dentroGrade(...c)) return 0; const a = I(...c); return casca[a] > 0.5 || marcar[a] ? 1 : 0 }
const linhaCabelo = (th) => { const a = Math.abs(th) / Math.PI; return a < 0.2 ? 200 + 150 * a : a < 0.5 ? 230 + 250 * (a - 0.2) : 305 + 250 * (a - 0.5) }
let total = 0, exposto = 0
const altCranio = (BASE - TOPO) * S
for (let jv = 0; jv < 16; jv++) for (let iu = 0; iu < 32; iu++) {
  const pyFim = TRIPO ? TOPO + 0.6 * (BASE - TOPO) : 360
  const u = (iu + 0.5) / 32, py = TOPO + (jv + 0.5) / 16 * (pyFim - TOPO), v = (py - TOPO) / (BASE - TOPO)
  let th = u * 2 * Math.PI; if (th > Math.PI) th -= 2 * Math.PI
  if (!TRIPO && py > linhaCabelo(th) - 4) continue
  const p = pontoCabeca(u, v), du = 1 / 64, dv = 0.004
  if (TRIPO && !temCabelo(...p)) continue // no Tripo vale onde ele tem cabelo
  const pu = pontoCabeca(u + du, v), pv = pontoCabeca(u, v + dv)
  const a1 = pu.map((x, i) => x - p[i]), a2 = pv.map((x, i) => x - p[i])
  let n = cruz(a1, a2)
  const area = Math.hypot(...n); n = n.map((x) => x / (area || 1))
  if (n[0] * p[0] + n[1] * (p[1] - 0.1) + n[2] * p[2] < 0) n = n.map((x) => -x)
  total += area
  let coberto = false
  for (let t = 0.002; t <= 0.22 * altCranio; t += h * 0.5) if (ocupa(p.map((x, i) => x + n[i] * t))) { coberto = true; break }
  if (!coberto) exposto += area
}
const fracExposta = exposto / total
console.log('couro cabeludo exposto', (100 * fracExposta).toFixed(1) + '%', fracExposta > 0.05 ? 'REPROVADO' : 'ok')

const r4 = (a) => Array.from(a, (v) => Math.round(v * 1e5) / 1e5)
const r3 = (a) => Array.from(a, (v) => Math.round(v * 1e3) / 1e3)
writeFileSync(new URL(TRIPO ? 'cabelo-tripo.json' : 'cabelo.json', dir), JSON.stringify({ mechas: nMechas, couroExposto: Math.round(fracExposta * 1000) / 1000, posicoes: r4(pos), normais: r3(nor), uv: r3(uv), fita: r3(fita), indices: idx }))
console.log('mechas', nMechas, 'triângulos', idx.length / 3, '(casca', mc.indices.length / 3 + ')')
