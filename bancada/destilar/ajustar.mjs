// Ajuste fino das tabelas de cabeca-forma-tripo.js por descida por coordenadas, sem GPU (02/12/2026).
// Custo: Huber (2 mm) das distâncias nos dois sentidos (pele do Tripo -> nossa malha; centro de cada triângulo nosso
// à mostra -> pele do Tripo, pesado pela área). Cada nó de tabela só mexe numa faixa de altura (Catmull-Rom: do nó
// i-2 ao i+2), então só a faixa é recalculada. Passos que pioram são desfeitos na hora.
// node bancada/destilar/ajustar.mjs [passadas=3] [grupos=tabelas,marcas,partes]
import { writeFileSync } from 'node:fs'
import { prepararContexto, nossaMalha, avaliar, resumo } from './objetivo.mjs'
import { gradeTriangulos, distancias } from './distancia.mjs'
import { escrever } from './escrever-forma.mjs'

const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const { TABELAS, montarTripo } = await import(ARQ.href + '?' + Date.now())
const D = structuredClone(TABELAS)
const PASSADAS = Number(process.argv[2] ?? 3)
const GRUPOS = (process.argv[3] ?? 'tabelas,marcas,partes').split(',')
const NOTA = process.env.NOTA ?? ''
const ctx = prepararContexto({ densidadeT: 10 })
const NU = 96, NV = 126, K = 0.002
const hub = (d) => (d < K ? d * d / (2 * K) : d - K / 2)

// pontos do Tripo ordenados por altura
const ordT = [...Array(ctx.ptsT.length / 3).keys()].sort((a, b) => ctx.ptsT[a * 3 + 1] - ctx.ptsT[b * 3 + 1])
const yT = ordT.map((i) => ctx.ptsT[i * 3 + 1])
const nT = ordT.length
const busca = (y) => { let a = 0, b = yT.length; while (a < b) { const m = (a + b) >> 1; if (yT[m] < y) a = m + 1; else b = m } return a }

function dentroOutra(F, N, t, x, y, z) {
  const pt = N.parte[t]
  if (y < -0.038) return true
  if (pt === 0 || pt === 3) {
    // reaproveita os testes de objetivo.mjs pela avaliação completa seria lento: versão local
    const P = F.PESCOCO, py = -y / F.S
    if (pt === 0 && py >= P.topo && py <= P.topo + P.comp) {
      const w = py < P.alarga ? P.larg : P.larg + (py - P.alarga) * P.abre
      const zf = py < P.desce ? P.frente : P.frente - (py - P.desce) * P.recua, zt = py < P.desce ? P.tras : P.tras - (py - P.desce) * P.recuaTras
      const m = (zf + zt) / 2, d = (zf - zt) / 2
      if ((x * 1000 / (w - 1)) ** 2 + ((z * 1000 - m) / (d - 1)) ** 2 < 1) return true
    }
    if (pt === 3 && py >= F.TOPO && py <= F.BASE) {
      const W = F.LARGURA(py) - 1, M = F.MEIO(py), fx = Math.abs(x * 1000), sx = z * 1000
      if (W > 0) {
        if (sx >= M) { const n = F.CHATO(py), p = F.PLANO(py) - M - 1; if (p > 0 && Math.pow(fx / W, n) + Math.pow((sx - M) / p, n) < 1) return true }
        else { const n = F.CHATO_NUCA(py), p = M - F.NUCA(py) - 1; if (p > 0 && Math.pow(fx / W, n) + Math.pow((M - sx) / p, n) < 1) return true }
      }
    }
  }
  return false
}

