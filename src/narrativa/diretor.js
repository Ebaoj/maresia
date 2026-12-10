// Diretor de cena (docs/specs/2026-12-10-camada-narrativa.md, R5, R6, R7). A cena é DADO: uma lista de passos que
// rodam em ordem; cada passo espera terminar antes do próximo, salvo `paralelo: true`. O diretor não sabe desenhar:
// fala com o jogo por "portas" (interfaces pequenas), e por isso roda inteiro no vitest, em tempo simulado.
//
// portas = {
//   camera:   { enquadrar(pontos, op), mover(pos, olhar, dur), cortar(pos, olhar), olharPara(ponto, dur), voltar(dur) }
//   elenco:   { entrar(nome, def, ponto), ordem(nome, ordem), chegou(nome), teleportar(nome, ponto), sair(nome) }
//   hud:      { fala({ quem, nome, texto, ponto }), escolhas([{ texto }]), papel({ titulo, linhas }), fechar() }
//   relogio:  { pausado(), parar(bool), definir(hora) }
//   estado:   EstadoHistoria (ler, marcar, somar, salvar)
//   controle: { tomar(), devolver() }
//   resolver(nome) -> { x, y, z } do jogador ('jogador') ou de um ator
//   fontes?:  { ink(nome) -> Story do inkjs | null }
// }
//
// O fim é garantido: o passo que espera ator ou sinal tem limite; a cena inteira tem `limite` (120 s por padrão).
// No fim (terminou, pulou, estourou ou foi interrompida por outra cena), SEMPRE: fecha fala e papel, volta a câmera,
// devolve o relógio como estava (parado ou andando), soma vista:<nome>, salva o estado e devolve o controle.
// Pular (e estourar) aplica na hora o que fica dos passos que faltam: marcas, hora, sinais, ordens e a posição final
// dos atores; a conversa segue pela primeira escolha.

import { RoteiroJson, AdaptadorInk } from './roteiro.js'

export const TIPOS_PASSO = ['camera', 'ator', 'fala', 'legenda', 'papel', 'conversa', 'esperar', 'sinal', 'hora', 'marcar']
export const ACOES_CAMERA = ['enquadrar', 'mover', 'cortar', 'olhar', 'voltar']
export const ACOES_ATOR = ['ir', 'seguir', 'olhar', 'parar']
export const INTERATIVOS = ['fala', 'legenda', 'papel', 'conversa'] // esperam o jogador: nunca em paralelo

export const LIMITE_CENA = 120
export const LIMITE_ATOR = 30
export const LIMITE_SINAL = 30

const comAltura = (p, h) => (typeof p === 'function' ? () => { const q = p(); return { x: q.x, y: q.y + h, z: q.z } } : { x: p.x, y: p.y + h, z: p.z })
const fixar = (p) => (typeof p === 'function' ? p() : p)

export class Diretor {
  // opcoes.auto = { avancarEm: s, escolhas: [i, ...] }: avança falas e escolhe sozinho (o testador de fluxo)
  constructor(portas, opcoes = {}) {
    this.portas = portas
    this.opcoes = opcoes
    this.cena = null
    this.emAndamento = false
    this.eventos = []
    this.passoAtual = -1
    this.ultimoPasso = -1
    this.onFim = null
    this.atual = null
    this.paralelos = []
  }

  get esperando() { return this.atual?.esperando ?? null }

  emitir(e) { this.eventos.push(e) }

  // roda fn e pega o erro: avisa no console, registra o evento e devolve false. Erro de porta não pode subir para o
  // quadro do jogo (revisão S1: um passo que lançava a cada quadro congelava o jogo até o limite da cena)
  seguro(onde, fn) {
    try { fn(); return true } catch (e) {
      console.warn(`Cena ${this.cena?.nome ?? '?'}: erro em ${onde}; o passo foi encerrado`, e)
      this.emitir(`erro:${onde}`)
      return false
    }
  }

  // ---- pontos: [x, z], { relativo: [dx, dz] } a partir do jogador no começo da cena, { x, z }, ou um nome
  ponto(p) {
    const o = this.origem
    if (typeof p === 'string') {
      return () => {
        const q = this.portas.resolver(p)
        return q ? { x: q.x, y: q.y ?? o.y, z: q.z } : { x: o.x, y: o.y, z: o.z }
      }
    }
    if (Array.isArray(p)) return { x: p[0], y: o.y, z: p[1] }
    if (p && Array.isArray(p.relativo)) return { x: o.x + p.relativo[0], y: o.y, z: o.z + p.relativo[1] }
    if (p && typeof p.x === 'number') return { x: p.x, y: p.y ?? o.y, z: p.z }
    return { x: o.x, y: o.y, z: o.z }
  }

