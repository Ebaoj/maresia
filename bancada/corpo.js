// Bancada do corpo do neto em código (01/12/2026). Cada parte é uma superfície contínua escrita a partir das tabelas
// de corpo-forma.js (medidas em pixels da folha do corpo); a roupa é casca por cima; tudo com esqueleto e pesos
// automáticos pela distância aos ossos. A cabeça vem pronta de cabeca-malha.js (importada, não copiada).
// Parâmetros: ?vista=frente|tres|perfil|costas|tresc, ?orto=frente|perfil (câmera casada com a folha), ?mascara=1,
// ?pose=dobrado, ?luz=<graus>, ?foto=1, ?malha=1.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
  K, FX0, PY0, SZ0, m, CABECA, JUNTAS, OSSOS, TRONCO, MARCAS_TRONCO, PESCOCO, BRACO, PERNA, PANTURRILHA, CAMISA, FUROS,
  MANGA, CALCA, MAO, PE,
} from './corpo-forma.js'
import { cabeca as geoCabeca, orelha as geoOrelha, cabelo as geoCabelo, U as UC, VERT as VERTH, FRAG as FRAGH0, VERTC, FRAGC, FRAGH, VERTCAB } from './cabeca-malha.js'

const P = new URLSearchParams(location.search)
const orto = P.get('orto')
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true })
renderer.setPixelRatio(orto ? 1 : Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.setClearColor(0xc4c4c6, orto ? 0 : 1)
document.body.appendChild(renderer.domElement)
const cena = new THREE.Scene()
const info = document.getElementById('info')
const t0 = performance.now()

// ------------------------------------------------------------------ ferramentas
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2])
const J = Object.fromEntries(Object.entries(JUNTAS).map(([k, j]) => [k, v3(m(...j))]))
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const ruido1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u }
const spow = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e)

// grade u×v -> geometria com 'pano' (coordenada do tecido em metros) e 'marca' (unha etc.)
function grade(nu, nv, ponto, fechadoU = true) {
  const pos = [], pano = [], marca = [], idx = [], ths = []
  const cols = fechadoU ? nu : nu + 1
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const r = ponto(i / nu, j / nv)
    pos.push(...r.p); pano.push(...(r.pano || [0, 0])); marca.push(r.marca || 0); ths.push(r.th || 0)
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = (j + 1) * cols + i, d = (j + 1) * cols + ((i + 1) % cols)
    idx.push(a, c, b, b, c, d)
  }
  return orienta({ pos, pano, marca, idx, th: ths, costura: fechadoU ? null : { cols, linhas: nv + 1 } })
}
// vira a ordem dos triângulos se a casca aponta para dentro (volume com sinal negativo em volta do centro)
function orienta(g) {
  const n = g.pos.length / 3
  let cx = 0, cy = 0, cz = 0
  for (let i = 0; i < n; i++) { cx += g.pos[i * 3]; cy += g.pos[i * 3 + 1]; cz += g.pos[i * 3 + 2] }
  cx /= n; cy /= n; cz /= n
  const q = (i) => [g.pos[i * 3] - cx, g.pos[i * 3 + 1] - cy, g.pos[i * 3 + 2] - cz]
  let vol = 0
  for (let k = 0; k < g.idx.length; k += 3) {
    const a = q(g.idx[k]), b = q(g.idx[k + 1]), c = q(g.idx[k + 2])
    vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  return vol < 0 ? inverte(g) : g
}
function juntarG(gs) {
  const r = { pos: [], pano: [], marca: [], idx: [] }
  for (const g of gs) {
    const base = r.pos.length / 3
    r.pos.push(...g.pos); r.pano.push(...g.pano); r.marca.push(...g.marca)
    for (const i of g.idx) r.idx.push(i + base)
  }
  return r
}
function inverte(g) { for (let k = 0; k < g.idx.length; k += 3) { const x = g.idx[k + 1]; g.idx[k + 1] = g.idx[k + 2]; g.idx[k + 2] = x } return g }

// tubo ao longo de uma linha: centro(t), meias larguras a(t) (lado ~x) e b(t) (fundo ~z), em metros
function tubo(nu, nv, t0, t1, centro, a, b, extra) {
  return grade(nu, nv, (u, v) => {
    const t = t0 + v * (t1 - t0)
    const c = centro(t), dt = 1e-3
    const T = centro(t + dt).sub(centro(t - dt)).normalize()
    const lado = new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x).normalize()
    const fundo = new THREE.Vector3().crossVectors(lado, T) // aponta para +z quando o tubo desce
    if (fundo.z < 0) fundo.negate()
    const ph = u * Math.PI * 2
    let ca = Math.sin(ph), cb = Math.cos(ph) // cb = 1 na frente
    let A = a(t, ph), B = b(t, ph)
    const p = c.clone().addScaledVector(lado, A * ca).addScaledVector(fundo, B * cb)
    const r = { p: p.toArray(), pano: [0, 0], t, ph }
    if (extra) extra(r, { c, T, lado, fundo, t, ph, u, v })
    return r
  })
}

