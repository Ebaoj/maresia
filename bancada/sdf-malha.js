// Da receita (volumes que se fundem) para uma malha comum com esqueleto (01/12/2026, prova de conceito).
// 1. A distância até a superfície é a fusão suave de todos os volumes (smin polinomial, k por volume).
// 2. A malha sai da grade pelo "surface nets": um vértice por célula cortada, puxado até a superfície pelo gradiente.
// 3. Cada vértice ganha grupo (cor) e pesos de osso pela distância a cada volume: o osso dos volumes mais
//    próximos manda mais. Nenhum peso é pintado à mão.

const sat = (x) => Math.max(0, Math.min(1, x))
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z)

function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b)
  const h = sat(0.5 + 0.5 * (b - a) / k)
  return b + (a - b) * h - k * h * (1 - h)
}

// ruído de valor 3D (para os cachos)
function hash(i, j, k) {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177 | 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const fx = x - i, fy = y - j, fz = z - k
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz)
  const l = (a, b, t) => a + (b - a) * t
  return l(
    l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v),
    w)
}

function dElipsoide(x, y, z, c, r) {
  const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2]
  const k0 = len3(px, py, pz)
  const k1 = len3(px / r[0], py / r[1], pz / r[2])
  return k1 > 0 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2])
}

function dCone(x, y, z, a, b, ra, rb) {
  // cápsula de raio variável (aproximação: projeção no segmento e raio interpolado)
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]
  const px = x - a[0], py = y - a[1], pz = z - a[2]
  const t = sat((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))
  return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t)
}

function dAnel(x, y, z, c, R, r) {
  const px = x - c[0], py = y - c[1], pz = z - c[2]
  const q = Math.sqrt(px * px + pz * pz) - R
  return Math.sqrt(q * q + py * py) - r
}

function dCabelo(x, y, z, v) {
  let d = dElipsoide(x, y, z, v.c, v.r)
  if (d > 0.05) return d
  // cachos: bolinhas de ~1,5 cm, mais fortes no alto e atrás
  // cachos: tufos grandes (~2,5 cm) e cachinhos por cima; a silhueta fica irregular
  const f = 42
  const n = ruido(x * f, y * f, z * f) * 0.6 + ruido(x * f * 2.3 + 7, y * f * 2.3, z * f * 2.3) * 0.3 + ruido(x * f * 5 + 3, y * f * 5, z * f * 5) * 0.1
  d -= v.cachos * (n - 0.3)
  // linha do cabelo: na testa em y ~1,265 (irregular), descendo para a nuca atrás e por cima das orelhas
  const atras = sat((0.035 - (z - v.c[2])) / 0.11)
  const sc = v.r[1] / 0.116 // a escala da cabeça
  const linha = v.c[1] + 0.003 * sc - (0.12 * atras + 0.014 * sat(Math.abs(x) / 0.07)) * sc + 0.012 * (ruido(x * 90, z * 90, 3.3) - 0.5)
  const corte = linha - y
  return Math.max(d, corte)
}

export function distanciaVolume(v, x, y, z) {
  let d
  switch (v.f) {
    case 'esfera': d = len3(x - v.c[0], y - v.c[1], z - v.c[2]) - v.r; break
    case 'elipsoide': d = dElipsoide(x, y, z, v.c, v.r); break
    case 'cone': d = dCone(x, y, z, v.a, v.b, v.ra, v.rb); break
    case 'anel': d = dAnel(x, y, z, v.c, v.R, v.r); break
    case 'cabelo': d = dCabelo(x, y, z, v); break
    default: d = 1
  }
  if (v.chao) d = Math.max(d, -y) // sola reta no chão
  return d
}

// caixa de cada volume (para pular os longe do ponto)
function caixa(v) {
  const m = 0.03 + (v.k || 0)
  if (v.f === 'cone') {
    const r = Math.max(v.ra, v.rb) + m
    return [Math.min(v.a[0], v.b[0]) - r, Math.min(v.a[1], v.b[1]) - r, Math.min(v.a[2], v.b[2]) - r,
      Math.max(v.a[0], v.b[0]) + r, Math.max(v.a[1], v.b[1]) + r, Math.max(v.a[2], v.b[2]) + r]
  }
  const r = v.f === 'esfera' ? [v.r, v.r, v.r] : v.f === 'anel' ? [v.R + v.r, v.r, v.R + v.r] : v.r
  const e = v.f === 'cabelo' ? 0.02 : 0
  return [v.c[0] - r[0] - m - e, v.c[1] - r[1] - m - e, v.c[2] - r[2] - m - e, v.c[0] + r[0] + m + e, v.c[1] + r[1] + m + e, v.c[2] + r[2] + m + e]
}

