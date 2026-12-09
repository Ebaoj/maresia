// O mapa de RESTO (02/12/2026): onde a nossa forma não chega na pele do Tripo (erro > 2 mm), por região do rosto,
// e os mapas de relevo (frente, lado, trás): diferença de altura entre a pele do Tripo e a nossa, célula de 2 mm.
// node bancada/destilar/resto.mjs pasta-de-saida
import { writeFileSync, mkdirSync } from 'node:fs'
import { prepararContexto, avaliar, resumo } from './objetivo.mjs'
import { amostrarMalha } from './distancia.mjs'
import { amostrar } from './tripo-cabeca.mjs'
import { peleExterna } from './pele-externa.mjs'

// regiões (mm, no referencial das tabelas); a primeira que casa vence
export const REGIOES = [
  ['orelha', (x, h, z, o) => o],
  ['pescoco', (x, h, z) => h < 4 && z < 70],
  ['olhos e palpebras', (x, h, z) => x > 15 && x < 60 && h > 91 && h < 117 && z > 60],
  ['sobrancelha', (x, h, z) => x > 5 && x < 64 && h >= 117 && h < 140 && z > 60],
  ['nariz', (x, h, z) => x < 24 && h > 57 && h < 100 && z > 100],
  ['labios', (x, h, z) => x < 36 && h > 31 && h <= 57 && z > 85],
  ['queixo', (x, h, z) => x < 32 && h <= 31 && z > 70],
  ['bochecha', (x, h, z) => x < 72 && h > 20 && h <= 91 && z > 40],
  ['mandibula', (x, h, z) => h <= 45 && z > 10],
  ['testa', (x, h, z) => x < 60 && h >= 140 && h < 180 && z > 70],
  ['cranio (sob o cabelo)', (x, h, z) => h >= 130],
  ['nuca', (x, h, z) => z < 0],
  ['tempora e lado', () => true],
]
export function regiao(x, h, z, o = false) { x = Math.abs(x); for (const [n, f] of REGIOES) if (f(x, h, z, o)) return n }

export function tabelaResto(F, ctx) {
  const R = avaliar(F, ctx, { nu: 160, nv: 210, densidadeO: 20 })
  const por = new Map()
  const add = (n, d, lado) => { if (!por.has(n)) por.set(n, { T: [], O: [] }); por.get(n)[lado].push(d * 1000) }
  for (let i = 0; i < R.dT.length; i++) add(regiao(ctx.ptsT[i * 3] * 1000, ctx.ptsT[i * 3 + 1] * 1000, ctx.ptsT[i * 3 + 2] * 1000, !!ctx.orelhaT[i]), R.dT[i], 'T')
  for (let i = 0; i < R.dO.length; i++) add(regiao(R.ptsO[i * 3] * 1000, R.ptsO[i * 3 + 1] * 1000, R.ptsO[i * 3 + 2] * 1000, R.parteO[i] === 1 || R.parteO[i] === 2), R.dO[i], 'O')
  const linhas = []
  for (const [n] of REGIOES) {
    const r = por.get(n); if (!r) continue
    const todos = [...r.T, ...r.O].sort((a, b) => a - b)
    const m = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0)
    linhas.push({ regiao: n, pontos: todos.length, tripoParaNos: m(r.T), nosParaTripo: m(r.O), p95: todos[Math.floor(0.95 * todos.length)] ?? 0, acima2mm: todos.filter((v) => v > 2).length / todos.length, areaAcima2mmCm2: [...r.T].filter((v) => v > 2).length / ctx.densidadeT })
  }
  return { geral: resumo(R), linhas, R }
}

// relevo: para cada célula (2 mm) do plano de projeção, a pele mais à frente (ou ao lado, ou atrás)
function relevo(p, eixoP, sinal, eixoH, eixoV, cel = 2, lim = [-110, 110, -40, 240]) {
  const nx = Math.round((lim[1] - lim[0]) / cel), ny = Math.round((lim[3] - lim[2]) / cel)
  const g = new Float32Array(nx * ny).fill(NaN)
  for (let i = 0; i < p.length; i += 3) {
    const a = Math.floor((p[i + eixoH] * 1000 - lim[0]) / cel), b = Math.floor((lim[3] - p[i + eixoV] * 1000) / cel)
    if (a < 0 || b < 0 || a >= nx || b >= ny) continue
    const v = sinal * p[i + eixoP] * 1000, k = b * nx + a
    if (!(g[k] >= v)) g[k] = v
  }
  return { g, nx, ny }
}
export function mapasRelevo(F, ctx, malha) {
  const am = amostrar(ctx.A.cab, 0, 150, 3)
  const ok = peleExterna(am.p)
  const t = []; for (let i = 0; i < ok.length; i++) if (ok[i] && am.p[i * 3 + 1] > -0.038) t.push(am.p[i * 3], am.p[i * 3 + 1], am.p[i * 3 + 2])
  const pt = Float32Array.from(t)
  const nossa = amostrarMalha(malha.pos, malha.tris, 150, 5).p
  const out = {}
  for (const [nome, eixoP, sinal, eixoH] of [['frente', 2, 1, 0], ['lado', 0, 1, 2], ['tras', 2, -1, 0]]) {
    const a = relevo(pt, eixoP, sinal, eixoH, 1), b = relevo(nossa, eixoP, sinal, eixoH, 1)
    const d = new Float32Array(a.g.length)
    for (let k = 0; k < d.length; k++) d[k] = a.g[k] - b.g[k]
    out[nome] = { nx: a.nx, ny: a.ny, tripo: Array.from(a.g), nosso: Array.from(b.g), dif: Array.from(d) }
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pasta = process.argv[2]; mkdirSync(pasta, { recursive: true })
  const { TRIPO } = await import('../cabeca-forma-tripo.js?' + Date.now())
  const ctx = prepararContexto(); ctx.densidadeT = 10
  const T = tabelaResto(TRIPO, ctx)
  console.log('geral', Object.entries(T.geral).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' | '))
  for (const l of T.linhas) console.log(l.regiao.padEnd(24), `n ${String(l.pontos).padStart(5)}  T->N ${l.tripoParaNos.toFixed(2)}  N->T ${l.nosParaTripo.toFixed(2)}  p95 ${l.p95.toFixed(1)}  >2mm ${(100 * l.acima2mm).toFixed(0)}%  área>2mm ${l.areaAcima2mmCm2.toFixed(1)} cm²`)
  const M = mapasRelevo(TRIPO, ctx, T.R.malha)
  writeFileSync(pasta + '/resto.json', JSON.stringify({ geral: T.geral, linhas: T.linhas }, null, 1))
  writeFileSync(pasta + '/relevo.json', JSON.stringify(M))
}