// ------------------------------------------------------------------ partes do corpo (pele)
function tronco() {
  const T = TRONCO
  const g = grade(28, 30, (u, v) => {
    const py = T.topo + v * (T.base - T.topo)
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th)
    const W = T.W(py), F = T.F(py), C = T.C(py), M = (F + C) / 2
    const n = c >= 0 ? T.CHATO(py) : 2.2
    const fx = W * spow(s, 2 / n)
    let sx = c >= 0 ? M + (F - M) * Math.pow(c, 2 / n) : M - (M - C) * Math.pow(-c, 2 / 2.2)
    for (const k of MARCAS_TRONCO) {
      const lado = k.frente > 0 ? Math.max(0, c) : Math.max(0, -c)
      sx += k.frente * k.a * Math.exp(-(((fx - k.fx) / k.rx) ** 2 + ((py - k.py) / k.ry) ** 2)) * Math.sqrt(lado)
    }
    return { p: m(FX0 + fx, py, sx) }
  })
  return g
}
function pescoco() {
  const Q = PESCOCO
  return grade(28, 14, (u, v) => {
    const py = Q.topo + v * (Q.base - Q.topo), th = u * Math.PI * 2
    // a garganta é mais chata na frente, o tendão de trás marca a nuca
    const s = Math.sin(th), c = Math.cos(th)
    const fx = Q.X(py) + Q.A(py) * spow(s, 0.9)
    const sx = Q.Z(py) + Q.B(py) * spow(c, c > 0 ? 1.1 : 0.9)
    return { p: m(fx, py, sx) }
  })
}
// braço: tubo pelo osso ombro -> cotovelo -> pulso, t de 0 a 2
function centroBraco(lado) {
  const o = J['ombro' + lado], c = J['cotovelo' + lado], p = J['pulso' + lado]
  return (t) => t <= 1 ? o.clone().lerp(c, t) : c.clone().lerp(p, t - 1)
}
function braco(lado) {
  const cen = centroBraco(lado)
  const g = tubo(20, 40, -0.15, 2.05, cen, (t) => BRACO.A(t) * K, (t, ph) => {
    // o cotovelo marca atrás (olécrano) e o antebraço tem barriga na frente perto do cotovelo
    const atras = Math.cos(ph) < 0 ? 1 : 0
    const ole = 3.5 * Math.exp(-(((t - 1.02) / 0.07) ** 2)) * atras * Math.pow(-Math.cos(ph), 3)
    const barriga = 2.5 * Math.exp(-(((t - 1.3) / 0.2) ** 2)) * (1 - atras)
    return (BRACO.B(t) + ole + barriga) * K
  })
  return g
}
// mão: palma + quatro dedos juntos + polegar, no referencial do pulso
function referencialMao(lado) {
  const o = J['pulso' + lado]
  const a = J['mao' + lado].clone().sub(o).normalize()
  const f = new THREE.Vector3(0, 0, 1).addScaledVector(a, -a.z).normalize()
  const p = new THREE.Vector3().crossVectors(a, f)
  const sinal = lado === 'D' ? 1 : -1 // a palma olha para a coxa (para o meio)
  if (Math.sign(p.x) !== sinal) p.negate()
  const gira = -0.8 * sinal // gira em volta do eixo da mão: a palma vira para trás
  f.applyAxisAngle(a, gira); p.applyAxisAngle(a, gira)
  return { o, a, f, p, em: (aa, ff, pp) => o.clone().addScaledVector(a, aa * K).addScaledVector(f, ff * K).addScaledVector(p, pp * K) }
}
function mao(lado) {
  const R = referencialMao(lado)
  const partes = []
  // palma: seção quase retangular arredondada, fechada na ponta (os nós dos dedos)
  partes.push(grade(22, 14, (u, v) => {
    const aa = -8 + v * (MAO.palma + 6)
    const th = u * Math.PI * 2
    let fim = aa > MAO.palma - 6 ? Math.sqrt(Math.max(0, 1 - ((aa - (MAO.palma - 6)) / 12) ** 2)) : 1
    const W = MAO.meiaLarg(Math.min(aa, MAO.palma)) * (0.75 + 0.25 * fim), E = MAO.meiaEsp(aa) * fim
    // o dorso abaulado e a palma com a almofada do polegar
    const ff = W * spow(Math.sin(th), 0.7), cs = Math.cos(th)
    let pp = E * spow(cs, 0.8)
    if (cs > 0) pp += 3 * Math.exp(-(((aa - 22) / 14) ** 2)) * Math.exp(-(((ff - 14) / 9) ** 2)) // tenar
    return { p: R.em(aa, ff, pp).toArray() }
  }))
  // dedos: tubos curvando de leve para a palma, ponta redonda, unha no dorso
  const dedo = (base, dir, curva, L, r, nu = 10, nv = 12) => grade(nu, nv, (u, v) => {
    const s = v * L
    const ang = curva * Math.pow(s / L, 1.5)
    const ca = Math.cos(ang), sa = Math.sin(ang)
    // direção do dedo gira para a palma (+p)
    const d = dir.a.clone().multiplyScalar(ca).addScaledVector(dir.p, sa)
    const cen = base.clone().addScaledVector(dir.a, s * K * (ca + 1) / 2).addScaledVector(dir.p, s * K * sa / 2)
    const lat = dir.f, nor = new THREE.Vector3().crossVectors(d, lat).normalize()
    if (nor.dot(dir.p) < 0) nor.negate()
    let rr = r * (1 - 0.22 * s / L)
    if (s > L - rr) rr *= Math.sqrt(Math.max(0, 1 - ((s - (L - rr)) / rr) ** 2))
    if (v === 0) rr *= 0.9
    // nós dos dedos: um leve inchaço nas juntas
    rr *= 1 + 0.07 * Math.exp(-(((s / L - 0.42) / 0.08) ** 2)) + 0.05 * Math.exp(-(((s / L - 0.72) / 0.07) ** 2))
    const th = u * Math.PI * 2
    const p = cen.clone().addScaledVector(lat, rr * K * Math.sin(th) * 1.02).addScaledVector(nor, rr * K * Math.cos(th) * 0.9)
    const unha = s > L - 9 && Math.cos(th) < -0.55 ? 1 : 0
    return { p: p.toArray(), marca: unha }
  })
  for (const d of MAO.dedos) {
    const base = R.em(MAO.palma - 10, d.f, -1)
    partes.push(dedo(base, { a: R.a, p: R.p, f: R.f }, 0.32, d.L + 8, d.r))
  }
  // polegar: sai da base da palma para a frente e para a palma, deitado ao longo do indicador
  {
    const q = MAO.polegar
    const base = R.em(q.a, q.f, q.p)
    const a2 = R.a.clone().multiplyScalar(0.9).addScaledVector(R.f, 0.22).addScaledVector(R.p, 0.3).normalize()
    const p2 = new THREE.Vector3().crossVectors(a2, R.a).normalize()
    if (p2.dot(R.p) < 0) p2.negate()
    const f2 = new THREE.Vector3().crossVectors(p2, a2).normalize()
    if (f2.dot(R.f) < 0) f2.negate()
    partes.push(dedo(base, { a: a2, p: p2, f: f2 }, 0.25, q.L, q.r))
  }
  const g = juntarG(partes)
  return g
}
// perna: anéis horizontais pela linha da folha (a perna está quase em pé), canela chata na frente e panturrilha atrás
function perna(lado) {
  const L = PERNA, esp = lado === 'E'
  const g = grade(20, 44, (u, v) => {
    const py = L.topo + v * (L.base - L.topo)
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th)
    const X = esp ? L.XE(py) : L.X(py)
    const fx = X + L.A(py) * spow(s, c > 0 ? 0.8 : 1)
    const atras = c < 0 ? PANTURRILHA(py) * Math.pow(-c, 1.5) * (1 + 0.3 * s * (esp ? -1 : 1)) : 0
    // o osso do tornozelo marca dos dois lados
    const malei = 3 * Math.exp(-(((py - 998) / 8) ** 2)) * Math.pow(Math.abs(s), 4)
    const sx = L.Z(py) + L.B(py) * spow(c, c > 0 ? 0.75 : 1) - atras
    return { p: m(fx + Math.sign(s) * malei, py, sx) }
  })
  return g
}
// pé: corpo do pé (sola chata, peito do pé alto, arco por dentro) + cinco dedos
function referencialPe(lado) {
  const tz = JUNTAS['tornozelo' + lado]
  const sinal = lado === 'D' ? -1 : 1 // o lado de fora do pé: -x no direito
  const gira = PE.gira * sinal
  const fr = new THREE.Vector3(Math.sin(gira), 0, Math.cos(gira))
  const fora = new THREE.Vector3(Math.cos(gira) * sinal, 0, -Math.sin(gira) * sinal)
  const o = v3(m(tz[0], PY0, tz[2]))
  return { em: (x, y, z) => o.clone().addScaledVector(fora, x * K).addScaledVector(fr, z * K).add(new THREE.Vector3(0, y * K, 0)) }
}
function pe(lado) {
  const R = referencialPe(lado)
  const partes = []
  partes.push(grade(22, 26, (u, v) => {
    const z = PE.calcanhar + v * (PE.bola + 6 - PE.calcanhar)
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th)
    let k = 1
    if (z > PE.bola - 4) k = Math.sqrt(Math.max(0, 1 - ((z - (PE.bola - 4)) / 10) ** 2))
    if (z < PE.calcanhar + 6) k = Math.sqrt(Math.max(0, 1 - ((PE.calcanhar + 6 - z) / 6) ** 2))
    const W = PE.meiaLarg(z) * Math.max(k, 0.05), H = PE.altura(Math.min(z, PE.bola)) * Math.max(0.3, k)
    const cy = H * 0.42
    let x = W * spow(s, 0.75)
    let y = c > 0 ? cy + (H - cy) * Math.pow(c, 0.9) : cy - cy * Math.pow(-c, 0.3)
    // o peito do pé cai para fora; o arco levanta a sola por dentro (x < 0)
    if (c > 0 && s > 0) y -= 0.25 * (H - cy) * s * c
    if (c < 0 && s < 0) y += 7 * sstep(-6, 18, z) * sstep(80, 50, z) * Math.pow(-s, 2) * Math.pow(-c, 0.5)
    if (z < PE.calcanhar + 6) y = Math.max(y, 0) + (1 - k) * 4
    return { p: R.em(x, Math.max(0, y), z).toArray() }
  }))
  for (const d of PE.dedos) {
    partes.push(grade(8, 8, (u, v) => {
      const s = v * (d.L + 6)
      const z = PE.bola - 8 + s
      let r = d.r * (1 - 0.15 * v)
      const L = d.L + 6
      if (s > L - r) r *= Math.sqrt(Math.max(0, 1 - ((s - (L - r)) / r) ** 2))
      // o dedo desce até o chão perto da ponta e ganha um nó no meio
      const yb = d.r * 1.15 + 3 * (1 - v)
      const cy = yb - (yb - d.r * 0.95) * Math.pow(v, 0.8) + 2.2 * Math.exp(-(((v - 0.45) / 0.15) ** 2))
      const th = u * Math.PI * 2
      const x = d.x * (1 + 0.15 * v) + r * Math.sin(th)
      const y = cy + r * 0.85 * Math.cos(th)
      const unha = v > 0.62 && Math.cos(th) > 0.45 ? 1 : 0
      return { p: R.em(x, Math.max(0, y), z).toArray(), marca: unha }
    }))
  }
  return juntarG(partes)
}

