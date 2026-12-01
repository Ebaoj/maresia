// Bancada da cabeça do neto em código (01/12/2026). Parâmetros: ?vista=frente|tres|perfil|costas,
// ?orto=frente|perfil (câmera ortográfica casada pixel a pixel com a folha, para comparar), ?luz=<graus>, ?foto=1.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { pontoCabeca, pontoOrelha, LARGURA, MEIO, S, FX0, PY0, SX0 } from './cabeca-forma.js'

const P = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true })
renderer.setPixelRatio(P.get('orto') ? 1 : Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.setClearColor(0xc4c4c6, P.get('orto') ? 0 : 1)
document.body.appendChild(renderer.domElement)
const cena = new THREE.Scene()
const info = document.getElementById('info')

// ------------------------------------------------------------------ malha
function grade(nu, nv, ponto, fechadoU = true) {
  const pos = [], uv = [], idx = []
  const cols = fechadoU ? nu : nu + 1
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const u = i / nu, v = j / nv
    pos.push(...ponto(u, v)); uv.push(u, v)
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = (j + 1) * cols + i, d = (j + 1) * cols + ((i + 1) % cols)
    idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
function cabeca() {
  // u = 0 é a frente; o seno dá +x para a esquerda do neto
  const g = grade(160, 210, (u, v) => pontoCabeca(u, v))
  g.computeVertexNormals()
  return g
}
// orelha: concha (frente, virada para fora) + casca de trás, coladas na borda; presa ao lado da cabeça
function orelha(lado) {
  const abre = 0.42 // quanto a orelha abre para fora (rad): a de abano
  const ponto = (u, v, tras) => {
    const o = pontoOrelha(u, v)
    const borda = 1 - Math.pow(v, 10)
    const fora = tras ? -4 * borda : (o.fora + 6) * borda + 2
    const base = LARGURA(o.py) * 0.93
    // gira em volta da raiz (a frente da orelha, sz = 250): a parte de trás sai mais
    const atras = (250 - o.sz)
    const x = base + atras * Math.sin(abre) + fora * Math.cos(abre)
    const sz = 250 - atras * Math.cos(abre) + fora * Math.sin(abre) * 0.3
    return [lado * x * S, (PY0 - o.py) * S, (sz - SX0) * S]
  }
  const f = grade(48, 18, (u, v) => ponto(u, v, false))
  const t = grade(48, 18, (u, v) => ponto(u, v, true))
  // a concha da frente aponta para fora; a casca de trás, para dentro da cabeça
  { const a = f.index.array; for (let k = 0; k < a.length; k += 3) { const x = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = x } }
  const it = t.index.array
  for (let k = 0; k < it.length; k += 3) { const x = it[k + 1]; it[k + 1] = it[k + 2]; it[k + 2] = x }
  if (lado < 0) for (const g of [f, t]) { const a = g.index.array; for (let k = 0; k < a.length; k += 3) { const x = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = x } }
  const g = juntar([f, t])
  g.computeVertexNormals()
  return g
}
function juntar(gs) {
  const pos = [], uv = [], idx = []
  let base = 0
  for (const g of gs) {
    pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array)
    for (const i of g.index.array) idx.push(i + base)
    base += g.attributes.position.count
  }
  const r = new THREE.BufferGeometry()
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  r.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  r.setIndex(idx)
  return r
}
// pescoço: tronco de cone elíptico entrando na cabeça
function pescoco() {
  const g = grade(48, 30, (u, v) => {
    const th = u * Math.PI * 2
    const py = 440 + v * 190
    const w = py < 560 ? 70 : 70 + (py - 560) * 0.55
    const zf = py < 505 ? 330 : 330 - (py - 505) * 0.35
    const zt = 190 - (py - 440) * 0.25
    const m = (zf + zt) / 2, d = (zf - zt) / 2
    return [Math.sin(th) * w * S, (PY0 - py) * S, (m + Math.cos(th) * d - SX0) * S]
  })
  g.computeVertexNormals()
  return g
}

// ------------------------------------------------------------------ tinta: toon quente como a folha (sombra marrom-avermelhada)
const U = { uSol: { value: new THREE.Vector3(0.35, 0.55, 0.75).normalize() }, uRosto: { value: 1 }, uOrelha: { value: 0 } }
const VERT = `varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying vec3 vR; varying vec3 vNR;
void main() { vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; vUv = uv;
  vR = position; vNR = normal; gl_Position = projectionMatrix * p; }`
// o rosto: pintado em código no lugar medido na folha (coordenadas da folha: fx em relação ao centro, py)
const FRAG = `uniform vec3 uSol; uniform float uRosto; uniform float uOrelha; varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying vec3 vR; varying vec3 vNR;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float el(vec2 p, vec2 c, vec2 r) { vec2 d = (p - c) / r; return dot(d, d); }
void main() {
  vec3 n = normalize(vN); vec3 l = normalize((viewMatrix * vec4(uSol, 0.0)).xyz);
  float d = dot(n, l);
  vec2 f = vec2(vR.x / ${S}, ${PY0}.0 - vR.y / ${S}); // fx (0 no meio, + para a esquerda dele), py
  bool rosto = uRosto > 0.5 && vNR.z > 0.15 && vR.z > 0.0;
  // o rosto recebe a luz mais de frente (regra do Guilty Gear: sem sombra dura atravessando a cara)
  d = mix(d, 1.0, 0.22); // pele: a luz embrulha (a folha quase não tem sombra dura)
  if (rosto && f.y > 230.0 && f.y < 470.0) d = max(d, mix(d, 0.3, 0.6));
  // pintura suave como a folha: um degradê largo (dá para ler a bochecha), com um degrau leve no terminador
  float luz = 0.65 * smoothstep(-0.15, 0.7, d) + 0.35 * smoothstep(0.0, 0.06, d);
  vec3 pele = vec3(0.63, 0.35, 0.2), sombra = vec3(0.40, 0.19, 0.11);
  vec3 c = mix(sombra, pele, luz);
  c += vec3(0.07, 0.035, 0.02) * smoothstep(0.55, 0.75, d);
  if (uOrelha > 0.5) {
    // orelha pintada pela concha: miolo fundo escuro, o C da anti-hélice claro, a hélice com a dobra marcada
    float r = vUv.y, th = vUv.x * 6.2832;
    c *= mix(0.62, 1.0, smoothstep(0.35, 0.62, r));
    float anti = exp(-pow((r - 0.58) / 0.06, 2.0)) * smoothstep(-0.2, 0.6, cos(th));
    c = mix(c, c * 1.25, 0.6 * anti);
    if (abs(r - 0.8) < 0.025) c *= 0.7;
    c *= 1.0 + 0.1 * smoothstep(0.84, 0.95, r);
  }
  if (rosto) {
    float ax = abs(f.x);
    // sardas: poucas, pequenas e claras, pela maçã do rosto e pelo dorso do nariz
    vec2 g = f / 9.0; vec2 cel = floor(g); float hs = h21(cel);
    vec2 pt = cel + 0.25 + 0.5 * vec2(h21(cel + 3.1), h21(cel + 7.7));
    float zona = min(el(vec2(ax, f.y), vec2(72.0, 352.0), vec2(48.0, 26.0)), el(vec2(ax, f.y), vec2(0.0, 345.0), vec2(26.0, 22.0)));
    if (hs > 0.72 && zona < 1.0 && length(g - pt) < 0.13 + 0.06 * h21(cel + 1.3)) c = mix(c, c * vec3(0.78, 0.72, 0.7), 0.7 * (1.0 - zona));
    // rubor da bochecha (avermelhado, largo)
    c = mix(c, c * vec3(1.06, 0.9, 0.86), 0.55 * smoothstep(1.0, 0.0, el(vec2(ax, f.y), vec2(86.0, 385.0), vec2(42.0, 34.0))));
    // olheira quente embaixo do olho
    c = mix(c, c * vec3(0.88, 0.82, 0.82), 0.5 * smoothstep(1.0, 0.2, el(vec2(ax, f.y), vec2(72.0, 334.0), vec2(38.0, 12.0))));
    // sobrancelha: grossa, quase reta, afinando nas duas pontas, a de fora mais fina
    float sx = ax - 24.0;
    if (sx > -4.0 && sx < 92.0) {
      float q = clamp(sx / 90.0, 0.0, 1.0);
      float yb = 265.0 - 9.0 * sin(q * 2.6);
      float esp = 8.5 * sin(3.1416 * clamp(q * 0.85 + 0.12, 0.0, 1.0)) * (1.0 - 0.35 * q);
      float k = smoothstep(esp, esp - 1.5, abs(f.y - yb));
      c = mix(c, vec3(0.11, 0.055, 0.035), 0.92 * k);
    }
    // olho: amêndoa grande, um pouco mais alta no meio
    vec2 e = vec2(ax - 69.0, f.y - 308.0);
    float qx = e.x / 37.0;
    float topo = -17.0 * (1.0 - qx * qx) * (1.0 - 0.15 * qx) - 1.0, base = 12.0 * (1.0 - pow(e.x / 35.0, 2.0)) - 1.0;
    bool dentro = abs(e.x) < 36.0 && e.y > topo && e.y < base;
    if (dentro) {
      c = vec3(0.86, 0.78, 0.7) * (0.9 + 0.1 * luz);
      float ri = length(e - vec2(0.0, 1.0));
      if (ri < 16.5) c = mix(vec3(0.22, 0.11, 0.06), vec3(0.44, 0.25, 0.13), smoothstep(16.5, 5.0, ri) * 0.75);
      if (ri < 7.0) c = vec3(0.05, 0.03, 0.025);
      if (length(e - vec2(-5.0, -6.0)) < 4.0) c = vec3(1.0, 0.97, 0.92);
      c *= 1.0 - 0.4 * smoothstep(topo + 8.0, topo, e.y);
    }
    // pálpebra de cima: traço grosso, mais grosso no canto de fora
    float grosso = 2.6 + 2.6 * smoothstep(-20.0, 34.0, e.x);
    if (abs(e.x) < 40.0 && e.y < topo + grosso * 0.6 && e.y > topo - grosso * 0.6) c = vec3(0.1, 0.05, 0.035);
    if (abs(e.x) < 28.0 && abs(e.y - (topo - 9.0)) < 1.1) c *= 0.78;
    if (abs(e.x) < 30.0 && abs(e.y - base) < 1.0) c *= 0.85;
    // nariz: narinas e uma sombra leve embaixo da ponta
    if (el(vec2(ax, f.y), vec2(16.0, 388.0), vec2(8.5, 4.5)) < 1.0) c *= 0.5;
    c = mix(c, c * 0.85, 0.6 * smoothstep(1.0, 0.0, el(f, vec2(0.0, 392.0), vec2(20.0, 5.0))));
    // boca: contorno de lábios de verdade (arco do cupido em cima, lábio de baixo cheio e redondo)
    float lx = f.x / 47.0;
    if (abs(lx) < 1.0) {
      float yLin = 428.0 + 2.5 * lx * lx;
      float arco = 5.0 * exp(-pow((ax - 11.0) / 7.0, 2.0)) - 2.0 * exp(-pow(f.x / 4.0, 2.0));
      float ycima = 413.0 + 13.0 * pow(abs(lx), 2.2) - arco;
      float ybaixo = 448.0 - 19.0 * pow(abs(lx), 1.8);
      float ec = smoothstep(ycima, ycima + 1.5, f.y) * smoothstep(yLin + 0.5, yLin - 1.0, f.y);
      float eb = smoothstep(yLin - 0.5, yLin + 1.0, f.y) * smoothstep(ybaixo, ybaixo - 2.0, f.y);
      c = mix(c, vec3(0.43, 0.19, 0.12) * (0.82 + 0.18 * luz), 0.85 * ec);
      c = mix(c, vec3(0.56, 0.28, 0.18) * (0.82 + 0.25 * luz), 0.72 * eb);
      if (eb > 0.5 && el(f, vec2(0.0, 438.0), vec2(16.0, 4.0)) < 1.0) c *= 1.12; // brilho no lábio de baixo
      if (abs(f.y - yLin) < 1.5 * (1.0 - 0.5 * abs(lx))) c = vec3(0.16, 0.07, 0.05);
    }
  }
  gl_FragColor = vec4(c, 1.0);
}`
const VERTC = `uniform float uLarg; void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal); p.xy += normalize(n.xy) * uLarg * p.w * 0.0025; gl_Position = p; }`
const FRAGC = `void main() { gl_FragColor = vec4(0.25, 0.11, 0.06, 1.0); }`
const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG })
const matOrelha = new THREE.ShaderMaterial({ uniforms: { ...U, uOrelha: { value: 1 }, uRosto: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG })
const matC = new THREE.ShaderMaterial({ uniforms: { uLarg: { value: 1 } }, vertexShader: VERTC, fragmentShader: FRAGC, side: THREE.BackSide })
const matArame = new THREE.MeshBasicMaterial({ color: 0x2a1a14, wireframe: true })

const t0 = performance.now()
const partes = [cabeca(), orelha(1), orelha(-1), pescoco()]
const grupo = new THREE.Group()
for (const [k, g] of partes.entries()) { grupo.add(new THREE.Mesh(g, k === 1 || k === 2 ? matOrelha : mat)); if (!P.get('orto')) grupo.add(new THREE.Mesh(g, matC)) }
cena.add(grupo)
if (P.get('mascara')) { renderer.setClearColor(0x000000, 1); const b = new THREE.MeshBasicMaterial({ color: 0xffffff }); for (const m of grupo.children) m.material = b }
// cabelo (gerado por cabelo-gerar.mjs)
const FRAGH = `uniform vec3 uSol; varying vec3 vN; varying vec3 vP; varying vec2 vUv;
void main() {
  vec3 n = normalize(vN); vec3 l = normalize((viewMatrix * vec4(uSol, 0.0)).xyz);
  float d = dot(n, l);
  vec3 c = mix(vec3(0.09, 0.045, 0.03), vec3(0.2, 0.1, 0.06), smoothstep(0.0, 0.12, d));
  c += vec3(0.09, 0.045, 0.025) * smoothstep(0.72, 0.8, d); // brilho quente no alto do cacho
  gl_FragColor = vec4(c, 1.0);
}`
if (!P.get('careca')) {
  const H = await (await fetch('./ref/cabelo.json')).json()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(H.posicoes, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(H.normais, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(H.posicoes.length / 3 * 2), 2))
  g.setIndex(H.indices)
  partes.push(g)
  const mh = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAGH })
  grupo.add(new THREE.Mesh(g, P.get('mascara') ? grupo.children[0].material : mh))
  if (!P.get('orto')) grupo.add(new THREE.Mesh(g, matC))
}
const tri = partes.reduce((s, g) => s + g.index.count / 3, 0)
info.textContent = `${Math.round(tri / 1000)} mil triângulos, gerada em ${Math.round(performance.now() - t0)} ms`

