// Câmera de cinema (docs/specs/2026-12-10-camada-narrativa.md, R8). Não substitui a câmera de seguir: a
// CameraTerceiraPessoa continua calculando a pose dela em todo quadro, e o cinema MISTURA por cima, com um peso de 0
// a 1. Peso 0 = a câmera de hoje, sem tocar em nada (teste número a número). Voltar ao jogador = o peso desce a 0.
//   enquadrar(pontos, { duracao, distancia, altura })  enquadra um ou mais pontos (podem andar: aceita funções)
//   mover(pos, olhar, duracao)                         vai suave até uma pose
//   cortar(pos, olhar)                                 pose nova na hora
//   olharPara(ponto, duracao)                          fica onde está e gira para o ponto (que pode andar)
//   voltar(duracao)                                    devolve a câmera ao jogador (0 = corte seco)
// Ponto: { x, y, z } ou uma função que devolve um ponto.

import * as THREE from 'three'

const CIMA = new THREE.Vector3(0, 1, 0)
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()

const ler = (p, saida) => {
  const v = typeof p === 'function' ? p() : p
  return saida.set(v.x, v.y ?? 0, v.z)
}
const suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

export class CameraCinema {
  constructor() {
    this.peso = 0
    this.ativa = false
    this.pos = new THREE.Vector3()
    this.olhar = new THREE.Vector3()
    // a transição da pose: de (fixo) para (pode andar), em dur segundos
    this._dePos = new THREE.Vector3()
    this._deOlhar = new THREE.Vector3()
    this._paraPos = null
    this._paraOlhar = null
    this._t = 0
    this._dur = 0
    // a transição do peso
    this._pesoDe = 0
    this._pesoPara = 0
    this._pesoT = 0
    this._pesoDur = 0
    // a pose de seguir do último quadro (de que lado enquadrar, e a mistura)
    this._seguirPos = new THREE.Vector3()
    this._seguirQuat = new THREE.Quaternion()
    this._temSeguir = false
  }

  // sem cena e de volta ao jogador: nada a calcular (a CameraTerceiraPessoa nem chama atualizar e aplicar)
  get ocioso() { return !this.ativa && this.peso <= 0 && this._pesoDur === 0 }

  // a câmera de verdade está aqui (mistura incluída): de que lado ela vê a cena. Com peso 0 é a pose de seguir, que
  // está na própria câmera (this.camera, posta pela CameraTerceiraPessoa e por narrativa/jogo.js)
  ondeEsta() {
    if (this.peso > 0) return this.pos
    if (this.camera) return this.camera.position
    if (this._temSeguir) return this._seguirPos
    return null
  }

  irPara(pos, olhar, duracao) {
    this.ativa = true
    if (this.peso <= 0 || duracao <= 0) {
      // entrando no cinema (ou cortando): a pose da cena já nasce no destino; a suavidade vem do peso subindo
      this._paraPos = pos
      this._paraOlhar = olhar
      this._t = 1
      this._dur = 0
      ler(pos, this.pos)
      ler(olhar, this.olhar)
      this.subirPeso(this.peso <= 0 ? duracao : 0)
      return
    }
    this._dePos.copy(this.pos)
    this._deOlhar.copy(this.olhar)
    this._paraPos = pos
    this._paraOlhar = olhar
    this._t = 0
    this._dur = duracao
    this.subirPeso(duracao)
  }

  subirPeso(duracao) {
    if (duracao <= 0) { this.peso = 1; this._pesoPara = 1; this._pesoDur = 0; return }
    if (this.peso >= 1) return
    this._pesoDe = this.peso
    this._pesoPara = 1
    this._pesoT = 0
    this._pesoDur = duracao
  }

