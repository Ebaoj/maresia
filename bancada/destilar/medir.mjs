// Fatia a pele de fora da cabeça do Tripo a cada 2 mm e mede, em cada fatia, os parâmetros das nossas tabelas
// (02/12/2026). Saída: JSON com uma linha por fatia (h em mm acima do queixo; z em mm, + para a frente; x em mm).
//   PERFIL  o z mais à frente no meio (|x| < 2,5 mm)          NUCA  o z mais atrás no meio
//   LARGURA o maior |x| (sem a orelha)                         MEIO  o z onde a largura é máxima
//   CHATO e PLANO   a superelipse da frente ajustada aos pontos fora da saliência do meio (|x| > 0,4 da largura):
//                   (|x|/W)^n + ((z - M)/(PLANO - M))^n = 1, n e PLANO por mínimos quadrados (n em grade)
//   CHATO_NUCA      o mesmo para trás, com o fundo preso na NUCA
//   LARGO_BOSSA     a meia largura da saliência do meio (nariz, lábios, queixo): o excesso sobre a superelipse
//                   ajustado por (PERFIL - PLANO)·(0,5 + 0,5·cos(pi·|x|/L))
// node bancada/destilar/medir.mjs saida.json
import { writeFileSync } from 'node:fs'
import { prepararAlvo } from './alvo.mjs'

// acima desta altura (mm) a frente não tem saliência: testa e crânio (a sobrancelha do Tripo fica em ~120 mm)
export const SEM_BOSSA = 123
export function medirFatias(A, { passo = 2, de = -16, ate = 232 } = {}) {
  const p = A.pts, linhas = []
  for (let h = de; h <= ate; h += passo) {
    const y = h / 1000
    const F = []
    for (let i = 0; i < p.length / 3; i++) if (!A.orelha[i] && Math.abs(p[i * 3 + 1] - y) <= 0.0012) F.push([Math.abs(p[i * 3]) * 1000, p[i * 3 + 2] * 1000])
    if (F.length < 12) continue
    const meio = F.filter(([x]) => x < 2.5)
    const PERFIL = meio.length ? Math.max(...meio.map((q) => q[1])) : null
    const NUCA = meio.length ? Math.min(...meio.map((q) => q[1])) : null
    const xs = F.map((q) => q[0]).sort((a, b) => a - b)
    const W = xs[Math.floor(xs.length * 0.995)]
    const largos = F.filter(([x]) => x > 0.96 * W)
    const M = largos.reduce((s, q) => s + q[1], 0) / largos.length
    // frente
    const fr = F.filter(([x, z]) => z > M && x > 0.4 * W && x < W)
    // o plano nunca passa à frente do perfil; acima da sobrancelha (testa e crânio, sem saliência) é o próprio perfil
    let melhor = { e: Infinity, n: 2, P: PERFIL ?? M + 1 }
    for (let n = 1.5; n <= 4.01; n += 0.05) {
      let sn = 0, sd = 0
      for (const [x, z] of fr) { const g = Math.pow(Math.max(0, 1 - Math.pow(x / W, n)), 1 / n); sn += (z - M) * g; sd += g * g }
      let prof = sd > 0 ? sn / sd : 0
      if (PERFIL !== null) prof = h > SEM_BOSSA ? PERFIL - M : Math.min(prof, PERFIL - M)
      let e = 0; for (const [x, z] of fr) { const g = Math.pow(Math.max(0, 1 - Math.pow(x / W, n)), 1 / n); e += (z - M - prof * g) ** 2 }
      if (fr.length > 5 && e < melhor.e) melhor = { e, n, P: M + prof }
    }
    // trás
    const tr = F.filter(([x, z]) => z < M && x < W)
    let mT = { e: Infinity, n: 2 }
    if (NUCA !== null) for (let n = 1.5; n <= 4.01; n += 0.05) {
      let e = 0
      for (const [x, z] of tr) { const g = Math.pow(Math.max(0, 1 - Math.pow(x / W, n)), 1 / n); e += (z - (M - (M - NUCA) * g)) ** 2 }
      if (tr.length > 5 && e < mT.e) mT = { e, n }
    }
    // saliência do meio
    const B = (PERFIL ?? melhor.P) - melhor.P
    let L = 0.3 * W
    if (B > 0.5) {
      let eL = Infinity
      const c = F.filter(([x, z]) => z > M && x < 0.6 * W)
      for (let l = 3; l <= 0.7 * W; l += 0.5) {
        let e = 0
        for (const [x, z] of c) {
          const g = Math.pow(Math.max(0, 1 - Math.pow(x / W, melhor.n)), 1 / melhor.n), base = M + (melhor.P - M) * g
          const q = Math.min(1, x / l), pred = base + B * (q < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * q) : 0)
          e += (z - pred) ** 2
        }
        if (e < eL) { eL = e; L = l }
      }
    }
    linhas.push({ h, n: F.length, PERFIL, PLANO: melhor.P, LARGURA: W, MEIO: M, NUCA, CHATO: melhor.n, CHATO_NUCA: mT.n, LARGO_BOSSA: L })
  }
  return linhas
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const A = prepararAlvo()
  const L = medirFatias(A)
  writeFileSync(process.argv[2] ?? '/dev/stdout', JSON.stringify(L, null, 0))
  for (const l of L) if (l.h % 10 === 0) console.error(Object.entries(l).map(([k, v]) => k + '=' + (v === null ? '-' : +v.toFixed(1))).join(' '))
}
