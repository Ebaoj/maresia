// Bancada do personagem em código (01/12/2026, prova de conceito para o Maresia).
// A receita (neto-receita.js) vira malha com esqueleto (sdf-malha.js) aqui no navegador. Material de desenho com a luz
// do pacote da mistura (sombra 0,6, fria, azul-violeta), rosto 2D desenhado no próprio material, contorno fino colorido.
// URL: ?vista=frente|tres|lado|costas|rosto  ?pose=parado|andar|dobrar  ?hora=tarde|dia  ?foto=1 (sem painel)  ?passo=0.006
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import * as RECEITA from './neto-receita.js'

// ?receita=medida: o neto medido na folha de modelo (ref/receita-medida.json, feito pelo medir.py)
const MEDIDA = new URLSearchParams(location.search).get('receita') === 'medida'
const R = MEDIDA ? await (await fetch('./ref/receita-medida.json')).json() : null
// mapa de classes da folha (frente | perfil | costas): 0 pele, 1 cabelo, 2 camisa, 3 calça, 255 fora
const CLASSES = MEDIDA ? await (async () => {
  const img = await createImageBitmap(await (await fetch('./ref/receita-medida-classes.png')).blob())
  const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d')
  g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, img.width, img.height).data
  const v = new Uint8Array(img.width * img.height)
  for (let i = 0; i < v.length; i++) v[i] = d[i * 4]
  return { v, w: img.width, h: img.height }
})() : null
// a cor de cada vértice vem da folha: olha a vista de frente, de perfil e de costas, cada uma pesada pela normal
function gruposPelaFolha(pos, nor) {
  const { esc, sola, cx, cz, cxb } = R.proj
  const { v, w, h } = CLASSES
  const amostra = (px, py) => {
    px = Math.round(px); py = Math.round(py)
    for (let r = 0; r <= 10; r += 2) {
      for (let dy = -r; dy <= r; dy += Math.max(1, r)) for (let dx = -r; dx <= r; dx += Math.max(1, r)) {
        const x = px + dx, y = py + dy
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const k = v[y * w + x]
        if (k !== 255) return k
      }
    }
    return -1
  }
  const n = pos.length / 3, g = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]
    const nx = nor[3 * i], ny = nor[3 * i + 1], nz = nor[3 * i + 2]
    const py = sola - y / esc
    const vistas = [[cx + x / esc, Math.max(0, nz)], [cz + z / esc, Math.abs(nx)], [cxb - x / esc, Math.max(0, -nz)]]
    for (const [px, peso] of vistas) {
      const k = amostra(px, py)
      if (k >= 0) g[4 * i + k] += peso + 0.05 + (k === 1 ? Math.max(0, ny) : 0)
    }
  }
  return g
}
const GRUPOS = RECEITA.GRUPOS
const VOLUMES = MEDIDA ? R.volumes : RECEITA.VOLUMES
const OSSOS = MEDIDA ? R.ossos : RECEITA.OSSOS
const CABECA = MEDIDA ? { centro: [0, 1.15, 0], escala: 1 } : RECEITA.CABECA
const COR = MEDIDA ? R.cores : { pele: [0.56, 0.35, 0.235], cabelo: [0.11, 0.075, 0.06], camisa: [0.86, 0.8, 0.68], listra: [0.47, 0.52, 0.62], calca: [0.79, 0.71, 0.56] }
import { criarCampo, malhaDoCampo, pesosEGrupos } from './sdf-malha.js'

const P = new URLSearchParams(location.search)
const FOTO = P.has('foto')
if (FOTO) document.getElementById('painel').style.display = 'none'
const info = document.getElementById('info')

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: FOTO })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
document.body.appendChild(renderer.domElement)
const cena = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 50)
const controles = new OrbitControls(camera, renderer.domElement)
controles.enableDamping = true