// ------------------------------------------------------------------ câmeras
let camera
const orto = P.get('orto')
if (orto) {
  // casada com o recorte da folha: frente = colunas 52..533, perfil = 1102..1569, linhas 0..724
  const larg = orto === 'perfil' ? 468 : 482
  renderer.setSize(larg, 724)
  const cx = orto === 'perfil' ? SX0 : FX0
  camera = new THREE.OrthographicCamera(-cx * S, (larg - cx) * S, PY0 * S, (PY0 - 724) * S, 0.01, 10)
  if (orto === 'perfil') { camera.position.set(-2, 0, 0); camera.up.set(0, 1, 0); camera.lookAt(-1, 0, 0) }
  else { camera.position.set(0, 0, 2); camera.lookAt(0, 0, 0) }
  // a câmera ortográfica olha a partir da origem do recorte: centraliza deslocando o grupo
  if (orto === 'perfil') camera.position.set(-2, 0, 0)
} else {
  camera = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.05, 20)
}
const controles = orto ? null : new OrbitControls(camera, renderer.domElement)
const VISTAS = {
  rosto: [0.22, 0.13, 0.6], frente: [0, 0.1, 1.0], tres: [0.62, 0.14, 0.8], perfil: [-1.0, 0.1, 0], costas: [0, 0.12, -1.0],
}
function vista(n) {
  if (!controles) return
  camera.position.set(...(VISTAS[n] || VISTAS.tres))
  controles.target.set(0, 0.11, 0)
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