let A0 = null
function custoFaixa(y0, y1) {
  const F = montarTripo(D)
  const N = nossaMalha(F, { nu: NU, nv: NV })
  const Go = gradeTriangulos(N.pos, N.tris, 0.004)
  const a = busca(y0), b = busca(y1)
  const sub = new Float32Array((b - a) * 3)
  for (let k = a; k < b; k++) for (let c = 0; c < 3; c++) sub[(k - a) * 3 + c] = ctx.ptsT[ordT[k] * 3 + c]
  let sT = 0
  for (const d of distancias(Go, sub, 0.04)) sT += hub(d)
  // centros dos nossos triângulos na faixa
  const P = N.pos, T = N.tris, cs = [], ar = []
  let area = 0
  for (let t = 0; t < T.length / 3; t++) {
    const i = T[t * 3] * 3, j = T[t * 3 + 1] * 3, k = T[t * 3 + 2] * 3
    const cy = (P[i + 1] + P[j + 1] + P[k + 1]) / 3
    const e1 = [P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]], e2 = [P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]]
    const A = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2
    if (cy < y0 || cy >= y1) continue
    const cx = (P[i] + P[j] + P[k]) / 3, cz = (P[i + 2] + P[j + 2] + P[k + 2]) / 3
    if (dentroOutra(F, N, t, cx, cy, cz)) continue
    cs.push(cx, cy, cz); ar.push(A); area += A
  }
  let sO = 0
  const dO = distancias(ctx.Gt, Float32Array.from(cs), 0.04)
  for (let k = 0; k < dO.length; k++) sO += ar[k] * hub(dO[k])
  return (sT / nT + sO / A0) / 2 * 1000 + regulariza()
}
// suavidade: segunda diferença de cada tabela (as listras horizontais da 1ª versão vinham do ruído nó a nó)
const LAMBDA = { PERFIL: 0.001, PLANO: 0.001, LARGURA: 0.001, MEIO: 0.0005, NUCA: 0.001, CHATO: 0.4, CHATO_NUCA: 0.4, LARGO_BOSSA: 0.0003 }
function regulariza() {
  let s = 0
  for (const [k, l] of Object.entries(LAMBDA)) { const t = D[k]; for (let i = 2; i < t.length - 2; i++) s += l * (t[i - 1][1] - 2 * t[i][1] + t[i + 1][1]) ** 2 }
  return s * Number(process.env.SUAVE ?? 1)
}
{ // área de referência (toda a malha à mostra)
  A0 = 1; const F = montarTripo(D), N = nossaMalha(F, { nu: NU, nv: NV }); let s = 0
  for (let t = 0; t < N.tris.length / 3; t++) { const P = N.pos, T = N.tris, i = T[t * 3] * 3, j = T[t * 3 + 1] * 3, k = T[t * 3 + 2] * 3
    const e1 = [P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]], e2 = [P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]]
    s += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2 }
  A0 = s * 0.8
}