// ------------------------------------------------------------------ roupa
// a camisa: grade aberta na frente (a gola em V) que se cruza abaixo do V (a carcela, lado esquerdo por cima)
const C = CAMISA
const barraCamisa = (u) => {
  // barra solta e rasgada: ondula e tem tiras penduradas
  const q = Math.floor(u * 46)
  const tira = hash(q + 0.5) > 0.78 ? 10 * hash(q + 3.3) : 0
  return C.barra - 4 + 5 * Math.sin(u * Math.PI * 6 + 1.1) + 3 * ruido1(u * 60) + tira * (1 - Math.abs(2 * (u * 46 - q) - 1))
}
function aberturaV(py) {
  const W = C.W(py), n = C.CHATO(py)
  const hw = Math.max(0, C.V(py))
  const ab = Math.asin(Math.min(1, Math.pow(hw / W, n / 2)))
  return ab - 0.05 * sstep(C.pontaV - 30, C.pontaV, py)
}
function pontoCamisa(u, v, semDobra = false) {
  const pyBase = C.topo + v * (barraCamisa(u) - C.topo)
  const py = pyBase
  const th0 = aberturaV(py)
  const th = th0 + u * (Math.PI * 2 - 2 * th0)
  const s = Math.sin(th), c = Math.cos(th)
  const W = C.W(py), F = C.F(py), Cc = C.C(py), M = (F + Cc) / 2
  const n = c >= 0 ? C.CHATO(py) : 2.5
  let fx = W * spow(s, 2 / n)
  let sx = c >= 0 ? M + (F - M) * Math.pow(c, 2 / n) : M - (M - Cc) * Math.pow(-c, 2 / n)
  if (!semDobra) {
    // pano caído: dobras verticais que nascem embaixo do peito e crescem até a barra, e duas dobras de puxão nas costas
    const cai = sstep(390, 575, py)
    const vl = (k, f) => 1 - 2 * Math.sqrt(Math.abs(Math.sin(th * k + f + py * 0.002)))
    let dob = cai * (3.6 * vl(2.5, 1.3) + 2.2 * vl(4.5, 0.4) + 1.2 * Math.sin(th * 13 + 2.1))
    dob += 2.5 * sstep(300, 420, py) * Math.exp(-(((th - Math.PI * 0.85) / 0.12) ** 2)) + 2.5 * sstep(300, 420, py) * Math.exp(-(((th - Math.PI * 1.15) / 0.12) ** 2))
    // o pano sobra na cintura de trás (a camisa não segue a cintura)
    fx += Math.sin(th) * dob
    sx += Math.cos(th) * dob
  }
  // a carcela: a ponta do lado esquerdo passa por cima da do direito
  if (u < 0.03) sx += 2.2 * (1 - u / 0.03)
  if (u > 0.97) sx -= 1.2 * (u - 0.97) / 0.03
  return { fx: FX0 + fx, py, sx, th }
}
function camisa() {
  const nu = 80, nv = 58
  const g = grade(nu, nv, (u, v) => {
    const q = pontoCamisa(u, v)
    return { p: m(q.fx, q.py, q.sx), pano: [0, (PY0 - q.py) * K], marca: 0, th: q.th }
  }, false)
  // pano.x: o arco do anel de referência (py 400) em função do ângulo, igual em todas as linhas: as listras seguem o pano
  // (abrem na barra e fecham no colarinho) e a emenda fica na frente, embaixo da carcela
  const N = 720, ref = []
  let ant = null, acc = 0
  const vRef = (400 - C.topo) / (C.barra - C.topo)
  for (let k = 0; k <= N; k++) {
    const th = k / N * Math.PI * 2
    const W = C.W(400), F = C.F(400), Cc = C.C(400), M = (F + Cc) / 2, s = Math.sin(th), c = Math.cos(th)
    const n = c >= 0 ? C.CHATO(400) : 2.5
    const p = [W * spow(s, 2 / n), c >= 0 ? M + (F - M) * Math.pow(c, 2 / n) : M - (M - Cc) * Math.pow(-c, 2 / n)]
    if (ant) acc += Math.hypot(p[0] - ant[0], p[1] - ant[1])
    ref.push(acc); ant = p
  }
  const cols = nu + 1
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const th0 = g.th[j * cols + i]
    const voltas = Math.floor(th0 / (Math.PI * 2)), th = th0 - voltas * Math.PI * 2
    const k = th / (Math.PI * 2) * N, k0 = Math.min(N - 1, Math.floor(k))
    const sArc = ref[k0] + (ref[k0 + 1] - ref[k0]) * (k - k0) + voltas * acc
    g.pano[(j * cols + i) * 2] = sArc * K
  }
  return g
}
// a gola: colarinho que sobe atrás do pescoço e dobra por cima, e as lapelas deitadas ao longo do V
function gola() {
  const vV = (C.pontaV - C.topo) / (C.barra - C.topo)
  const passos = 90, nw = 7
  // caminho: borda esquerda (u = 0) da ponta do V para cima, a linha de cima (v = 0) de u = 0 a 1, borda direita para baixo
  const Lb = vV, Lt = 1, tot = 2 * Lb + Lt
  const em = (s) => {
    const d = s * tot
    if (d < Lb) return { u: 0, v: vV - d, borda: 1 }
    if (d < Lb + Lt) return { u: d - Lb, v: 0, borda: 0 }
    return { u: 1, v: d - Lb - Lt, borda: -1 }
  }
  const P = (u, v) => { const q = pontoCamisa(Math.min(1, Math.max(0, u)), Math.max(0, v), true); return v3(m(q.fx, q.py, q.sx)) }
  const pos = [], pano = [], marca = [], idx = []
  let comp = 0, pAnt = null
  for (let i = 0; i <= passos; i++) {
    const s = i / passos
    const e = em(s)
    const p0 = P(e.u, e.v)
    if (pAnt) comp += p0.distanceTo(pAnt)
    pAnt = p0
    const du = P(e.u + 0.004, e.v).sub(P(e.u - 0.004, e.v)).normalize()
    const dv = P(e.u, e.v + 0.006).sub(P(e.u, Math.max(0, e.v - 0.006))).normalize()
    const N = new THREE.Vector3().crossVectors(du, dv).normalize()
    // N para fora do corpo
    const meio = v3(m(FX0, (PY0 - p0.y / K), (C.F(PY0 - p0.y / K) + C.C(PY0 - p0.y / K)) / 2))
    if (N.dot(p0.clone().sub(meio)) < 0) N.negate()
    // D: para longe da abertura, ao longo da camisa; na volta das quinas mistura os dois
    const Dlado = s * tot < Lb + Lt / 2 ? du.clone() : du.clone().negate()
    const quina = Math.min(Math.abs(s * tot - Lb), Math.abs(s * tot - Lb - Lt))
    const w2 = 0.5 * sstep(0.08, 0, quina)
    const D = e.borda === 0 ? dv.clone().lerp(Dlado, w2) : Dlado.lerp(dv, w2)
    D.addScaledVector(N, -D.dot(N)).normalize()
    // perfil da gola: atrás fica em pé e dobra; na frente deita como lapela, afinando até a ponta do V
    const atras = e.borda === 0 ? 1 : sstep(vV * 0.35, 0, e.v)
    const L = atras * 17 + (1 - atras) * (17 + 15 * Math.exp(-(((e.v / vV - 0.32) / 0.2) ** 2))) * sstep(vV, vV * 0.6, e.v)
    const alto = 12 * atras
    for (let k = 0; k <= nw; k++) {
      const w = k / nw
      // (d ao longo de D, n ao longo de N), em px
      let d, n
      if (w < 0.4) { const q = w / 0.4; d = -alto * Math.sin(q * Math.PI / 2) * 1.0; n = 1.5 + 2.5 * q }
      else { const q = (w - 0.4) / 0.6; d = -alto * (1 - q) + (L - alto * 0.2) * q; n = 4 + 2.5 * Math.sin(q * Math.PI) - 1.5 * q }
      const p = p0.clone().addScaledVector(D, d * K).addScaledVector(N, n * K)
      pos.push(p.x, p.y, p.z); pano.push(comp, w * 0.03); marca.push(0)
    }
  }
  for (let i = 0; i < passos; i++) for (let k = 0; k < nw; k++) {
    const a = i * (nw + 1) + k, b = a + 1, c = a + nw + 1, d = c + 1
    idx.push(a, c, b, b, c, d)
  }
  return { pos, pano, marca, idx }
}
function manga(lado) {
  const cen = centroBraco(lado)
  const sinal = lado === 'D' ? -1 : 1
  const g = grade(28, 16, (u, v) => {
    const ph = u * Math.PI * 2
    // a barra é torta (mais alta por fora) e rasgada
    const fora = Math.sin(ph) * sinal
    const q = Math.floor(u * 22)
    const rasgo = hash(q + 11 * sinal) > 0.6 ? 0.03 * hash(q + 4.4) * Math.sin(Math.PI * (u * 22 - q)) : 0
    const tFim = MANGA.fim - MANGA.inclina * fora + rasgo + 0.012 * Math.sin(ph * 3)
    const t = MANGA.ini + v * (tFim - MANGA.ini)
    const c = cen(t), dt = 1e-3
    const T = cen(t + dt).sub(cen(t - dt)).normalize()
    const lat = new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x).normalize()
    const fun = new THREE.Vector3().crossVectors(lat, T); if (fun.z < 0) fun.negate()
    // pano frouxo: dobras ao longo da manga e a manga pendendo para baixo do braço
    const dob = 1 + 0.06 * Math.sin(ph * 4 + 0.7) * sstep(-0.1, 0.5, t) + 0.04 * Math.sin(ph * 7 + 2.0) * sstep(0.1, 0.55, t)
    const A = MANGA.A(t) * dob * K, B = MANGA.B(t) * dob * K
    const p = c.clone().addScaledVector(lat, A * Math.sin(ph)).addScaledVector(fun, B * Math.cos(ph))
    // a cabeça da manga sobe um pouco no ombro (costura caída)
    p.y += sstep(0.1, -0.3, t) * 6 * K
    const arco = (A + B) / 2 * ph
    return { p: p.toArray(), pano: [arco, t * 0.1] }
  }, false)
  return g
}
function calca(lado) {
  const Q = CALCA, esp = lado === 'E'
  const g = grade(36, 42, (u, v) => {
    const py = Q.topo + v * (Q.barra + 3 * Math.sin(u * Math.PI * 4) - Q.topo)
    const th = u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th)
    const X = esp ? 600 - Q.X(py) : Q.X(py)
    const A = Q.A(py), B = Q.B(py)
    // o rolo da barra dobrada: incha e tem um vinco em cima
    const [d0, d1] = Q.dobra
    const rolo = 3.5 * sstep(d0, d0 + 6, py) * sstep(d1 + 2, d1 - 6, py) - 2.2 * Math.exp(-(((py - d0 - 1) / 2.5) ** 2)) - 1.2 * Math.exp(-(((py - (d0 + d1) / 2 - 3) / 2) ** 2))
      + (py > d0 ? 1.2 * Math.abs(Math.sin(th * 7 + py * 0.05)) : 0)
    // pano frouxo: vincos que cruzam a perna acima do joelho e acima da barra, e uma dobra vertical na frente
    // poucos vincos rasos de dobrar o joelho, só na frente, e o pano que junta em cima da barra
    const vinco = (sstep(740, 760, py) * sstep(800, 780, py)) * 1.2 * Math.sin(py * 0.16 + th * 1.5 + (esp ? 1 : 0)) * Math.max(0, c)
    const enruga = sstep(785, 800, py) * sstep(812, 806, py) * 1.5
    // dobra de pano: crista redonda, vale vincado (1 - |sen|), descendo do quadril e girando um pouco na perna
    const vale = (k, fase, tor) => 1 - Math.sqrt(Math.abs(Math.sin(th * k + fase + py * tor)))
    const vert = -3.4 * vale(3, 0.5 + (esp ? 0.9 : 0), 0.004) * sstep(590, 680, py) * sstep(812, 780, py)
      - 2.2 * vale(5, 1.7 + (esp ? 0.4 : 0), -0.008) * sstep(650, 730, py) * sstep(812, 790, py)
      // pregas da cintura franzida (embaixo da camisa, aparecem quando ela sobe) e o pano que puxa para o gancho
      - 1.8 * vale(9, 0.3, 0) * sstep(600, 570, py)
      - 2.4 * vale(2, (esp ? -1 : 1) * 1.2, (esp ? -1 : 1) * 0.03) * sstep(600, 640, py) * sstep(720, 670, py) * Math.max(0, c)
    const extra = rolo + vinco + enruga + vert
    // acima do gancho as duas pernas se encostam no meio: o lado de dentro vira uma face reta e cheia no plano do meio
    const dentro = (esp ? -1 : 1) * s > 0
    const mist = dentro ? sstep(Q.gancho + 8, Q.gancho - 12, py) : 0
    const Ain = Math.abs(FX0 - X) - 0.4
    const Ae = A * (1 - mist) + Ain * mist, e = 0.85 * (1 - mist) + 0.25 * mist
    let fx = X + (Ae + extra * (1 - mist)) * spow(s, e)
    let sx = Q.Z(py) + (B + extra) * spow(c, 0.85 * (1 - mist) + 0.5 * mist)
    return { p: m(fx, py, sx), pano: [((esp ? -1 : 1) * th) * 0.06, (PY0 - py) * K] }
  }, false)
  return g
}

