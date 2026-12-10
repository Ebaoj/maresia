// A camada de narrativa ligada ao jogo (docs/specs/2026-12-10-camada-narrativa.md). O main.js só carrega este
// arquivo por import dinâmico, quando url.js diz que precisa (?cena= ou cena com gatilho no catálogo).
// Aqui moram as portas reais do diretor: a câmera de cinema na CameraTerceiraPessoa, o elenco com bonecos, as falas
// no HUD, o relógio do cfg, o estado salvo no localStorage e o controle do jogador.

import { Diretor } from './diretor.js'
import { Elenco } from './elenco.js'
import { EstadoHistoria } from './estado.js'
import { CameraCinema } from './camera-cinema.js'
import { Gatilhos } from './gatilhos.js'
import { escolherCena } from './storylets.js'
import { ControleNarrativa, teclaDaCena } from './controle.js'
import { CENAS, cenaPorNome } from './catalogo.js'
import { cenaDaUrl } from './url.js'
import { criarElencoVisual } from './elenco-visual.js'
import { criarFalas } from '../ui/fala.js'

const SEM_TECLAS = new Set()

// cena: a cena do three; camera: a PerspectiveCamera; cam: a CameraTerceiraPessoa; jogador: o Jogador (controle.js)
// clipes(): os movimentos do corpo do jogador (null até carregar); chao(x, z): a altura do chão
// atoresDoMundo(): { nome: { x, z } } para o gatilho "perto" (hoje ninguém do mundo tem nome: {} )
export function criarNarrativaDoJogo({ cena, camera, cam, jogador, cfg, clipes = () => null, chao = () => 0, cenas = CENAS, atoresDoMundo = () => ({}) }) {
  const estado = new EstadoHistoria()
  const lido = estado.carregar()
  if (!lido.ok) console.warn('História: o save não foi lido:', lido.motivo)
  if (lido.estragado) console.warn('História: o save estava estragado; começou do zero (cópia em maresia.historia.estragado)')

  const cinema = new CameraCinema()
  cam.cinema = cinema
  const visual = criarElencoVisual(cena, { clipes })
  const posJogador = { x: 0, y: 0, z: 0, yaw: 0 }
  const elenco = new Elenco({
    jogador: () => {
      posJogador.x = jogador.pos.x
      posJogador.y = jogador.pos.y
      posJogador.z = jogador.pos.z
      posJogador.yaw = jogador.yawVisual
      return posJogador
    },
    chao,
    aoEntrar: (a) => visual.entrar(a),
    aoSair: (a) => visual.sair(a),
  })
  const falas = criarFalas({ camera })
  const controle = new ControleNarrativa()
  const relogio = {
    pausado: () => !!cfg.tempo.pausado,
    parar: (p) => { cfg.tempo.pausado = p },
    definir: (h) => { cfg.tempo.hora = ((h % 24) + 24) % 24 },
  }
  const diretor = new Diretor({
    camera: cinema,
    elenco,
    hud: falas,
    relogio,
    estado,
    controle,
    resolver: (n) => elenco.posicao(n),
    fontes: { ink: () => null }, // D1: sem o inkjs instalado, conversa em ink é pulada com aviso
  })
  diretor.onFim = (motivo) => { if (motivo !== 'terminou') console.info(`Cena ${diretor.cena?.nome}: ${motivo}`) }

  const gatilhos = new Gatilhos()
  let horaAnterior = cfg.tempo.hora
  const ctxJ = { x: 0, z: 0 }
  const ctx = (teclas) => {
    ctxJ.x = jogador.pos.x
    ctxJ.z = jogador.pos.z
    // o gatilho "perto" vale para os atores do mundo e para os do elenco que ficaram em cena (o testador conta igual)
    const atores = atoresDoMundo()
    for (const [n, a] of elenco.atores) atores[n] = a.pos
    return { jogador: ctxJ, atores, hora: cfg.tempo.hora, horaAnterior, teclas, ler: (k) => estado.ler(k) }
  }

  const tocar = (nome) => {
    const c = cenaPorNome(nome, cenas)
    if (!c) { console.warn(`Cena "${nome}" não existe no catálogo (src/narrativa/catalogo.js)`); return false }
    diretor.tocar(c)
    return true
  }

  return {
    estado,
    diretor,
    elenco,
    cinema,
    controle,
    tocar,
    pular: () => diretor.pular(),
    tocarDaUrl: (busca) => { const n = cenaDaUrl(busca); if (n) tocar(n) },
    teclasDoJogador: (t) => controle.teclas(t),
    // a tecla vai antes para a narrativa; true = consumida (o jogo não faz mais nada com ela)
    tecla(code, repetida = false) {
      if (diretor.emAndamento) return repetida ? true : teclaDaCena(code, diretor)
      if (repetida) return false
      const c = escolherCena(cenas, ctx(new Set([code])), gatilhos, false)
      if (!c) return false
      diretor.tocar(c)
      return true
    },
    atualizar(dt) {
      // os gatilhos são avaliados também durante a cena: o que disparar espera na fila (revisão S4)
      const c = escolherCena(cenas, ctx(SEM_TECLAS), gatilhos, diretor.emAndamento)
      if (c) diretor.tocar(c)
      horaAnterior = cfg.tempo.hora
      diretor.atualizar(dt) // o diretor já pega o erro das portas dele (revisão S1)
      try {
        elenco.atualizar(dt)
        visual.atualizar(dt)
        falas.atualizar()
      } catch (e) {
        // erro no desenho do elenco ou do balão: a cena acaba e o jogo segue (nunca congela o quadro)
        console.warn('Narrativa: erro ao desenhar a cena; a cena foi encerrada', e)
        diretor.pular()
        controle.devolver()
      }
    },
  }
}