// os parâmetros: [rótulo, ler, escrever, passo inicial, faixa de altura (m) ou null = tudo, limites]
const params = []
const TAB = { PERFIL: 1, PLANO: 1, LARGURA: 1, MEIO: 1.5, NUCA: 1, CHATO: 0.12, CHATO_NUCA: 0.12, LARGO_BOSSA: 2 }
const LIM = { CHATO: [1.3, 5], CHATO_NUCA: [1.3, 5], LARGURA: [0, 200], LARGO_BOSSA: [2, 120] }
if (GRUPOS.includes('tabelas')) for (const [k, passo] of Object.entries(TAB)) {
  const t = D[k]
  for (let i = 1; i < t.length - 1; i++) { // as pontas (polos) ficam presas
    const h0 = t[Math.max(0, i - 2)][0], h1 = t[Math.min(t.length - 1, i + 2)][0]
    params.push([`${k}[${t[i][0]}]`, () => D[k][i][1], (v) => { D[k][i][1] = v }, passo, [(h0 - 8) / 1000, (h1 + 8) / 1000], LIM[k]])
  }
}
const campos = (nome, o, chaves, passo, faixa) => { for (const c of chaves) params.push([`${nome}.${c}`, () => o()[c], (v) => { o()[c] = v }, passo[c] ?? 1, faixa ? faixa() : null, null]) }
if (GRUPOS.includes('marcas')) for (const lista of ['MARCAS', 'LADOS', 'MARCAS_LADO']) for (let i = 0; i < D[lista].length; i++) {
  const m = () => D[lista][i]
  const faixa = () => [(m().h - 2.5 * m().ry - 10) / 1000, (m().h + 2.5 * m().ry + 10) / 1000]
  campos(`${lista}[${i}]`, m, Object.keys(m()).filter((c) => c !== 'nome'), { th: 0.05, dth: 0.03, a: 0.5, fx: 1, h: 1, rx: 1, ry: 1 }, faixa)
}
if (GRUPOS.includes('partes')) {
  campos('ORELHA', () => D.ORELHA, ['h', 'sz', 'raiz', 'a', 'b', 'abre', 'base'], { abre: 0.04, base: 0.01 }, () => [(D.ORELHA.h - D.ORELHA.a - 15) / 1000, (D.ORELHA.h + D.ORELHA.a + 15) / 1000])
  campos('PESCOCO', () => D.PESCOCO, ['larg', 'alarga', 'abre', 'frente', 'tras', 'desce', 'recua', 'recuaTras'], { abre: 0.1, recua: 0.05, recuaTras: 0.05 }, () => [-0.04, 0.03])
  if (D.GLOBO.rx > 1) campos('GLOBO', () => D.GLOBO, ['fx', 'h', 'rx', 'ry', 'rz', 'frente'], { }, () => [(D.GLOBO.h - 30) / 1000, (D.GLOBO.h + 30) / 1000])
}
const preso = (v, L) => (L ? Math.max(L[0], Math.min(L[1], v)) : v)
// o plano nunca à frente do perfil
const coerente = () => { for (let i = 0; i < D.PLANO.length; i++) if (D.PLANO[i][1] > D.PERFIL[i][1]) return false; return true }

const log = (s) => { console.log(s); writeFileSync('/home/joabe/Projetos/agentes/maresia-jogo/.workers/neto/destilar/ajuste.log', s + '\n', { flag: 'a' }) }
const antes = resumo(avaliar(montarTripo(D), ctx, { nu: 160, nv: 210, densidadeO: 20 }))
log(`antes: chamfer ${antes.chamfer.toFixed(2)} mm, p95 ${antes.p95.toFixed(2)} mm, >2mm ${(antes.acima2mm * 100).toFixed(1)}% (${params.length} parâmetros)`)
for (let pass = 0; pass < PASSADAS; pass++) {
  const esc = [1, 0.5, 0.25, 0.125][pass] ?? 0.1
  let melhorou = 0
  for (const [nome, ler, escr, passo, faixa, L] of params) {
    const [y0, y1] = faixa ?? [-0.05, 0.25]
    const c0 = custoFaixa(y0, y1), v0 = ler()
    let best = c0, bv = v0
    for (const s of [1, -1]) {
      let v = v0
      for (let k = 0; k < 4; k++) {
        const nv = preso(v + s * passo * esc, L); if (nv === v) break
        escr(nv); if (!coerente()) { escr(bv); break }
        const c = custoFaixa(y0, y1)
        if (c < best - 1e-6) { best = c; bv = nv; v = nv } else break
      }
      escr(bv)
      if (bv !== v0) break
    }
    if (bv !== v0) melhorou++
  }
  const r = resumo(avaliar(montarTripo(D), ctx, { nu: 160, nv: 210, densidadeO: 20 }))
  log(`passada ${pass + 1}: chamfer ${r.chamfer.toFixed(2)} mm, p95 ${r.p95.toFixed(2)} mm, >2mm ${(r.acima2mm * 100).toFixed(1)}%, ${melhorou} parâmetros mudaram`)
  escrever(D, ARQ, NOTA || `Ajustado: chamfer ${antes.chamfer.toFixed(2)} -> ${r.chamfer.toFixed(2)} mm, p95 ${antes.p95.toFixed(2)} -> ${r.p95.toFixed(2)} mm.`)
}
