// Revisão da narrativa, notas (R8, R10): durante a cena nenhuma tecla do jogo age (Z e C giravam a câmera de seguir
// por baixo do cinema, e WASD chegava à câmera); depois que a câmera volta ao jogador, o cinema não calcula mais nada.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { teclaDaCena } from '../../src/narrativa/controle.js'
import { CameraTerceiraPessoa } from '../../src/jogador/camera.js'
import { CameraCinema } from '../../src/narrativa/camera-cinema.js'

const domFalso = { addEventListener() {}, setPointerCapture() {}, classList: { add() {}, remove() {} } }
const semTeclas = { girarEsq: false, girarDir: false }

describe('narrativa: teclas do jogo durante a cena', () => {
  it('Z, C, WASD, Shift e T são consumidas pela cena; H, N e M seguem com o jogo', () => {
    const d = { emAndamento: true, avancar() {}, escolher() {}, pular() {} }
    for (const k of ['KeyZ', 'KeyC', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'KeyT', 'ArrowUp']) expect(teclaDaCena(k, d), k).toBe(true)
    for (const k of ['KeyH', 'KeyN', 'KeyM']) expect(teclaDaCena(k, d), k).toBe(false)
  })

  it('a câmera de seguir recebe as mesmas teclas vazias do jogador quando a cena tem o controle', () => {
    const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8')
    expect(main).toMatch(/jogador\.update\(dt, teclasAgora, cam\.yaw\)/)
    expect(main).toMatch(/cam\.update\(dt, jogador\.pos, jogador\.velHoriz, teclasAgora\)/)
    expect(main).toMatch(/const teclasAgora = narrativa \? narrativa\.teclasDoJogador\(teclas\) : teclas/)
  })
})

describe('narrativa: cinema sem custo depois da cena', () => {
  it('depois de voltar, os pontos da cena não são mais lidos e o cinema não roda', () => {
    const cfg = { camera: { distancia: 5, altura: 1, fov: 50, inclinacaoCorrida: 0.05 } }
    const cam = new CameraTerceiraPessoa(new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1000), domFalso, cfg, 0)
    cam.cinema = new CameraCinema()
    const pos = new THREE.Vector3()
    let leituras = 0
    const a = () => { leituras++; return { x: -1, y: 0, z: -4 } }
    const b = () => { leituras++; return { x: 1, y: 0, z: -4 } }
    cam.cinema.enquadrar([a, b], { duracao: 0.5 })
    for (let i = 0; i < 60; i++) cam.update(1 / 60, pos, 0, semTeclas)
    expect(leituras).toBeGreaterThan(0)
    cam.cinema.voltar(0.5)
    for (let i = 0; i < 60; i++) cam.update(1 / 60, pos, 0, semTeclas)
    expect(cam.cinema.peso).toBe(0)
    expect(cam.cinema.ocioso).toBe(true)
    const antes = leituras
    let chamadas = 0
    const atualizar = cam.cinema.atualizar.bind(cam.cinema)
    const aplicar = cam.cinema.aplicar.bind(cam.cinema)
    cam.cinema.atualizar = (dt) => { chamadas++; atualizar(dt) }
    cam.cinema.aplicar = (c) => { chamadas++; aplicar(c) }
    for (let i = 0; i < 60; i++) cam.update(1 / 60, pos, 0, semTeclas)
    expect(leituras).toBe(antes)
    expect(chamadas).toBe(0)
  })

  it('o cinema ocioso desde o começo também não roda', () => {
    const c = new CameraCinema()
    expect(c.ocioso).toBe(true)
    c.cortar({ x: 0, y: 2, z: 5 }, { x: 0, y: 1, z: 0 })
    expect(c.ocioso).toBe(false)
    c.voltar(0)
    expect(c.ocioso).toBe(true)
  })
})
