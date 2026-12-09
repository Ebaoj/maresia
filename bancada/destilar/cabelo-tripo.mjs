// Destila o cabelo do Tripo em dois dados pequenos (02/12/2026): o VOLUME (casco) e a DIREÇÃO das mechas.
// Não copia cacho a cacho: o cabelo do Tripo é uma camada de malha por cima do couro cabeludo (as duas camadas viradas
// para fora, sem fechar um sólido), então o volume é medido em raios a partir do centro da cabeça:
//   para cada direção (azimute x elevação, células de 4°), r_cabelo = o raio mais longe de um ponto de cabelo,
//   r_pele = o raio mais longe da pele de fora. Há cabelo na direção se r_cabelo > r_pele + 9 mm (abaixo disso são
//   cachos soltos caindo na testa, que não fazem volume); o casco é r_cabelo
//   (mediana de 3x3 células, para tirar as pontas soltas, e um borrão leve).
// A direção: em cada ponto da superfície do cabelo, o eixo do tubo (o cacho é um tubo curvo): o autovetor de menor
// autovalor da covariância das normais num raio de 9 mm (ao longo do tubo a normal quase não muda). É uma linha sem
// sentido; o gerador escolhe o sentido que desce a partir do redemoinho. Média numa grade de 1,5 cm sobre o casco.
// node bancada/destilar/cabelo-tripo.mjs  ->  bancada/ref/destilar-cabelo-tripo.json
import { writeFileSync } from 'node:fs'
import { prepararAlvo } from './alvo.mjs'
import { amostrar } from './tripo-cabeca.mjs'

export const CENTRO = [0, 0.125, 0]
const PASSO = 4 // graus
const LIMIAR = Number(process.env.LIMIAR ?? 0.009) // m
const NA = 360 / PASSO, NE = 180 / PASSO
const cel = (p) => {
  const d = [p[0] - CENTRO[0], p[1] - CENTRO[1], p[2] - CENTRO[2]], r = Math.hypot(...d)
  const az = (Math.atan2(d[0], d[2]) * 180 / Math.PI + 360) % 360, el = Math.asin(d[1] / r) * 180 / Math.PI + 90
  return [Math.min(NA - 1, Math.floor(az / PASSO)), Math.min(NE - 1, Math.floor(el / PASSO)), r]
}

// autovetor de menor autovalor de uma matriz 3x3 simétrica (iteração inversa com deslocamento 0, por potência no inverso)
function menorAutovetor(C) {
  const [a, b, c, d, e, f] = [C[0], C[1], C[2], C[4], C[5], C[8]] // [a b c; b d e; c e f]
  const det = a * (d * f - e * e) - b * (b * f - c * e) + c * (b * e - c * d)
  const tr = a + d + f
  const inv = [d * f - e * e, c * e - b * f, b * e - c * d, c * e - b * f, a * f - c * c, b * c - a * e, b * e - c * d, b * c - a * e, a * d - b * b]
  if (Math.abs(det) < 1e-9 * tr * tr * tr) { // quase singular: o vetor do núcleo é o produto vetorial de duas linhas
    const r1 = [a, b, c], r2 = [b, d, e]
    const v = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]]
    const l = Math.hypot(...v); if (l > 1e-12) return v.map((x) => x / l)
  }
  let v = [0.577, 0.577, 0.577]
  for (let it = 0; it < 30; it++) {
    const w = [inv[0] * v[0] + inv[1] * v[1] + inv[2] * v[2], inv[3] * v[0] + inv[4] * v[1] + inv[5] * v[2], inv[6] * v[0] + inv[7] * v[1] + inv[8] * v[2]]
    const l = Math.hypot(...w) || 1; v = w.map((x) => x / l)
  }
  return v
}

