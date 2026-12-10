// O desenho do elenco (docs/specs/2026-12-10-camada-narrativa.md, R9): um boneco simples por ator de cena, no
// esqueleto padrão (criarBoneco), com os movimentos de andar e parado do corpo do jogador quando eles já carregaram
// (os mesmos clipes que os atores da multidão usam, mundo/atores.js). Só lê pos, yaw e vel de elenco.js.

import * as THREE from 'three'
import { criarBoneco } from '../jogador/esqueleto.js'

const PASSADA = 1.4 // m por ciclo do clipe de andar (o mesmo padrão de atores.js)

export function criarElencoVisual(cena, { clipes = () => null } = {}) {
  const bonecos = new Map()

  function ligarMovimento(b) {
    const c = clipes()
    if (!c?.andar || !c?.parado) return
    b.mixer = new THREE.AnimationMixer(b.corpo.raiz)
    b.acoes = { andar: b.mixer.clipAction(c.andar), parado: b.mixer.clipAction(c.parado) }
    for (const a of Object.values(b.acoes)) { a.play(); a.setEffectiveWeight(0) }
    b.acoes.parado.setEffectiveWeight(1)
  }

  return {
    entrar(ator) {
      const corpo = criarBoneco(ator.def?.cores || {})
      for (const m of corpo.malhas) m.castShadow = true
      const raiz = new THREE.Group()
      raiz.name = `elenco:${ator.nome}`
      raiz.add(corpo.raiz)
      raiz.position.set(ator.pos.x, ator.pos.y, ator.pos.z)
      raiz.rotation.y = ator.yaw
      cena.add(raiz)
      bonecos.set(ator.nome, { ator, raiz, corpo, mixer: null, acoes: null, andar: 0 })
    },
    sair(ator) {
      const b = bonecos.get(ator.nome)
      if (!b) return
      bonecos.delete(ator.nome)
      b.mixer?.stopAllAction()
      b.raiz.removeFromParent()
      for (const m of b.corpo.malhas) { m.geometry.dispose(); m.material.dispose?.() }
    },
    atualizar(dt) {
      for (const b of bonecos.values()) {
        const a = b.ator
        b.raiz.position.set(a.pos.x, a.pos.y, a.pos.z)
        b.raiz.rotation.y = a.yaw
        if (!b.mixer) ligarMovimento(b)
        if (!b.mixer) continue
        // andar e parado misturados pela velocidade, sem pulo de um para o outro
        const alvo = Math.min(1, a.vel / 0.8)
        b.andar += (alvo - b.andar) * (1 - Math.exp(-dt * 8))
        b.acoes.andar.setEffectiveWeight(b.andar)
        b.acoes.parado.setEffectiveWeight(1 - b.andar)
        b.acoes.andar.timeScale = a.vel > 0.05 ? a.vel / PASSADA : 1
        b.mixer.update(dt)
      }
    },
  }
}
