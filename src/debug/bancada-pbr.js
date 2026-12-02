// Bancada da chave ?pbr=1 (docs/specs/2026-12-02-pbr-chave.md): as 9 texturas em cubos e esferas pintadas pelo
// toon() + texturizar() do jogo e convertidas pelo mesmo caminho do jogo (renderizador.js), mais um bloco de cópias
// com cor por cópia e o metal das esculturas. ?pbr=0 mostra o MaterialPintado (sem o filtro de quadrinho).
// Abrir: npm run dev e /bancada-pbr.html (só WebGPU). window.__resultado = { pronto, erros }.
import * as THREE from 'three'
import { criarRenderizador, prepararCenaWebgpu, modulo } from '../render/renderizador.js'
import { ligarPbr, lerChavePbr, precarregarPbr } from '../render/pbr.js'
import { sincronizarPbr } from '../render/pbr-tsl.js'
import { AmbientePbr } from '../render/ambiente-pbr.js'
import { toon, texturizar } from '../materiais.js'
import { materialMetal } from '../mundo/marcos1932/metal.js'
import { paletaDaHora } from '../mundo/ceu.js'
import { PADRAO } from '../config.js'
import { fragTomPbr } from '../pos/aranhaverso-gpu.js'
import { uvTela } from '../render/gpu/comum.js'

const q = new URLSearchParams(location.search)
const pbr = q.get('pbr') === null ? true : lerChavePbr(location.search)
const info = document.getElementById('info')
window.__resultado = { pronto: false, erros: [] }
const cfg = JSON.parse(JSON.stringify(PADRAO))
cfg.desempenho.renderizador = 'webgpu'
if (q.has('forca')) cfg.estilo.pbrTexForca = Number(q.get('forca'))

