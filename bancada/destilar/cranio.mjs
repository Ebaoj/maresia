// A trava de anatomia: o crânio real de uma criança de 7 anos (bancada/ref/cranio-7anos.glb, "Childskull on Table",
// George A. Rauscher, CC BY 4.0, https://sketchfab.com/3d-models/childskull-on-table-eaf46afd0c6b42c9b3419a52f081cdf7;
// crédito obrigatório). Sem mandíbula. 02/12/2026.
// 1. Tira a mesa (tudo abaixo de y = 2 cm), centra no plano de simetria, e encaixa na cabeça do Tripo por escala e
//    translação (y, z): o maior crânio que cabe na calota do Tripo com pele de ESPESSURA_MIN (no máximo 2% abaixo);
//    entre os de mesma escala, o couro a ~6 mm do osso em média. Na escala real (1,0) o crânio NÃO cabe: o Tripo é
//    estilizado (calota alta, rosto baixo; as órbitas do crânio real ficam ~3 cm acima dos olhos dele).
// 2. A espessura da pele em cada direção a partir do centro da cabeça = raio da nossa pele - raio do osso mais de fora.
//    A pele não pode ficar mais fina que ESPESSURA_MIN (3 mm) onde há osso.
import { lerGLBTodas } from './glb-ler.mjs'
import { amostrarMalha } from './distancia.mjs'

const ARQ = new URL('../ref/cranio-7anos.glb', import.meta.url).pathname
export const ESPESSURA_MIN = 0.003, CALOTA = 0.006
export const CENTRO = [0, 0.125, 0]
const PASSO = 3, NA = 120, NE = 60
const cel = (x, y, z) => {
  const d = [x - CENTRO[0], y - CENTRO[1], z - CENTRO[2]], r = Math.hypot(...d)
  const az = (Math.atan2(d[0], d[2]) * 180 / Math.PI + 360) % 360, el = Math.asin(d[1] / r) * 180 / Math.PI + 90
  return [Math.min(NA - 1, Math.floor(az / PASSO)), Math.min(NE - 1, Math.floor(el / PASSO)), r]
}
export function raios(pts) { // raio mais de fora por célula
  const R = new Float32Array(NA * NE)
  for (let i = 0; i < pts.length; i += 3) { const [a, e, r] = cel(pts[i], pts[i + 1], pts[i + 2]); const k = e * NA + a; if (r > R[k]) R[k] = r }
  return R
}
export function ossoCru() {
  const o = []
  for (const m of lerGLBTodas(ARQ)) for (const p of amostrarMalha(m.pos, m.idx, 12, 3).p.reduce((acc, v, i, a) => { if (i % 3 === 0 && a[i + 1] > 0.02) acc.push([a[i], a[i + 1], a[i + 2]]); return acc }, [])) o.push(p)
  // centro do crânio cru: y e z pelo meio da caixa; x de simetria pelo meio da calota (os 40% de cima): embaixo
  // sobra um pedaço da mesa num lado
  let y0 = 9, y1 = -9, z0 = 9, z1 = -9
  for (const p of o) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]) }
  let x0 = 9, x1 = -9
  for (const p of o) if (p[1] > y1 - 0.4 * (y1 - y0)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]) }
  const cx = (x0 + x1) / 2
  return { pts: o.map(([x, y, z]) => [x - cx, y - (y0 + y1) / 2, z - (z0 + z1) / 2]), alto: y1 - y0, fundo: z1 - z0 }
}
// encaixe: escala s e translação (ty, tz) com o couro do Tripo (rPele por célula) a CALOTA do osso na calota
export function encaixar(osso, rPele) {
  let melhor = null
  for (let s = 0.8; s <= 1.6; s += 0.02) for (let ty = 0.06; ty <= 0.2; ty += 0.004) for (let tz = -0.04; tz <= 0.04; tz += 0.004) {
    let e = 0, n = 0, dentro = 0
    for (let i = 0; i < osso.pts.length; i += 7) {
      const [x, y, z] = osso.pts[i], P = [x * s, y * s + ty, z * s + tz]
      if (y < osso.alto * 0.05) continue // só a calota (metade de cima do crânio sem mandíbula)
      const [a, el, r] = cel(...P), rp = rPele[el * NA + a]; if (!rp) continue
      const t = rp - r; e += (t - CALOTA) ** 2; n++; if (t < 0) dentro++
    }
    // o crânio tem de caber no Tripo: no máximo 2% da calota com menos de ESPESSURA_MIN; entre os que cabem, o maior
    let fino = 0
    for (let i = 0; i < osso.pts.length; i += 7) { const [x, y, z] = osso.pts[i]; if (y < osso.alto * 0.05) continue; const P = [x * s, y * s + ty, z * s + tz]; const [a, el, r] = cel(...P), rp = rPele[el * NA + a]; if (rp && rp - r < ESPESSURA_MIN) fino++ }
    const cabe = n && fino / n <= 0.02
    if (n && (!melhor || (cabe && !melhor.cabe) || (cabe === melhor.cabe && (cabe ? s > melhor.s + 1e-9 || (Math.abs(s - melhor.s) < 1e-9 && e / n < melhor.e) : e / n < melhor.e)))) melhor = { s, ty, tz, e: e / n, n, cabe }
  }
  return melhor
}
export function ossoNoLugar(osso, enc) { const o = []; for (const [x, y, z] of osso.pts) o.push(x * enc.s, y * enc.s + enc.ty, z * enc.s + enc.tz); return Float32Array.from(o) }
// espessura da nossa pele sobre o osso, por célula (m); NaN onde não há osso
export function espessura(rNossa, rOsso) {
  const t = new Float32Array(NA * NE).fill(NaN)
  for (let k = 0; k < t.length; k++) if (rOsso[k] && rNossa[k]) t[k] = rNossa[k] - rOsso[k]
  return t
}

