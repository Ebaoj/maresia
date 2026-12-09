// sincronizarSeguidos com nomes fixos (01/12/2026): a mesma regra de antes (só o que a entrada segue, só quando difere)
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { DINAMICAS, sincronizarSeguidos, seguirOriginal } from '../../src/render/renderizador.js'

const valor = (k, m) => {
  const v = m[k]
  if (typeof v === 'boolean') return !v
  if (typeof v === 'number') return v + 1
  if (v && v.isColor) return new THREE.Color(0x123456)
  return new THREE.Texture()
}

describe('sincronizarSeguidos', () => {
  it('cada propriedade dinâmica que o original muda chega à versão do WebGPU', () => {
    for (const k of DINAMICAS) {
      const m = new THREE.MeshToonMaterial(), nm = new THREE.MeshToonMaterial()
      m[k] = valor(k, m)
      sincronizarSeguidos([[m, nm, [k]]])
      expect(nm[k], k).toBe(m[k])
    }
  })

  it('a entrada registrada por seguirOriginal segue as dinâmicas do material', () => {
    const m = new THREE.MeshToonMaterial(), nm = new THREE.MeshToonMaterial()
    seguirOriginal(m, nm)
    m.opacity = 0.25; m.map = new THREE.Texture(); m.emissiveIntensity = 3
    sincronizarSeguidos()
    expect([nm.opacity, nm.map, nm.emissiveIntensity]).toEqual([0.25, m.map, 3])
  })

  it('o que a entrada não segue não é copiado, e valor igual não sobe a versão', () => {
    const m = new THREE.MeshBasicMaterial(), nm = new THREE.MeshBasicMaterial()
    const lista = [[m, nm, ['opacity']]]
    m.opacity = 0.5; m.depthWrite = false
    sincronizarSeguidos(lista)
    expect(nm.opacity).toBe(0.5)
    expect(nm.depthWrite).toBe(true)
    const v = nm.version
    sincronizarSeguidos(lista)
    expect(nm.version).toBe(v)
    m.alphaTest = 0.3 // não seguida aqui
    sincronizarSeguidos(lista)
    expect(nm.alphaTest).toBe(0)
  })
})