// ---------------------------------------------------------------- luz (pacote da mistura)
const HORAS = {
  tarde: { sol: [0.75, 0.42, 0.5], corSol: [1.0, 0.86, 0.7], sombra: [0.431, 0.416, 0.651], ceu: [0.85, 0.7, 0.9], rim: [1.0, 0.62, 0.38] },
  dia: { sol: [0.35, 0.9, 0.45], corSol: [1.0, 0.98, 0.93], sombra: [0.431, 0.416, 0.651], ceu: [0.7, 0.85, 1.0], rim: [0.9, 0.9, 1.0] },
}
const U = {
  uSol: { value: new THREE.Vector3() }, uCorSol: { value: new THREE.Color() }, uCorSombra: { value: new THREE.Color() },
  uCeu: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uNivel: { value: 0.6 },
  uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uLargura: { value: 1.4 },
  uCabeca: { value: new THREE.Vector4(...CABECA.centro, CABECA.escala) },
  uMedida: { value: MEDIDA ? 1 : 0 },
  uRostoMapa: { value: MEDIDA ? new THREE.Vector4(0.0335 / R.rosto.olhoX, R.rosto.olhoY, (1.2105 - 1.157) / (R.rosto.olhoY - R.rosto.bocaY), 0) : new THREE.Vector4() },
  PELE: { value: new THREE.Color(...COR.pele) }, CABELO: { value: new THREE.Color(...COR.cabelo) },
  CAMISA: { value: new THREE.Color(...COR.camisa) }, LISTRA: { value: new THREE.Color(...COR.listra) },
  CALCA: { value: new THREE.Color(...COR.calca) },
}
function hora(h) {
  const H = HORAS[h] || HORAS.tarde
  U.uSol.value.set(...H.sol).normalize()
  U.uCorSol.value.setRGB(...H.corSol); U.uCorSombra.value.setRGB(...H.sombra); U.uCeu.value.setRGB(...H.ceu); U.uRim.value.setRGB(...H.rim)
  document.body.classList.toggle('meio-dia', h === 'dia')
  marcar('hora', h)
}

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aGrupo;
attribute vec3 aRepouso;
varying vec4 vGrupo;
varying vec3 vRep;
varying vec3 vNW;
varying vec3 vPW;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 pw = modelMatrix * vec4(transformed, 1.0);
  vPW = pw.xyz;
  vNW = normalize(mat3(modelMatrix) * objectNormal);
  vGrupo = aGrupo;
  vRep = aRepouso;
  gl_Position = projectionMatrix * viewMatrix * pw;
}`

// cores e rosto: tudo no espaço de repouso (o desenho anda com a pele)
const CORES = /* glsl */`
varying vec4 vGrupo;
varying vec3 vRep;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
uniform vec3 PELE; uniform vec3 CABELO; uniform vec3 CAMISA; uniform vec3 LISTRA; uniform vec3 CALCA;
uniform float uMedida; uniform vec4 uRostoMapa;
int grupo() { vec4 g = vGrupo; float m = max(max(g.x, g.y), max(g.z, g.w));
  return g.x == m ? 0 : g.y == m ? 1 : g.z == m ? 2 : 3; }
