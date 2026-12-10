// Gatilhos genéricos (docs/specs/2026-12-10-camada-narrativa.md, R3). O gatilho diz QUANDO uma cena pode começar;
// a condição `se` da cena diz se ela está disponível (storylets.js).
//   { "tipo": "area", "centro": [x, z], "raio": r }   ou   { "tipo": "area", "min": [x, z], "max": [x, z] }
//   { "tipo": "perto", "ator": "nome", "raio": r }    o jogador chegou perto de um ator do mundo
//   { "tipo": "tecla", "tecla": "KeyE", "area": {...}?, "perto": {...}? }
//   { "tipo": "hora", "hora": h }                     o relógio passou por h (inclusive pela meia-noite)
//   { "tipo": "condicao", "se": {...} }               a condição sobre o estado ficou verdadeira
// ctx: { jogador: {x, z}, atores: { nome: {x, z} }, hora, horaAnterior, teclas: Set, ler(marca) }

import { avaliar } from './condicoes.js'

export const TIPOS_GATILHO = ['area', 'perto', 'tecla', 'hora', 'condicao']

// área sem nenhum ponto dentro (raio 0 ou negativo, min maior que max): nunca dispara
export function areaVazia(a) {
  if (!a) return true
  if (a.centro) return !((a.raio ?? 1) > 0)
  if (a.min && a.max) return a.min[0] > a.max[0] || a.min[1] > a.max[1]
  return true
}

export const horaValida = (h) => typeof h === 'number' && h >= 0 && h < 24

function naArea(a, p) {
  if (!a || !p || areaVazia(a)) return false
  if (a.centro) return Math.hypot(p.x - a.centro[0], p.z - a.centro[1]) <= (a.raio ?? 1)
  if (a.min && a.max) return p.x >= a.min[0] && p.x <= a.max[0] && p.z >= a.min[1] && p.z <= a.max[1]
  return false
}

function pertoDe(g, ctx) {
  const a = ctx.atores?.[g.ator]
  if (!a || !ctx.jogador) return false
  return Math.hypot(a.x - ctx.jogador.x, a.z - ctx.jogador.z) <= (g.raio ?? 2)
}

// o relógio passou por h entre a hora anterior e a de agora (o dia dá a volta em 24)
function cruzou(antes, agora, h) {
  if (antes === undefined || agora === undefined || antes === agora) return false
  if (antes < agora) return antes < h && h <= agora
  return h > antes || h <= agora // virou a meia-noite
}

// o gatilho vale AGORA (nível); a borda fica com Gatilhos
export function avaliarGatilho(g, ctx) {
  switch (g?.tipo) {
    case 'area': return naArea(g, ctx.jogador)
    case 'perto': return pertoDe(g, ctx)
    case 'tecla':
      if (!ctx.teclas?.has(g.tecla ?? 'KeyE')) return false
      if (g.area && !naArea(g.area, ctx.jogador)) return false
      if (g.perto && !pertoDe(g.perto, ctx)) return false
      return true
    case 'hora': return horaValida(g.hora) && cruzou(ctx.horaAnterior, ctx.hora, g.hora)
    case 'condicao': return avaliar(g.se, ctx)
    default: return false
  }
}

// a memória da borda: dispara só quando o gatilho passa de falso para verdadeiro (entrar na área, e não estar nela)
export class Gatilhos {
  constructor() {
    this.antes = new Map()
    this.fila = [] // as cenas que dispararam e esperam a vez (storylets.js)
  }

  // extra: o resto do que precisa valer junto (a cena estar disponível): a borda é a do conjunto (revisão S4)
  disparou(id, g, ctx, extra = true) {
    const agora = avaliarGatilho(g, ctx) && !!extra
    const antes = this.antes.get(id) ?? false
    this.antes.set(id, agora)
    return agora && !antes
  }

  esquecer() { this.antes.clear(); this.fila.length = 0 }
}
