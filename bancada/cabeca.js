// Bancada da cabeça do neto em código (01/12/2026). Parâmetros: ?vista=frente|tres|perfil|costas,
// ?orto=frente|perfil|costas|cima[&incl=30] (câmera ortográfica casada pixel a pixel com a folha, para comparar), ?luz=<graus>, ?foto=1.
// ?forma=tripo (02/12/2026): a cabeça destilada do Tripo (cabeca-forma-tripo.js, em mm) com o cabelo destilado
// (ref/cabelo-tripo.json); a régua dela é o GLB do Tripo, não a folha (comparar em destilar/comparar.html).
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { S, FX0, PY0, SX0, NETO } from './cabeca-forma.js'
import { cabeca, orelha, pescoco, cabelo, U, VERT, fazerFRAG, VERTC, FRAGC, fazerFRAGH, VERTCAB } from './cabeca-malha.js'

const P = new URLSearchParams(location.search)
const TRIPO = P.get('forma') === 'tripo'
const F = TRIPO ? (await import('./cabeca-forma-tripo.js')).TRIPO : NETO
const FRAG = fazerFRAG(F), FRAGH = fazerFRAGH(F.CORES.cabelo)
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true })
renderer.setPixelRatio(P.get('orto') ? 1 : Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.setClearColor(0xc4c4c6, P.get('orto') ? 0 : 1)
document.body.appendChild(renderer.domElement)
const cena = new THREE.Scene()
const info = document.getElementById('info')

const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG })
const matOrelha = new THREE.ShaderMaterial({ uniforms: { ...U, uOrelha: { value: 1 }, uRosto: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })
const matC = new THREE.ShaderMaterial({ uniforms: { uLarg: { value: 1 } }, vertexShader: VERTC, fragmentShader: FRAGC, side: THREE.BackSide })
const matArame = new THREE.MeshBasicMaterial({ color: 0x2a1a14, wireframe: true })

const t0 = performance.now()
const partes = [cabeca(160, 210, F), orelha(1, 48, 18, F), orelha(-1, 48, 18, F), pescoco(F)]
const grupo = new THREE.Group()
const matPescoco = new THREE.ShaderMaterial({ uniforms: { ...U, uPescoco: { value: 1 }, uRosto: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG })
for (const [k, g] of partes.entries()) { grupo.add(new THREE.Mesh(g, k === 1 || k === 2 ? matOrelha : k === 3 ? matPescoco : mat)); if (!P.get('orto')) grupo.add(new THREE.Mesh(g, matC)) }
cena.add(grupo)
// ?mascara=1: tudo branco no preto; ?mascara=cabelo: só o cabelo visível em branco (a pele tapa em preto)
const branco = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
if (P.get('mascara')) { renderer.setClearColor(0x000000, 1); const b = P.get('mascara') === 'cabelo' ? new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }) : branco; for (const m of grupo.children) m.material = b }
// cabelo (gerado por cabelo-gerar.mjs)
if (!P.get('careca')) {
  const g = await cabelo(TRIPO ? new URL('./ref/cabelo-tripo.json', import.meta.url) : undefined)
  partes.push(g)
  const mh = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERTCAB, fragmentShader: FRAGH })
  grupo.add(new THREE.Mesh(g, P.get('mascara') ? branco : mh))
  if (!P.get('orto')) grupo.add(new THREE.Mesh(g, matC))
}
const tri = partes.reduce((s, g) => s + g.index.count / 3, 0)
info.textContent = `${Math.round(tri / 1000)} mil triângulos, gerada em ${Math.round(performance.now() - t0)} ms`

