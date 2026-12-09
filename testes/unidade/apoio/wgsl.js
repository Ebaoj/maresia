// Monta o shader WGSL de verdade de um material de nós (o WGSLNodeBuilder do three, sem GPU: só a geração do texto)
// para o teste conferir o que o fragmento lê. `le(obj)`: o fragmento usa o uniform ligado a `obj` por ref()
// (render/gpu/comum.js). O W tem de ser o real (three/webgpu + three/tsl), já passado a usarModulo().
import * as THREE from 'three'
import { ref } from '../../../src/render/gpu/comum.js'

export function montarWgsl(W, material, geometria = null) {
  let geo = geometria
  if (!geo) {
    geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3))
  }
  const renderer = new W.WebGPURenderer()
  renderer._bindings = undefined // sem o dispositivo: os grupos de ligação ficam só no builder
  renderer.hasFeature = () => false // (as texturas perguntam; sem o dispositivo, o básico)
  const b = new W.WGSLNodeBuilder(new THREE.Mesh(geo, material), renderer)
  b.scene = new THREE.Scene()
  b.camera = new THREE.PerspectiveCamera()
  const avisar = console.warn
  console.warn = () => {} // atributos que a geometria de mentira não tem
  try { b.build() } finally { console.warn = avisar }
  const ids = new Set(b.uniforms.fragment.map((u) => u.node?.id))
  return { frag: b.fragmentShader, le: (obj) => ids.has(ref(obj).id) }
}
