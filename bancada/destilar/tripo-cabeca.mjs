// Extrai a cabeça do Tripo (do pescoço para cima) no referencial das nossas tabelas, em metros, e separa a pele do
// cabelo pela cor da textura (02/12/2026).
// Como separa: para cada triângulo, a cor da textura de cor base no uv do centro (e nos 3 vértices, pela mediana).
// O cabelo do Tripo é castanho-escuro (luminância < 0,30 e pouco saturado em relação à pele); a pele é laranja
// (r > g > b, luminância > 0,30). Os brancos dos olhos e os lábios contam como pele (são da superfície do rosto).
// Depois uma limpeza por vizinhança: triângulo isolado de uma classe no meio da outra muda de classe (sombras
// pintadas na pele, como a narina e a linha dos cílios, viravam "cabelo").
// Referencial: altura total 1,36 m; x = 0 no plano de simetria; y = 0 no ponto mais baixo do queixo (o mais baixo da
// pele perto do meio que ainda está a menos de 6 cm atrás da ponta do nariz: o pescoço fica mais atrás); z = 0 no meio
// da cabeça na altura dos olhos (entre a testa e a nuca). O rosto olha para +z (conferido pela ponta do nariz).
import { readFileSync, existsSync } from 'node:fs'
import { lerGLB } from './glb-ler.mjs'

export const ALTURA = 1.36

export function corTextura(arqRgb, larg, alt) {
  const T = readFileSync(arqRgb)
  return (u, v) => {
    const x = Math.min(larg - 1, Math.max(0, Math.round(u * (larg - 1)))), y = Math.min(alt - 1, Math.max(0, Math.round(v * (alt - 1))))
    const o = (y * larg + x) * 3
    return [T[o] / 255, T[o + 1] / 255, T[o + 2] / 255]
  }
}
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