  nomeDe(quem) {
    if (quem === null || quem === undefined) return ''
    const def = this.cena?.elenco?.[quem]
    if (def?.nome !== undefined) return def.nome
    if (quem === 'jogador') return this.cena?.nomeJogador ?? ''
    return quem
  }

  // ---- ciclo da cena
  tocar(cena) {
    if (this.emAndamento) this.encerrar('interrompida')
    const p = this.portas
    this.cena = cena
    this.eventos = [`inicio:${cena.nome}`]
    this.t = 0
    this.indice = 0
    this.atual = null
    this.paralelos = []
    this.passoAtual = -1
    this.ultimoPasso = -1
    this.sinais = new Set()
    const j = p.resolver('jogador') || { x: 0, y: 0, z: 0 }
    this.origem = { x: j.x, y: j.y ?? 0, z: j.z }
    this.pausadoAntes = p.relogio?.pausado?.() ?? false
    this.emAndamento = true
    this.seguro('controle', () => p.controle?.tomar())
    for (const [nome, def] of Object.entries(cena.elenco || {})) {
      this.seguro(`elenco ${nome}`, () => {
        p.elenco?.entrar(nome, def, fixar(this.ponto(def.em ?? { relativo: [0, -3] })))
        if (def.olhar) p.elenco?.ordem(nome, { acao: 'olhar', alvo: def.olhar })
      })
    }
    this.seguir()
  }

  atualizar(dt) {
    if (!this.emAndamento) return
    this.t += dt
    if (this.t > (this.cena.limite ?? LIMITE_CENA)) { this.encerrar('estourou'); return }
    for (const r of this.paralelos) if (!this.seguro(`passo paralelo ${r.tipo}`, () => r.atualizar(dt))) r.pronto = true
    this.paralelos = this.paralelos.filter((r) => !r.pronto)
    if (this.atual) {
      const r = this.atual
      if (!this.seguro(`passo ${r.tipo}`, () => r.atualizar(dt))) r.pronto = true
      const auto = this.opcoes.auto
      if (auto && this.atual && !this.atual.pronto) {
        if (this.atual.esperando === 'avancar' && this.atual.tEspera >= (auto.avancarEm ?? 0.2)) this.avancar()
        else if (this.atual.esperando === 'escolha' && this.atual.tEspera >= (auto.avancarEm ?? 0.2)) this.escolher(auto.escolhas?.shift() ?? 0)
      }
      if (this.atual?.pronto) this.atual = null
    }
    this.seguir()
  }

  // começa os passos até um que precise esperar; sem passos nem paralelos, a cena terminou
  seguir() {
    const passos = this.cena.passos || []
    while (this.emAndamento && !this.atual && this.indice < passos.length) {
      const i = this.indice++
      this.passoAtual = i
      this.ultimoPasso = i
      let r = null
      if (!this.seguro(`passo ${passos[i]?.tipo}`, () => { r = this.iniciar(passos[i]) })) continue
      r.tipo = passos[i].tipo
      if (r.pronto) continue
      if (passos[i].paralelo && !INTERATIVOS.includes(passos[i].tipo)) this.paralelos.push(r)
      else this.atual = r
    }
    if (this.emAndamento && !this.atual && this.indice >= passos.length && !this.paralelos.length) this.encerrar('terminou')
  }

  avancar() {
    const r = this.atual
    if (r && !this.seguro(`avançar ${r.tipo}`, () => r.avancar?.())) r.pronto = true
  }

  escolher(i) {
    const r = this.atual
    if (r && !this.seguro(`escolher ${r.tipo}`, () => r.escolher?.(i))) r.pronto = true
  }

  sinal(nome) {
    this.sinais.add(nome)
    this.emitir(`sinal:${nome}`)
  }

  pular() { if (this.emAndamento) this.encerrar('pulou') }

