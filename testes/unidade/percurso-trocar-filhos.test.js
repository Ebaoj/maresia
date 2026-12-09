// Sombra de quem se mexe sem percorrer os parados (01/12/2026, E3): em vez de esconder ~7,6 mil filhos do topo um a
// um, a lista de filhos da cena é trocada pela curta (só quem projeta sombra viva) durante o passe e devolvida depois.
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { PercursoTopo } from '../../src/render/percurso-topo.js'
import { registrarEstatico, assinaturaEstaticos, assinaturaEstaticosDoQuadro, novoQuadroEstaticos, limparEstaticos } from '../../src/render/sombra-estatica.js'

const malha = (sombra = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.castShadow = sombra; return m }

function montar() {
  const cena = new THREE.Scene()
  const parado = registrarEstatico(malha()), semSombra = malha(false), vivo = malha(), luz = new THREE.DirectionalLight()
  cena.add(parado, semSombra, vivo, luz)
  return { cena, parado, semSombra, vivo, luz, p: new PercursoTopo(cena) }
}

describe('trocar a lista de filhos no passe de sombra', () => {
  it('durante o passe só ficam quem projeta sombra viva e a luz, na ordem; depois volta a lista inteira, a mesma', () => {
    const { cena, vivo, luz, p } = montar()
    const original = cena.children
    const desfazer = p.soComSombraDinamica()
    expect(cena.children).toEqual([vivo, luz])
    desfazer()
    expect(cena.children).toBe(original)
    expect(cena.children.length).toBe(4)
  })

  it('não mexe em visible de ninguém', () => {
    const { cena, parado, semSombra, p } = montar()
    semSombra.visible = false
    const desfazer = p.soComSombraDinamica()
    expect(parado.visible).toBe(true)
    desfazer()
    expect(semSombra.visible).toBe(false)
    expect(parado.visible).toBe(true)
  })

  it('filho posto na cena durante o passe não se perde', () => {
    const { cena, p } = montar()
    const desfazer = p.soComSombraDinamica()
    const novo = malha()
    cena.add(novo)
    desfazer()
    expect(cena.children).toContain(novo)
    expect(cena.children.length).toBe(5)
    expect(novo.parent).toBe(cena)
  })

  it('filho tirado da cena durante o passe sai da lista inteira', () => {
    const { cena, vivo, p } = montar()
    const desfazer = p.soComSombraDinamica()
    cena.remove(vivo)
    desfazer()
    expect(cena.children).not.toContain(vivo)
    expect(cena.children.length).toBe(3)
  })

  it('filho novo entre dois quadros entra na lista curta se projeta sombra viva', () => {
    const { cena, p } = montar()
    p.soComSombraDinamica()()
    const novo = malha()
    cena.add(novo)
    const desfazer = p.soComSombraDinamica()
    expect(cena.children).toContain(novo)
    desfazer()
  })
})

describe('assinatura dos parados uma vez por quadro (E4)', () => {
  it('sem quadro marcado, calcula sempre (como antes)', () => {
    limparEstaticos()
    const m = registrarEstatico(malha()); const cena = new THREE.Scene(); cena.add(m)
    const a = assinaturaEstaticosDoQuadro()
    m.visible = false
    expect(assinaturaEstaticosDoQuadro()).not.toBe(a)
    expect(assinaturaEstaticosDoQuadro()).toBe(assinaturaEstaticos())
  })

  it('com quadro marcado, a 2ª chamada do mesmo quadro reaproveita; quadro novo recalcula', () => {
    limparEstaticos()
    const m = registrarEstatico(malha()); const cena = new THREE.Scene(); cena.add(m)
    novoQuadroEstaticos()
    const a = assinaturaEstaticosDoQuadro()
    m.visible = false
    expect(assinaturaEstaticosDoQuadro()).toBe(a)
    novoQuadroEstaticos()
    expect(assinaturaEstaticosDoQuadro()).toBe(assinaturaEstaticos())
    expect(assinaturaEstaticosDoQuadro()).not.toBe(a)
  })
})
