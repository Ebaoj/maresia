// Personagens que obedecem (docs/specs/2026-12-10-camada-narrativa.md, R9): a lógica, sem three nem GPU. O desenho
// (bonecos) fica em elenco-visual.js, que só lê pos, yaw e vel de cada ator.
// Ordens:
//   { acao: 'ir', para: {x, z} | () => {x, z}, velocidade }   anda em linha reta e avisa quando chegou
//   { acao: 'seguir', alvo: 'jogador' | nome, distancia, lado, velocidade }
//        fica atrás do alvo, no lugar `lado` do grupo (-1 à esquerda, 0 atrás, 1 à direita; 1 m entre lugares):
//        é a família andando junto do jogador
//   { acao: 'olhar', alvo: nome | {x, z} }                     gira para o alvo e continua olhando
//   { acao: 'parar' }
// O yaw é o do jogo: a frente é (sen yaw, cos yaw).

import { lerpAngulo } from '../utils.js'

const CHEGOU = 0.05 // m
const SEGUIR_PARA = 0.12 // perto assim do lugar no grupo, o seguidor para
const SEGUIR_ANDA = 0.6 // longe assim, volta a andar (a folga evita o anda e para no mesmo lugar)
const ESPACO_LADO = 1.0 // m entre os lugares do grupo

export class Ator {
  constructor(nome, def = {}, p = { x: 0, z: 0 }) {
    this.nome = nome
    this.def = def
    this.pos = { x: p.x, y: p.y ?? 0, z: p.z }
    this.yaw = def.yaw ?? 0
    this.ordem = null
    this.chegou = true
    this.vel = 0 // m/s deste quadro (o desenho escolhe andar ou parado)
    this.andandoNoGrupo = false
  }
}

const resolver = (p) => (typeof p === 'function' ? p() : p)

export class Elenco {
  constructor({ jogador = () => ({ x: 0, y: 0, z: 0, yaw: 0 }), chao = () => 0, aoEntrar = null, aoSair = null } = {}) {
    this.jogador = jogador
    this.chao = chao
    this.aoEntrar = aoEntrar
    this.aoSair = aoSair
    this.atores = new Map()
  }

  entrar(nome, def = {}, ponto = { x: 0, z: 0 }) {
    if (this.atores.has(nome)) this.sair(nome)
    const a = new Ator(nome, def, ponto)
    a.pos.y = this.chao(a.pos.x, a.pos.z)
    this.atores.set(nome, a)
    this.aoEntrar?.(a)
    return a
  }

  ator(nome) { return this.atores.get(nome) ?? null }

  // a posição (com yaw) de um ator ou do jogador; null quem não está em cena
  posicao(nome) {
    if (nome === 'jogador') return this.jogador()
    return this.atores.get(nome)?.pos ?? null
  }

  yawDe(nome) {
    if (nome === 'jogador') return this.jogador().yaw ?? 0
    return this.atores.get(nome)?.yaw ?? 0
  }

  ordem(nome, o) {
    const a = this.atores.get(nome)
    if (!a) return
    if (!o || o.acao === 'parar') { a.ordem = null; a.chegou = true; a.vel = 0; return }
    a.ordem = o
    a.chegou = o.acao !== 'ir'
    a.andandoNoGrupo = true
  }

  // quem não existe conta como chegou: o diretor nunca espera por um ator que saiu
  chegou(nome) { return this.atores.get(nome)?.chegou ?? true }

  teleportar(nome, p) {
    const a = this.atores.get(nome)
    if (!a || !p) return
    a.pos.x = p.x
    a.pos.z = p.z
    a.pos.y = this.chao(p.x, p.z)
    a.vel = 0
    if (a.ordem?.acao === 'ir') { a.ordem = null; a.chegou = true }
  }

  sair(nome) {
    const a = this.atores.get(nome)
    if (!a) return
    this.atores.delete(nome)
    this.aoSair?.(a)
  }

  limpar() { for (const n of [...this.atores.keys()]) this.sair(n) }

  // um passo em direção a (x, z); devolve true se chegou
  andar(a, x, z, vel, dt) {
    const dx = x - a.pos.x
    const dz = z - a.pos.z
    const d = Math.hypot(dx, dz)
    const passo = vel * dt
    if (d <= passo || d < 1e-6) {
      a.pos.x = x
      a.pos.z = z
      a.vel = d / Math.max(dt, 1e-6)
      return true
    }
    a.pos.x += (dx / d) * passo
    a.pos.z += (dz / d) * passo
    a.vel = vel
    a.yaw = lerpAngulo(a.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 10))
    return false
  }

  virarPara(a, x, z, dt) {
    const dx = x - a.pos.x
    const dz = z - a.pos.z
    if (Math.hypot(dx, dz) < 1e-3) return
    a.yaw = lerpAngulo(a.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6))
  }

  atualizar(dt) {
    for (const a of this.atores.values()) {
      const o = a.ordem
      a.vel = 0
      if (o?.acao === 'ir') {
        const p = resolver(o.para)
        if (p && this.andar(a, p.x, p.z, o.velocidade ?? 1.4, dt)) { a.ordem = null; a.chegou = true }
      } else if (o?.acao === 'seguir') {
        const alvo = this.posicao(o.alvo)
        if (alvo) {
          const yaw = this.yawDe(o.alvo)
          const fx = Math.sin(yaw)
          const fz = Math.cos(yaw)
          const dist = o.distancia ?? 1.6
          const lado = (o.lado ?? 0) * ESPACO_LADO
          // o lugar no grupo: atrás do alvo, deslocado para o lado (a direita da frente (fx, fz) é (fz, -fx))
          const x = alvo.x - fx * dist + fz * lado
          const z = alvo.z - fz * dist - fx * lado
          const d = Math.hypot(x - a.pos.x, z - a.pos.z)
          if (a.andandoNoGrupo && d < SEGUIR_PARA) a.andandoNoGrupo = false
          else if (!a.andandoNoGrupo && d > SEGUIR_ANDA) a.andandoNoGrupo = true
          if (a.andandoNoGrupo) this.andar(a, x, z, Math.min(o.velocidade ?? 3.5, 1.2 + d * 1.5), dt)
          else a.yaw = lerpAngulo(a.yaw, yaw, 1 - Math.exp(-dt * 4)) // parado no grupo: olha para onde o alvo olha
        }
      } else if (o?.acao === 'olhar') {
        const p = typeof o.alvo === 'string' ? this.posicao(o.alvo) : resolver(o.alvo)
        if (p) this.virarPara(a, p.x, p.z, dt)
      }
      a.pos.y = this.chao(a.pos.x, a.pos.z)
    }
  }
}