// ------------------------------------------------------------------ esqueleto e pesos
const ossos = {}, listaOssos = []
for (const [nome, pai, ini] of OSSOS) {
  const b = new THREE.Bone(); b.name = nome
  const pos = J[ini].clone()
  if (pai) { b.position.copy(pos.sub(J[OSSOS.find((o) => o[0] === pai)[2]])); ossos[pai].add(b) } else b.position.copy(pos)
  ossos[nome] = b; listaOssos.push(b)
}
const segmento = (nome) => { const o = OSSOS.find((x) => x[0] === nome); return [J[o[2]], J[o[3]]] }
const SEG = Object.fromEntries(OSSOS.map((o) => [o[0], segmento(o[0])]))
function distSeg(p, a, b) {
  const ab = b.clone().sub(a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()))
  return p.distanceTo(a.clone().addScaledVector(ab, t))
}
// fraco: ossos que só pegam o que está bem perto (o braço na camisa, perto do ombro)
function pesar(g, permitidos, fraco = {}) {
  const n = g.pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4)
  const idx = permitidos.map((nome) => listaOssos.findIndex((b) => b.name === nome))
  const p = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    p.set(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2])
    const w = permitidos.map((nome) => { const [a, b] = SEG[nome]; const d = distSeg(p, a, b) + 0.004; return (fraco[nome] ?? 1) / (d ** 4) })
    const ord = w.map((x, k) => [x, k]).sort((x, y) => y[0] - x[0]).slice(0, 4)
    const soma = ord.reduce((s, x) => s + x[0], 0)
    ord.forEach(([x, k], j) => { si[i * 4 + j] = idx[k]; sw[i * 4 + j] = x / soma })
  }
  return { si, sw }
}
function geometria(g, permitidos, fraco) {
  const b = new THREE.BufferGeometry()
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3))
  b.setAttribute('pano', new THREE.Float32BufferAttribute(g.pano, 2))
  b.setAttribute('marca', new THREE.Float32BufferAttribute(g.marca, 1))
  b.setIndex(g.idx)
  b.computeVertexNormals()
  // grade aberta (costura do pano): a normal das duas bordas é a mesma, para a luz não marcar a emenda
  if (g.costura) {
    const nr = b.attributes.normal, { cols, linhas } = g.costura
    for (let j = 0; j < linhas; j++) {
      const a = j * cols, z = j * cols + cols - 1
      const n = new THREE.Vector3(nr.getX(a) + nr.getX(z), nr.getY(a) + nr.getY(z), nr.getZ(a) + nr.getZ(z)).normalize()
      if (g.soldar !== false) { nr.setXYZ(a, n.x, n.y, n.z); nr.setXYZ(z, n.x, n.y, n.z) }
    }
  }
  const { si, sw } = pesar(g, permitidos, fraco)
  b.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
  b.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  return b
}

