// [leve-f1 R1] (30/11/2026) Troca da resolução da sombra de perto com o jogo rodando.
// WebGPU: a resolução vale só até o mapa existir (trocar depois destruía a textura que o passe principal ainda lia:
// "Destroyed texture ShadowDepthTexture used in a submit"). O tamanho do texel (grade de alinhamento, viés normal,
// texelCm) tem de seguir o mapa de verdade, não o cfg: com o cfg em 512 e o mapa em 1024 o viés dobrava e a grade
// caía em meio texel (achado da revisão).
// WebGL: segue como sempre foi, o mapa é refeito no tamanho novo.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import * as WG from 'three/webgpu'
import * as TSL from 'three/tsl'
import { SombraPerto } from '../../src/render/sombra-perto.js'

function montar(W) {
  const cena = new THREE.Scene()
  const sol = new THREE.DirectionalLight(0xffffff, 1)
  const cfg = { mundo: { sombras: true, sombraPerto: true, sombraPertoTamanho: 48, sombraPertoResolucao: 1024, sombraPertoACada: 2, sombraViesNormal: 1 } }
  return { sp: new SombraPerto({ cena, sol, cfg, W }), cfg }
}

const dir = new THREE.Vector3(0.3, 1, 0.2)
const centro = new THREE.Vector3()

describe('SombraPerto: resolução trocada com o mapa já criado', () => {
  it('WebGPU: o mapa fica no tamanho em que nasceu e o texel segue o mapa', () => {
    const { sp, cfg } = montar({ ...WG, ...TSL })
    sp.atualizar(dir, centro)
    let descartado = false
    sp.luz.shadow.map = { width: 1024, height: 1024, dispose() { descartado = true } } // o three criou o mapa
    cfg.mundo.sombraPertoResolucao = 512 // o governador baixou
    sp.atualizar(dir, centro)
    expect(sp.luz.shadow.mapSize.x).toBe(1024)
    expect(descartado).toBe(false)
    expect(sp.stats.texelCm).toBeCloseTo((48 / 1024) * 100, 1) // texelCm vem com duas casas
    expect(sp.luz.shadow.normalBias).toBeCloseTo(48 / 1024, 6)
  })

  it('WebGPU: antes de o mapa existir, a resolução do cfg vale', () => {
    const { sp, cfg } = montar({ ...WG, ...TSL })
    cfg.mundo.sombraPertoResolucao = 2048
    sp.atualizar(dir, centro)
    expect(sp.luz.shadow.mapSize.x).toBe(2048)
    expect(sp.stats.texelCm).toBeCloseTo((48 / 2048) * 100, 1) // texelCm vem com duas casas
  })

  it('WebGL: o mapa é descartado e refeito no tamanho novo, e o texel segue', () => {
    const { sp, cfg } = montar(null)
    sp.atualizar(dir, centro)
    let descartado = false
    sp.luz.shadow.map = { dispose() { descartado = true } }
    cfg.mundo.sombraPertoResolucao = 512
    sp.atualizar(dir, centro)
    expect(sp.luz.shadow.mapSize.x).toBe(512)
    expect(descartado).toBe(true)
    expect(sp.luz.shadow.map).toBe(null)
    expect(sp.stats.texelCm).toBeCloseTo((48 / 512) * 100, 1) // texelCm vem com duas casas
  })
})