// A fusão segue o esqueleto: os volumes de um osso se fundem entre si (k de cada volume); cada osso se funde com
// o pai (k da junta = o maior k dos volumes do filho, até 4 cm); ossos que não são vizinhos só se somam (min duro).
// Assim a mão parada perto da coxa não gruda nela (antes a fusão da coxa pegava tudo a menos de 3,5 cm).
export function criarCampo(volumes, ossos) {
  const caixas = volumes.map(caixa)
  const LONGE = 0.08
  const nomeIdx = new Map(ossos.map((o, i) => [o[0], i]))
  const pai = ossos.map((o) => (o[1] ? nomeIdx.get(o[1]) : -1))
  const doOsso = ossos.map(() => [])
  volumes.forEach((v, i) => doOsso[nomeIdx.get(v.osso)].push(i))
  const kJunta = doOsso.map((l) => Math.min(0.04, Math.max(0, ...l.map((i) => volumes[i].k || 0))))
  // ordem das folhas para a raiz (filho antes do pai)
  const prof = ossos.map((_, i) => { let d = 0, p = pai[i]; while (p >= 0) { d++; p = pai[p] } return d })
  const ordem = ossos.map((_, i) => i).sort((a, b) => prof[b] - prof[a])
  const proprio = new Float64Array(ossos.length) // só os volumes do osso
  const S = new Float64Array(ossos.length) // o osso com toda a árvore abaixo dele
  const raizIdx = pai.indexOf(-1)
  return function campo(x, y, z) {
    for (let b = 0; b < ossos.length; b++) {
      let d = 1e9
      for (const i of doOsso[b]) {
        const c = caixas[i]
        if (x < c[0] || y < c[1] || z < c[2] || x > c[3] || y > c[4] || z > c[5]) { if (d > LONGE) d = LONGE; continue }
        d = smin(d, distanciaVolume(volumes[i], x, y, z), volumes[i].k || 0)
      }
      proprio[b] = d
      S[b] = d
    }
    // cada filho se funde só com os volumes do pai; ramos diferentes só se somam (mão e coxa não grudam)
    for (const b of ordem) {
      const p = pai[b]
      if (p >= 0) S[p] = Math.min(S[p], smin(proprio[p], S[b], kJunta[b]))
    }
    return S[raizIdx]
  }
}

