// Bancada da segunda etapa do PBR (docs/specs/2026-12-02-pbr-etapa2.md): as peças de cor própria do jogo, pelos
// mesmos criadores do jogo (grama, oiti, coqueiro, prédio com janela desenhada, areia fina, mar, céu, nuvens e
// fumaça), numa ilha de 10 m com a praia em volta, convertidas pelo mesmo caminho do jogo (renderizador.js) e com o
// tom do PBR (aranhaverso-gpu.js). ?pbr=0 mostra o pintado (sem o filtro de quadrinho, que a bancada não tem).
// ?hora=16 (padrão), ?contra=1 (câmera olhando para o sol: contraluz nas folhas), ?vista=praia ou ceu. Só WebGPU.
// window.__resultado = { pronto, erros, materiais, foto (depois do tom, em sRGB) }.
import * as THREE from 'three'
import { criarRenderizador, prepararCenaWebgpu, modulo } from '../render/renderizador.js'
import { ligarPbr, lerChavePbr, precarregarPbr } from '../render/pbr.js'
import { sincronizarPbr } from '../render/pbr-tsl.js'
import { AmbientePbr } from '../render/ambiente-pbr.js'
import { toon, texturizar } from '../materiais.js'
import { materialPredio } from '../materiais.js'
import { criarCeu } from '../mundo/ceu.js'
import { criarGrama } from '../mundo/grama.js'
import { criarMar } from '../mundo/mar.js'
import { criarAreia } from '../mundo/areia.js'
import { criarParticulas } from '../mundo/particulas.js'
import { materiaisArvores } from '../mundo/vento-arvores.js'
import { pecasDoCoqueiro } from '../mundo/vegetacao.js'
import { oiti } from '../mundo/especies.js'
import { criarAleatorio } from '../utils.js'
import { globais } from '../globais.js'
import { PADRAO } from '../config.js'
import { fragTomPbr } from '../pos/aranhaverso-gpu.js'
import { uvTela } from '../render/gpu/comum.js'

const q = new URLSearchParams(location.search)
const pbr = q.get('pbr') === null ? true : lerChavePbr(location.search)
const hora = Number(q.get('hora') ?? 16)
const info = document.getElementById('info')
window.__resultado = { pronto: false, erros: [] }
const cfg = JSON.parse(JSON.stringify(PADRAO))
cfg.desempenho.renderizador = 'webgpu'
cfg.grama.quantidade = Number(q.get('grama') ?? 60000)

// mapa de alturas 64 x 64 (1 m): a ilha de 10 m em volta de ALVO, praia de 10 a 13 m, mar fundo depois
const N = 64, X0 = -32
const ALVO = new THREE.Vector3(-4, 0, -4)
function mapaAltura() {
  const dados = new Uint16Array(N * N * 4)
  const h = THREE.DataUtils.toHalfFloat
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = X0 + i, z = X0 + j
    const r = Math.hypot(x - ALVO.x, z - ALVO.z)
    const alt = r < 10 ? 0.3 : r < 14 ? 0.3 - (r - 10) * 0.3 : -0.9 - (r - 14) * 0.6
    const k = (j * N + i) * 4
    dados[k] = h(alt); dados[k + 1] = h(r < 8 ? 1 : 0); dados[k + 2] = h(r > 9.5 ? 1 : 0); dados[k + 3] = h(1)
  }
  const tex = new THREE.DataTexture(dados, N, N, THREE.RGBAFormat, THREE.HalfFloatType)
  tex.minFilter = tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return { textura: tex, uMapa: new THREE.Vector4(X0, X0, 1, 0), uMapaTam: new THREE.Vector2(N, N) }
}

