// A distância entre a nossa cabeça (uma forma de criarForma) e a pele de fora do Tripo, em mm (02/12/2026).
// Nos dois sentidos: do Tripo para nós (cada ponto da pele dele até a nossa malha: cabeça, orelhas e pescoço juntos)
// e de nós para o Tripo (cada ponto da nossa malha que fica à mostra até a pele dele). Pontos abaixo do corte do
// pescoço (h < -38 mm) não contam; da nossa malha, não contam os pontos escondidos dentro de outra parte nossa
// (o polo de baixo da cabeça dentro do pescoço, o topo do pescoço dentro da cabeça).
import { prepararAlvo } from './alvo.mjs'
import { gradeTriangulos, distancias, amostrarMalha } from './distancia.mjs'
import { cabeca, orelha, pescoco } from '../cabeca-malha.js'

export const CORTE = -0.038
export function prepararContexto({ densidadeT = 10 } = {}) {
  const A = prepararAlvo()
  const Gt = gradeTriangulos(A.pos, A.peleTris, 0.004)
  // pontos do Tripo (subamostra da pele de fora)
  const passo = Math.max(1, Math.round(30 / densidadeT))
  const pts = [], orelha = []
  for (let i = 0; i < A.pts.length / 3; i += passo) if (A.pts[i * 3 + 1] > CORTE) { pts.push(A.pts[i * 3], A.pts[i * 3 + 1], A.pts[i * 3 + 2]); orelha.push(A.orelha[i]) }
  return { A, Gt, ptsT: Float32Array.from(pts), orelhaT: Uint8Array.from(orelha) }
}

// as partes da nossa malha (geometrias three) num só conjunto de triângulos, com a parte de cada um
export function nossaMalha(F, { nu = 96, nv = 126 } = {}) {
  const gs = [cabeca(nu, nv, F), orelha(1, 32, 12, F), orelha(-1, 32, 12, F), pescoco(F)]
  const pos = [], tris = [], parte = []
  let base = 0
  for (const [k, g] of gs.entries()) {
    const p = g.attributes.position.array
    for (let i = 0; i < p.length; i++) pos.push(p[i])
    const ix = g.index.array
    for (let i = 0; i < ix.length; i++) tris.push(ix[i] + base)
    for (let t = 0; t < ix.length / 3; t++) parte.push(k)
    base += p.length / 3
  }
  return { pos: Float32Array.from(pos), tris: Uint32Array.from(tris), parte: Uint8Array.from(parte) }
}

// dentro do pescoço (o tronco de cone do PESCOCO) ou dentro do anel básico da cabeça (sem marcas)?
function dentroPescoco(F, x, y, z, folga = 0.001) {
  const P = F.PESCOCO, py = F.PY0 - y / F.S
  if (py < P.topo || py > P.topo + P.comp) return false
  const w = py < P.alarga ? P.larg : P.larg + (py - P.alarga) * P.abre
  const zf = py < P.desce ? P.frente : P.frente - (py - P.desce) * P.recua
  const zt = py < P.desce ? P.tras : P.tras - (py - P.desce) * P.recuaTras
  const m = (zf + zt) / 2, d = (zf - zt) / 2
  const fx = x / F.S, sx = F.SX0 + z / F.S, f = folga / F.S
  return (fx / Math.max(1e-6, w - f)) ** 2 + ((sx - m) / Math.max(1e-6, d - f)) ** 2 < 1
}
function dentroCabeca(F, x, y, z, folga = 0.001) {
  const py = F.PY0 - y / F.S
  if (py < F.TOPO || py > F.BASE) return false
  const fx = Math.abs(x / F.S), sx = F.SX0 + z / F.S, f = folga / F.S
  const W = F.LARGURA(py) - f, M = F.MEIO(py)
  if (W <= 0) return false
  if (sx >= M) { const n = F.CHATO(py), p = F.PLANO(py) - M - f; return p > 0 && Math.pow(fx / W, n) + Math.pow((sx - M) / p, n) < 1 }
  const n = F.CHATO_NUCA ? F.CHATO_NUCA(py) : 2, p = M - F.NUCA(py) - f
  return p > 0 && Math.pow(fx / W, n) + Math.pow((M - sx) / p, n) < 1
}

export function avaliar(F, ctx, { nu = 96, nv = 126, densidadeO = 10, maxD = 0.04 } = {}) {
  const N = nossaMalha(F, { nu, nv })
  const Go = gradeTriangulos(N.pos, N.tris, 0.004)
  const dT = distancias(Go, ctx.ptsT, maxD)
  const am = amostrarMalha(N.pos, N.tris, densidadeO, 7)
  const visiveis = [], parteO = []
  for (let i = 0; i < am.p.length / 3; i++) {
    const x = am.p[i * 3], y = am.p[i * 3 + 1], z = am.p[i * 3 + 2], pt = N.parte[am.t[i]]
    if (y < CORTE) continue
    if (pt === 0 && dentroPescoco(F, x, y, z)) continue
    if (pt === 3 && dentroCabeca(F, x, y, z)) continue
    visiveis.push(x, y, z); parteO.push(pt)
  }
  const ptsO = Float32Array.from(visiveis)
  const dO = distancias(ctx.Gt, ptsO, maxD)
  return { dT, dO, ptsO, parteO: Uint8Array.from(parteO), malha: N }
}

const media = (a) => a.reduce((s, v) => s + v, 0) / a.length
const pct = (a, q) => { const s = Float32Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(q * s.length))] }
export function resumo(R) {
  const mT = media(R.dT) * 1000, mO = media(R.dO) * 1000
  const todos = new Float32Array(R.dT.length + R.dO.length); todos.set(R.dT); todos.set(R.dO, R.dT.length)
  return { tripoParaNos: mT, nosParaTripo: mO, chamfer: (mT + mO) / 2, p95: pct(todos, 0.95) * 1000, acima2mm: todos.filter((v) => v > 0.002).length / todos.length }
}
// custo para o ajuste: Huber (quadrático até 2 mm, linear depois), média dos dois sentidos
export function custo(R, k = 0.002) {
  const hub = (a) => { let s = 0; for (const d of a) s += d < k ? d * d / (2 * k) : d - k / 2; return s / a.length }
  return (hub(R.dT) + hub(R.dO)) / 2 * 1000
}