// ------------------------------------------------------------------ tinta (mesmo estilo da cabeça: degradê largo, sombra quente)
const U = { uSol: UC.uSol, uTipo: { value: 0 } }
const VERT = `#include <common>
#include <skinning_pars_vertex>
attribute vec2 pano; attribute float marca;
varying vec3 vN; varying vec3 vR; varying vec2 vPano; varying float vMarca; varying vec3 vNR;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vN = normalize(normalMatrix * objectNormal); vR = position; vNR = normal; vPano = pano; vMarca = marca;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}`
const FRAG = `uniform vec3 uSol; uniform float uTipo;
varying vec3 vN; varying vec3 vR; varying vec2 vPano; varying float vMarca; varying vec3 vNR;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rv(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return 0.5 * rv(p) + 0.25 * rv(p * 2.03) + 0.125 * rv(p * 4.1) + 0.0625 * rv(p * 8.3); }
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 l = normalize((viewMatrix * vec4(uSol, 0.0)).xyz);
  float d = dot(n, l);
  vec2 f = vec2(vR.x / ${K} + ${FX0}.0, ${PY0}.0 - vR.y / ${K}); // folha: fx, py
  vec3 base, somb;
  float tipo = uTipo;
  if (tipo < 0.5) {
    // pele: igual à cabeça
    d = mix(d, 1.0, 0.22);
    base = vec3(0.63, 0.35, 0.2); somb = vec3(0.40, 0.19, 0.11);
    // clavículas e o vão do esterno, pintados de leve no peito que a gola em V mostra
    float ax = abs(f.x - 303.0);
    if (vNR.z > 0.2 && f.y > 255.0 && f.y < 350.0 && ax < 60.0) {
      float cla = exp(-pow((f.y - (279.0 - 0.12 * ax)) / 2.5, 2.0)) * smoothstep(8.0, 16.0, ax) * smoothstep(58.0, 40.0, ax);
      float est = exp(-pow(ax / 3.0, 2.0)) * smoothstep(290.0, 305.0, f.y) * smoothstep(350.0, 330.0, f.y);
      d -= 0.35 * cla + 0.2 * est;
    }
  } else if (tipo < 2.5 && tipo > 1.5) {
    // calça: linho cru, com trama e manchas
    d = mix(d, 1.0, 0.04);
    float tr = fbm(vPano * vec2(70.0, 30.0)) - 0.5;
    base = vec3(0.86, 0.66, 0.47) * (1.0 + 0.1 * tr) * (1.0 - 0.18 * smoothstep(0.5, 0.82, fbm(vPano * 12.0)));
    somb = vec3(0.56, 0.38, 0.26) * (1.0 + 0.05 * tr);
    // costura lateral e remendo na coxa direita
    float cos1 = abs(sin(vPano.x / 0.06 * 0.5 - 1.5708));
    vec2 r = (f - vec2(${CALCA.remendo.fx}.0, ${CALCA.remendo.py}.0)) / vec2(${CALCA.remendo.rx}.0, ${CALCA.remendo.ry}.0);
    if (vR.x < 0.0 && vNR.z > 0.2 && max(abs(r.x), abs(r.y)) < 1.0) {
      base = vec3(0.68, 0.5, 0.36); somb = vec3(0.45, 0.31, 0.22);
      if (max(abs(r.x), abs(r.y)) > 0.86 && fract((r.x + r.y) * 6.0) < 0.5) { base *= 0.75; somb *= 0.75; }
    }
  } else {
    // camisa, manga e gola: listras lilás largas sobre bege, tinta irregular, sujeira
    d = mix(d, 1.0, 0.04);
    float tr = fbm(vPano * vec2(90.0, 90.0)) - 0.5;
    float x = vPano.x / 0.042 + 0.25 * (fbm(vec2(vPano.y * 9.0, vPano.x * 3.0)) - 0.5);
    float li = smoothstep(0.08, 0.16, abs(fract(x) - 0.5) - 0.12) ;
    li = 1.0 - li; // 1 = listra lilás
    vec3 bege = vec3(0.86, 0.61, 0.40), lil = vec3(0.6, 0.55, 0.62);
    base = mix(bege, lil, li * 0.92) * (1.0 + 0.07 * tr);
    base *= 1.0 - 0.2 * smoothstep(0.5, 0.85, fbm(vPano * 11.0 + 3.0));
    base *= 1.0 - 0.1 * smoothstep(0.6, 0.9, fbm(vPano * vec2(25.0, 60.0) + 7.0)); // pinceladas
    somb = base * vec3(0.66, 0.5, 0.45);
    if (tipo > 3.5) { base *= 0.97; }
  }
  float luz = 0.65 * smoothstep(-0.15, 0.7, d) + 0.35 * smoothstep(0.0, 0.06, d);
  vec3 c = mix(somb, base, luz);
  c += vec3(0.07, 0.035, 0.02) * smoothstep(0.55, 0.75, d) * (tipo < 0.5 ? 1.0 : 0.5);
  if (tipo < 0.5 && vMarca > 0.01) c = mix(c, vec3(0.74, 0.47, 0.33) * (0.75 + 0.25 * luz), 0.8 * smoothstep(0.5, 0.9, vMarca));
  if ((tipo > 0.5 && tipo < 1.5) || tipo > 3.5) {
    // camisa: botões na carcela, furos com a pele aparecendo, barra puída mais escura
    float bx = f.x - 303.0;
    for (int i = 0; i < 4; i++) {
      if (tipo > 3.5) break;
      float by = 385.0 + float(i) * 46.5;
      vec2 q = vec2(bx, f.y - by);
      if (vNR.z > 0.3 && length(q) < 5.2) c = mix(c, vec3(0.74, 0.64, 0.6) * (0.75 + 0.25 * luz), 1.0);
      if (vNR.z > 0.3 && abs(length(q) - 5.2) < 0.7) c *= 0.7;
    }
    if (vNR.z > 0.3 && f.y > 352.0 && abs(f.x - 297.0) < 0.6) c *= 0.8; // a borda da carcela
    ${FUROS.map((h) => `{ vec2 q = vec2(f.x - ${h.fx}.0, f.y - ${h.py}.0); float rr = length(q * vec2(1.0, 0.8)) / ${h.r}.0 + 0.25 * (rv(q * 0.4) - 0.5);
      if (vNR.z * ${h.f}.0 > 0.2 && rr < 1.0) c = mix(vec3(0.40, 0.19, 0.11), vec3(0.6, 0.33, 0.19), luz) * (rr > 0.75 ? 0.75 : 1.0);
      else if (vNR.z * ${h.f}.0 > 0.2 && rr < 1.25) c *= 0.82; }`).join('\n    ')}
  }
  if (!gl_FrontFacing && tipo < 2.9) c *= 0.55; // o avesso do pano, por dentro
  gl_FragColor = vec4(c, 1.0);
}`
// contorno fino (casco invertido) com esqueleto
const VERTCS = `#include <common>
#include <skinning_pars_vertex>
uniform float uLarg;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 p = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(normalMatrix * objectNormal);
  p.xy += normalize(n.xy + 1e-5) * uLarg * p.w * 0.0016; p.z += 0.0004 * p.w;
  gl_Position = p;
}`
const mat = (tipo, lados = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: { ...U, uTipo: { value: tipo } }, vertexShader: VERT, fragmentShader: FRAG, side: lados })
const MAT = { pele: mat(0), camisa: mat(1, THREE.DoubleSide), calca: mat(2, THREE.DoubleSide), gola: mat(3, THREE.DoubleSide), manga: mat(4, THREE.DoubleSide) }
const matC = new THREE.ShaderMaterial({ uniforms: { uLarg: { value: 1 } }, vertexShader: VERTCS, fragmentShader: FRAGC, side: THREE.BackSide })
const matCh = new THREE.ShaderMaterial({ uniforms: { uLarg: { value: 0.65 } }, vertexShader: VERTC, fragmentShader: FRAGC, side: THREE.BackSide })
const branco = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })

