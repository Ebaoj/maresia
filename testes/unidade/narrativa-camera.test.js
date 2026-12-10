// Camada de narrativa, R8: modo de cinema na câmera. Desligado, a câmera é idêntica à de hoje, número a número.
// Ligado, mistura a pose de seguir com a da cena; voltar leva o peso a 0.
import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { CameraTerceiraPessoa } from '../../src/jogador/camera.js'
import { CameraCinema } from '../../src/narrativa/camera-cinema.js'
import { solidosCamera } from '../../src/mundo/solidos.js'

const domFalso = { addEventListener() {}, setPointerCapture() {}, classList: { add() {}, remove() {} } }
const semTeclas = { girarEsq: false, girarDir: false }
const cfgNovo = () => ({ camera: { distancia: 5, altura: 1, fov: 50, inclinacaoCorrida: 0.05 } })

function montar() {
  return new CameraTerceiraPessoa(new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1000), domFalso, cfgNovo(), 0.4)
}

// o jogador andando em curva, com corrida (mexe no fov e na inclinação)
function caminhar(cam, n = 300) {
  const pos = new THREE.Vector3()
  const saida = []
  for (let i = 0; i < n; i++) {
    pos.set(Math.sin(i * 0.02) * 6, 0, i * 0.05)
    cam.update(1 / 60, pos, i > 100 ? 8 : 2, semTeclas)
    saida.push([...cam.camera.position.toArray(), ...cam.camera.quaternion.toArray(), cam.camera.fov])
  }
  return saida
}

afterEach(() => { solidosCamera.length = 0 })

describe('narrativa: câmera de cinema (R8)', () => {
  it('sem cinema e com o cinema desligado: a câmera é a de hoje, número a número', () => {
    const hoje = caminhar(montar())
    const comCinema = montar()
    comCinema.cinema = new CameraCinema()
    expect(caminhar(comCinema)).toEqual(hoje)
  })

  it('enquadrar dois pontos: a câmera vai para a pose da cena e olha entre eles', () => {
    const cam = montar()
    cam.cinema = new CameraCinema()
    const pos = new THREE.Vector3()
    for (let i = 0; i < 30; i++) cam.update(1 / 60, pos, 0, semTeclas)
    const a = { x: -1, y: 0, z: -4 }
    const b = { x: 1, y: 0, z: -4 }
    cam.cinema.enquadrar([a, b], { duracao: 1 })
    for (let i = 0; i < 120; i++) cam.update(1 / 60, pos, 0, semTeclas)
    expect(cam.cinema.peso).toBe(1)
    // olha para o meio dos dois: a direção da câmera aponta para (0, ~1.4, -4)
    const dir = cam.camera.getWorldDirection(new THREE.Vector3())
    const paraMeio = new THREE.Vector3(0, 1.4, -4).sub(cam.camera.position).normalize()
    expect(dir.dot(paraMeio)).toBeGreaterThan(0.99)
    // e de longe o bastante para caber os dois (mais de 2 m do meio)
    expect(cam.camera.position.distanceTo(new THREE.Vector3(0, 1.4, -4))).toBeGreaterThan(2)
  })

  it('a transição é suave: nenhum pulo grande entre quadros ao entrar no cinema', () => {
    const cam = montar()
    cam.cinema = new CameraCinema()
    const pos = new THREE.Vector3()
    for (let i = 0; i < 30; i++) cam.update(1 / 60, pos, 0, semTeclas)
    cam.cinema.mover({ x: 10, y: 5, z: 10 }, { x: 0, y: 1, z: 0 }, 1)
    let anterior = cam.camera.position.clone()
    let maior = 0
    for (let i = 0; i < 90; i++) {
      cam.update(1 / 60, pos, 0, semTeclas)
      maior = Math.max(maior, cam.camera.position.distanceTo(anterior))
      anterior = cam.camera.position.clone()
    }
    expect(maior).toBeLessThan(0.5)
    expect(cam.camera.position.distanceTo(new THREE.Vector3(10, 5, 10))).toBeLessThan(0.01)
  })

  it('cortar é imediato; olhar mantém a posição e gira para o alvo', () => {
    const cin = new CameraCinema()
    cin.cortar({ x: 0, y: 2, z: 5 }, { x: 0, y: 1, z: 0 })
    cin.atualizar(1 / 60)
    expect(cin.peso).toBe(1)
    expect(cin.pos.z).toBeCloseTo(5)
    cin.olharPara({ x: 5, y: 1, z: 0 }, 0.5)
    for (let i = 0; i < 60; i++) cin.atualizar(1 / 60)
    expect(cin.pos.z).toBeCloseTo(5)
    expect(cin.olhar.x).toBeCloseTo(5)
  })

  it('olhar para um alvo que anda (função) acompanha o alvo', () => {
    const cin = new CameraCinema()
    cin.cortar({ x: 0, y: 2, z: 5 }, { x: 0, y: 1, z: 0 })
    const alvo = { x: 0, y: 1, z: 0 }
    cin.olharPara(() => alvo, 0.2)
    for (let i = 0; i < 30; i++) cin.atualizar(1 / 60)
    alvo.x = 3
    cin.atualizar(1 / 60)
    expect(cin.olhar.x).toBeCloseTo(3)
  })

  it('voltar leva o peso a 0 e depois a câmera é a de seguir de novo', () => {
    const cam = montar()
    const ref = montar()
    cam.cinema = new CameraCinema()
    const pos = new THREE.Vector3()
    for (let i = 0; i < 30; i++) { cam.update(1 / 60, pos, 0, semTeclas); ref.update(1 / 60, pos, 0, semTeclas) }
    cam.cinema.cortar({ x: 10, y: 5, z: 10 }, { x: 0, y: 1, z: 0 })
    for (let i = 0; i < 30; i++) { cam.update(1 / 60, pos, 0, semTeclas); ref.update(1 / 60, pos, 0, semTeclas) }
    cam.cinema.voltar(0.5)
    for (let i = 0; i < 60; i++) { cam.update(1 / 60, pos, 0, semTeclas); ref.update(1 / 60, pos, 0, semTeclas) }
    expect(cam.cinema.peso).toBe(0)
    expect(cam.cinema.ativa).toBe(false)
    expect(cam.camera.position.toArray()).toEqual(ref.camera.position.toArray())
    expect(cam.camera.quaternion.toArray()).toEqual(ref.camera.quaternion.toArray())
  })
})