uniform vec4 uCabeca;
vec3 corRosto(vec3 p, vec3 c) {
  p = uCabeca.xyz + (p - uCabeca.xyz) / uCabeca.w; // o desenho foi feito na cabeça sem a escala
  // receita medida: leva o rosto medido na folha (olhos e boca) para as medidas em que o desenho foi feito
  if (uMedida > 0.5) p = vec3(p.x * uRostoMapa.x, 1.2105 + (p.y - uRostoMapa.y) * uRostoMapa.z, p.z + uRostoMapa.w);
  if (p.y < 1.12 || p.y > 1.27 || p.z < 0.05) return c;
  float xs = abs(p.x);
  // olho: amêndoa grande, íris castanho-escura olhando um pouco para cima, brilho
  vec2 e = vec2(xs - 0.0335, p.y - 1.2105);
  float o = (e.x * e.x) / (0.0152 * 0.0152) + (e.y * e.y) / (0.0098 * 0.0098);
  if (o < 1.0) {
    c = vec3(0.86, 0.77, 0.67);
    vec2 ie = e - vec2(0.0, 0.0016);
    float ir = length(ie);
    if (ir < 0.0092) c = mix(vec3(0.2, 0.11, 0.06), vec3(0.32, 0.18, 0.09), smoothstep(0.0092, 0.004, ir) * 0.6);
    if (ir < 0.0042) c = vec3(0.06, 0.035, 0.03);
    if (length(ie - vec2(-0.0032 * sign(p.x), 0.0032)) < 0.0021) c = vec3(1.0, 0.97, 0.92);
  }
  // pálpebra de cima: traço escuro na borda de cima do olho, um pouco além no canto de fora
  float borda = abs(sqrt(o) - 1.0);
  if (borda < 0.17 && e.y > -0.004) c = vec3(0.12, 0.07, 0.05);
  // sobrancelha fina em arco
  float sx = xs - 0.035;
  float sy = p.y - (1.2345 - 26.0 * sx * sx);
  if (abs(sx) < 0.019 && abs(sy) < 0.0021 * (1.0 - abs(sx) / 0.024)) c = mix(c, CABELO, 0.9);
  // boca: lábios cheios um pouco mais escuros e avermelhados, e a linha entre eles
  vec2 m = vec2(p.x, p.y - 1.157);
  float lab = (m.x * m.x) / (0.019 * 0.019) + (m.y * m.y) / (0.012 * 0.012);
  if (lab < 1.0 && p.z > 0.07) c = mix(c, vec3(0.5, 0.27, 0.21), 0.55 * smoothstep(1.0, 0.5, lab));
  if (abs(m.y + 0.0005) < 0.0009 && abs(m.x) < 0.0165 * (1.0 - 0.0 * m.x) && p.z > 0.07) c = vec3(0.2, 0.09, 0.07);
  // narinas
  vec2 n = vec2(xs - 0.011, p.y - 1.177);
  if ((n.x * n.x) / (0.0048 * 0.0048) + (n.y * n.y) / (0.0026 * 0.0026) < 1.0 && p.z > 0.088) c *= 0.62;
  return c;
}
vec3 corBase() {
  int g = grupo();
  vec3 p = vRep;
  if (g == 1) return CABELO * (0.85 + 0.3 * vn(p.xz * 160.0 + p.y * 90.0));
  if (g == 2) {
    float v = p.y - (1.035 + 2.2 * abs(p.x));
    if (uMedida < 0.5 && p.z > 0.02 && v > 0.0 && p.y < 1.11) return PELE * (0.97 + 0.06 * vn(p.xy * 120.0));
    if (uMedida < 0.5 && p.z > 0.02 && v > -0.008 && p.y < 1.11) return CAMISA * 0.72;
    // listras verticais pela volta do tronco (e do braço), malha gasta
    float ang = atan(p.x, p.z);
    float s = fract(ang * 0.115 / 0.026);
    vec3 c = mix(CAMISA, LISTRA, smoothstep(0.42, 0.46, s) - smoothstep(0.72, 0.76, s));
    c *= 0.96 + 0.06 * vn(p.xy * 90.0);
    return c;
  }
  if (g == 3) return CALCA * (0.94 + 0.1 * vn(p.xy * 70.0 + p.z * 40.0));
  vec3 c = PELE * (0.97 + 0.06 * vn(p.xy * 120.0));
  return corRosto(p, c);
}`

const FRAG = /* glsl */`
uniform vec3 uSol; uniform vec3 uCorSol; uniform vec3 uCorSombra; uniform vec3 uCeu; uniform vec3 uRim; uniform float uNivel;
varying vec3 vNW; varying vec3 vPW;
${CORES}
void main() {
  vec3 base = corBase();
  vec3 n = normalize(vNW);
  float ndl = dot(n, uSol);
  // rosto sempre legível (receita do Guilty Gear Xrd): na frente da cabeça a sombra só entra quando a luz vem de trás
  if (grupo() == 0) {
    vec3 q = uCabeca.xyz + (vRep - uCabeca.xyz) / uCabeca.w;
    float rosto = smoothstep(0.045, 0.075, q.z) * smoothstep(1.115, 1.135, q.y) * (1.0 - smoothstep(1.25, 1.27, q.y));
    ndl = mix(ndl, max(ndl, 0.25), rosto);
  }
  // três faixas: sombra (cor escolhida), luz, um pouco de luz alta
  float luz = smoothstep(-0.04, 0.04, ndl);
  float alta = smoothstep(0.6, 0.66, ndl) * 0.06;
  vec3 sombra = base * mix(vec3(uNivel), uCorSombra * 1.4, 0.55);
  if (grupo() == 0) sombra *= vec3(1.1, 0.97, 0.93); // a pele na sombra fica mais quente
  vec3 c = mix(sombra, base * uCorSol, luz) + base * alta;
  c += base * uCeu * 0.1 * max(n.y, 0.0);
  vec3 v = normalize(cameraPosition - vPW);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * (1.0 - 0.7 * luz);
  c += uRim * rim * 0.22;
  gl_FragColor = vec4(c, 1.0);
}`

// contorno fino e colorido: casco por trás, largura constante na tela, cor escurecida do próprio grupo
const VERT_CONTORNO = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aGrupo;
attribute vec3 aRepouso;
uniform vec2 uRes; uniform float uLargura;
varying vec4 vGrupo; varying vec3 vRep;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vGrupo = aGrupo; vRep = aRepouso;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
  vec3 nv = normalize(normalMatrix * objectNormal);
  vec2 d = normalize((projectionMatrix * vec4(nv, 0.0)).xy + 1e-6);
  clip.xy += d * uLargura * 2.0 / uRes * clip.w;
  gl_Position = clip;
}`
const FRAG_CONTORNO = /* glsl */`
${CORES}
void main() { gl_FragColor = vec4(corBase() * 0.42 * vec3(0.95, 0.85, 1.0), 1.0); }`

