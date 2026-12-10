// Testador de fluxo da história (docs/specs/2026-12-10-camada-narrativa.md, R12). Roda sem GPU (vitest e
// scripts/testar-fluxo.mjs). Acusa:
//   - cena fora do formato (validar.js);
//   - cena com gatilho inalcançável: nenhum estado que a história alcança a deixa disponível;
//   - cena que não termina: toca cada cena no diretor, em tempo simulado, com as falas avançando sozinhas, por cada
//     caminho de escolha das conversas; estourar o limite ou não devolver o controle é erro;
//   - marca lida e nunca escrita (erro) e marca escrita e nunca lida (aviso).
// A busca de estados é otimista com o que não é estado da história: toda área, ator, tecla e hora chegam um dia.
// Conversa em ink não é percorrida aqui (aviso): quando o inkjs entrar, o testador do ink entra junto (D1).

import { validarCena } from './validar.js'
import { avaliar, marcasLidas } from './condicoes.js'
import { disponivel } from './storylets.js'
import { caminhosDaConversa } from './roteiro.js'
import { Diretor } from './diretor.js'
import { Elenco } from './elenco.js'
import { EstadoHistoria } from './estado.js'

const LIMITE_VARIANTES = 64

// as variantes de efeito de uma cena: cada uma é a lista de operações sobre as marcas e as escolhas que a produzem
function variantes(cena) {
  let lista = [{ ops: [], escolhas: [] }]
  for (const p of cena.passos) {
    if (p.tipo === 'marcar') {
      const op = p.somar !== undefined ? { marca: p.marca, somar: p.somar } : { marca: p.marca, valor: p.valor ?? true }
      lista = lista.map((v) => ({ ops: [...v.ops, op], escolhas: v.escolhas }))
    } else if (p.tipo === 'conversa' && !p.ink) {
      const caminhos = caminhosDaConversa(p).filter((c) => c.termina)
      if (!caminhos.length) continue
      const novas = []
      for (const v of lista) {
        for (const c of caminhos) {
          if (novas.length >= LIMITE_VARIANTES) break
          novas.push({ ops: [...v.ops, ...Object.entries(c.marcas).map(([marca, valor]) => ({ marca, valor }))], escolhas: [...v.escolhas, ...c.escolhas] })
        }
      }
      lista = novas
    }
  }
  return lista
}

function marcasEscritas(cena, saida) {
  saida.add(`vista:${cena.nome}`)
  for (const p of cena.passos || []) {
    if (p.tipo === 'marcar') saida.add(p.marca)
    if (p.tipo === 'conversa') {
      for (const v of p.variaveis || []) saida.add(v)
      for (const no of Object.values(p.nos || {})) {
        for (const k of Object.keys(no.marcar || {})) saida.add(k)
        for (const e of no.escolhas || []) for (const k of Object.keys(e.marcar || {})) saida.add(k)
      }
    }
  }
}

function marcasLidasDaCena(cena, saida) {
  marcasLidas(cena.quando?.se, saida)
  if (cena.quando?.gatilho?.tipo === 'condicao') marcasLidas(cena.quando.gatilho.se, saida)
}

// o maior número que alguma condição compara: os contadores param um acima dele (o espaço de estados fica finito)
function teto(cenas) {
  let maior = 1
  const olhar = (c) => {
    if (!c || typeof c !== 'object') return
    for (const k of ['igual', 'diferente', 'maiorOuIgual', 'menorQue']) if (typeof c[k] === 'number') maior = Math.max(maior, c[k])
    for (const x of [...(c.todas || []), ...(c.alguma || [])]) olhar(x)
    if (c.nao) olhar(c.nao)
  }
  for (const c of cenas) { olhar(c.quando?.se); olhar(c.quando?.gatilho?.se) }
  return maior + 1
}

const chave = (m) => JSON.stringify(Object.keys(m).sort().map((k) => [k, m[k]]))

function alcance(cenas, inicial, limiteEstados, avisos) {
  const comGatilho = cenas.filter((c) => c.quando?.gatilho)
  const efeitos = new Map(comGatilho.map((c) => [c.nome, variantes(c)]))
  const max = teto(cenas)
  const alcancaveis = new Set()
  const vistos = new Set([chave(inicial)])
  const fila = [inicial]
  while (fila.length) {
    if (vistos.size > limiteEstados) { avisos.push(`fluxo grande: a busca parou em ${limiteEstados} estados`); break }
    const m = fila.shift()
    const ctx = { ler: (k) => m[k], hora: undefined }
    for (const c of comGatilho) {
      const g = c.quando.gatilho
      if (g.tipo === 'condicao' && !avaliar(g.se, ctx)) continue
      if (!disponivel(c, ctx)) continue
      alcancaveis.add(c.nome)
      for (const v of efeitos.get(c.nome)) {
        const n = { ...m }
        for (const op of v.ops) n[op.marca] = op.somar !== undefined ? Math.min(max, (Number(n[op.marca]) || 0) + op.somar) : op.valor
        n[`vista:${c.nome}`] = Math.min(max, (Number(n[`vista:${c.nome}`]) || 0) + 1)
        const k = chave(n)
        if (!vistos.has(k)) { vistos.add(k); fila.push(n) }
      }
    }
  }
  return alcancaveis
}

