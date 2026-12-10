// Conversas (docs/specs/2026-12-10-camada-narrativa.md, R14). Uma interface só, para o diretor de cena:
//   proxima() -> { tipo: 'fala', quem, texto } | { tipo: 'escolhas', opcoes: [{ texto }] } | { tipo: 'fim' }
//   escolher(i)
// Duas fontes:
//   RoteiroJson: o formato do próprio jogo, dentro do arquivo da cena:
//     { "inicio": "no", "nos": { "no": { "falas": [["quem", "texto"]], "marcar": {...}?,
//       "escolhas": [{ "texto": "...", "vai": "outro" | null, "marcar": { "m": v } }]?, "vai": "outro" | null } } }
//   AdaptadorInk: o ink compilado (inkjs). O jogo NÃO depende do inkjs (decisão D1 da spec): quem chama passa um
//     `Story` pronto. Quem fala vem da etiqueta `# quem:nome` ou do começo da linha ("nome: texto"). As variáveis
//     listadas em `variaveis` vão do estado da história para o ink no começo e voltam a cada escolha e no fim.

const LIMITE_PASSOS = 1000 // nós vazios encadeados em laço não travam o jogo

export class RoteiroJson {
  constructor(conversa, estado) {
    this.c = conversa
    this.estado = estado
    this.no = conversa.inicio
    this.i = 0
    this.entrou = false
    this.acabou = false
    this.problema = null // 'laco' ou 'furo' quando o roteiro termina por defeito
  }

  marcar(m) { for (const [k, v] of Object.entries(m || {})) this.estado?.marcar(k, v) }

  ir(destino) {
    if (destino === null || destino === undefined) { this.acabou = true; return }
    this.no = destino
    this.i = 0
    this.entrou = false
  }

  proxima() {
    for (let n = 0; n < LIMITE_PASSOS; n++) {
      if (this.acabou) return { tipo: 'fim' }
      const no = this.c.nos?.[this.no]
      if (!no) { this.acabou = true; this.problema = 'furo'; return { tipo: 'fim' } }
      if (!this.entrou) { this.entrou = true; this.marcar(no.marcar) }
      const falas = no.falas || []
      if (this.i < falas.length) {
        const [quem, texto] = falas[this.i++]
        return { tipo: 'fala', quem: quem ?? null, texto }
      }
      if (no.escolhas?.length) return { tipo: 'escolhas', opcoes: no.escolhas.map((e) => ({ texto: e.texto })) }
      this.ir(no.vai)
    }
    this.acabou = true
    this.problema = 'laco'
    return { tipo: 'fim' }
  }

  // índice fora da lista (tecla 9 com 2 opções) é recusado: devolve false e continua esperando a escolha
  escolher(i) {
    const no = this.c.nos?.[this.no]
    const lista = no?.escolhas || []
    if (!Number.isInteger(i) || i < 0 || i >= lista.length) return false
    const e = lista[i]
    this.marcar(e.marcar)
    this.ir(e.vai)
    return true
  }
}

const ETIQUETA_QUEM = /^quem\s*:\s*(.+)$/
const PREFIXO_QUEM = /^([\p{L}\p{N}_.-]+):\s+(.*)$/u

export class AdaptadorInk {
  constructor(story, estado, variaveis = []) {
    this.story = story
    this.estado = estado
    this.variaveis = variaveis
    this.acabou = false
    for (const v of variaveis) {
      const val = estado?.ler(v)
      if (val !== undefined) {
        try { story.variablesState[v] = val } catch { /* variável que o ink não declarou */ }
      }
    }
  }

  trazerVariaveis() {
    for (const v of this.variaveis) {
      let val
      try { val = this.story.variablesState[v] } catch { val = undefined }
      if (val !== undefined && val !== null) this.estado?.marcar(v, val)
    }
  }

  proxima() {
    if (this.acabou) return { tipo: 'fim' }
    const s = this.story
    while (s.canContinue) {
      let texto = String(s.Continue() ?? '').trim()
      if (!texto) continue
      let quem = null
      for (const t of s.currentTags || []) {
        const m = ETIQUETA_QUEM.exec(String(t).trim())
        if (m) quem = m[1].trim()
      }
      if (quem === null) {
        const m = PREFIXO_QUEM.exec(texto)
        if (m) { quem = m[1]; texto = m[2] }
      }
      return { tipo: 'fala', quem, texto }
    }
    const escolhas = s.currentChoices || []
    if (escolhas.length) return { tipo: 'escolhas', opcoes: escolhas.map((c) => ({ texto: c.text })) }
    this.acabou = true
    this.trazerVariaveis()
    return { tipo: 'fim' }
  }

  escolher(i) {
    const n = (this.story.currentChoices || []).length
    if (!Number.isInteger(i) || i < 0 || i >= n) return false
    this.story.ChooseChoiceIndex(i)
    this.trazerVariaveis()
    return true
  }
}

// todos os caminhos de uma conversa em JSON, para o testador de fluxo: as escolhas feitas, as marcas que ficam e se
// o caminho termina. Um nó revisitado no mesmo caminho é laço (motivo 'laco'); um nó que não existe é furo ('furo').
export function caminhosDaConversa(conversa, limite = 200) {
  const saida = []
  const andar = (no, marcas, escolhas, visitados) => {
    if (saida.length >= limite) return
    if (no === null || no === undefined) { saida.push({ marcas, escolhas, termina: true }); return }
    const n = conversa.nos?.[no]
    if (!n) { saida.push({ marcas, escolhas, termina: false, motivo: 'furo', no }); return }
    if (visitados.has(no)) { saida.push({ marcas, escolhas, termina: false, motivo: 'laco', no }); return }
    const vis = new Set(visitados).add(no)
    const m = { ...marcas, ...(n.marcar || {}) }
    if (n.escolhas?.length) {
      n.escolhas.forEach((e, i) => andar(e.vai, { ...m, ...(e.marcar || {}) }, [...escolhas, i], vis))
    } else andar(n.vai, m, escolhas, vis)
  }
  andar(conversa.inicio, {}, [], new Set())
  return saida
}
