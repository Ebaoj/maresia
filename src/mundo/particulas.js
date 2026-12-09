// Partículas (visual Arcane): fumaça, poeira, borrifo e pó no ar como nuvens de muitos grãos soltos,
// aleatórios, que sobem, giram no ar e se desfazem (em Arcane a fumaça e o pó são assim, não desenho 2D).
// Um só THREE.Points com shader próprio: cada grão é uma mancha macia de borda irregular, que cresce e
// apaga com a idade. O movimento roda na CPU (vento, turbulência, gravidade, arrasto); são poucos milhares.
// Os grãos não escrevem profundidade nem mexem no alfa da cor (o "peso" do traço no filtro), então não
// ganham contorno.

import * as THREE from 'three'
import { SAIDA_LUZ } from '../materiais.js'
import { criarAleatorio } from '../utils.js'
import { modulo, ref, funcoes } from '../render/gpu/comum.js'
import { globais } from '../globais.js'
import { pbrLigado } from '../render/pbr.js'

const MAX = 3000

// tipo: cor do lado da luz e do lado da sombra, opacidade, como cresce
const TIPOS = {
  fumaca: { luz: '#d9d2c8', sombra: '#7d7a84', alfa: 0.58, cresce: 3.2 },
  poeira: { luz: '#ecd6aa', sombra: '#b39572', alfa: 0.6, cresce: 2.2 },
  borrifo: { luz: '#ffffff', sombra: '#b6d3dc', alfa: 0.85, cresce: 1.2 },
  nevoa: { luz: '#f4f8f8', sombra: '#c4d8de', alfa: 0.3, cresce: 2.6 },
  po: { luz: '#fff2d2', sombra: '#d8c4a0', alfa: 0.55, cresce: 1.0 },
}

const vert = /* glsl */ `
attribute float aTam; attribute float aAlfa; attribute vec3 aCorLuz; attribute vec3 aCorSombra; attribute float aSemente;
uniform float uEscalaPx;
varying float vAlfa; varying vec3 vLuz; varying vec3 vSombra; varying float vSemente;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, aTam * uEscalaPx / max(-mv.z, 0.1));
  vAlfa = aAlfa; vLuz = aCorLuz; vSombra = aCorSombra; vSemente = aSemente;
}`

const frag = /* glsl */ `
varying float vAlfa; varying vec3 vLuz; varying vec3 vSombra; varying float vSemente;
${SAIDA_LUZ}
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
void main() {
  vec2 p = gl_PointCoord - 0.5;
  // borda irregular: o raio varia com o ângulo e com a semente do grão (nenhum é um disco perfeito)
  float a = atan(p.y, p.x);
  float borda = 0.42 + 0.08 * (vn(vec2(a * 1.6 + vSemente * 7.0, vSemente * 3.0)) - 0.5) * 2.0;
  float r = length(p);
  float m = 1.0 - smoothstep(borda * 0.55, borda, r);
  if (m * vAlfa < 0.01) discard;
  // luz de cima: a parte de cima do grão mais clara, a de baixo na cor da sombra
  vec3 cor = mix(vSombra, vLuz, smoothstep(0.25, -0.25, p.y));
  gl_FragColor = vec4(cor, m * vAlfa);
  gLuz = vec4(0.9, 0.0, 0.0, m * vAlfa);
}`

// Modo webgpu (motor F2, KAN-68): o WebGPU não desenha ponto com tamanho (gl_PointSize). Cada grão vira um
// quadrado (cópia de um quadrado-base) do mesmo tamanho na tela, com a mesma conta e o mesmo teto de tamanho
// que o WebGL impõe ao ponto; o fragmento é o mesmo, com gl_PointCoord tirado do canto do quadrado.
function tetoPontoWebgl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    const teto = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return teto
  } catch { return 511 }
}

