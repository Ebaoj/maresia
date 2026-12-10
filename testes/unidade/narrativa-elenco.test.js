// Camada de narrativa, R9: personagens que obedecem (ir até um ponto, seguir num lugar do grupo, olhar, parar).
// O caso principal: a família andando junto do jogador.
import { describe, expect, it } from 'vitest'
import { Elenco } from '../../src/narrativa/elenco.js'

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

describe('narrativa: elenco (R9)', () => {
  it('ir até um ponto: anda, chega a menos de 0,15 m e para', () => {
    const jog = { x: 0, y: 0, z: 0, yaw: 0 }
    const e = new Elenco({ jogador: () => jog })
    e.entrar('a', { nome: 'A' }, { x: 10, z: 0 })
    e.ordem('a', { acao: 'ir', para: { x: 0, z: 0 }, velocidade: 2 })
    expect(e.chegou('a')).toBe(false)
    let t = 0
    for (; t < 20 && !e.chegou('a'); t += 1 / 30) e.atualizar(1 / 30)
    expect(e.chegou('a')).toBe(true)
    expect(dist(e.posicao('a'), { x: 0, z: 0 })).toBeLessThan(0.15)
    expect(t).toBeGreaterThan(4) // 10 m a 2 m/s: não teletransporta
    const parado = { ...e.posicao('a') }
    for (let i = 0; i < 30; i++) e.atualizar(1 / 30)
    expect(dist(e.posicao('a'), parado)).toBeLessThan(1e-6)
  })

  it('anda virado para onde vai (yaw do jogo: frente = (sen yaw, cos yaw))', () => {
    const e = new Elenco({ jogador: () => ({ x: 0, y: 0, z: 0, yaw: 0 }) })
    e.entrar('a', {}, { x: 0, z: 0 })
    e.ordem('a', { acao: 'ir', para: { x: 5, z: 0 } })
    for (let i = 0; i < 30; i++) e.atualizar(1 / 30)
    expect(Math.sin(e.ator('a').yaw)).toBeCloseTo(1, 1)
  })

  it('a família segue o jogador: três seguidores atrás dele, separados, e acompanham quando ele anda', () => {
    const jog = { x: 0, y: 0, z: 0, yaw: 0 } // olhando para +z
    const e = new Elenco({ jogador: () => jog })
    const lados = { pai: -1, mae: 1, avo: 0 }
    for (const [n, lado] of Object.entries(lados)) {
      e.entrar(n, {}, { x: lado * 3, z: -8 })
      e.ordem(n, { acao: 'seguir', alvo: 'jogador', distancia: 1.6, lado })
    }
    for (let i = 0; i < 300; i++) e.atualizar(1 / 30)
    const ps = Object.keys(lados).map((n) => e.posicao(n))
    for (const p of ps) {
      expect(p.z).toBeLessThan(jog.z) // atrás (o jogador olha para +z)
      expect(dist(p, jog)).toBeLessThan(3.5)
    }
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) expect(dist(ps[i], ps[j])).toBeGreaterThan(0.6)
    // o jogador anda 20 m para +z: o grupo vem junto
    for (let i = 0; i < 300; i++) { jog.z += 2 / 30 * (i < 300 ? 1 : 0); e.atualizar(1 / 30) }
    for (const n of Object.keys(lados)) expect(dist(e.posicao(n), jog)).toBeLessThan(4)
  })

  it('olhar para alguém gira o ator na direção dele; parar cancela a ordem', () => {
    const e = new Elenco({ jogador: () => ({ x: 0, y: 0, z: 0, yaw: 0 }) })
    e.entrar('a', {}, { x: 0, z: 0 })
    e.entrar('b', {}, { x: -4, z: 0 })
    e.ordem('a', { acao: 'olhar', alvo: 'b' })
    for (let i = 0; i < 60; i++) e.atualizar(1 / 30)
    expect(Math.sin(e.ator('a').yaw)).toBeCloseTo(-1, 1)
    e.ordem('a', { acao: 'ir', para: { x: 10, z: 0 } })
    e.atualizar(1 / 30)
    e.ordem('a', { acao: 'parar' })
    const p = { ...e.posicao('a') }
    for (let i = 0; i < 30; i++) e.atualizar(1 / 30)
    expect(dist(e.posicao('a'), p)).toBeLessThan(1e-6)
  })

  it('teleportar e sair; posição de quem não existe é null', () => {
    const avisos = []
    const e = new Elenco({ jogador: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), aoEntrar: (a) => avisos.push(`+${a.nome}`), aoSair: (a) => avisos.push(`-${a.nome}`) })
    e.entrar('a', {}, { x: 0, z: 0 })
    e.teleportar('a', { x: 3, z: 4 })
    expect(e.posicao('a')).toMatchObject({ x: 3, z: 4 })
    e.sair('a')
    expect(e.posicao('a')).toBeNull()
    expect(avisos).toEqual(['+a', '-a'])
  })

  it('o chão dá a altura do ator', () => {
    const e = new Elenco({ jogador: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), chao: (x) => x * 0.5 })
    e.entrar('a', {}, { x: 4, z: 0 })
    e.atualizar(1 / 30)
    expect(e.posicao('a').y).toBeCloseTo(2)
  })
})