async function iniciar() {
  const canvas = document.getElementById('tela')
  const { renderer, webgpu } = await criarRenderizador(cfg, canvas)
  if (!webgpu) { info.textContent = 'sem WebGPU'; window.__resultado.erros.push('sem WebGPU'); return }
  ligarPbr(pbr)
  if (pbr) await precarregarPbr() // como main.js
  renderer.setPixelRatio(1)
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.shadowMap.enabled = true
  renderer.backend.device.addEventListener('uncapturederror', (e) => window.__resultado.erros.push(String(e.error?.message || e.error).split('\n')[0]))
  const cena = new THREE.Scene()
  cena.fog = new THREE.Fog(0xffffff, 60, 600)
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 3000)
  const mapa = mapaAltura()
  const vazio = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t }
  const toqueG = { tToque: { value: vazio() }, uToqueCentro: { value: new THREE.Vector2(1e6, 1e6) }, uToqueArea: { value: 1 } }
  const toqueM = { tOnda: { value: vazio() }, uOndaCentro: { value: new THREE.Vector2(1e6, 1e6) }, uOndaArea: { value: 1 } }

  const ceu = criarCeu(cena, cfg)
  // câmera pela direção do sol: com ?contra=1 olhando para ele (contraluz), senão com ele atrás; as peças em volta do
  // ALVO na frente dela (f = para onde ela olha, r = direita)
  ceu.atualizar(hora, ALVO, 0, cfg)
  const s = globais.uSolDir.value
  const sH = new THREE.Vector3(s.x, 0, s.z).normalize()
  const lado = q.get('contra') === '1' ? -1 : 1
  const f = sH.clone().multiplyScalar(-lado)
  const r = new THREE.Vector3(-f.z, 0, f.x)
  const em = (x, d, y = 0.3) => ALVO.clone().addScaledVector(r, x).addScaledVector(f, d).setY(y)
  const deFrente = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-f.x, -f.z))
  // ?vista=praia: de dentro da ilha olhando para o mar (grama, areia molhada e seca, mar e céu)
  if (q.get('vista') === 'ceu') { camera.position.copy(em(0, -8.5, 1.9)); camera.lookAt(em(0, 0, 9)) } else if (q.get('vista') === 'praia') { camera.position.copy(em(0, -5, 1.7)); camera.lookAt(em(0, -16, 0.2)) } else { camera.position.copy(em(0, -8.5, 1.9)); camera.lookAt(em(0, 0, 2.4)) }
  const ambiente = pbr ? new AmbientePbr(renderer, cena, modulo()) : null
  // chão da ilha (o terreno do jogo é grande demais para a bancada): o mesmo toon texturizado de areia
  const chao = new THREE.Mesh(new THREE.CircleGeometry(10.5, 64), texturizar(toon('#a89a6c', { semCache: true }), { topo: 'areia', lado: 'pedra', tam: 3 }))
  chao.rotation.x = -Math.PI / 2
  chao.position.set(ALVO.x, 0.3, ALVO.z)
  chao.receiveShadow = true
  cena.add(chao)
  const grama = criarGrama(cena, mapa, cfg, toqueG)
  const mar = criarMar(cena, mapa, cfg, toqueM)
  let areia = null
  try { areia = criarAreia(cena, renderer, mapa, cfg) } catch (e) { window.__resultado.erros.push('areia: ' + e) }
  const particulas = criarParticulas(cena, renderer, camera)
  // oiti (corpo + cartões) e coqueiro, como o jogo monta
  const arv = oiti(criarAleatorio(7))
  const mats = materiaisArvores()
  const corpo = new THREE.Mesh(arv.corpo, mats.corpo)
  const cartoes = new THREE.Mesh(arv.cartoes, mats.cartoes)
  for (const o of [corpo, cartoes]) { o.position.copy(em(-2.5, 1)); o.castShadow = o.receiveShadow = true; cena.add(o) }
  const coq = pecasDoCoqueiro(cfg)
  const tronco = new THREE.Mesh(coq.geoTronco, coq.matTronco)
  const copa = new THREE.Mesh(coq.geoCopa, coq.matCopa)
  for (const o of [tronco, copa]) { o.position.copy(em(2.2, -1)); o.castShadow = o.receiveShadow = true; cena.add(o) }
  // prédio de 8 x 7 x 5 m com janela de vidro (e outro de madeira, o de 1932) por cópia, como o casario
  const geoP = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const predios = new THREE.InstancedMesh(geoP, materialPredio({ venezianas: 0.2, desgaste: 0.4 }), 2)
  predios.setMatrixAt(0, new THREE.Matrix4().compose(em(1, 7), deFrente, new THREE.Vector3(8, 7, 5)))
  predios.setMatrixAt(1, new THREE.Matrix4().compose(em(7.5, 3.5), deFrente.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7)), new THREE.Vector3(5, 6, 5)))
  predios.castShadow = predios.receiveShadow = true
  cena.add(predios)
  const predioMadeira = new THREE.InstancedMesh(geoP, materialPredio({ madeira: 1, veneziana1: '#3d6e5a', veneziana2: '#6a4a8a', barra: 1 }), 1)
  predioMadeira.setMatrixAt(0, new THREE.Matrix4().compose(em(-8, 4), deFrente.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.7)), new THREE.Vector3(6, 5, 4)))
  predioMadeira.castShadow = predioMadeira.receiveShadow = true
  cena.add(predioMadeira)


  // como no jogo: a cena num alvo com duas saídas (cor e gLuz), o tom do PBR até um alvo de 8 bits (a foto) e a tela
  const W = modulo()
  const rt = new W.RenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, count: 2 })
  rt.textures[0].name = 'output'
  rt.textures[1].name = 'gLuz'
  const rtTela = new W.RenderTarget(innerWidth, innerHeight)
  const mrtCena = W.mrt({ output: W.output, gLuz: W.vec4(0, 0, 0, 1) })
  const uExpo = W.uniform(cfg.estilo.pbrExposicao), uTom = W.uniform(pbr ? 1 : 0) // pbr: ACES (o padrão); pintado: AgX 1,0
  if (!pbr) uExpo.value = 1
  const matTom = new W.NodeMaterial()
  matTom.fragmentNode = fragTomPbr(W, { value: rt.textures[0] }, uExpo, uTom, uvTela())
  matTom.depthTest = matTom.depthWrite = false
  const quad = new W.QuadMesh(matTom)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  let n = 0
  const dt = 1 / 30
  const quadro = () => {
    requestAnimationFrame(quadro)
    globais.uTempo.value += dt
    // o céu pintado como no jogo (Aranhaverso.atualizar põe estes globais a cada quadro, também no PBR)
    const e = cfg.estilo
    globais.uArcane.value = e.visual === 'arcane' ? 1 : 0
    globais.uArcCeu.value = e.arcCeu
    globais.uArcCeuPincel.value = e.arcCeuPincel ?? 0
    globais.uArcPintado.value = e.arcCeuPintado ?? 1
    sincronizarPbr(cfg)
    const p = ceu.atualizar(hora, ALVO, dt, cfg)
    if (ambiente) ambiente.atualizar(p, hora, cfg)
    grama.atualizar(ALVO, null) // sem a câmera: sem a escolha de blocos pelo resumo do terreno do jogo (aqui o mapa é outro)
    mar.atualizar(ALVO)
    if (areia) areia.atualizar(dt, ALVO)
    particulas.fumaca(em(-0.5, -2, 0.3), dt * 4, new THREE.Vector3(0.3, 0, 0))
    particulas.atualizar(dt)
    window.__resultado.etapa = 'desenho ' + n
    prepararCenaWebgpu(cena)
    cena.updateMatrixWorld()
    renderer.setRenderTarget(rt)
    renderer.setMRT(mrtCena)
    renderer.render(cena, camera)
    renderer.setMRT(null)
    renderer.setRenderTarget(rtTela)
    quad.render(renderer)
    renderer.setRenderTarget(null)
    quad.render(renderer)
    window.__resultado.quadros = ++n
    if (n === 4) {
      const tipos = {}
      cena.traverse((o) => {
        if (!o.material || !o.visible) return
        const m = o.material
        const t = m.isMaterialPbr ? 'PBR' : m.isMeshToonNodeMaterial ? 'pintado' : m.type
        tipos[o.name || o.type] = t + (m.translucidez ? ' translúcido' : '')
      })
      window.__resultado.materiais = tipos
      fotoDoAlvo(renderer, rtTela).then((url) => { window.__resultado.foto = url; window.__resultado.pronto = true })
      info.textContent = `${pbr ? 'PBR' : 'pintado (?pbr=0)'} ${hora} h\nerros: ${window.__resultado.erros.length}`
    }
  }
  quadro()
}
iniciar().catch((e) => { window.__resultado.erros.push(String(e?.stack || e).slice(0, 600)); info.textContent = String(e) })

// foto pelo alvo depois do tom (já em sRGB, 8 bits): a captura da tela não pega o canvas do WebGPU sem janela
async function fotoDoAlvo(renderer, alvo) {
  const w = alvo.width, h = alvo.height
  const px = await renderer.readRenderTargetPixelsAsync(alvo, 0, 0, w, h, 0)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const ctx = c.getContext('2d'); const img = ctx.createImageData(w, h)
  // a leitura do WebGPU vem de baixo para cima? conferido na foto: a linha 0 é a de cima
  for (let i = 0; i < w * h * 4; i++) img.data[i] = px[i]
  for (let i = 3; i < w * h * 4; i += 4) img.data[i] = 255
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}
