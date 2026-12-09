// Cópias de longe em fatias (02/12/2026, maresia-busca): quando a câmera anda 4 m (ou o fov muda), a redistribuição
// cópia a cópia de todas as células juntas ia num quadro só (medido andando: picos de 6 a 14,6 ms, ~1,2 por segundo).
// Agora o trabalho se reparte em 6 quadros seguidos; a célula que acabou de fechar continua no mesmo quadro.
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { MuitoLonge, LOD_COPIAS, definirMuitoLonge } from '../../src/mundo/muito-longe.js'

function montar(cfg) {
  definirMuitoLonge(cfg)
  LOD_COPIAS.ligado = true
  const s = new THREE.Scene()
  const mat = new THREE.MeshBasicMaterial()
  // uma célula só, com 12 formas diferentes: 12 famílias de 1 cópia
  const ml = new MuitoLonge(s, { tam: 4000, folga: 20 })
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 150, z = Math.sin(a) * 150
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(5, 64, 32), mat, 1)
    im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, 0, z))
    im.castShadow = true
    s.add(im)
    ml.adicionar({ x, z, r: 5, longe: [im], todas: [im], distancia: (c) => Math.hypot(c.position.x - x, c.position.z - z) - 5, retomar: () => { im.visible = true } })
  }
  ml.montar()
  return { ml, fams: () => ml.lista.flatMap((c) => c.familias) }
}
const simples = (fams) => fams().filter((f) => f.simples && f.simples.count === 1).length

describe('cópias de longe em fatias', () => {
  it('a mudança de vista se espalha por 6 quadros e todas chegam ao fim', () => {
    const { ml, fams } = montar({ desempenho: { cortePx: 3, muitoLonge: true } })
    const cam = new THREE.PerspectiveCamera(50)
    ml.atualizar(cam, 10) // células fecham agora: distribuídas no mesmo quadro
    expect(fams().length).toBe(12)
    expect(simples(fams)).toBe(0)
    cam.fov = 120 // cada cópia passa a ser pequena na tela: vai para a simples
    ml.atualizar(cam, 10)
    expect(simples(fams)).toBe(2)
    for (let i = 0; i < 5; i++) ml.atualizar(cam, 10)
    expect(simples(fams)).toBe(12)
  })

  it('com desempenho.copiasEmFatias falso, tudo no mesmo quadro (como era)', () => {
    const { ml, fams } = montar({ desempenho: { cortePx: 3, muitoLonge: true, copiasEmFatias: false } })
    const cam = new THREE.PerspectiveCamera(50)
    ml.atualizar(cam, 10)
    cam.fov = 120
    ml.atualizar(cam, 10)
    expect(simples(fams)).toBe(12)
  })
})
