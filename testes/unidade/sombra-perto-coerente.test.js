// Sombras piscando e oscilando (vídeo do Joabe no M1, 30/11/2026). Dois defeitos da sombra de perto no WebGPU:
// 1. uBorda (o peso da sombra de perto na mistura com a de longe) era um uniform do grupo de objeto. O atalho de objetos
//    parados (renderizador.js, observador) não regrava esse grupo nos parados: chão e prédios ficavam com o peso do
//    começo da sessão, e ligar ou desligar a sombra de perto (governador, painel) não chegava a eles.
// 2. A luz da sombra de perto andava todo quadro, mas o mapa só era redesenhado a cada sombraPertoACada quadros (e
//    nunca, desligada). A matriz da sombra segue a luz todo quadro (lightShadowMatrix com castShadow falso), então o
//    mapa velho era lido com a posição nova: as sombras escorregavam e davam tranco em volta do personagem.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import * as WG from 'three/webgpu'
import * as TSL from 'three/tsl'
import { SombraPerto } from '../../src/render/sombra-perto.js'

const W = { ...WG, ...TSL }
function montar(extra = {}) {
  const cena = new THREE.Scene()
  const sol = new THREE.DirectionalLight(0xffffff, 1)
  const cfg = { mundo: { sombras: true, sombraPerto: true, sombraPertoTamanho: 48, sombraPertoResolucao: 1024, sombraPertoACada: 1, ...extra } }
  return { sp: new SombraPerto({ cena, sol, cfg, W }), cfg }
}
const dir = new THREE.Vector3(0.3, 0.5, 0.2)

describe('sombra de perto coerente (WebGPU)', () => {
  it('o peso da mistura é atualizado uma vez por desenho para todos, não por objeto', () => {
    const { sp } = montar()
    expect(sp.uBorda.groupNode).toBe(W.renderGroup)
  })

  it('com o mapa refeito a cada 2 quadros, a luz só anda no quadro em que o mapa é refeito', () => {
    const { sp } = montar({ sombraPertoACada: 2 })
    const posicoes = []
    for (let i = 0; i < 6; i++) {
      sp.atualizar(dir, new THREE.Vector3(i * 0.5, 0, 0)) // o jogador andando 0,5 m por quadro
      posicoes.push({ x: sp.luz.position.x, refeito: sp.luz.shadow.needsUpdate })
    }
    for (let i = 1; i < posicoes.length; i++) {
      if (!posicoes[i].refeito) expect(posicoes[i].x).toBe(posicoes[i - 1].x)
    }
    expect(posicoes.some((p) => p.refeito)).toBe(true)
  })

  it('desligada, a luz não anda (o mapa não é redesenhado) e o peso vai a zero', () => {
    const { sp, cfg } = montar()
    sp.atualizar(dir, new THREE.Vector3(0, 0, 0))
    const x0 = sp.luz.position.x
    cfg.mundo.sombraPerto = false
    for (let i = 1; i < 4; i++) sp.atualizar(dir, new THREE.Vector3(i * 0.5, 0, 0))
    expect(sp.luz.position.x).toBe(x0)
    expect(sp.uBorda.value).toBe(0)
  })
})