// ------------------------------------------------------------------ montagem
const TR = ['raiz', 'coluna', 'peito', 'pescoco']
const PARTES = [
  ['tronco', tronco(), 'pele', [...TR, 'bracoD', 'bracoE']],
  ['pescoco', pescoco(), 'pele', ['peito', 'pescoco', 'cabeca']],
  ['bracoD', braco('D'), 'pele', ['peito', 'bracoD', 'antebracoD', 'maoD']], ['bracoE', braco('E'), 'pele', ['peito', 'bracoE', 'antebracoE', 'maoE']],
  ['maoD', mao('D'), 'pele', ['antebracoD', 'maoD']], ['maoE', mao('E'), 'pele', ['antebracoE', 'maoE']],
  ['pernaD', perna('D'), 'pele', ['raiz', 'coxaD', 'canelaD', 'peD']], ['pernaE', perna('E'), 'pele', ['raiz', 'coxaE', 'canelaE', 'peE']],
  ['peD', pe('D'), 'pele', ['canelaD', 'peD']], ['peE', pe('E'), 'pele', ['canelaE', 'peE']],
  ['calcaD', calca('D'), 'calca', ['raiz', 'coxaD', 'canelaD']], ['calcaE', calca('E'), 'calca', ['raiz', 'coxaE', 'canelaE']],
  ['camisa', camisa(), 'camisa', [...TR, 'bracoD', 'bracoE']],
  ['mangaD', manga('D'), 'manga', ['peito', 'bracoD']], ['mangaE', manga('E'), 'manga', ['peito', 'bracoE']],
  ['gola', gola(), 'gola', ['peito', 'pescoco']],
]
const boneco = new THREE.Group()
boneco.add(ossos.raiz)
boneco.updateMatrixWorld(true)
const esqueleto = new THREE.Skeleton(listaOssos)
let triCorpo = 0
const malhas = []
const FRACO = { bracoD: 0.02, bracoE: 0.02 }
for (const [nome, g, tinta, perm] of PARTES) {
  const geo = geometria(g, perm, ['camisa', 'tronco', 'gola'].includes(nome) ? FRACO : {})
  triCorpo += geo.index.count / 3
  const ms = new THREE.SkinnedMesh(geo, P.get('mascara') ? branco : MAT[tinta]); ms.name = nome
  ms.bind(esqueleto, new THREE.Matrix4())
  boneco.add(ms); malhas.push(ms)
  if (!orto && !P.get('mascara')) { const c = new THREE.SkinnedMesh(geo, matC); c.bind(esqueleto, new THREE.Matrix4()); boneco.add(c) }
}
// a cabeça: a mesma da bancada da cabeça, presa ao osso da cabeça (rígida), na posição casada com a folha do corpo
const grupoCabeca = new THREE.Group(), pivoCabeca = new THREE.Group()
grupoCabeca.position.copy(v3(m(CABECA.fx, CABECA.py, CABECA.sx)).sub(J.cabeca))
// a folha do corpo tem o neto olhando um pouco para cima (cabeça inclinada para trás em volta do alto do pescoço)
pivoCabeca.rotation.x = Number(P.get('inclina') ?? CABECA.inclina)
pivoCabeca.add(grupoCabeca)
ossos.cabeca.add(pivoCabeca)
const matH = new THREE.ShaderMaterial({ uniforms: { ...UC, uRosto: { value: 1 } }, vertexShader: VERTH, fragmentShader: FRAGH0 })
const matO = new THREE.ShaderMaterial({ uniforms: { ...UC, uOrelha: { value: 1 }, uRosto: { value: 0 } }, vertexShader: VERTH, fragmentShader: FRAGH0, side: THREE.DoubleSide })
const gCab = [geoCabeca(88, 120), geoOrelha(1, 24, 10), geoOrelha(-1, 24, 10)]
let triCabeca = 0
for (const [k, g] of gCab.entries()) {
  triCabeca += g.index.count / 3
  grupoCabeca.add(new THREE.Mesh(g, P.get('mascara') ? branco : k ? matO : matH))
  if (!orto && !P.get('mascara')) grupoCabeca.add(new THREE.Mesh(g, matCh))
}
let triCabelo = 0
if (!P.get('careca')) {
  const g = await geoCabelo()
  triCabelo = g.index.count / 3
  grupoCabeca.add(new THREE.Mesh(g, P.get('mascara') ? branco : new THREE.ShaderMaterial({ uniforms: UC, vertexShader: VERTCAB, fragmentShader: FRAGH })))
  if (!orto && !P.get('mascara')) grupoCabeca.add(new THREE.Mesh(g, matCh))
}
cena.add(boneco)
if (P.get('mascara')) renderer.setClearColor(0x000000, 1)