export function cabecaTripo({ glb, rgb, larg = 4096, alt = 4096, pescoco = 0.745 }) {
  const g = lerGLB(glb)
  const k = ALTURA / g.json.accessors[g.json.meshes[0].primitives[0].attributes.POSITION].max[1]
  const P = g.pos, I = g.idx, UV = g.uv
  const cor = existsSync(rgb) ? corTextura(rgb, larg, alt) : null
  // triângulos da cabeça (todos os vértices acima do pescoço)
  const tris = []
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2]
    if (P[a * 3 + 1] < pescoco || P[b * 3 + 1] < pescoco || P[c * 3 + 1] < pescoco) continue
    tris.push([a, b, c])
  }
  // simetria: x médio dos vértices do rosto; queixo: o y mais baixo da pele com z > 0 acima do pescoço + 3 cm
  const V = (i) => [P[i * 3] * k, P[i * 3 + 1] * k, P[i * 3 + 2] * k]
  const cls = new Uint8Array(tris.length) // 0 pele, 1 cabelo
  const cores = []
  for (const [n, tr] of tris.entries()) {
    let c = [0.6, 0.35, 0.2]
    if (cor) {
      const amostras = [[(UV[tr[0] * 2] + UV[tr[1] * 2] + UV[tr[2] * 2]) / 3, (UV[tr[0] * 2 + 1] + UV[tr[1] * 2 + 1] + UV[tr[2] * 2 + 1]) / 3], ...tr.map((i) => [UV[i * 2], UV[i * 2 + 1]])]
      const cs = amostras.map(([u, v]) => cor(u, v)).sort((p, q) => lum(p) - lum(q))
      c = cs[2]
    }
    cores.push(c)
    const L = lum(c), sat = (Math.max(...c) - Math.min(...c)) / (Math.max(...c) + 1e-6)
    cls[n] = L < 0.3 && !(sat > 0.72 && c[0] > 0.45) ? 1 : 0
  }
  // vizinhança por vértice: maioria dos triângulos vizinhos (2 passadas)
  const porVert = new Map()
  for (const [n, tr] of tris.entries()) for (const i of tr) { if (!porVert.has(i)) porVert.set(i, []); porVert.get(i).push(n) }
  for (let passada = 0; passada < 2; passada++) {
    const novo = Uint8Array.from(cls)
    for (const [n, tr] of tris.entries()) {
      let s = 0, m = 0
      for (const i of tr) for (const o of porVert.get(i)) if (o !== n) { s += cls[o]; m++ }
      if (m && cls[n] === 1 && s / m < 0.25) novo[n] = 0
      if (m && cls[n] === 0 && s / m > 0.75) novo[n] = 1
    }
    cls.set(novo)
  }
  // referencial
  let x0 = 0, nx = 0, yq = 9, zMax = -9, iNariz = -1
  for (const [n, tr] of tris.entries()) if (!cls[n]) for (const i of tr) {
    const [x, y, z] = V(i)
    if (z > 0 && y > pescoco * k + 0.03) { if (y < yq) yq = y }
    if (z > zMax) { zMax = z; iNariz = i }
  }
  // o queixo: o mais baixo dos pontos de pele perto do meio, na frente (z > metade do caminho até o nariz)
  yq = 9
  for (const [n, tr] of tris.entries()) if (!cls[n]) for (const i of tr) {
    const [x, y, z] = V(i)
    if (Math.abs(x) < 0.01 && z > zMax - 0.06 && y > pescoco * k + 0.005 && y < yq) yq = y
    if (z > zMax - 0.06 && y > pescoco * k + 0.04) { x0 += x; nx++ }
  }
  x0 /= nx
  const yNariz = V(iNariz)[1]
  // z: o meio entre a frente e o fundo da cabeça na altura do nariz + 3 cm (os olhos)
  let zf = -9, zt = 9
  for (const tr of tris) for (const i of tr) { const [x, y, z] = V(i); if (Math.abs(y - yNariz - 0.03) < 0.005 && Math.abs(x - x0) < 0.01) { zf = Math.max(zf, z); zt = Math.min(zt, z) } }
  const z0 = (zf + zt) / 2
  const pos = new Float32Array(P.length)
  for (let i = 0; i < P.length / 3; i++) { pos[i * 3] = P[i * 3] * k - x0; pos[i * 3 + 1] = P[i * 3 + 1] * k - yq; pos[i * 3 + 2] = P[i * 3 + 2] * k - z0 }
  return { pos, tris, cls, cores, desvio: [x0, yq, z0], escala: k, nariz: [V(iNariz)[0] - x0, yNariz - yq, zMax - z0], uv: UV, glb: g }
}

// pontos espalhados sobre os triângulos de uma classe, por área (densidade em pontos por cm²)
export function amostrar(cab, classe, porCm2 = 40, semente = 1) {
  let s = semente >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const out = [], nor = []
  const P = cab.pos
  for (const [n, tr] of cab.tris.entries()) {
    if (classe !== null && cab.cls[n] !== classe) continue
    const a = tr.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])
    const e1 = [a[1][0] - a[0][0], a[1][1] - a[0][1], a[1][2] - a[0][2]], e2 = [a[2][0] - a[0][0], a[2][1] - a[0][1], a[2][2] - a[0][2]]
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const ar = Math.hypot(...cr) / 2
    let m = ar * 1e4 * porCm2
    const q = Math.floor(m) + (rnd() < m - Math.floor(m) ? 1 : 0)
    const L = Math.hypot(...cr) || 1
    for (let j = 0; j < q; j++) {
      let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2 }
      out.push(a[0][0] + r1 * e1[0] + r2 * e2[0], a[0][1] + r1 * e1[1] + r2 * e2[1], a[0][2] + r1 * e1[2] + r2 * e2[2])
      nor.push(cr[0] / L, cr[1] / L, cr[2] / L)
    }
  }
  return { p: Float32Array.from(out), n: Float32Array.from(nor) }
}
