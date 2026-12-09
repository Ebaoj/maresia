// O alvo da destilação: a pele de fora da cabeça do Tripo, em metros no referencial das tabelas (02/12/2026).
// Uso: const A = prepararAlvo() -> { pos, peleTris (triângulos de pele de fora, plano), cabeloTris, pts (pontos de
// pele de fora, 30/cm²), orelha (1 se o ponto é da orelha), cab (a cabeça do Tripo, de tripo-cabeca.mjs) }
import { cabecaTripo, amostrar } from './tripo-cabeca.mjs'
import { peleExterna } from './pele-externa.mjs'

export const GLB = new URL('../ref/tripo-u10.glb', import.meta.url).pathname
export const RGB = process.env.TRIPO_RGB ?? '/home/joabe/Projetos/agentes/maresia-jogo/.workers/neto/destilar/basecolor.rgb'

// a orelha: pele que sai para o lado além da largura da cabeça logo à frente e atrás dela (medido nas fatias:
// a orelha vai de 45 a 125 mm acima do queixo, de z -38 a +28 mm; a cabeça ali mede ~72 a 83 mm de meia largura)
export function ehOrelha(x, y, z, larguraRef) {
  if (y < 0.040 || y > 0.130 || z < -0.040 || z > 0.030) return false
  return Math.abs(x) > larguraRef(y) + 0.005
}

export function prepararAlvo({ densidade = 30 } = {}) {
  const cab = cabecaTripo({ glb: GLB, rgb: RGB })
  const P = cab.pos
  // triângulos de pele de fora: o centro e os vértices passam pelo filtro da fatia angular
  const pele = cab.tris.filter((_, n) => !cab.cls[n])
  const amostra = new Float32Array(pele.length * 3)
  for (const [k, t] of pele.entries()) for (let c = 0; c < 3; c++) amostra[k * 3 + c] = (P[t[0] * 3 + c] + P[t[1] * 3 + c] + P[t[2] * 3 + c]) / 3
  const okC = peleExterna(amostra, { tol: 0.003 })
  const peleTris = [], cabeloTris = []
  for (const [k, t] of pele.entries()) if (okC[k]) peleTris.push(...t)
  for (const [n, t] of cab.tris.entries()) if (cab.cls[n]) cabeloTris.push(...t)
  const am = amostrar(cab, 0, densidade)
  const ok = peleExterna(am.p)
  const pts = [], nor = []
  for (let i = 0; i < ok.length; i++) if (ok[i]) { pts.push(am.p[i * 3], am.p[i * 3 + 1], am.p[i * 3 + 2]); nor.push(am.n[i * 3], am.n[i * 3 + 1], am.n[i * 3 + 2]) }
  const p = Float32Array.from(pts)
  // largura de referência para separar a orelha: o maior |x| da pele com z fora da faixa da orelha, por fatia de 2 mm
  const ref = new Map()
  for (let i = 0; i < p.length; i += 3) {
    const z = p[i + 2]; if (!((z > 0.025 && z < 0.045) || (z > -0.045 && z < -0.035))) continue
    const f = Math.round(p[i + 1] / 0.002); ref.set(f, Math.max(ref.get(f) ?? 0, Math.abs(p[i])))
  }
  const larguraRef = (y) => { const f = Math.round(y / 0.002); return Math.max(ref.get(f - 1) ?? 0, ref.get(f) ?? 0, ref.get(f + 1) ?? 0) }
  const orelha = new Uint8Array(p.length / 3)
  for (let i = 0; i < orelha.length; i++) orelha[i] = ehOrelha(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], larguraRef) ? 1 : 0
  return { cab, pos: P, peleTris: Uint32Array.from(peleTris), cabeloTris: Uint32Array.from(cabeloTris), pts: p, nor: Float32Array.from(nor), orelha, larguraRef }
}