// ------------------------------------------------------------------ poses
const POSES = {
  parado: {},
  dobrado: {
    bracoD: [-0.55, 0, -0.15], antebracoD: [-1.45, 0, 0], maoD: [0, 0, 0.2],
    bracoE: [0.1, 0, 0.95], antebracoE: [-0.5, 0, 0],
    coxaE: [-0.85, 0, 0.05], canelaE: [1.25, 0, 0], peE: [-0.3, 0, 0],
    coxaD: [0.12, 0, 0], canelaD: [0.25, 0, 0], peD: [-0.1, 0, 0],
    pescoco: [-0.1, 0, 0], cabeca: [0.15, 0.35, 0], coluna: [0.08, 0, 0],
  },
}
function pose(n) {
  for (const b of listaOssos) b.rotation.set(0, 0, 0)
  for (const [k, r] of Object.entries(POSES[n] || {})) ossos[k].rotation.set(...r)
}
pose(P.get('pose') || 'parado')

info.textContent = `corpo ${Math.round(triCorpo / 100) / 10} mil + cabeça ${Math.round(triCabeca / 100) / 10} mil triângulos (sem o cabelo: ${Math.round((triCorpo + triCabeca) / 100) / 10} mil; cabelo ${Math.round(triCabelo / 100) / 10} mil), gerado em ${Math.round(performance.now() - t0)} ms`
window.__tri = { corpo: triCorpo, cabeca: triCabeca, cabelo: triCabelo }