  enquadrar(pontos, { duracao = 1, distancia, altura = 1.4, elevacao = 0.3 } = {}) {
    const lista = pontos.filter(Boolean)
    if (!lista.length) return
    const centro = () => {
      _a.set(0, 0, 0)
      for (const p of lista) _a.add(ler(p, _b))
      return _a.multiplyScalar(1 / lista.length)
    }
    // o lado: perpendicular à linha entre os dois primeiros, do lado de onde a câmera está agora
    const c0 = centro().clone()
    let abre = 0
    for (const p of lista) abre = Math.max(abre, ler(p, _b).setY(c0.y).distanceTo(c0))
    const dir = new THREE.Vector3(0, 0, 1)
    if (lista.length >= 2) {
      const p0 = ler(lista[0], new THREE.Vector3())
      const p1 = ler(lista[1], new THREE.Vector3())
      const lx = p1.x - p0.x
      const lz = p1.z - p0.z
      if (Math.hypot(lx, lz) > 1e-3) dir.set(-lz, 0, lx).normalize()
    }
    const agora = this.ondeEsta()
    if (agora) {
      const vx = agora.x - c0.x
      const vz = agora.z - c0.z
      if (lista.length < 2 && Math.hypot(vx, vz) > 1e-3) dir.set(vx, 0, vz).normalize()
      else if (dir.x * vx + dir.z * vz < 0) dir.negate()
    }
    const dist = distancia ?? Math.max(3, abre * 2.4 + 2.2)
    const ch = Math.cos(elevacao) * dist
    const cv = Math.sin(elevacao) * dist
    const olhar = () => { const c = centro(); return { x: c.x, y: c.y + altura, z: c.z } }
    const pos = () => { const c = centro(); return { x: c.x + dir.x * ch, y: c.y + altura + cv, z: c.z + dir.z * ch } }
    this.irPara(pos, olhar, duracao)
  }

  mover(pos, olhar, duracao = 1) { this.irPara(pos, olhar, duracao) }

  cortar(pos, olhar) { this.irPara(pos, olhar, 0) }

  olharPara(ponto, duracao = 0.8) {
    if (this.peso <= 0) {
      // ainda seguindo o jogador: parte da pose de seguir
      const onde = this.ondeEsta()
      const fixo = onde ? { x: onde.x, y: onde.y, z: onde.z } : { x: this.pos.x, y: this.pos.y, z: this.pos.z }
      this.irPara(fixo, ponto, duracao)
      return
    }
    const fixo = { x: this.pos.x, y: this.pos.y, z: this.pos.z }
    this.irPara(fixo, ponto, duracao)
  }

  // de volta ao jogador: esquece os pontos da cena (as funções que leem atores que já saíram)
  soltar() {
    this.peso = 0
    this._pesoDur = 0
    this._pesoPara = 0
    this.ativa = false
    this._paraPos = null
    this._paraOlhar = null
  }

  voltar(duracao = 0.8) {
    if (duracao <= 0) { this.soltar(); return }
    this._pesoDe = this.peso
    this._pesoPara = 0
    this._pesoT = 0
    this._pesoDur = duracao
  }

  atualizar(dt) {
    if (this._pesoDur > 0) {
      this._pesoT += dt
      const s = suave(this._pesoT / this._pesoDur)
      this.peso = this._pesoDe + (this._pesoPara - this._pesoDe) * s
      if (this._pesoT >= this._pesoDur) { this.peso = this._pesoPara; this._pesoDur = 0 }
    }
    if (this._pesoPara === 0 && this.peso <= 0) this.soltar()
    if (!this._paraPos) return
    if (this._dur > 0 && this._t < 1) {
      this._t = Math.min(1, this._t + dt / this._dur)
      const s = suave(this._t)
      this.pos.lerpVectors(this._dePos, ler(this._paraPos, _a), s)
      this.olhar.lerpVectors(this._deOlhar, ler(this._paraOlhar, _b), s)
    } else {
      ler(this._paraPos, this.pos)
      ler(this._paraOlhar, this.olhar)
    }
  }

  // chamado pela CameraTerceiraPessoa depois de ela pôr a pose de seguir na câmera. Peso 0: não mexe em nada.
  aplicar(camera) {
    this._seguirPos.copy(camera.position)
    this._seguirQuat.copy(camera.quaternion)
    this._temSeguir = true
    if (this.peso <= 0) return
    _m.lookAt(this.pos, this.olhar, CIMA)
    _q.setFromRotationMatrix(_m)
    camera.position.lerpVectors(this._seguirPos, this.pos, this.peso)
    camera.quaternion.slerpQuaternions(this._seguirQuat, _q, this.peso)
  }
}
