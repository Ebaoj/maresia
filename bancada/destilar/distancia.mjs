// Distância de pontos a uma malha de triângulos (exata, ponto-triângulo), com uma grade uniforme para acelerar.
// Tudo em metros. 02/12/2026.
export function gradeTriangulos(pos, tris, cel = 0.004) {
  // pos: Float32Array/array xyz; tris: array de [a, b, c] ou Uint32Array plano
  const plano = Array.isArray(tris[0]) ? tris.flat() : tris
  const nt = plano.length / 3
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < plano.length; i++) for (let c = 0; c < 3; c++) { const v = pos[plano[i] * 3 + c]; if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v }
  mn = mn.map((v) => v - cel); mx = mx.map((v) => v + cel)
  const n = mx.map((v, c) => Math.max(1, Math.ceil((v - mn[c]) / cel)))
  const cels = new Map()
  const T = new Float64Array(nt * 9)
  for (let t = 0; t < nt; t++) {
    let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) {
      const v = pos[plano[t * 3 + k] * 3 + c]; T[t * 9 + k * 3 + c] = v
      if (v < a[c]) a[c] = v; if (v > b[c]) b[c] = v
    }
    const i0 = a.map((v, c) => Math.floor((v - mn[c]) / cel)), i1 = b.map((v, c) => Math.floor((v - mn[c]) / cel))
    for (let i = i0[0]; i <= i1[0]; i++) for (let j = i0[1]; j <= i1[1]; j++) for (let k = i0[2]; k <= i1[2]; k++) {
      const key = (k * n[1] + j) * n[0] + i
      let l = cels.get(key); if (!l) cels.set(key, (l = [])); l.push(t)
    }
  }
  return { mn, n, cel, cels, T, nt }
}

// ponto mais próximo num triângulo (Ericson, Real-Time Collision Detection), devolve a distância ao quadrado
function dist2Tri(T, o, px, py, pz) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8]
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az
  const apx = px - ax, apy = py - ay, apz = pz - az
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz
  let qx, qy, qz
  if (d1 <= 0 && d2 <= 0) { qx = ax; qy = ay; qz = az } else {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz
    if (d3 >= 0 && d4 <= d3) { qx = bx; qy = by; qz = bz } else {
      const vc = d1 * d4 - d3 * d2
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); qx = ax + v * abx; qy = ay + v * aby; qz = az + v * abz } else {
        const cpx = px - cx, cpy = py - cy, cpz = pz - cz
        const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz
        if (d6 >= 0 && d5 <= d6) { qx = cx; qy = cy; qz = cz } else {
          const vb = d5 * d2 - d1 * d6
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); qx = ax + w * acx; qy = ay + w * acy; qz = az + w * acz } else {
            const va = d3 * d6 - d5 * d4
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); qx = bx + w * (cx - bx); qy = by + w * (cy - by); qz = bz + w * (cz - bz) } else {
              const den = 1 / (va + vb + vc), v = vb * den, w = vc * den
              qx = ax + abx * v + acx * w; qy = ay + aby * v + acy * w; qz = az + abz * v + acz * w
            }
          }
        }
      }
    }
  }
  const dx = px - qx, dy = py - qy, dz = pz - qz
  return dx * dx + dy * dy + dz * dz
}

// distância de cada ponto (xyz plano) até a malha; maxD limita a busca (acima disso devolve maxD)
export function distancias(G, pts, maxD = 0.05) {
  const { mn, n, cel, cels, T } = G
  const out = new Float32Array(pts.length / 3)
  const vistos = new Int32Array(G.nt).fill(-1)
  for (let p = 0; p < pts.length / 3; p++) {
    const x = pts[p * 3], y = pts[p * 3 + 1], z = pts[p * 3 + 2]
    const ci = Math.floor((x - mn[0]) / cel), cj = Math.floor((y - mn[1]) / cel), ck = Math.floor((z - mn[2]) / cel)
    let best = maxD * maxD
    for (let r = 0; r * cel < maxD + cel; r++) {
      // anel r (casca do cubo)
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (let k = ck - r; k <= ck + r; k++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj), Math.abs(k - ck)) !== r) continue
        if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) continue
        const l = cels.get((k * n[1] + j) * n[0] + i); if (!l) continue
        for (const t of l) { if (vistos[t] === p) continue; vistos[t] = p; const d = dist2Tri(T, t * 9, x, y, z); if (d < best) best = d }
      }
      // tudo o que está além do anel r está a pelo menos r·cel
      if (best <= (r * cel) * (r * cel)) break
    }
    out[p] = Math.sqrt(best)
  }
  return out
}

// pontos espalhados por área numa malha (pos plano, tris plano), com densidade em pontos por cm²
export function amostrarMalha(pos, tris, porCm2 = 10, semente = 7, filtro = null) {
  let s = semente >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const out = [], qual = []
  for (let t = 0; t < tris.length / 3; t++) {
    if (filtro && !filtro(t)) continue
    const a = tris[t * 3] * 3, b = tris[t * 3 + 1] * 3, c = tris[t * 3 + 2] * 3
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]]
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const m = Math.hypot(...cr) / 2 * 1e4 * porCm2
    const q = Math.floor(m) + (rnd() < m - Math.floor(m) ? 1 : 0)
    for (let j = 0; j < q; j++) {
      let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2 }
      out.push(pos[a] + r1 * e1[0] + r2 * e2[0], pos[a + 1] + r1 * e1[1] + r2 * e2[1], pos[a + 2] + r1 * e1[2] + r2 * e2[2]); qual.push(t)
    }
  }
  return { p: Float32Array.from(out), t: Int32Array.from(qual) }
}