// ---------------------------------------------------------------- o neto
let neto = null, contorno = null, ossos = []
const marcas = {}
function marcar(k, v) {
  marcas[k] = v
  document.querySelectorAll(`[data-${k}]`).forEach((b) => b.classList.toggle('ativo', b.dataset[k] === v))
}

// alisamento de Taubin (encolhe e cresce de novo): tira as faixas das fatias de 1 cm sem emagrecer o neto
function alisar(pos, idx, voltas = 8, lam = 0.5, mu = -0.53) {
  const n = pos.length / 3
  const viz = Array.from({ length: n }, () => new Set())
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2]
    viz[a].add(b).add(c); viz[b].add(a).add(c); viz[c].add(a).add(b)
  }
  const lista = viz.map((v) => [...v])
  const tmp = new Float32Array(pos.length)
  const passo = (f) => {
    for (let i = 0; i < n; i++) {
      const l = lista[i]; if (!l.length) { tmp.set(pos.subarray(3 * i, 3 * i + 3), 3 * i); continue }
      let x = 0, y = 0, z = 0
      for (const j of l) { x += pos[3 * j]; y += pos[3 * j + 1]; z += pos[3 * j + 2] }
      const k = 1 / l.length
      tmp[3 * i] = pos[3 * i] + f * (x * k - pos[3 * i])
      tmp[3 * i + 1] = pos[3 * i + 1] + f * (y * k - pos[3 * i + 1])
      tmp[3 * i + 2] = pos[3 * i + 2] + f * (z * k - pos[3 * i + 2])
    }
    pos.set(tmp)
  }
  for (let v = 0; v < voltas; v++) { passo(lam); passo(mu) }
}

