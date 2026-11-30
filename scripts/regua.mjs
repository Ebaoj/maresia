// Régua do épico leve (docs/specs/2026-11-30-leve-epico.md, fase 1, R5 e R6): numa rodada, o jogo contra as metas de
// scripts/metas.json. Abre o jogo pelo scripts/fluido.mjs (o mesmo Chrome sem janela, 2000 × 1125), tira o
// inventário, conta triângulos e chamadas nos 4 lugares, anda 12 s em cada um e, com FOTOS=pasta, fotografa os 4.
// Enquanto isso, um vigia mede a memória do Mac e derruba o Chrome da medição se a memória livre cair abaixo de 12%
// (em 30/11 o jogo aberto travava o Mac de 8 GB).
//
// uso: RENDERIZADOR=webgpu|webgl [FOTOS=pasta] node scripts/regua.mjs [url] [saida.json]
// sai com 0 se todas as metas passam, 1 se alguma estoura, 2 se a medição não completou.
import { spawn, execSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir, loadavg } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const url = process.argv[2] || 'http://localhost:5195/'
const SAIDA = process.argv[3] || null
const RENDERIZADOR = process.env.RENDERIZADOR || 'webgpu'
const FOTOS = process.env.FOTOS || null
const LIMITE_LIVRE = Number(process.env.LIMITE_LIVRE || 12)
const LUGARES = ['coluna', 'leoes', 'rua', 'campo']
const METAS = JSON.parse(readFileSync(join(AQUI, 'metas.json'), 'utf8'))

const sh = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
const livrePct = () => Number(sh("memory_pressure | awk -F': ' '/free percentage/ {gsub(\"%\",\"\",$2); print $2}'")) || 0
// o sysctl escreve com a vírgula decimal do sistema ("used = 5377,31M")
const swapMB = () => Math.round(Number(sh("sysctl -n vm.swapusage | awk '{print $6}'").replace('M', '').replace(',', '.')) || 0)
const chromeMedicaoMB = () => {
  const pids = sh('pgrep -f maresia-fluido-').split('\n').filter(Boolean)
  if (!pids.length) return 0
  return Math.round(sh(`ps -o rss= -p ${pids.join(',')}`).split('\n').reduce((s, x) => s + (Number(x) || 0), 0) / 1024)
}
// outro Chrome sem janela que não é o desta medição (os do browser-use e os órfãos também pesam)
const outrosHeadless = () => sh("pgrep -f -- '--headless' | xargs -n1 ps -o command= -p 2>/dev/null | grep '/Google Chrome --' | grep -vc maresia-fluido-") | 0

// R6: o estado da máquina antes de medir
const maquina = { load1: +loadavg()[0].toFixed(2), outrosHeadless: Number(outrosHeadless()), livrePct: livrePct(), swapMB: swapMB() }
const motivos = []
if (maquina.load1 > 3) motivos.push(`load ${maquina.load1} > 3`)
if (maquina.outrosHeadless > 0) motivos.push(`${maquina.outrosHeadless} outro(s) Chrome sem janela`)
if (maquina.livrePct < 20) motivos.push(`memória livre ${maquina.livrePct}% < 20%`)
maquina.comparavel = motivos.length === 0
maquina.motivos = motivos
console.log('máquina', JSON.stringify(maquina))
if (!maquina.comparavel) console.log('ATENÇÃO: números absolutos desta rodada não são comparáveis (', motivos.join('; '), '); só vale comparação alternada')

// o vigia de memória
const amostras = []
let derrubou = null
const vigia = setInterval(() => {
  const a = { t: Date.now(), livre: livrePct(), swap: swapMB(), chrome: chromeMedicaoMB() }
  amostras.push(a)
  if (a.chrome > 0 && a.livre < LIMITE_LIVRE && !derrubou) {
    derrubou = `memória livre ${a.livre}% < ${LIMITE_LIVRE}%`
    console.log('VIGIA:', derrubou, '- derrubando o Chrome da medição')
    sh('pkill -f maresia-fluido-')
  }
}, 2000)

// os passos dentro da página. As fotos vêm antes de andar: andar gira a câmera, e depois dele a foto do mesmo lugar
// saía virada para outro lado. SO_FOTOS=1: só o inventário e as fotos (comparar versões)
const SO_FOTOS = process.env.SO_FOTOS === '1'
const passos = [{ fn: 'inventario' }]
if (FOTOS) for (const lugar of LUGARES) passos.push({ foto: join(FOTOS, `${RENDERIZADOR}-${lugar}.png`), lugar })
if (!SO_FOTOS) {
  for (const lugar of LUGARES) passos.push({ fn: 'contagensEm', args: { lugar } })
  passos.push({ fn: 'andar', args: { trechos: LUGARES.map((lugar) => ({ lugar, segundos: 12 })) } })
}
const tmp = mkdtempSync(join(tmpdir(), 'maresia-regua-'))
const arqPassos = join(tmp, 'passos.json')
const arqBruto = join(tmp, 'bruto.json')
writeFileSync(arqPassos, JSON.stringify(passos))