  encerrar(motivo) {
    const p = this.portas
    const cena = this.cena
    // cada parte do fim num seguro próprio: uma porta quebrada não impede as outras, e o controle sempre volta
    const atual = this.atual
    const paralelos = this.paralelos
    this.atual = null
    this.paralelos = []
    this.emAndamento = false
    if (motivo !== 'terminou') {
      // o que fica dos passos começados e dos que faltam
      if (atual && !atual.pronto && atual.efeitoFinal) this.seguro('pular', () => atual.efeitoFinal())
      for (const r of paralelos) if (r.efeitoFinal) this.seguro('pular', () => r.efeitoFinal())
      const passos = cena.passos || []
      for (let i = this.indice; i < passos.length; i++) this.seguro('pular', () => this.efeitoFinal(passos[i]))
      this.emitir(motivo)
    }
    this.seguro('fechar o hud', () => p.hud?.fechar())
    this.seguro('voltar a câmera', () => p.camera?.voltar(motivo === 'terminou' ? (cena.voltarCamera ?? 0.8) : 0))
    this.seguro('devolver o relógio', () => p.relogio?.parar?.(this.pausadoAntes))
    for (const [nome, def] of Object.entries(cena.elenco || {})) if (def.sai) this.seguro(`tirar ${nome}`, () => p.elenco?.sair(nome))
    this.seguro('salvar', () => { p.estado?.somar(`vista:${cena.nome}`); p.estado?.salvar?.() })
    this.emitir(`fim:${cena.nome}`)
    this.seguro('devolver o controle', () => p.controle?.devolver())
    this.seguro('aviso de fim', () => this.onFim?.(motivo))
  }

  // ---- os passos
  marcar(passo) {
    const e = this.portas.estado
    if (passo.somar !== undefined) e?.somar(passo.marca, passo.somar)
    else e?.marcar(passo.marca, passo.valor ?? true)
  }

  hora(passo) {
    const r = this.portas.relogio
    if (typeof passo.definir === 'number') r?.definir(passo.definir)
    if (typeof passo.parar === 'boolean') r?.parar(passo.parar)
  }

  ordemDoAtor(passo) {
    const o = { acao: passo.acao }
    if (passo.acao === 'ir') { o.para = this.ponto(passo.para); o.velocidade = passo.velocidade }
    if (passo.acao === 'seguir') { o.alvo = passo.alvo ?? 'jogador'; o.distancia = passo.distancia; o.lado = passo.lado; o.velocidade = passo.velocidade }
    if (passo.acao === 'olhar') o.alvo = typeof passo.alvo === 'string' ? passo.alvo : this.ponto(passo.alvo)
    return o
  }

  // o que fica de um passo que não chegou a rodar (pular)
  efeitoFinal(passo) {
    const p = this.portas
    switch (passo.tipo) {
      case 'marcar': this.marcar(passo); break
      case 'hora': this.hora(passo); break
      case 'sinal': this.sinal(passo.nome); break
      case 'ator':
        if (passo.acao === 'ir') p.elenco?.teleportar(passo.ator, fixar(this.ponto(passo.para)))
        else p.elenco?.ordem(passo.ator, this.ordemDoAtor(passo))
        break
      case 'conversa': {
        if (passo.ink) break // sem saber o caminho do ink, nada a aplicar
        const r = new RoteiroJson(passo, p.estado)
        for (let n = 0; n < 500; n++) {
          const x = r.proxima()
          if (x.tipo === 'fim') break
          if (x.tipo === 'escolhas') r.escolher(0)
        }
        break
      }
      default: break
    }
  }