// surface nets numa grade de passo h
export function malhaDoCampo(campo, limites, h) {
  const [x0, y0, z0, x1, y1, z1] = limites
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1
  const val = new Float32Array(nx * ny * nz)
  const id = (i, j, k) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = campo(x0 + i * h, y0 + j * h, z0 + k * h)

  const celula = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1)
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k)
  const pos = []
  const arestas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const cantos = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const g = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let dentro = 0
    for (let c = 0; c < 8; c++) { g[c] = val[id(i + cantos[c][0], j + cantos[c][1], k + cantos[c][2])]; if (g[c] < 0) dentro++ }
    if (dentro === 0 || dentro === 8) continue
    let sx = 0, sy = 0, sz = 0, n = 0
    for (const [a, b] of arestas) {
      if ((g[a] < 0) === (g[b] < 0)) continue
      const t = g[a] / (g[a] - g[b])
      sx += cantos[a][0] + (cantos[b][0] - cantos[a][0]) * t
      sy += cantos[a][1] + (cantos[b][1] - cantos[a][1]) * t
      sz += cantos[a][2] + (cantos[b][2] - cantos[a][2]) * t
      n++
    }
    celula[cid(i, j, k)] = pos.length / 3
    pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h)
  }

  // puxar cada vértice até a superfície e tirar a normal do gradiente
  const e = h * 0.25
  const nrm = new Float32Array(pos.length)
  for (let v = 0; v < pos.length; v += 3) {
    let x = pos[v], y = pos[v + 1], z = pos[v + 2]
    for (let it = 0; it < 2; it++) {
      const d = campo(x, y, z)
      const gx = campo(x + e, y, z) - campo(x - e, y, z)
      const gy = campo(x, y + e, z) - campo(x, y - e, z)
      const gz = campo(x, y, z + e) - campo(x, y, z - e)
      const l = len3(gx, gy, gz) || 1
      const passo = Math.max(-h * 0.5, Math.min(h * 0.5, d))
      x -= gx / l * passo; y -= gy / l * passo; z -= gz / l * passo
      if (it === 1) { nrm[v] = gx / l; nrm[v + 1] = gy / l; nrm[v + 2] = gz / l }
    }
    pos[v] = x; pos[v + 1] = y; pos[v + 2] = z
  }

  // faces: cada aresta da grade que cruza a superfície liga as 4 células em volta
  const idx = []
  const quad = (a, b, c, d, inverter) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (inverter) idx.push(a, c, b, a, d, c)
    else idx.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = val[id(i, j, k)] < 0
    if (i < nx - 1 && v0 !== (val[id(i + 1, j, k)] < 0)) quad(celula[cid(i, j - 1, k - 1)], celula[cid(i, j, k - 1)], celula[cid(i, j, k)], celula[cid(i, j - 1, k)], !v0)
    if (j < ny - 1 && v0 !== (val[id(i, j + 1, k)] < 0)) quad(celula[cid(i - 1, j, k - 1)], celula[cid(i - 1, j, k)], celula[cid(i, j, k)], celula[cid(i, j, k - 1)], !v0)
    if (k < nz - 1 && v0 !== (val[id(i, j, k + 1)] < 0)) quad(celula[cid(i - 1, j - 1, k)], celula[cid(i, j - 1, k)], celula[cid(i, j, k)], celula[cid(i - 1, j, k)], !v0)
  }
  // a volta de cada triângulo segue a normal (o surface nets não garante a ordem)
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2]
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx
    const nx_ = nrm[a] + nrm[b] + nrm[c], ny_ = nrm[a + 1] + nrm[b + 1] + nrm[c + 1], nz_ = nrm[a + 2] + nrm[b + 2] + nrm[c + 2]
    if (cx * nx_ + cy * ny_ + cz * nz_ < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s }
  }
  return { posicoes: new Float32Array(pos), normais: nrm, indices: idx.length > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) }
}

// grupo e pesos de osso por vértice
export function pesosEGrupos(posicoes, volumes, ossos, grupos, sigma = 0.01, minimo = 0.06) {
  const nomeIdx = new Map(ossos.map((o, i) => [o[0], i]))
  const n = posicoes.length / 3
  const indices = new Uint16Array(n * 4), pesos = new Float32Array(n * 4), grupo = new Float32Array(n * 4)
  const porGrupo = new Float32Array(4)
  const porOsso = new Float32Array(ossos.length)
  for (let v = 0; v < n; v++) {
    const x = posicoes[v * 3], y = posicoes[v * 3 + 1], z = posicoes[v * 3 + 2]
    porOsso.fill(1e9)
    porGrupo.fill(1e9)
    for (const vol of volumes) {
      const d = distanciaVolume(vol, x, y, z)
      const o = nomeIdx.get(vol.osso)
      if (d < porOsso[o]) porOsso[o] = d
      const g = grupos[vol.g]
      if (d < porGrupo[g]) porGrupo[g] = d
    }
    // quanto cada grupo manda neste vértice (o shader pega o maior: a divisa entre pele e roupa sai lisa)
    const gmin = Math.min(porGrupo[0], porGrupo[1], porGrupo[2], porGrupo[3])
    for (let g = 0; g < 4; g++) grupo[v * 4 + g] = Math.exp(-(porGrupo[g] - gmin) / 0.0025)
    let min = 1e9
    for (let o = 0; o < ossos.length; o++) min = Math.min(min, porOsso[o])
    const cand = []
    for (let o = 0; o < ossos.length; o++) { const w = Math.exp(-(porOsso[o] - min) / sigma); if (w > minimo) cand.push([o, w]) } // peso pequeno demais puxa fio de pele (a mão perto da coxa)
    cand.sort((a, b) => b[1] - a[1])
    const top = cand.slice(0, 4)
    const s = top.reduce((a, c) => a + c[1], 0)
    top.forEach(([o, w], i) => { indices[v * 4 + i] = o; pesos[v * 4 + i] = w / s })
  }
  return { indices, pesos, grupo }
}