// ------------------------------------------------------------------ câmeras
let camera
const orto = P.get('orto')
// recortes da folha de 5 vistas (colunas x0..x0+larg, linhas 0..ALT) casados pixel a pixel com a câmera ortográfica
export const RECORTES = { frente: [140, 368, FX0], perfil: [870, 380, SX0], costas: [1280, 360, 1458], cima: [140, 368, FX0] }
const ALT = 600
if (orto) {
  const [x0, larg, centro] = RECORTES[orto]
  const cx = centro - x0
  if (orto === 'cima') {
    // de cima, como a 5ª vista da folha: a câmera acima e um pouco à frente (?incl= graus a partir da vertical, 30 por
    // padrão: entre 25, medido na careca de cima por orelha, nariz e queixo, e 30, o de maior sobreposição), a nuca no alto da imagem, o queixo embaixo.
    // 420 x 460 px na escala da folha (S por px), centrado no meio da cabeça; a comparação acha o encaixe.
    const a = Number(P.get('incl') ?? 30) * Math.PI / 180
    renderer.setSize(420, 460)
    camera = new THREE.OrthographicCamera(-210 * S, 210 * S, 230 * S, -230 * S, 0.01, 10)
    const alvo = new THREE.Vector3(0, 0.1, 0)
    camera.position.set(0, 0.1 + 2 * Math.cos(a), 2 * Math.sin(a))
    camera.up.set(0, Math.sin(a), -Math.cos(a)); camera.lookAt(alvo)
  } else {
    renderer.setSize(larg, ALT)
    camera = new THREE.OrthographicCamera(-cx * S, (larg - cx) * S, PY0 * S, (PY0 - ALT) * S, 0.01, 10)
    if (orto === 'perfil') { camera.position.set(-2, 0, 0); camera.up.set(0, 1, 0); camera.lookAt(-1, 0, 0) }
    else if (orto === 'costas') { camera.position.set(0, 0, -2); camera.lookAt(0, 0, 0) }
    else { camera.position.set(0, 0, 2); camera.lookAt(0, 0, 0) }
  }
} else {
  camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.05, 20)
}
const controles = orto ? null : new OrbitControls(camera, renderer.domElement)
const VISTAS = {
  rosto: [0.22, 0.13, 0.6], frente: [0, 0.12, 1.0], tres: [-0.62, 0.14, 0.8], perfil: [-1.0, 0.12, 0], costas: [0, 0.12, -1.0], cima: [0, 0.12 + 1.0 * Math.cos(30 * Math.PI / 180), 1.0 * Math.sin(30 * Math.PI / 180)], topo: [0, 1.2, 0.02],
}
function vista(n) {
  if (!controles) return
  camera.position.set(...(VISTAS[n] || VISTAS.tres))
  controles.target.set(0, 0.12, 0)
  controles.update()
}
vista(P.get('vista') || 'tres')
let gira = false, luzGira = false
document.querySelectorAll('[data-vista]').forEach((b) => b.onclick = () => { gira = false; vista(b.dataset.vista) })
document.querySelector('[data-gira]').onclick = () => { gira = !gira }
document.querySelector('[data-luz]').onclick = () => { luzGira = !luzGira }
document.querySelector('[data-malha]').onclick = () => { for (const m of grupo.children) if (m.material !== matC) { m.userData.mat ??= m.material; m.material = m.material === matArame ? m.userData.mat : matArame } }
if (P.get('luz')) { const a = Number(P.get('luz')) * Math.PI / 180; U.uSol.value.set(Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8).normalize() }
if (P.get('foto')) document.getElementById('painel').style.display = 'none'
if (P.get('semrosto')) U.uRosto.value = 0 // só a forma, sem o rosto pintado
if (orto) document.body.style.background = 'transparent'
addEventListener('resize', () => { if (orto) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight) })
let quadros = 0
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000
  if (gira && controles) { const r = Math.hypot(camera.position.x, camera.position.z); camera.position.x = Math.sin(t * 0.5) * r; camera.position.z = Math.cos(t * 0.5) * r }
  if (luzGira) U.uSol.value.set(Math.sin(t) * 0.8, 0.5, Math.cos(t) * 0.8).normalize()
  controles?.update()
  renderer.render(cena, camera)
  if (++quadros === 3) { window.__pronto = true; if (P.get('foto')) renderer.setAnimationLoop(null) }
})
