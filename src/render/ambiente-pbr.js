// Luz de ambiente de verdade para a chave ?pbr=1 (docs/specs/2026-12-02-pbr-chave.md): um environment PMREM feito do
// céu da hora (topo, horizonte e chão da paleta de ceu.js numa esfera), para o material PBR receber luz de céu por
// todos os lados e reflexo (quem está contra o sol não fica preto). Refeito quando a hora anda mais que REFAZER_H.
// cena.environmentIntensity segue cfg.estilo.pbrAmbiente.

import * as THREE from 'three'

const REFAZER_H = 0.25 // horas de jogo entre um ambiente e o próximo (2,5 min reais no relógio padrão)

export class AmbientePbr {
  constructor(renderer, cena, W) {
    this.renderer = renderer
    this.cena = cena
    this.gerador = new W.PMREMGenerator(renderer)
    this.cenaCeu = new THREE.Scene()
    const geo = new THREE.SphereGeometry(50, 48, 24)
    this.cores = new Float32Array(geo.attributes.position.count * 3)
    geo.setAttribute('color', new THREE.BufferAttribute(this.cores, 3))
    this.esfera = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }))
    this.cenaCeu.add(this.esfera)
    this.alvo = null
    this.horaFeita = null
    this.falhou = false
  }

  // pinta a esfera: chão embaixo, horizonte no meio, topo em cima (pela altura de cada vértice)
  pintar(p) {
    const pos = this.esfera.geometry.attributes.position
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 50
      if (y >= 0) c.copy(p.hor).lerp(p.topo, Math.pow(y, 0.6))
      else c.copy(p.hor).lerp(p.chao, Math.min(1, -y * 3))
      this.cores[i * 3] = c.r; this.cores[i * 3 + 1] = c.g; this.cores[i * 3 + 2] = c.b
    }
    this.esfera.geometry.attributes.color.needsUpdate = true
  }

  atualizar(paleta, hora, cfg) {
    this.cena.environmentIntensity = cfg.estilo.pbrAmbiente ?? 1
    if (this.falhou || !paleta) return
    if (this.horaFeita !== null) {
      const d = Math.abs(hora - this.horaFeita)
      if (Math.min(d, 24 - d) < REFAZER_H) return
    }
    this.horaFeita = hora
    try {
      this.pintar(paleta)
      this.alvo = this.gerador.fromScene(this.cenaCeu, 0.02, 0.1, 100, this.alvo ? { renderTarget: this.alvo } : {})
      this.cena.environment = this.alvo.texture
    } catch (e) {
      // sem ambiente o PBR fica só com o hemisfério (mais forte, cfg.estilo.pbrCeu)
      this.falhou = true
      console.warn('PBR: ambiente do céu não montou, segue só o hemisfério', e)
    }
  }
}
