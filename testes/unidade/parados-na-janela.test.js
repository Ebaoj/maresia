// Parados só da janela (02/12/2026, maresia-busca): o passe que refaz os parados da sombra de perto desenha ~58
// objetos, mas o three percorria os 12 mil da cena para achá-los (~3 ms). Durante esse passe a cena fica só com os
// filhos do topo que têm algum parado dentro do volume da sombra, mais luzes e quem não está congelado.
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { PercursoTopo } from '../../src/render/percurso-topo.js'
import { registrarEstatico, limparEstaticos } from '../../src/render/sombra-estatica.js'
import { congelar } from '../../src/mundo/congelar.js'

const malha = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.position.set(x, 0, 0); m.castShadow = true; return m }

function montar() {
  limparEstaticos()
  const cena = new THREE.Scene()
  const perto = congelar(registrarEstatico(malha(0)))
  const longe = congelar(registrarEstatico(malha(500)))
  const solto = registrarEstatico(malha(900)) // não congelado: fica sempre
  const luz = new THREE.DirectionalLight()
  cena.add(perto, longe, solto, luz)
  cena.updateMatrixWorld(true)
  const cam = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 100)
  cam.position.set(0, 50, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix()
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
  return { cena, perto, longe, solto, luz, fr, p: new PercursoTopo(cena) }
}

describe('parados só da janela', () => {
  it('durante o passe ficam o parado da janela, o solto e a luz; o congelado de fora sai', () => {
    const { cena, perto, longe, solto, luz, fr, p } = montar()
    const inteira = cena.children
    const desfazer = p.soParadosNaJanela(fr)
    expect(cena.children).toEqual([perto, solto, luz])
    expect(cena.children).not.toContain(longe)
    desfazer()
    expect(cena.children).toBe(inteira)
    expect(cena.children.length).toBe(4)
  })

  it('grupo congelado sem parado nenhum sai; com parado dentro de um filho, fica', () => {
    const { cena, fr, p } = montar()
    const vazio = congelar(new THREE.Group()); vazio.add(congelar(malha(0))) // malha sem registro de parado
    const comFilho = congelar(new THREE.Group()); comFilho.add(congelar(registrarEstatico(malha(5))))
    cena.add(vazio, comFilho); cena.updateMatrixWorld(true)
    const desfazer = p.soParadosNaJanela(fr)
    expect(cena.children).not.toContain(vazio)
    expect(cena.children).toContain(comFilho)
    desfazer()
  })

  it('filho posto na cena durante o passe não se perde', () => {
    const { cena, fr, p } = montar()
    const desfazer = p.soParadosNaJanela(fr)
    const novo = malha(0); cena.add(novo)
    desfazer()
    expect(cena.children).toContain(novo)
    expect(cena.children.length).toBe(5)
  })
})
