// Teste na GPU (WebGPU por software do lab): node bancada/teste/abrir.cjs http://127.0.0.1:<porta>/bancada/teste/aces-gpu.html
// precisa do vite servindo a worktree. Saída VERDE ou VERMELHO.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
;(async () => {
  const exe = process.env.CHROME || undefined
  const b = await chromium.launch({ executablePath: exe, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage()
  const log = []
  p.on('console', (m) => log.push(m.type() + ': ' + m.text().slice(0, 400)))
  p.on('pageerror', (e) => log.push('ERRO ' + e.message.slice(0, 300)))
  await p.goto(process.argv[2], { waitUntil: 'load', timeout: 120000 })
  await p.waitForFunction(() => !document.getElementById('s').textContent.startsWith('rodando'), null, { timeout: 180000 }).catch(() => {})
  console.log((await p.textContent('#s')).slice(0, 1500))
  if (process.argv[3]) await p.locator('#c').screenshot({ path: process.argv[3] }).catch((e) => console.log('foto falhou', e.message))
  console.log(log.filter((l) => !/experimental|vite/.test(l)).slice(0, 15).join('\n'))
  await b.close()
})()