  // um passo rodando: { pronto, esperando, tEspera, atualizar(dt), avancar(), escolher(i), efeitoFinal() }
  iniciar(passo) {
    const p = this.portas
    const r = { pronto: false, esperando: null, tEspera: 0, t: 0, atualizar(dt) { this.t += dt; this.tEspera += dt } }
    const feito = () => { r.pronto = true; r.esperando = null; return r }
    switch (passo.tipo) {
      case 'sinal': this.sinal(passo.nome); return feito()
      case 'marcar': this.marcar(passo); return feito()
      case 'hora': this.hora(passo); return feito()

      case 'camera': {
        const c = p.camera
        const dur = passo.duracao ?? (passo.acao === 'cortar' ? 0 : 1)
        if (passo.acao === 'enquadrar') c?.enquadrar((passo.alvos || []).map((a) => this.ponto(a)), { duracao: dur, distancia: passo.distancia, altura: passo.altura })
        else if (passo.acao === 'mover') c?.mover(comAltura(this.ponto(passo.posicao), passo.altura ?? 1.8), comAltura(this.ponto(passo.olhar), 1.4), dur)
        else if (passo.acao === 'cortar') c?.cortar(comAltura(this.ponto(passo.posicao), passo.altura ?? 1.8), comAltura(this.ponto(passo.olhar), 1.4))
        else if (passo.acao === 'olhar') c?.olharPara(comAltura(this.ponto(passo.alvo), 1.4), dur)
        else if (passo.acao === 'voltar') c?.voltar(dur)
        if (dur <= 0) return feito()
        r.atualizar = function (dt) { this.t += dt; if (this.t >= dur) this.pronto = true }
        return r
      }

      case 'ator': {
        const el = p.elenco
        el?.ordem(passo.ator, this.ordemDoAtor(passo))
        if (passo.acao !== 'ir' || !el) return feito()
        const limite = passo.limite ?? LIMITE_ATOR
        const diretor = this
        r.atualizar = function (dt) {
          this.t += dt
          if (el.chegou(passo.ator)) { this.pronto = true; return }
          if (this.t >= limite) {
            el.teleportar(passo.ator, fixar(diretor.ponto(passo.para)))
            diretor.emitir(`aviso:${passo.ator} não chegou em ${limite} s`)
            this.pronto = true
          }
        }
        r.efeitoFinal = () => el.teleportar(passo.ator, fixar(this.ponto(passo.para)))
        return r
      }

      case 'fala':
      case 'legenda': {
        const quem = passo.tipo === 'fala' ? passo.quem ?? null : null
        p.hud?.fala({ quem, nome: passo.tipo === 'legenda' ? passo.nome ?? '' : this.nomeDe(quem), texto: passo.texto ?? '', ponto: quem ? this.ponto(quem) : null })
        r.esperando = 'avancar'
        const dur = passo.duracao
        r.atualizar = function (dt) { this.t += dt; this.tEspera += dt; if (dur && this.t >= dur) this.avancar() }
        r.avancar = () => { if (r.pronto) return; p.hud?.fechar(); feito() }
        return r
      }

      case 'papel': {
        p.hud?.papel({ titulo: passo.titulo ?? '', linhas: passo.linhas || [] })
        r.esperando = 'avancar'
        r.avancar = () => { if (r.pronto) return; p.hud?.fechar(); feito() }
        return r
      }

      case 'conversa': {
        let roteiro = null
        if (passo.ink) {
          const story = p.fontes?.ink?.(passo.ink) ?? null
          if (!story) { this.emitir(`aviso:conversa em ink "${passo.ink}" sem o inkjs (passo pulado)`); return feito() }
          roteiro = new AdaptadorInk(story, p.estado, passo.variaveis || [])
        } else roteiro = new RoteiroJson(passo, p.estado)
        const proxima = () => {
          r.tEspera = 0
          const x = roteiro.proxima()
          if (x.tipo === 'fala') {
            p.hud?.fala({ quem: x.quem, nome: this.nomeDe(x.quem), texto: x.texto, ponto: x.quem ? this.ponto(x.quem) : null })
            r.esperando = 'avancar'
          } else if (x.tipo === 'escolhas') {
            p.hud?.escolhas(x.opcoes)
            r.esperando = 'escolha'
          } else {
            p.hud?.fechar()
            if (roteiro.problema) this.emitir(`aviso:conversa terminou por ${roteiro.problema}`)
            feito()
          }
        }
        r.avancar = () => { if (r.esperando === 'avancar') proxima() }
        r.escolher = (i) => { if (r.esperando === 'escolha' && roteiro.escolher(i) !== false) proxima() }
        r.efeitoFinal = () => {
          for (let n = 0; n < 500; n++) {
            const x = roteiro.proxima()
            if (x.tipo === 'fim') break
            if (x.tipo === 'escolhas') roteiro.escolher(0)
          }
        }
        proxima()
        return r
      }

      case 'esperar': {
        if (passo.sinal) {
          const limite = passo.limite ?? LIMITE_SINAL
          const diretor = this
          r.atualizar = function (dt) {
            this.t += dt
            if (diretor.sinais.has(passo.sinal)) this.pronto = true
            else if (this.t >= limite) { diretor.emitir(`aviso:sinal ${passo.sinal} não veio em ${limite} s`); this.pronto = true }
          }
          if (this.sinais.has(passo.sinal)) return feito()
          return r
        }
        const s = passo.segundos ?? 0
        if (s <= 0) return feito()
        r.atualizar = function (dt) { this.t += dt; if (this.t >= s) this.pronto = true }
        return r
      }

      default:
        this.emitir(`aviso:passo desconhecido ${passo.tipo}`)
        return feito()
    }
  }
}