// pbr (docs/specs/2026-12-02-pbr-etapa2.md): a cor do grão vezes a luz da cena (a mesma conta de luz do mar pintado:
// ambiente + sol), para a fumaça não acender à noite nem sair apagada no tom do PBR
export function particulasTsl(W, uEscalaPx, pbr = pbrLigado()) {
  const { Fn, vec2, vec3, vec4, float, max, min, clamp, mix, length, atan2, smoothstep, attribute, positionGeometry,
    modelViewMatrix, cameraProjectionMatrix, screenSize, varying, Discard } = W
  const { ruido } = funcoes()
  const teto = float(tetoPontoWebgl())
  const m = new W.MeshBasicNodeMaterial({ fog: false })
  const canto = varying(positionGeometry.xy)
  m.vertexNode = Fn(() => {
    const mv = modelViewMatrix.mul(vec4(attribute('aPos', 'vec3'), 1.0))
    const clip = cameraProjectionMatrix.mul(mv)
    const tamPx = min(max(1.0, attribute('aTam', 'float').mul(ref(uEscalaPx)).div(max(mv.z.negate(), 0.1))), teto)
    const desl = positionGeometry.xy.mul(tamPx).mul(2.0).div(screenSize).mul(clip.w)
    return vec4(clip.xy.add(desl), clip.z, clip.w)
  })()
  const alfa = attribute('aAlfa', 'float'), semente = attribute('aSemente', 'float')
  // gl_PointCoord - 0.5: x para a direita, y para baixo
  const p = vec2(canto.x, canto.y.negate())
  const borda = ruido(vec2(atan2(p.y, p.x).mul(1.6).add(semente.mul(7.0)), semente.mul(3.0))).sub(0.5).mul(2.0).mul(0.08).add(0.42)
  const mk = float(1.0).sub(smoothstep(borda.mul(0.55), borda, length(p)))
  const a = mk.mul(alfa)
  m.colorNode = Fn(() => {
    Discard(a.lessThan(0.01))
    // luz de cima: a parte de cima do grão mais clara, a de baixo na cor da sombra
    const cor = mix(attribute('aCorSombra', 'vec3'), attribute('aCorLuz', 'vec3'), smoothstep(0.25, -0.25, p.y))
    if (!pbr) return vec4(cor, a)
    const sol = max(W.normalize(ref(globais.uSolDir)).y, 0.0).mul(float(1.0).sub(ref(globais.uNoite)))
    const luz = ref(globais.uAmbiente).mul(1.6).add(ref(globais.uSolCor).mul(sol).mul(0.55))
    return vec4(cor.mul(luz), a)
  })()
  if (pbr) m.userData.pbrLuz = true
  m.mrtNode = W.mrt({ gLuz: vec4(0.9, 0.0, 0.0, a) })
  return m
}

