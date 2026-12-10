// Testador de fluxo da história fora do vitest (docs/specs/2026-12-10-camada-narrativa.md, R12):
//   node scripts/testar-fluxo.mjs [pasta das cenas]
// Lê todos os .json da pasta (padrão: src/narrativa/cenas), roda o testador e sai com código 1 se houver erro.
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { testarFluxo } from '../src/narrativa/testador-fluxo.js'

const pasta = resolve(process.argv[2] || new URL('../src/narrativa/cenas', import.meta.url).pathname)
const arquivos = readdirSync(pasta).filter((f) => f.endsWith('.json')).sort()
const cenas = arquivos.map((f) => JSON.parse(readFileSync(join(pasta, f), 'utf8')))
const r = testarFluxo(cenas)
console.log(`${cenas.length} cena(s) em ${pasta}`)
console.log(`alcançáveis: ${[...r.alcancaveis].join(', ') || '(nenhuma com gatilho)'}`)
console.log(`manuais (só por ?cena=): ${r.manuais.join(', ') || '(nenhuma)'}`)
for (const a of r.avisos) console.log(`aviso: ${a}`)
for (const e of r.erros) console.log(`ERRO: ${e}`)
console.log(r.erros.length ? `${r.erros.length} erro(s)` : 'fluxo sem erro')
process.exit(r.erros.length ? 1 : 0)