function construir(passo) {
  const t0 = performance.now()
  const campo = criarCampo(VOLUMES, OSSOS)
  // a caixa da malha cobre todos os volumes com folga (a cabeça medida passa dos 16 cm para trás)
  const lim = [-0.27, -0.01, -0.16, 0.27, 1.41, 0.19]
  for (const v of VOLUMES) if (v.f === 'elipsoide') for (let e = 0; e < 3; e++) {
    lim[e] = Math.min(lim[e], v.c[e] - v.r[e] - 0.03); lim[e + 3] = Math.max(lim[e + 3], v.c[e] + v.r[e] + 0.03)
  }
  const m = malhaDoCampo(campo, lim, passo)
  const t1 = performance.now()
  if (MEDIDA) {
    // o surface nets não garante o sentido dos triângulos: cada um segue a normal do campo (senão a face da frente some)
    const P_ = m.posicoes, N_ = m.normais, I_ = m.indices
    for (let t = 0; t < I_.length; t += 3) {
      const a = 3 * I_[t], b = 3 * I_[t + 1], c = 3 * I_[t + 2]
      const ux = P_[b] - P_[a], uy = P_[b + 1] - P_[a + 1], uz = P_[b + 2] - P_[a + 2]
      const vx = P_[c] - P_[a], vy = P_[c + 1] - P_[a + 1], vz = P_[c + 2] - P_[a + 2]
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const d = nx * (N_[a] + N_[b] + N_[c]) + ny * (N_[a + 1] + N_[b + 1] + N_[c + 1]) + nz * (N_[a + 2] + N_[b + 2] + N_[c + 2])
      if (d < 0) { const x = I_[t + 1]; I_[t + 1] = I_[t + 2]; I_[t + 2] = x }
    }
    alisar(m.posicoes, m.indices)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(m.posicoes, 3)); g.setIndex(new THREE.BufferAttribute(m.indices, 1))
    g.computeVertexNormals(); m.normais = g.getAttribute('normal').array
  }
  const pg = pesosEGrupos(m.posicoes, VOLUMES, OSSOS, GRUPOS)
  if (MEDIDA) pg.grupo = gruposPelaFolha(m.posicoes, m.normais)
  const t2 = performance.now()
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(m.posicoes, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(m.normais, 3))
  geo.setAttribute('aRepouso', new THREE.BufferAttribute(m.posicoes.slice(), 3))
  geo.setAttribute('aGrupo', new THREE.BufferAttribute(pg.grupo, 4))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(pg.indices, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pg.pesos, 4))
  geo.setIndex(new THREE.BufferAttribute(m.indices, 1))

  // esqueleto: posição de cada osso relativa ao pai
  const porNome = new Map()
  ossos = OSSOS.map(([nome, pai, p]) => {
    const b = new THREE.Bone()
    b.name = nome
    const pp = pai ? OSSOS.find((o) => o[0] === pai)[2] : [0, 0, 0]
    b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2])
    porNome.set(nome, b)
    if (pai) porNome.get(pai).add(b)
    return b
  })
  const esqueleto = new THREE.Skeleton(ossos)
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG })
  neto = new THREE.SkinnedMesh(geo, mat)
  neto.add(ossos[0])
  neto.updateMatrixWorld(true)
  neto.bind(esqueleto)
  neto.frustumCulled = false
  cena.add(neto)
  const matC = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_CONTORNO, fragmentShader: FRAG_CONTORNO, side: THREE.BackSide })
  contorno = new THREE.SkinnedMesh(geo, matC)
  contorno.bind(esqueleto)
  contorno.frustumCulled = false
  cena.add(contorno)
  const tri = m.indices.length / 3
  info.innerHTML = `${VOLUMES.length} volumes · ${OSSOS.length} ossos · ${Math.round(tri / 1000)} mil triângulos · ` +
    `${(m.posicoes.length / 3 / 1000).toFixed(1)} mil vértices<br>malha em ${Math.round(t1 - t0)} ms, pesos em ${Math.round(t2 - t1)} ms (passo ${passo * 1000} mm)`
  window.__malha = { triangulos: tri, vertices: m.posicoes.length / 3, malhaMs: Math.round(t1 - t0), pesosMs: Math.round(t2 - t1) }
}

// chão de areia com a sombra do neto (mancha violeta)
{
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  gr.addColorStop(0, 'rgba(224,190,148,1)'); gr.addColorStop(0.75, 'rgba(228,196,154,0.9)'); gr.addColorStop(1, 'rgba(228,196,154,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256)
  g.fillStyle = 'rgba(110,100,160,0.45)'
  g.beginPath(); g.ellipse(128, 128, 30, 18, 0, 0, Math.PI * 2); g.fill()
  const chao = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }))
  chao.rotation.x = -Math.PI / 2
  cena.add(chao)
}

// ---------------------------------------------------------------- vistas e poses
const VISTAS = {
  frente: { pos: [0, 0.8, 3.1], alvo: [0, 0.7, 0] },
  tres: { pos: [2.0, 1.0, 2.4], alvo: [0, 0.7, 0] },
  lado: { pos: [3.1, 0.8, 0], alvo: [0, 0.7, 0] },
  costas: { pos: [0, 0.9, -3.1], alvo: [0, 0.7, 0] },
  rosto: { pos: [0.22, 1.24, 0.72], alvo: [0, 1.19, 0.02] },
}
let girando = false
function vista(nome) {
  const v = VISTAS[nome] || VISTAS.tres
  camera.position.set(...v.pos)
  controles.target.set(...v.alvo)
  controles.update()
  marcar('vista', nome)
}
let pose = 'parado'
function definirPose(p) { pose = p; marcar('pose', p) }

