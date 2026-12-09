// Percurso do topo (01/12/2026): o que ele pula tem de ser só o que não muda nem projeta sombra de quem se mexe
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { PercursoTopo } from '../../src/render/percurso-topo.js'
import { congelar } from '../../src/mundo/congelar.js'

const malha = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())

describe('percurso do topo', () => {
  it('matrizes: árvore congelada não é visitada, a solta é', () => {
    const cena = new THREE.Scene()
    const parado = congelar(malha()), solto = malha()
    cena.add(parado, solto)
    cena.updateMatrixWorld()
    const p = new PercursoTopo(cena)
    p.atualizarMatrizes() // primeiro quadro: árvores novas são refeitas uma vez
    solto.position.x = 5
    let visitou = false
    const orig = parado.updateMatrixWorld.bind(parado)
    parado.updateMatrixWorld = (f) => { visitou = true; orig(f) }
    p.atualizarMatrizes()
    expect(solto.matrixWorld.elements[12]).toBe(5)
    expect(visitou).toBe(false)
  })

  it('matrizes: congelado que alguém mexeu (updateMatrix) é atualizado no mesmo quadro', () => {
    const cena = new THREE.Scene()
    const parado = congelar(malha())
    cena.add(parado)
    cena.updateMatrixWorld()
    const p = new PercursoTopo(cena)
    p.atualizarMatrizes()
    parado.position.z = 3
    parado.updateMatrix()
    p.atualizarMatrizes()
    expect(parado.matrixWorld.elements[14]).toBe(3)
  })

  it('matrizes: grupo congelado com um filho solto continua sendo visitado', () => {
    const cena = new THREE.Scene()
    const g = congelar(new THREE.Group()), filho = malha()
    g.add(filho)
    cena.add(g)
    const p = new PercursoTopo(cena)
    filho.position.y = 2
    p.atualizarMatrizes()
    expect(filho.matrixWorld.elements[13]).toBe(2)
  })

  it('sombra: esconde só quem não tem sombra de quem se mexe, e desfaz', () => {
    const cena = new THREE.Scene()
    const parado = malha(); parado.castShadow = true; parado.layers.enable(1) // registrado como parado
    const semSombra = malha()
    const gente = malha(); gente.castShadow = true
    cena.add(parado, semSombra, gente)
    const p = new PercursoTopo(cena)
    const desfazer = p.esconderSemSombraDinamica()
    expect([parado.visible, semSombra.visible, gente.visible]).toEqual([false, false, true])
    desfazer()
    expect([parado.visible, semSombra.visible, gente.visible]).toEqual([true, true, true])
  })

  it('sombra: filho escondido de antes continua escondido depois', () => {
    const cena = new THREE.Scene()
    const a = malha(); a.visible = false
    cena.add(a)
    const p = new PercursoTopo(cena)
    p.esconderSemSombraDinamica()()
    expect(a.visible).toBe(false)
  })

  it('a ronda volta a conferir: quem passou a projetar sombra entra', () => {
    const cena = new THREE.Scene()
    const a = malha()
    cena.add(a)
    const p = new PercursoTopo(cena, { porQuadro: 1 })
    expect(p.dados(a).sombraDinamica).toBe(false)
    a.castShadow = true
    p.passo()
    expect(p.dados(a).sombraDinamica).toBe(true)
  })
})

describe('percurso do topo: árvores que mudam', () => {
  it('congelado posto depois dentro de grupo congelado ganha a matriz do mundo certa', () => {
    const cena = new THREE.Scene()
    const g = congelar(new THREE.Group()); g.position.x = 10; g.updateMatrix()
    cena.add(g)
    const p = new PercursoTopo(cena, { porQuadro: 1 })
    p.atualizarMatrizes()
    const m = malha(); m.position.x = 1
    g.add(congelar(m))
    p.passo() // a ronda nota o objeto novo
    p.atualizarMatrizes()
    expect(m.matrixWorld.elements[12]).toBe(11)
  })
})
