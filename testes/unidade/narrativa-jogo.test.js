// Camada de narrativa ligada ao jogo (src/narrativa/jogo.js), com as portas reais: a câmera de cinema dentro da
// CameraTerceiraPessoa, os bonecos na cena do three, as falas no HUD (um DOM falso mínimo, o vitest roda no Node) e o
// relógio do cfg. A cena de teste toca do começo ao fim e tudo volta como estava.
// Escrito depois da ligação (é teste de integração das portas; a lógica de cada parte tem o vermelho nos outros).
import * as THREE from 'three'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

function elementoFalso(tag) {
  const classes = new Set()
  const e = {
    tag, className: '', style: {}, textContent: '', filhos: [], parent: null,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, v) => { if (v ?? !classes.has(c)) classes.add(c); else classes.delete(c) },
      contains: (c) => classes.has(c),
    },
    appendChild(f) { f.parent = e; e.filhos.push(f); return f },
    replaceChildren() { e.filhos = [] },
  }
  return e
}

let hud
beforeAll(() => {
  hud = elementoFalso('div')
  globalThis.document = {
    createElement: elementoFalso,
    createTextNode: (t) => ({ textContent: t }),
    getElementById: (id) => (id === 'hud' ? hud : null),
  }
  globalThis.innerWidth = 1280
  globalThis.innerHeight = 720
})
afterAll(() => { delete globalThis.document })

const domFalso = { addEventListener() {}, setPointerCapture() {}, classList: { add() {}, remove() {} } }

describe('narrativa no jogo: a cena de teste com as portas reais', () => {
  it('toca, mostra bonecos e balão, toma e devolve o controle, a câmera e o relógio', async () => {
    const { CameraTerceiraPessoa } = await import('../../src/jogador/camera.js')
    const { criarNarrativaDoJogo } = await import('../../src/narrativa/jogo.js')
    const cena = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1000)
    const cfg = { camera: { distancia: 5, altura: 1.4, fov: 50, inclinacaoCorrida: 0.05 }, tempo: { hora: 15, velocidade: 0.1, pausado: false } }
    const cam = new CameraTerceiraPessoa(camera, domFalso, cfg, 0)
    const jogador = { pos: new THREE.Vector3(0, 0, 0), yawVisual: 0 }
    const n = criarNarrativaDoJogo({ cena, camera, cam, jogador, cfg })
    n.estado.armazenamento = null // não grava no localStorage de verdade

    const teclas = { frente: true, tras: false }
    expect(n.teclasDoJogador(teclas)).toBe(teclas)
    expect(n.tocar('nao-existe')).toBe(false)
    expect(n.tocar('teste-dois-bonecos')).toBe(true)
    expect(n.teclasDoJogador(teclas).frente).toBe(false) // controle tomado
    expect(cena.children.filter((o) => o.name.startsWith('elenco:')).length).toBe(2)

    const balao = hud.filhos.find((f) => f.className === 'balao-fala')
    let viuBalao = false
    let viuPapel = false
    let pesoMax = 0
    for (let i = 0; i < 60 * 60 && n.diretor.emAndamento; i++) {
      n.atualizar(1 / 60)
      cam.update(1 / 60, jogador.pos, 0, { girarEsq: false, girarDir: false })
      pesoMax = Math.max(pesoMax, n.cinema.peso)
      if (balao.classList.contains('mostrar')) viuBalao = true
      if (hud.filhos.find((f) => f.className === 'papel-tela').classList.contains('mostrar')) viuPapel = true
      if (n.diretor.esperando === 'avancar' && i % 40 === 0) n.tecla('KeyE')
    }
    expect(n.diretor.emAndamento).toBe(false)
    expect(viuBalao).toBe(true)
    expect(viuPapel).toBe(true)
    expect(pesoMax).toBe(1)
    expect(n.estado.ler('teste.viu')).toBe(true)
    expect(n.teclasDoJogador(teclas)).toBe(teclas) // controle devolvido
    expect(cfg.tempo.pausado).toBe(false) // a cena parou o relógio e devolveu
    expect(cena.children.filter((o) => o.name.startsWith('elenco:')).length).toBe(0) // os bonecos saem (sai: true)
    for (let i = 0; i < 120; i++) { n.atualizar(1 / 60); cam.update(1 / 60, jogador.pos, 0, { girarEsq: false, girarDir: false }) }
    expect(n.cinema.peso).toBe(0) // a câmera voltou ao jogador
  })

  it('Esc pula a cena no meio e devolve tudo', async () => {
    const { CameraTerceiraPessoa } = await import('../../src/jogador/camera.js')
    const { criarNarrativaDoJogo } = await import('../../src/narrativa/jogo.js')
    const cena = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1000)
    const cfg = { camera: { distancia: 5, altura: 1.4, fov: 50, inclinacaoCorrida: 0.05 }, tempo: { hora: 15, velocidade: 0.1, pausado: false } }
    const cam = new CameraTerceiraPessoa(camera, domFalso, cfg, 0)
    const n = criarNarrativaDoJogo({ cena, camera, cam, jogador: { pos: new THREE.Vector3(), yawVisual: 0 }, cfg })
    n.estado.armazenamento = null
    n.tocar('teste-dois-bonecos')
    for (let i = 0; i < 30; i++) n.atualizar(1 / 60)
    expect(n.tecla('Escape')).toBe(true)
    expect(n.diretor.emAndamento).toBe(false)
    expect(n.estado.ler('teste.viu')).toBe(true)
    expect(n.cinema.peso).toBe(0)
    expect(cfg.tempo.pausado).toBe(false)
    expect(n.tecla('KeyE')).toBe(false) // fora da cena, o E volta para o jogo
  })
})