// node bancada/destilar/cranio.mjs: encaixa e mede a espessura da pele (Tripo e nossa) sobre o osso
if (import.meta.url === `file://${process.argv[1]}`) {
  const { prepararAlvo } = await import('./alvo.mjs')
  const { nossaMalha } = await import('./objetivo.mjs')
  const { TRIPO } = await import('../cabeca-forma-tripo.js?' + Date.now())
  const A = prepararAlvo()
  const osso = ossoCru(), enc = encaixar(osso, raios(A.pts))
  const pos = ossoNoLugar(osso, enc)
  // calota = osso acima das órbitas (o encaixe é por ela); rosto = o resto (maxila, zigoma, órbitas)
  const cal = [], ros = []
  for (let i = 0; i < pos.length; i += 3) (osso.pts[i / 3][1] > osso.alto * 0.05 ? cal : ros).push(pos[i], pos[i + 1], pos[i + 2])
  const N = nossaMalha(TRIPO, { nu: 160, nv: 210 })
  const nossa = amostrarMalha(N.pos, N.tris.filter((_, i) => N.parte[Math.floor(i / 3)] === 0), 40, 3).p
  const rN = raios(nossa), rT = raios(A.pts)
  const rel = (nome, pts) => {
    const rO = raios(Float32Array.from(pts))
    for (const [quem, r] of [['Tripo', rT], ['nossa', rN]]) {
      const v = Array.from(espessura(r, rO)).filter((x) => !isNaN(x)).sort((a, b) => a - b)
      console.log(`${nome}, pele ${quem}: min ${(v[0] * 1000).toFixed(1)} mm, p5 ${(v[Math.floor(v.length * 0.05)] * 1000).toFixed(1)}, mediana ${(v[Math.floor(v.length / 2)] * 1000).toFixed(1)}, abaixo de ${ESPESSURA_MIN * 1000} mm: ${(100 * v.filter((x) => x < ESPESSURA_MIN).length / v.length).toFixed(1)}% de ${v.length} direções`)
    }
  }
  console.log(`encaixe do crânio: escala ${enc.s.toFixed(2)}, centro em h ${(enc.ty * 1000).toFixed(0)} mm, z ${(enc.tz * 1000).toFixed(0)} mm`)
  rel('calota', cal); rel('rosto', ros)
}
