// Tomar e devolver o controle do jogador durante a cena (docs/specs/2026-12-10-camada-narrativa.md, R6 e R10).
// Com o controle tomado, o jogador recebe teclas vazias (fica parado) e as teclas da cena vão para o diretor.

export class ControleNarrativa {
  constructor() {
    this.tomado = false
    this._vazias = null
  }

  tomar() { this.tomado = true }

  devolver() { this.tomado = false }

  // as teclas que o jogador recebe neste quadro: as de verdade, ou as mesmas chaves todas falsas
  teclas(reais) {
    if (!this.tomado) return reais
    if (!this._vazias) this._vazias = {}
    for (const k in reais) this._vazias[k] = false
    return this._vazias
  }
}

const AVANCAR = new Set(['KeyE', 'Space', 'Enter', 'NumpadEnter'])
const DO_JOGO = new Set(['KeyH', 'KeyN', 'KeyM']) // painel, som e mapa continuam com o jogo

// durante a cena: E, Espaço e Enter avançam; 1 a 9 escolhem (sem opção na tela, nada); Esc pula (D2 da spec).
// Devolve true se consumiu: toda tecla menos H, N e M.
export function teclaDaCena(code, diretor) {
  if (!diretor?.emAndamento) return false
  if (AVANCAR.has(code)) { diretor.avancar(); return true }
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code)
  if (m) { diretor.escolher(Number(m[1]) - 1); return true }
  if (code === 'Escape') { diretor.pular(); return true }
  // painel, som e mapa seguem com o jogo; todo o resto (Z e C, WASD, Shift, T...) é da cena e não faz nada
  return !DO_JOGO.has(code)
}