export function criarParticulas(cena, renderer, camera) {
  const W = modulo()
  const geo = W ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry()
  const A = (arr, n) => (W ? new THREE.InstancedBufferAttribute(arr, n) : new THREE.BufferAttribute(arr, n))
  const pos = new Float32Array(MAX * 3)
  const tam = new Float32Array(MAX), alfa = new Float32Array(MAX), sem = new Float32Array(MAX)
  const corL = new Float32Array(MAX * 3), corS = new Float32Array(MAX * 3)
  geo.setAttribute(W ? 'aPos' : 'position', A(pos, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aTam', A(tam, 1).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aAlfa', A(alfa, 1).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('aSemente', A(sem, 1))
  geo.setAttribute('aCorLuz', A(corL, 3))
  geo.setAttribute('aCorSombra', A(corS, 3))
  if (W) {
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    geo.instanceCount = MAX
  }
  const uEscalaPx = { value: 800 }
  const mat = W ? particulasTsl(W, uEscalaPx) : new THREE.ShaderMaterial({
    uniforms: { uEscalaPx }, vertexShader: vert, fragmentShader: frag,
    transparent: true, depthWrite: false, depthTest: true,
    // a cor mistura; o alfa de destino (peso do traço no filtro) fica intacto
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  })
  mat.userData.luzMRT = true
  if (W) Object.assign(mat, { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
  const pontos = W ? new THREE.Mesh(geo, mat) : new THREE.Points(geo, mat)
  pontos.frustumCulled = false
  pontos.renderOrder = 5
  cena.add(pontos)

  const rnd = criarAleatorio(77)
  // estado de cada grão
  const vel = new Float32Array(MAX * 3)
  const idade = new Float32Array(MAX), vida = new Float32Array(MAX), tam0 = new Float32Array(MAX)
  const tipoDe = new Array(MAX).fill(null)
  const arrasto = new Float32Array(MAX), gravidade = new Float32Array(MAX), alfa0 = new Float32Array(MAX)
  let livre = 0
  let vivos = 0
  const cores = Object.fromEntries(Object.entries(TIPOS).map(([k, t]) => [k, { luz: new THREE.Color(t.luz), sombra: new THREE.Color(t.sombra) }]))
  let t = 0

  function nascer(tipo, x, y, z, vx, vy, vz, { tamanho = 0.1, vidaS = 2, arr = 0.5, grav = 0 } = {}) {
    // procura um lugar livre a partir do último (anel)
    for (let k = 0; k < MAX; k++) {
      const i = (livre + k) % MAX
      if (tipoDe[i]) continue
      livre = (i + 1) % MAX
      tipoDe[i] = tipo
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z
      vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz
      idade[i] = 0; vida[i] = vidaS; tam0[i] = tamanho; arrasto[i] = arr; gravidade[i] = grav
      alfa0[i] = TIPOS[tipo].alfa * (0.6 + rnd.proximo() * 0.4)
      sem[i] = rnd.proximo()
      const c = cores[tipo]
      // cada grão puxa um pouco a cor (a nuvem não é chapada)
      const v = 0.92 + rnd.proximo() * 0.16
      corL[i * 3] = c.luz.r * v; corL[i * 3 + 1] = c.luz.g * v; corL[i * 3 + 2] = c.luz.b * v
      corS[i * 3] = c.sombra.r * v; corS[i * 3 + 1] = c.sombra.g * v; corS[i * 3 + 2] = c.sombra.b * v
      geo.attributes.aSemente.needsUpdate = true
      geo.attributes.aCorLuz.needsUpdate = true
      geo.attributes.aCorSombra.needsUpdate = true
      vivos++
      return
    }
  }

  const ent = (a, b) => rnd.entre(a, b)
  return {
    get vivos() { return vivos },
    // fumaça de um fogareiro: chamar todo quadro com dt (emite ~30 grãos por segundo)
    fumaca(p, dt, vento) {
      const n = Math.floor(dt * 30 + rnd.proximo())
      for (let k = 0; k < n; k++) {
        nascer('fumaca', p.x + ent(-0.06, 0.06), p.y + 0.4, p.z + ent(-0.06, 0.06),
          vento.x * 0.2 + ent(-0.05, 0.05), ent(0.35, 0.6), vento.z * 0.2 + ent(-0.05, 0.05),
          { tamanho: ent(0.07, 0.13), vidaS: ent(2.6, 4.0), arr: 0.25 })
      }
    },
    // poeira de um passo (força 1) ou de um pouso (força ~2.5); dir = velocidade do corpo
    poeira(p, forca = 1, dir = null) {
      const n = Math.round(10 * forca)
      for (let k = 0; k < n; k++) {
        const a = rnd.proximo() * Math.PI * 2
        const s = ent(0.3, 1.1) * forca
        nascer('poeira', p.x + ent(-0.1, 0.1), p.y + 0.05, p.z + ent(-0.1, 0.1),
          Math.cos(a) * s * 0.6 - (dir ? dir.x * 0.12 : 0), ent(0.4, 1.0) * Math.sqrt(forca), Math.sin(a) * s * 0.6 - (dir ? dir.z * 0.12 : 0),
          { tamanho: ent(0.04, 0.1), vidaS: ent(0.7, 1.4), arr: 2.2, grav: 1.4 })
      }
    },
    // uma onda quebrando num ponto: gotas que sobem e caem e névoa que fica
    borrifo(p, forca = 1) {
      for (let k = 0; k < 18 * forca; k++) {
        nascer('borrifo', p.x + ent(-0.6, 0.6), p.y, p.z + ent(-0.3, 0.3),
          ent(-0.6, 0.6), ent(1.2, 2.8) * forca, ent(0.2, 1.0),
          { tamanho: ent(0.025, 0.06), vidaS: ent(0.6, 1.1), arr: 0.6, grav: 6.5 })
      }
      for (let k = 0; k < 7 * forca; k++) {
        nascer('nevoa', p.x + ent(-0.8, 0.8), p.y + ent(0.1, 0.6), p.z + ent(-0.4, 0.4),
          ent(-0.2, 0.2), ent(0.15, 0.45), ent(0.1, 0.5),
          { tamanho: ent(0.18, 0.35), vidaS: ent(1.2, 2.0), arr: 1.0 })
      }
    },
    // pó boiando no ar em volta de um ponto (o jogador): manter ~n grãos vivos
    poNoAr(centro, dt, n = 160) {
      let atuais = 0
      for (let i = 0; i < MAX; i++) if (tipoDe[i] === 'po') atuais++
      const faltam = Math.min(n - atuais, Math.ceil(dt * 60))
      for (let k = 0; k < faltam; k++) {
        nascer('po', centro.x + ent(-9, 9), centro.y + ent(0.2, 3.5), centro.z + ent(-9, 9),
          ent(-0.05, 0.05), ent(-0.02, 0.04), ent(-0.05, 0.05),
          { tamanho: ent(0.012, 0.03), vidaS: ent(5, 9), arr: 0.1 })
      }
    },
    atualizar(dt, { vento = new THREE.Vector3(), forcaVento = 1 } = {}) {
      if (dt <= 0) return
      t += dt
      uEscalaPx.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
      for (let i = 0; i < MAX; i++) {
        const tp = tipoDe[i]
        if (!tp) { if (alfa[i] !== 0) { alfa[i] = 0; tam[i] = 0 } continue }
        idade[i] += dt
        const v = idade[i] / vida[i]
        if (v >= 1) { tipoDe[i] = null; alfa[i] = 0; tam[i] = 0; vivos--; continue }
        const j = i * 3
        // turbulência: o ar gira (ruído barato que muda com a posição e o tempo) e o vento empurra
        const x = pos[j], y = pos[j + 1], z = pos[j + 2]
        const tx = Math.sin(y * 2.1 + t * 1.3 + sem[i] * 6.3) + Math.sin(z * 1.7 - t * 0.9)
        const tz = Math.cos(x * 1.9 - t * 1.1 + sem[i] * 4.1) + Math.sin(y * 1.3 + t * 0.7)
        const giro = tp === 'fumaca' || tp === 'nevoa' || tp === 'po' ? 0.35 : 0.08
        vel[j] += (tx * giro + vento.x * forcaVento * 0.35) * dt
        vel[j + 2] += (tz * giro + vento.z * forcaVento * 0.35) * dt
        vel[j + 1] -= gravidade[i] * dt
        const k = Math.exp(-arrasto[i] * dt)
        vel[j] *= k; vel[j + 1] *= k; vel[j + 2] *= k
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt
        // cresce e apaga: entra rápido, some devagar
        const cresce = TIPOS[tp].cresce
        tam[i] = tam0[i] * (1 + (cresce - 1) * Math.sqrt(v))
        alfa[i] = alfa0[i] * Math.min(1, v * 8) * (1 - v) * (1 - v * 0.3)
      }
      ;(geo.attributes.aPos || geo.attributes.position).needsUpdate = true
      geo.attributes.aTam.needsUpdate = true
      geo.attributes.aAlfa.needsUpdate = true
    },
  }
}