// ------------------------------------------------------------------ câmeras
let camera
// casada com a folha do corpo: frente = colunas 60..540, perfil = 540..845, linhas 0..1086
const ORTO = { frente: [60, 540], perfil: [540, 845] }
if (orto) {
  const [x0, x1] = ORTO[orto]
  renderer.setSize(x1 - x0, 1086)
  if (orto === 'perfil') {
    camera = new THREE.OrthographicCamera((x0 - SZ0) * K, (x1 - SZ0) * K, PY0 * K, (PY0 - 1086) * K, 0.01, 10)
    camera.position.set(-3, 0, 0); camera.lookAt(0, 0, 0)
  } else {
    camera = new THREE.OrthographicCamera((x0 - FX0) * K, (x1 - FX0) * K, PY0 * K, (PY0 - 1086) * K, 0.01, 10)
    camera.position.set(0, 0, 3); camera.lookAt(0, 0, 0)
  }
} else camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.05, 30)
const controles = orto ? null : new OrbitControls(camera, renderer.domElement)
const VISTAS = { frente: [0, 0.75, 4.1], tres: [2.6, 0.95, 3.1], perfil: [-4.1, 0.75, 0], costas: [0, 0.8, -4.1], tresc: [-2.6, 0.95, -3.1], rosto: [0.6, 1.2, 1.4] }
function vista(n) {
  if (!controles) return
  camera.position.set(...(VISTAS[n] || VISTAS.tres))
  controles.target.set(0, n === 'rosto' ? 1.15 : 0.7, 0)
  controles.update()
}
vista(P.get('vista') || 'tres')
// câmera livre (fotos de perto): ?cam=x,y,z&alvo=x,y,z
if (P.get('cam') && controles) { camera.position.set(...P.get('cam').split(',').map(Number)); controles.target.set(...(P.get('alvo') || '0,0.7,0').split(',').map(Number)); controles.update() }
let gira = false, luzGira = false
document.querySelectorAll('[data-vista]').forEach((b) => b.onclick = () => { gira = false; vista(b.dataset.vista) })
document.querySelectorAll('[data-pose]').forEach((b) => b.onclick = () => pose(b.dataset.pose))
document.querySelector('[data-gira]').onclick = () => { gira = !gira }
document.querySelector('[data-luz]').onclick = () => { luzGira = !luzGira }
const arame = new THREE.MeshBasicMaterial({ color: 0x2a1a14, wireframe: true })
const trocaMalha = () => { for (const o of malhas) { o.userData.mat ??= o.material; o.material = o.material === arame ? o.userData.mat : arame } }
document.querySelector('[data-malha]').onclick = trocaMalha
if (P.get('malha')) trocaMalha()
if (P.get('luz')) { const a = Number(P.get('luz')) * Math.PI / 180; UC.uSol.value.set(Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8).normalize() }
if (P.get('foto')) document.getElementById('painel').style.display = 'none'
if (orto) document.body.style.background = 'transparent'
addEventListener('resize', () => { if (orto) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight) })
let quadros = 0
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000
  if (gira && controles) { const r = Math.hypot(camera.position.x, camera.position.z); camera.position.x = Math.sin(t * 0.5) * r; camera.position.z = Math.cos(t * 0.5) * r }
  if (luzGira) UC.uSol.value.set(Math.sin(t) * 0.8, 0.5, Math.cos(t) * 0.8).normalize()
  controles?.update()
  renderer.render(cena, camera)
  if (++quadros === 3) { window.__pronto = true; if (P.get('foto')) renderer.setAnimationLoop(null) }
})