export function destilarCabelo() {
  const A = prepararAlvo()
  const am = amostrar(A.cab, 1, 30, 11)
  const rC = new Float32Array(NA * NE), rP = new Float32Array(NA * NE)
  for (let i = 0; i < am.p.length / 3; i++) { const [a, e, r] = cel([am.p[i * 3], am.p[i * 3 + 1], am.p[i * 3 + 2]]); const k = e * NA + a; if (r > rC[k]) rC[k] = r }
  for (let i = 0; i < A.pts.length / 3; i++) { const [a, e, r] = cel([A.pts[i * 3], A.pts[i * 3 + 1], A.pts[i * 3 + 2]]); const k = e * NA + a; if (r > rP[k]) rP[k] = r }
  // mediana 3x3 (o azimute dá a volta)
  const med = (src) => { const o = new Float32Array(src.length); for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) {
    const v = []; for (let de = -1; de <= 1; de++) for (let da = -1; da <= 1; da++) { const ee = e + de; if (ee < 0 || ee >= NE) continue; v.push(src[ee * NA + ((a + da + NA) % NA)]) }
    v.sort((x, y) => x - y); o[e * NA + a] = v[Math.floor(v.length / 2)] } return o }
  const casco = med(rC), pele = med(rP)
  const tem = new Uint8Array(NA * NE)
  for (let k = 0; k < tem.length; k++) tem[k] = casco[k] > pele[k] + LIMIAR ? 1 : 0
  // direção: covariância das normais dos pontos de cabelo (grade de 9 mm para achar vizinhos)
  const P = am.p, N = am.n, n = P.length / 3, G = new Map(), g = 0.009
  const chave = (i, j, k) => i + ',' + j + ',' + k
  for (let i = 0; i < n; i++) { const c = chave(Math.floor(P[i * 3] / g), Math.floor(P[i * 3 + 1] / g), Math.floor(P[i * 3 + 2] / g)); if (!G.has(c)) G.set(c, []); G.get(c).push(i) }
  const campo = new Map(), passoC = 0.015
  for (let i = 0; i < n; i += 3) {
    const ci = Math.floor(P[i * 3] / g), cj = Math.floor(P[i * 3 + 1] / g), ck = Math.floor(P[i * 3 + 2] / g)
    const C = new Float64Array(9); let m = 0
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of G.get(chave(ci + a, cj + b, ck + c)) ?? []) {
      const d = Math.hypot(P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]); if (d > g) continue
      for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) C[u * 3 + v] += N[j * 3 + u] * N[j * 3 + v]; m++
    }
    if (m < 8) continue
    const v = menorAutovetor(C)
    // só os pontos de fora (perto do casco) contam
    const [a, e, r] = cel([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); if (r < casco[e * NA + a] - 0.012) continue
    const k = chave(Math.floor(P[i * 3] / passoC), Math.floor(P[i * 3 + 1] / passoC), Math.floor(P[i * 3 + 2] / passoC))
    if (!campo.has(k)) campo.set(k, { p: [0, 0, 0], T: new Float64Array(9), n: 0 })
    const o = campo.get(k); o.n++; for (let u = 0; u < 3; u++) o.p[u] += P[i * 3 + u]
    for (let u = 0; u < 3; u++) for (let w = 0; w < 3; w++) o.T[u * 3 + w] += v[u] * v[w] // tensor: média de linhas sem sentido
  }
  const linhas = []
  for (const o of campo.values()) {
    if (o.n < 3) continue
    // a direção média é o autovetor de MAIOR autovalor do tensor: o de menor de (I·tr - T)
    const tr = o.T[0] + o.T[4] + o.T[8], M = Array.from(o.T, (x, i) => (i % 4 === 0 ? tr : 0) - x)
    const d = menorAutovetor(M)
    // coerência: quanto as linhas concordam (1 = todas iguais)
    const coer = (d[0] * (o.T[0] * d[0] + o.T[1] * d[1] + o.T[2] * d[2]) + d[1] * (o.T[3] * d[0] + o.T[4] * d[1] + o.T[5] * d[2]) + d[2] * (o.T[6] * d[0] + o.T[7] * d[1] + o.T[8] * d[2])) / o.n
    linhas.push({ p: o.p.map((x) => Math.round(x / o.n * 1e4) / 1e4), d: d.map((x) => Math.round(x * 1e3) / 1e3), c: Math.round(coer * 100) / 100 })
  }
  return { nota: 'cabelo destilado do Tripo (cabelo-tripo.mjs): casco e pele em raios (m) a partir do centro, por célula de azimute (0 = frente, +x) x elevação (0 = embaixo); campo = eixo médio dos cachos (linha sem sentido) e a coerência', centro: CENTRO, passo: PASSO, na: NA, ne: NE, casco: Array.from(casco, (x) => Math.round(x * 1e4) / 1e4), pele: Array.from(pele, (x) => Math.round(x * 1e4) / 1e4), tem: Array.from(tem), campo: linhas }
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const H = destilarCabelo()
  writeFileSync(new URL('../ref/destilar-cabelo-tripo.json', import.meta.url), JSON.stringify(H))
  console.log('células com cabelo', H.tem.reduce((s, v) => s + v, 0), 'de', H.tem.length, '; linhas do campo', H.campo.length, '; coerência média', (H.campo.reduce((s, l) => s + l.c, 0) / H.campo.length).toFixed(2))
}