async function iniciar() {
  const canvas = document.getElementById('tela')
  const { renderer, webgpu } = await criarRenderizador(cfg, canvas)
  if (!webgpu) { info.textContent = 'sem WebGPU'; window.__resultado.erros.push('sem WebGPU'); return }
  ligarPbr(pbr)
  if (pbr && !q.has('semPrecarregar')) await precarregarPbr() // como main.js
  renderer.setPixelRatio(1)
  renderer.setSize(innerWidth, innerHeight, false)
  const cena = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200)
  camera.position.set(0, 4.5, 13)
  camera.lookAt(0, 0.8, 0)
  const sol = new THREE.DirectionalLight(0xfff1dd, 3)
  sol.position.set(-6, 8, -5) // contra a câmera: o lado que se vê fica na sombra
  sol.castShadow = true
  cena.add(sol)
  const hemi = new THREE.HemisphereLight(0xa9cbe6, 0x8a7a60, 1 * (pbr ? cfg.estilo.pbrCeu : 1))
  cena.add(hemi)
  const ambiente = pbr && !q.has('semAmbiente') ? new AmbientePbr(renderer, cena, modulo()) : null

  const nomes = ['areia', 'cal', 'folha', 'madeira', 'palha', 'pedra', 'telha', 'tronco', 'vela']
  const cores = ['#e8d3a8', '#f2ece0', '#6f8f4a', '#9a6a44', '#c9a56a', '#9b958a', '#b8573a', '#8a7a68', '#efe6d2']
  nomes.forEach((nome, i) => {
    const m = texturizar(toon(cores[i], { semCache: true }), { topo: nome, tam: 2 })
    const x = (i - 4) * 1.6
    const cubo = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), m)
    cubo.position.set(x, 0.6, 0)
    cubo.castShadow = cubo.receiveShadow = true
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.6, 48, 24), m)
    bola.position.set(x, 0.6, 2)
    bola.castShadow = bola.receiveShadow = true
    cena.add(cubo, bola)
  })
  // cópias com cor por cópia (o caminho de matrizInstancia)
  const copias = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), texturizar(toon('#ffffff', { semCache: true }), { topo: 'madeira', tam: 2 }), 6)
  for (let i = 0; i < 6; i++) {
    copias.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i - 2.5) * 1.2, 0.25, 4))
    copias.setColorAt(i, new THREE.Color().setHSL(i / 6, 0.5, 0.6))
  }
  cena.add(copias)
  const metal = new THREE.Mesh(new THREE.TorusKnotGeometry(0.5, 0.18, 128, 16), materialMetal('#3a3632'))
  metal.geometry.setAttribute('aNormalForma', metal.geometry.attributes.normal.clone())
  metal.geometry.setAttribute('aCurva', new THREE.BufferAttribute(new Float32Array(metal.geometry.attributes.position.count), 1))
  metal.position.set(0, 2.4, 0)
  cena.add(metal)
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), texturizar(toon('#d9c38f', { semCache: true }), { topo: 'pedra', tam: 2 }))
  chao.rotation.x = -Math.PI / 2
  chao.receiveShadow = true
  cena.add(chao)

  // como no jogo: a cena num alvo com duas saídas (cor e gLuz) e o tom do PBR (aranhaverso-gpu.js) até a tela
  const W = modulo()
  const rt = new W.RenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, count: 2 })
  rt.textures[0].name = 'output'
  rt.textures[1].name = 'gLuz'
  const mrtCena = W.mrt({ output: W.output, gLuz: W.vec4(0, 0, 0, 1) })
  const uExpo = W.uniform(1), uTom = W.uniform(0)
  const matTom = new W.NodeMaterial()
  matTom.fragmentNode = fragTomPbr(W, { value: rt.textures[0] }, uExpo, uTom, uvTela())
  matTom.depthTest = matTom.depthWrite = false
  const quad = new W.QuadMesh(matTom)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  renderer.backend.device.addEventListener('uncapturederror', (e) => window.__resultado.erros.push(String(e.error?.message || e.error).split('\n')[0]))
  let n = 0
  const quadro = () => {
    requestAnimationFrame(quadro)
    sincronizarPbr(cfg)
    if (ambiente) ambiente.atualizar(paletaDaHora(15), 15, cfg)
    window.__resultado.etapa = 'desenho ' + n
    prepararCenaWebgpu(cena)
    cena.updateMatrixWorld()
    metal.rotation.y += 0.01
    renderer.setRenderTarget(rt)
    renderer.setMRT(mrtCena)
    renderer.render(cena, camera)
    renderer.setMRT(null)
    renderer.setRenderTarget(null)
    quad.render(renderer)
    window.__resultado.quadros = ++n
    if (n === 3) {
      const tipos = new Set()
      cena.traverse((o) => { if (o.material) tipos.add(o.material.isMaterialPbr ? 'PBR' : o.material.isMeshToonNodeMaterial ? 'pintado' : o.material.type) })
      window.__resultado.materiais = [...tipos]
      // foto pelo alvo (a captura da tela não pega o canvas do WebGPU sem janela): cor linear -> sRGB, 320 x 180
      fotoDoAlvo(renderer, rt).then((url) => { window.__resultado.foto = url; window.__resultado.pronto = true })
      info.textContent = `${pbr ? 'PBR (?pbr=1)' : 'pintado (?pbr=0)'}\nmateriais: ${[...tipos].join(', ')}\nerros: ${window.__resultado.erros.length}`
    }
  }
  quadro()
}
iniciar().catch((e) => { window.__resultado.erros.push(String(e)); info.textContent = String(e) })

async function fotoDoAlvo(renderer, rt) {
  const w = rt.width, h = rt.height
  const px = await renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h, 0)
  const meio = (v) => { // meia precisão -> número
    const s = (v & 0x8000) ? -1 : 1, e = (v >> 10) & 0x1f, f = v & 0x3ff
    return e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? 0 : s * 2 ** (e - 15) * (1 + f / 1024)
  }
  const ler = px instanceof Uint16Array ? meio : (v) => v
  const L = 320, A = 180
  const c = document.createElement('canvas'); c.width = L; c.height = A
  const ctx = c.getContext('2d'); const img = ctx.createImageData(L, A)
  const tom = (x) => { x = Math.max(0, x); x = x / (1 + x); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)) }
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const sx = Math.floor(x * w / L), sy = Math.floor(y * h / A)
    const i = (sy * w + sx) * 4, o = (y * L + x) * 4
    for (let k = 0; k < 3; k++) img.data[o + k] = tom(ler(px[i + k]))
    img.data[o + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}
