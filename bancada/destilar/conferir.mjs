// Distância entre a forma tripo (cabeca-forma-tripo.js) e a pele do Tripo. node bancada/destilar/conferir.mjs
import { prepararContexto, avaliar, resumo } from './objetivo.mjs'
const { TRIPO } = await import('../cabeca-forma-tripo.js?' + Date.now())
const ctx = prepararContexto()
const t0 = Date.now()
const R = avaliar(TRIPO, ctx, { nu: 160, nv: 210, densidadeO: 20 })
const s = resumo(R)
console.log(Object.entries(s).map(([k, v]) => `${k} ${v.toFixed(k === 'acima2mm' ? 3 : 2)}`).join(' | '), `(${Date.now() - t0} ms)`)
