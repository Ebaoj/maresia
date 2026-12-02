// Grava o mesmo caminho de câmera em vários modos (ex.: o padrão pintado e ?pbr=1) e monta um vídeo lado a lado.
// Passos fixos com o laço pausado (como scripts/bench-caminho.mjs): os dois vídeos mostram exatamente os mesmos quadros.
// uso (numa máquina com GPU, Chrome em /usr/bin/google-chrome, ffmpeg no PATH):
//   node scripts/gravar-lado-a-lado.mjs <url> <pastaSaida> "<rótulo>=<query>" "<rótulo>=<query>" ...
//   ex.: node scripts/gravar-lado-a-lado.mjs http://localhost:5198/ /tmp/video "Pintado=pbr=0" "PBR=pbr=1" (PBR é o padrão desde 02/12)
import { chromium } from 'playwright-core'
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const [url = 'http://localhost:5198/', saida = '/tmp/video', ...modos] = process.argv.slice(2)
const FPS = 30
const DT = 1 / FPS
const L = 960, A = 540
// nome, x, z, yaw0, giro (rad no trecho), andar, segundos
const SEG = [
  ['praca-giro', 4240.84, 2164.09, 0, Math.PI, false, 8],
  ['praca-andar', 4240.84, 2164.09, Math.PI / 2, 0, true, 5],
  ['excelsior', 4174.08, 2101.54, 0, Math.PI / 2, false, 5],
  ['praia-giro', 5409.34, 1128.49, 0, Math.PI, false, 8],
  ['praia-andar', 5300, 1180, -Math.PI / 2, 0, true, 5],
  ['poco-draga', 4942.78, 1283.30, Math.PI, Math.PI / 2, false, 5],
]
// (VulkanFromANGLE, --disable-gpu-vsync ou --disable-frame-rate-limit: o jogo não abria na L4 em 5 min; sem eles abre em ~30 s)
const GPU = ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist']

const lista = (modos.length ? modos : ['Pintado=pbr=0', 'PBR=pbr=1']).map((s) => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)] })
mkdirSync(saida, { recursive: true })
const videos = []
for (const [rotulo, query] of lista) {
  const dir = `${saida}/quadros-${rotulo}`
  mkdirSync(dir, { recursive: true })
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: GPU })
  const p = await b.newPage({ viewport: { width: L, height: A } })
  const erros = []
  p.on('pageerror', (e) => erros.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
  const alvo = url + (url.includes('?') ? '&' : '?') + 'semTelemetria&hora=15' + (query ? '&' + query : '')
  console.log(rotulo, alvo)
  await p.goto(alvo, { timeout: 300000 })
  await p.waitForFunction(() => window.maresia, null, { timeout: 300000 })
  const info = await p.evaluate(async () => {
    await window.maresia.pronto
    await new Promise((r) => setTimeout(r, 15000))
    const m = window.maresia
    m.controle.pausado = true
    m.tamanhoFixo(960, 540)
    const ad = navigator.gpu ? await navigator.gpu.requestAdapter() : null
    return { webgpu: !!ad, adaptador: ad?.info ? `${ad.info.vendor} ${ad.info.architecture} ${ad.info.description}` : null }
  })
  console.log(rotulo, JSON.stringify(info))
  // o canvas não tem o painel
  let q = 0
  for (const [nome, x, z, yaw0, giro, andar, s] of SEG) {
    await p.evaluate(({ x, z, yaw0, DT }) => {
      const m = window.maresia
      for (const k in m.teclas) m.teclas[k] = false
      m.irPara(x, z, yaw0, 10)
      for (let i = 0; i < 90; i++) m.passo(DT) // aquecer: casas montam um bloco por quadro
      m.irPara(x, z, yaw0, 10)
      for (let i = 0; i < 5; i++) m.passo(DT)
    }, { x, z, yaw0, DT })
    const n = Math.round(s * FPS)
    for (let i = 0; i < n; i++) {
      // como src/debug/gravador.js: quadro novo para o WebGPU a cada passo e a leitura do canvas logo depois de
      // desenhar (a captura de tela do Chrome sem janela não pega o canvas do WebGPU)
      const dados = await p.evaluate(({ yaw0, giro, andar, i, n, DT }) => {
        const m = window.maresia
        m.teclas.frente = andar
        m.cam.yaw = yaw0 + giro * i / n
        if (m.webgpu) m.renderer._nodes.nodeFrame.update()
        m.passo(DT)
        return m.canvas.toDataURL('image/jpeg', 0.92)
      }, { yaw0, giro, andar, i, n, DT })
      writeFileSync(`${dir}/${String(q++).padStart(5, '0')}.jpg`, Buffer.from(dados.split(',')[1], 'base64'))
    }
    console.log(rotulo, nome, n, 'quadros')
  }
  console.log(rotulo, 'erros', erros.length, erros.slice(0, 5).join(' | '))
  await b.close()
  const mp4 = `${saida}/${rotulo}.mp4`
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%05d.jpg`,
    '-vf', `drawtext=text='${rotulo}':x=20:y=20:fontsize=34:fontcolor=white:box=1:boxcolor=black@0.5:boxborderw=8`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', mp4])
  videos.push(mp4)
}
if (videos.length >= 2) {
  const ent = videos.flatMap((v) => ['-i', v])
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...ent, '-filter_complex', `hstack=inputs=${videos.length}`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', `${saida}/lado-a-lado.mp4`])
  console.log('pronto', `${saida}/lado-a-lado.mp4`, existsSync(`${saida}/lado-a-lado.mp4`))
}