// toca a cena no diretor com portas falsas; devolve o problema ou null
function tocarAteOFim(cena, escolhas) {
  const jogador = { x: 0, y: 0, z: 0, yaw: 0 }
  const elenco = new Elenco({ jogador: () => jogador })
  const nada = () => {}
  let pausado = false
  const controle = { tomado: false, tomar() { this.tomado = true }, devolver() { this.tomado = false } }
  const portas = {
    camera: { enquadrar: nada, mover: nada, cortar: nada, olharPara: nada, voltar: nada },
    elenco,
    hud: { fala: nada, escolhas: nada, papel: nada, fechar: nada },
    relogio: { pausado: () => pausado, parar: (p) => { pausado = p }, definir: nada },
    estado: new EstadoHistoria({ armazenamento: null }),
    controle,
    resolver: (n) => (n === 'jogador' ? jogador : elenco.posicao(n)),
    fontes: { ink: () => null },
  }
  const d = new Diretor(portas, { auto: { avancarEm: 0.1, escolhas: [...escolhas] } })
  let fim = null
  d.onFim = (m) => { fim = m }
  d.tocar(cena)
  const dt = 1 / 30
  const maxT = (cena.limite ?? 120) + 5
  for (let t = 0; t < maxT && d.emAndamento; t += dt) { d.atualizar(dt); elenco.atualizar(dt) }
  if (d.emAndamento) return 'não acabou'
  if (fim === 'estourou') return `estourou o limite de ${cena.limite ?? 120} s`
  if (controle.tomado) return 'não devolveu o controle'
  return null
}

// o ator que o gatilho "perto" procura (perto, ou tecla com perto)
function atorDoGatilho(g) {
  if (g?.tipo === 'perto') return g.ator
  if (g?.tipo === 'tecla' && g.perto) return g.perto.ator
  return null
}

// atoresDoMundo: os nomes dos atores que o jogo põe no mundo (jogo.js atoresDoMundo); somam-se os do elenco das
// cenas que ficam no mundo depois da cena (sem `sai`)
export function testarFluxo(cenas, { estadoInicial = {}, limiteEstados = 2000, atoresDoMundo = [] } = {}) {
  const erros = []
  const avisos = []
  const validas = []
  for (const c of cenas) {
    const e = validarCena(c)
    if (e.length) erros.push(...e)
    else validas.push(c)
  }
  const manuais = validas.filter((c) => !c.quando?.gatilho).map((c) => c.nome)

  // "perto" de quem não existe nunca dispara no jogo: fica fora da busca e é acusado
  const existentes = new Set(atoresDoMundo)
  for (const c of validas) for (const [n, def] of Object.entries(c.elenco || {})) if (!def?.sai) existentes.add(n)
  const semAtor = new Map()
  for (const c of validas) {
    const a = atorDoGatilho(c.quando?.gatilho)
    if (a !== null && !existentes.has(a)) semAtor.set(c.nome, a)
  }

  // alcance
  const alcancaveis = alcance(validas.filter((c) => !semAtor.has(c.nome)), { ...estadoInicial }, limiteEstados, avisos)
  for (const c of validas) {
    if (semAtor.has(c.nome)) erros.push(`cena "${c.nome}": inalcançável: o gatilho procura o ator "${semAtor.get(c.nome)}", que não existe no mundo nem fica no elenco de cena nenhuma`)
    else if (c.quando?.gatilho && !alcancaveis.has(c.nome)) erros.push(`cena "${c.nome}": inalcançável (nenhum estado da história deixa a condição verdadeira)`)
  }

  // fim
  for (const c of validas) {
    let problema = null
    for (const p of c.passos) {
      if (p.tipo !== 'conversa') continue
      if (p.ink) { avisos.push(`cena "${c.nome}": conversa em ink "${p.ink}" não é percorrida pelo testador`); continue }
      const caminhos = caminhosDaConversa(p)
      const furo = caminhos.find((k) => k.motivo === 'furo')
      if (furo) { problema = `conversa vai para o nó "${furo.no}", que não existe`; break }
      if (!caminhos.some((k) => k.termina)) { problema = 'conversa em laço sem saída'; break }
    }
    if (!problema) {
      const execucoes = variantes(c).slice(0, 16)
      for (const v of execucoes) {
        const r = tocarAteOFim(c, v.escolhas)
        if (r) { problema = v.escolhas.length ? `${r} (escolhas ${v.escolhas.join(', ')})` : r; break }
      }
    }
    if (problema) erros.push(`cena "${c.nome}": não termina: ${problema}`)
  }

  // marcas
  const lidas = new Set()
  const escritas = new Set(Object.keys(estadoInicial))
  for (const c of validas) { marcasLidasDaCena(c, lidas); marcasEscritas(c, escritas) }
  for (const m of lidas) if (!escritas.has(m)) erros.push(`marca "${m}": é lida e nunca é escrita`)
  for (const m of escritas) if (!lidas.has(m) && !m.startsWith('vista:') && !(m in estadoInicial)) avisos.push(`marca "${m}": é escrita e nunca é lida`)

  return { erros, avisos, alcancaveis, manuais }
}
