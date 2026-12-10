// O estado único da história (docs/specs/2026-12-10-camada-narrativa.md, R1 e R2): marcas e qualidades num objeto só
// ({ nome: valor }), salvo no localStorage numa chave própria, separada dos ajustes do painel (maresia.config.v8).
//
// O save leva o número da versão do formato. Save sem versão vale como versão 0. Ao ler, as migrações rodam em
// cadeia (0 para 1, 1 para 2, ...). Save de versão MAIOR que a do jogo é recusado e não é sobrescrito (quem jogou
// numa versão nova e abriu uma velha não perde nada). Save que não é JSON começa do zero, e o texto estragado fica
// guardado à parte para quem quiser olhar.
//
// Formato da versão 1 (publicado: não mudar; mudança de forma = versão 2 + migração 1 em MIGRACOES):
//   { "versao": 1, "marcas": { "nome": true | número | texto } }

export const VERSAO = 1
export const CHAVE = 'maresia.historia'

// MIGRACOES[v] leva um save da versão v para a v + 1
export const MIGRACOES = {
  0: (s) => ({ versao: 1, marcas: { ...(s && typeof s.marcas === 'object' ? s.marcas : {}) } }),
}

const objeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x)

// { ok, save, aplicadas, motivo, estragado }. estragado = o save não tem conserto (não é objeto, versao inválida,
// migração que lança ou que devolve lixo): quem lê guarda o texto à parte e começa do zero (revisão S5)
export function migrar(save, versaoAtual = VERSAO, migracoes = MIGRACOES) {
  const estragado = (motivo, aplicadas = []) => ({ ok: false, estragado: true, save, aplicadas, motivo })
  if (!objeto(save)) return estragado('o save não é um objeto')
  let s = save
  if ('versao' in s && !(Number.isInteger(s.versao) && s.versao >= 0)) return estragado(`versão inválida (${JSON.stringify(s.versao)})`)
  let v = 'versao' in s ? s.versao : 0
  if (v > versaoAtual) return { ok: false, save: s, aplicadas: [], motivo: `save mais novo que o jogo (versão ${v}; o jogo lê até a ${versaoAtual})` }
  const aplicadas = []
  while (v < versaoAtual) {
    const m = migracoes[v]
    if (typeof m !== 'function') return { ok: false, save: s, aplicadas, motivo: `falta a migração da versão ${v} para a ${v + 1}` }
    try { s = m(s) } catch (e) { return estragado(`a migração da versão ${v} para a ${v + 1} falhou: ${e?.message ?? e}`, aplicadas) }
    if (!objeto(s)) return estragado(`a migração da versão ${v} para a ${v + 1} não devolveu um save`, aplicadas)
    aplicadas.push(v)
    v++
    s.versao = v
  }
  if (!objeto(s.marcas)) s.marcas = {}
  return { ok: true, save: s, aplicadas, motivo: '' }
}

function armazenamentoPadrao() {
  try { return globalThis.localStorage ?? null } catch { return null }
}

export class EstadoHistoria {
  // armazenamento: { getItem, setItem, removeItem } (o localStorage); null = não lembra (aba privada, testes)
  constructor({ armazenamento = armazenamentoPadrao(), chave = CHAVE, versao = VERSAO, migracoes = MIGRACOES } = {}) {
    this.armazenamento = armazenamento
    this.chave = chave
    this.versao = versao
    this.migracoes = migracoes
    this.marcas = {}
    this.recusado = false // save de versão futura: o jogo roda, mas não grava por cima dele
  }

  carregar() {
    this.marcas = {}
    this.recusado = false
    let texto = null
    try { texto = this.armazenamento?.getItem(this.chave) ?? null } catch { return { ok: true } }
    if (texto === null) return { ok: true }
    const guardarEstragado = (motivo) => {
      try { this.armazenamento.setItem(`${this.chave}.estragado`, texto) } catch { /* sem espaço: segue */ }
      console.warn(`História: save estragado (${motivo}); começou do zero, cópia em ${this.chave}.estragado`)
      return { ok: true, estragado: true, motivo }
    }
    let bruto
    try { bruto = JSON.parse(texto) } catch { return guardarEstragado('não é JSON') }
    let r
    try { r = migrar(bruto, this.versao, this.migracoes) } catch (e) { return guardarEstragado(String(e?.message ?? e)) }
    if (r.estragado) return guardarEstragado(r.motivo)
    if (!r.ok) {
      this.recusado = true
      return { ok: false, motivo: r.motivo }
    }
    this.marcas = { ...r.save.marcas }
    return { ok: true, migracoes: r.aplicadas }
  }

  salvar() {
    if (this.recusado || !this.armazenamento) return
    try { this.armazenamento.setItem(this.chave, JSON.stringify({ versao: this.versao, marcas: this.marcas })) } catch { /* cheio ou bloqueado */ }
  }

  ler(m) { return this.marcas[m] }

  marcar(m, valor = true) { this.marcas[m] = valor }

  somar(m, n = 1) { this.marcas[m] = (Number(this.marcas[m]) || 0) + n }

  zerar() {
    this.marcas = {}
    this.recusado = false
    try { this.armazenamento?.removeItem(this.chave) } catch { /* ignora */ }
  }
}