const q = new THREE.Quaternion(), eu = new THREE.Euler()
function girar(nome, x = 0, y = 0, z = 0) {
  const b = ossos.find((o) => o.name === nome)
  if (b) b.quaternion.setFromEuler(eu.set(x, y, z, 'XYZ'))
}
function animar(t) {
  if (!neto) return
  for (const b of ossos) b.quaternion.identity()
  ossos[0].position.set(...OSSOS[0][2])
  if (pose === 'parado') {
    const r = Math.sin(t * 1.6)
    girar('peito', r * 0.012)
    girar('cabeca', -0.12 + r * 0.01, Math.sin(t * 0.4) * 0.08)
    girar('ombroE', 0, 0, 0.04 + r * 0.01); girar('ombroD', 0, 0, -0.04 - r * 0.01)
    girar('cotoveloE', -0.12); girar('cotoveloD', -0.12)
  } else if (pose === 'andar') {
    const f = t * Math.PI * 2 * 0.9
    const s = Math.sin(f)
    girar('coxaE', -0.42 * s); girar('coxaD', 0.42 * s)
    girar('joelhoE', 0.05 + 0.75 * Math.max(0, Math.sin(f + 1.3))); girar('joelhoD', 0.05 + 0.75 * Math.max(0, Math.sin(f + Math.PI + 1.3)))
    girar('peE', -0.15 * Math.max(0, -s)); girar('peD', -0.15 * Math.max(0, s))
    girar('ombroE', 0.38 * s, 0, 0.05); girar('ombroD', -0.38 * s, 0, -0.05)
    girar('cotoveloE', -0.25 - 0.2 * Math.max(0, -s)); girar('cotoveloD', -0.25 - 0.2 * Math.max(0, s))
    girar('raiz', 0, 0.08 * s); girar('peito', 0.04, -0.12 * s)
    girar('cabeca', -0.06, 0.04 * s)
    ossos[0].position.y = OSSOS[0][2][1] - 0.012 + 0.012 * Math.cos(2 * f)
  } else if (pose === 'dobrar') {
    // cotovelo a 100° e joelho a 90°: é aqui que se vê se a pele dobra bem
    girar('ombroE', -0.5, 0, 0.15); girar('cotoveloE', -1.75)
    girar('ombroD', -1.2, 0, -0.1); girar('cotoveloD', -1.2)
    girar('coxaE', -1.25); girar('joelhoE', 1.6)
    girar('coxaD', -0.2); girar('joelhoD', 0.3)
    girar('cabeca', 0.1, 0.25)
  }
}

// ---------------------------------------------------------------- painel e laço
document.querySelectorAll('[data-vista]').forEach((b) => b.onclick = () => { girando = false; vista(b.dataset.vista) })
document.querySelectorAll('[data-pose]').forEach((b) => b.onclick = () => definirPose(b.dataset.pose))
document.querySelectorAll('[data-hora]').forEach((b) => b.onclick = () => hora(b.dataset.hora))
document.querySelector('[data-gira]').onclick = () => { girando = !girando }
document.querySelector('[data-malha]').onclick = () => { neto.material.wireframe = !neto.material.wireframe; contorno.visible = !neto.material.wireframe }
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  U.uRes.value.set(innerWidth, innerHeight)
})
camera.aspect = innerWidth / innerHeight
camera.updateProjectionMatrix()
hora(P.get('hora') || 'tarde')
vista(P.get('vista') || 'tres')
definirPose(P.get('pose') || 'parado')
if (P.has('gira')) girando = true

const relogio = new THREE.Clock()
let quadros = 0
function laco() {
  const t = P.has('t') ? Number(P.get('t')) : relogio.getElapsedTime()
  animar(t)
  if (girando) {
    const a = relogio.getElapsedTime() * 0.5
    const r = Math.hypot(camera.position.x - controles.target.x, camera.position.z - controles.target.z)
    camera.position.x = controles.target.x + Math.sin(a) * r
    camera.position.z = controles.target.z + Math.cos(a) * r
  }
  controles.update()
  renderer.setSize(innerWidth, innerHeight, false)
  U.uRes.value.set(renderer.domElement.width / renderer.getPixelRatio(), renderer.domElement.height / renderer.getPixelRatio())
  renderer.render(cena, camera)
  if (++quadros === 3) window.__pronto = true
  requestAnimationFrame(laco)
}
// deixa o painel aparecer antes de gerar
requestAnimationFrame(() => setTimeout(() => {
  try { construir(Number(P.get('passo')) || 0.0065) } catch (e) { info.textContent = 'erro: ' + e.message; console.error(e) }
  laco()
}, 30))