const codigoFluido = await new Promise((resolve) => {
  const p = spawn(process.execPath, [join(AQUI, 'fluido.mjs'), url, arqPassos, arqBruto], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, RENDERIZADOR } })
  p.stdout.on('data', (d) => process.stdout.write(d.toString().split('\n').filter((l) => l.startsWith('estado') || l.startsWith('foto') || l.startsWith('---')).map((l) => l.slice(0, 200) + '\n').join('')))
  p.stderr.on('data', (d) => process.stderr.write(d))
  p.on('exit', resolve)
})
clearInterval(vigia)

let bruto = null
try { bruto = JSON.parse(readFileSync(arqBruto, 'utf8')) } catch { /* não completou */ }
rmSync(tmp, { recursive: true, force: true })

const estado = bruto?.resultados?.find((r) => r.estado)?.estado || {}
const valorDe = (fn) => bruto?.resultados?.filter((r) => r.fn === fn).map((r) => r.valor) || []
const inv = valorDe('inventario')[0] || {}
const cont = Object.fromEntries(valorDe('contagensEm').filter((v) => v && v.lugar).map((v) => [v.lugar, v]))
const trechos = Object.fromEntries((valorDe('andar')[0] || []).map((t) => [t.trecho, t]))
const logs = bruto?.logs || []
// o fluido.mjs guarda só as 50 primeiras linhas do console; a contagem inteira vem à parte
const errosGPU = bruto?.contagemLogs?.gpu ?? logs.filter((l) => /GPUValidationError/.test(l)).length
const excecoes = logs.filter((l) => l.startsWith('[ERRO]')).length

const memoria = {
  picoChromeMB: Math.max(0, ...amostras.map((a) => a.chrome)),
  menorLivrePct: Math.min(100, ...amostras.map((a) => a.livre)),
  swapCresceuMB: amostras.length ? Math.max(...amostras.map((a) => a.swap)) - amostras[0].swap : 0,
}

const medidas = {
  primeiroQuadro_s: estado.primeiroQuadroMs != null ? +(estado.primeiroQuadroMs / 1000).toFixed(1) : null,
  heapJS_MB: inv.heapJS_MB ?? null,
  errosGPU,
}
const porLugar = Object.fromEntries(LUGARES.map((l) => [l, {
  triangulos: cont[l]?.triangulos ?? null, chamadas: cont[l]?.chamadas ?? null,
  p50_ms: trechos[l]?.p50 ?? null, acima50: trechos[l]?.acima50 ?? null,
  fps: trechos[l]?.fps ?? null, p99_ms: trechos[l]?.p99 ?? null, max_ms: trechos[l]?.max ?? null,
}]))

// comparação com as metas
const linhas = []
let estourou = 0
const conferir = (chave, valor, onde = '') => {
  const meta = METAS[chave]
  const ok = valor != null && valor <= meta.max
  if (!ok) estourou++
  linhas.push({ medida: meta.rotulo + (onde ? ` [${onde}]` : ''), valor, meta: `<= ${meta.max}`, ok })
}
for (const [chave, meta] of Object.entries(METAS)) {
  if (chave.startsWith('_')) continue
  if (SO_FOTOS && meta.porLugar) continue
  if (meta.porLugar) for (const l of LUGARES) conferir(chave, porLugar[l][chave], l)
  else conferir(chave, medidas[chave])
}

const completa = codigoFluido === 0 && !!bruto && !derrubou
console.log(`\nRÉGUA ${RENDERIZADOR} ${url}${completa ? '' : '  (MEDIÇÃO INCOMPLETA' + (derrubou ? ': ' + derrubou : '') + ')'}`)
for (const ln of linhas) console.log(`${ln.ok ? 'ok   ' : 'FALHA'}  ${ln.medida.padEnd(58)} ${String(ln.valor).padStart(10)}  ${ln.meta}`)
console.log(`abertura até pronto ${estado.abrir_s} s; memória: pico do Chrome ${memoria.picoChromeMB} MB, menor livre ${memoria.menorLivrePct}%, swap +${memoria.swapCresceuMB} MB`)
console.log('shaders', JSON.stringify(inv.shaders || {}), `| objetos ${inv.objetos}, blocos de cópias ${inv.blocosDeCopias}, materiais ${inv.materiais}, geometria no JS ${inv.geometriaNoJS_MB} MB`)
if (excecoes) console.log(`${excecoes} exceção(ões) no console`)
console.log(estourou ? `${estourou} meta(s) estourada(s)` : 'todas as metas passaram')

if (SAIDA) writeFileSync(SAIDA, JSON.stringify({ quando: new Date().toISOString(), url, renderizador: RENDERIZADOR, maquina, completa, derrubou, estado, medidas, porLugar, memoria, inventario: inv, metas: linhas, logs: logs.slice(0, 30) }, null, 1))
process.exit(!completa ? 2 : estourou ? 1 : 0)
