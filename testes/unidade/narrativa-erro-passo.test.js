// Revisão da narrativa, S1 (R5): erro numa porta do diretor não pode congelar o jogo. Antes, uma porta que lançava a
// cada quadro dentro de um passo em andamento fazia o Diretor.atualizar lançar por 3600 quadros (até o limite de
// 120 s da cena), e o quadro do jogo não desenhava nesse tempo.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Diretor } from '../../src/narrativa/diretor.js'
import { portasFalsas } from './narrativa-apoio-portas.js'

let aviso
beforeEach(() => { aviso = vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => aviso.mockRestore())

describe('narrativa: erro numa porta (revisão S1)', () => {
  it('porta que lança em todo quadro de um passo em andamento: nenhum quadro lança e a cena acaba logo', () => {
    const p = portasFalsas()
    p.elenco.entrar('a', {}, { x: 5, z: 5 })
    p.elenco.chegou = () => { throw new Error('chegou quebrou') }
    const d = new Diretor(p)
    d.tocar({ nome: 'y', passos: [{ tipo: 'ator', ator: 'a', acao: 'ir', para: [0, 0] }, { tipo: 'marcar', marca: 'depois' }] })
    let quadrosComErro = 0
    let quadros = 0
    for (let i = 0; i < 30 * 10 && d.emAndamento; i++) {
      quadros++
      try { d.atualizar(1 / 30) } catch { quadrosComErro++ }
    }
    expect(quadrosComErro).toBe(0)
    expect(d.emAndamento).toBe(false)
    expect(quadros).toBeLessThan(30) // menos de 1 s
    expect(p.controle.tomado).toBe(false)
    expect(p.estado.ler('depois')).toBe(true) // a cena seguiu depois do passo com erro
    expect(aviso).toHaveBeenCalled()
  })

  it('porta que lança ao começar um passo: tocar não lança, a cena segue e devolve o controle', () => {
    const p = portasFalsas()
    let lancou = false
    p.hud.fala = () => { if (!lancou) { lancou = true; throw new Error('DOM caiu') } }
    const d = new Diretor(p)
    expect(() => d.tocar({ nome: 'x', passos: [{ tipo: 'fala', texto: 'oi' }, { tipo: 'marcar', marca: 'm' }] })).not.toThrow()
    for (let i = 0; i < 10 && d.emAndamento; i++) expect(() => d.atualizar(1 / 30)).not.toThrow()
    expect(d.emAndamento).toBe(false)
    expect(p.estado.ler('m')).toBe(true)
    expect(p.controle.tomado).toBe(false)
  })

  it('porta que lança no fim da cena (câmera, hud, relógio): o controle volta mesmo assim', () => {
    const p = portasFalsas()
    p.camera.voltar = () => { throw new Error('câmera') }
    p.hud.fechar = () => { throw new Error('hud') }
    p.relogio.parar = () => { throw new Error('relógio') }
    const d = new Diretor(p)
    let fim = null
    d.onFim = (m) => { fim = m }
    expect(() => d.tocar({ nome: 'z', passos: [{ tipo: 'marcar', marca: 'k' }] })).not.toThrow()
    expect(d.emAndamento).toBe(false)
    expect(p.controle.tomado).toBe(false)
    expect(fim).toBe('terminou')
  })

  it('erro ao avançar ou escolher não sobe para a tecla', () => {
    const p = portasFalsas()
    const d = new Diretor(p)
    d.tocar({ nome: 'w', passos: [{ tipo: 'fala', texto: 'a' }, { tipo: 'marcar', marca: 'fim' }] })
    p.hud.fechar = () => { throw new Error('hud') }
    expect(() => d.avancar()).not.toThrow()
    for (let i = 0; i < 5 && d.emAndamento; i++) d.atualizar(1 / 30)
    expect(p.controle.tomado).toBe(false)
  })
})
