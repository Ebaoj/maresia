// Fotos da comparação (Tripo x nosso, mesma câmera) pelo Chromium com SwiftShader (o lab não tem GPU).
// node bancada/destilar/fotos.mjs pasta [vistas=frente,tres,perfil,cima,costas] [quem=tripo,nosso] [extra=&mat=normal]
import { chromium } from '/home/joabe/.local/lib/pw/node_modules/playwright-core/index.mjs'
import { readdirSync, mkdirSync } from 'node:fs'
const [pasta, vistas = 'frente,tres,perfil,cima,costas', quem = 'tripo,nosso', extra = ''] = process.argv.slice(2)
mkdirSync(pasta, { recursive: true })
const pw = readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((n) => /^chromium-\d+$/.test(n)).sort().pop()
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/${pw}/chrome-linux64/chrome`, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (const q of quem.split(',')) for (const v of vistas.split(',')) {
  const p = await b.newPage({ viewport: { width: 600, height: 660 } })
  p.on('console', (m) => { if (m.type() === 'error') console.log(q, v, m.text()) })
  p.on('pageerror', (e) => console.log(q, v, 'ERRO', e.message))
  await p.goto(`http://127.0.0.1:5198/bancada/destilar/comparar.html?quem=${q}&vista=${v}${extra}`, { waitUntil: 'commit' })
  await p.waitForFunction(() => window.__pronto, null, { timeout: 240000 })
  const tri = await p.evaluate(() => window.__tri)
  if (tri) console.log(q, v, 'triângulos', tri)
  await p.screenshot({ path: `${pasta}/${q}-${v}.png`, timeout: 120000 }); await p.close()
}
await b.close()
