// Percurso do topo da cena (01/12/2026, maresia-busca): o three visita a cena inteira (~7,7 mil filhos do topo, ~12 mil
// objetos) em cada passe, mesmo quando quase nada ali importa. Medido na conta do quadro (AWS g4dn, sem carga):
//   - cena.updateMatrixWorld: 1,5 a 1,9 ms, quase tudo em árvores congeladas (congelar.js), cuja matriz não muda;
//   - as duas sombras de quem se mexe: ~1,1 ms cada só para percorrer a cena e achar 41 objetos.
// Aqui fica, para cada filho do topo, se a árvore dele está toda congelada e se ela tem algum objeto que projete sombra
// sem estar registrado como parado (sombra-estatica.js). A conferência roda aos poucos (1/60 dos filhos por quadro,
// filho novo na hora), para não custar o que economiza. Errar para o lado seguro: na dúvida, o filho é visitado.
import * as THREE from 'three'
import { BIT_ESTATICO } from './sombra-estatica.js'

const MASCARA_ESTATICO = 1 << BIT_ESTATICO
const _esf = new THREE.Sphere()

export class PercursoTopo {
  constructor(cena, { porQuadro = 1 / 60 } = {}) {
    this.cena = cena
    this.fracao = porQuadro
    // os dados ficam no próprio objeto (__percurso): 23 mil consultas por quadro num WeakMap comiam o ganho (01/12)
    this.sujo = true // a lista dos que saem das sombras precisa ser refeita
    this.semSombra = []
    this.comSombra = [] // o complemento, na ordem da cena (E3: vira a lista de filhos durante o passe)
    this.nFilhos = -1
    this.i = 0
    this.stats = { conferidos: 0, refeitos: 0 }
    this._mCena = cena.matrix.clone()
  }

  conferir(f) {
    let congelado = true, sombraDinamica = false, nos = 0
    f.traverse((o) => {
      nos++
      if (o.matrixAutoUpdate !== false) congelado = false
      if (!sombraDinamica && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.castShadow && !(o.layers.mask & MASCARA_ESTATICO)) sombraDinamica = true
    })
    // luz e câmera ficam sempre no percurso (o three lê a matriz delas)
    if (f.isLight || f.isCamera) { congelado = false; sombraDinamica = true }
    const antes = f.__percurso
    // árvore nova ou que ganhou/perdeu objetos: a matriz do mundo dela é refeita uma vez (um congelado posto dentro de
    // um grupo já congelado não marcaria a raiz)
    const e = { congelado, sombraDinamica, nos, refazer: !antes || antes.nos !== nos }
    if (antes && antes.nos === nos && antes.esfera !== undefined) { e.esfera = antes.esfera; e.esferaNos = antes.esferaNos }
    if (!antes || antes.sombraDinamica !== sombraDinamica) this.sujo = true
    f.__percurso = e
    this.stats.conferidos++
    return e
  }

  dados(f) { return f.__percurso || this.conferir(f) }

  // uma vez por quadro, antes das matrizes: confere uma fatia dos filhos (os que mudaram de estado entram na volta)
  passo() {
    const ch = this.cena.children
    const n = ch.length
    if (!n) return
    const k = Math.max(1, Math.ceil(n * this.fracao))
    for (let j = 0; j < k; j++) { this.i = (this.i + 1) % n; this.conferir(ch[this.i]) }
  }

  // cena.updateMatrixWorld sem entrar nas árvores todas congeladas. Uma árvore congelada que alguém mexeu
  // (updateMatrix marca matrixWorldNeedsUpdate na raiz) é atualizada no mesmo quadro.
  atualizarMatrizes() {
    const c = this.cena
    if (c.matrixAutoUpdate) c.updateMatrix()
    // o three marca a cena como mudada em todo updateMatrix; só força todos os filhos se a matriz mudou de verdade
    let force = false
    if (c.matrixWorldNeedsUpdate) {
      if (!this._mCena || !this._mCena.equals(c.matrix)) { force = true; this._mCena = c.matrix.clone() }
      c.matrixWorld.copy(c.matrix)
      c.matrixWorldNeedsUpdate = false
    }
    const ch = c.children
    for (let i = 0; i < ch.length; i++) {
      const f = ch[i]
      const d = this.dados(f)
      if (d.refazer) { d.refazer = false; this.stats.refeitos++; f.updateMatrixWorld(true); continue }
      if (!force && !f.matrixWorldNeedsUpdate && d.congelado) continue
      f.updateMatrixWorld(force)
    }
  }

  // Durante um passe de sombra de quem se mexe: esconde os filhos do topo sem nenhum objeto que projete ali.
  // Devolve a função que desfaz.
  esconderSemSombraDinamica() {
    const ch = this.cena.children
    if (this.sujo || this.nFilhos !== ch.length) {
      this.semSombra = []
    this.comSombra = [] // o complemento, na ordem da cena (E3: vira a lista de filhos durante o passe)
      for (let i = 0; i < ch.length; i++) if (!this.dados(ch[i]).sombraDinamica) this.semSombra.push(ch[i])
      this.sujo = false
      this.nFilhos = ch.length
    }
    const lista = this.semSombra, esc = []
    for (let i = 0; i < lista.length; i++) { const f = lista[i]; if (f.visible && f.parent === this.cena) { f.visible = false; esc.push(f) } }
    return () => { for (let i = 0; i < esc.length; i++) esc[i].visible = true }
  }

  refazerListas() {
    const ch = this.cena.children
    this.semSombra = []; this.comSombra = []
    for (let i = 0; i < ch.length; i++) (this.dados(ch[i]).sombraDinamica ? this.comSombra : this.semSombra).push(ch[i])
    this.sujo = false
    this.nFilhos = ch.length
  }

  // Esfera (no mundo) que cobre os parados registrados de um filho congelado, guardada até ele mudar de nós; null = não
  // tem parado. Só vale para árvore toda congelada (as matrizes não mudam).
  esferaParados(f, d) {
    if (d.esfera !== undefined && d.esferaNos === d.nos) return d.esfera
    let esf = null
    f.traverse((o) => {
      if (!(o.layers.mask & MASCARA_ESTATICO) || !(o.isMesh || o.isPoints || o.isLine)) return
      const g = o.geometry
      let s
      if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); s = _esf.copy(o.boundingSphere) }
      else { if (!g.boundingSphere) g.computeBoundingSphere(); s = _esf.copy(g.boundingSphere) }
      s.applyMatrix4(o.matrixWorld)
      if (!esf) esf = s.clone()
      else esf.union(s)
    })
    d.esfera = esf
    d.esferaNos = d.nos
    return esf
  }

  // Parados só da janela (02/12/2026): durante o passe que refaz os parados da sombra de perto, a lista de filhos da
  // cena fica só com quem pode pôr parado no volume da sombra: os congelados com parado dentro do frustum, mais luzes,
  // câmeras e todo filho não congelado (na dúvida, fica). Devolve a função que desfaz.
  soParadosNaJanela(fr) {
    const c = this.cena, inteira = c.children
    const curta = []
    for (let i = 0; i < inteira.length; i++) {
      const f = inteira[i]
      const d = this.dados(f)
      if (!d.congelado || f.isLight || f.isCamera) { curta.push(f); continue }
      if (!f.visible) continue
      const esf = this.esferaParados(f, d)
      if (esf && fr.intersectsSphere(esf)) curta.push(f)
    }
    return this.trocarFilhos(curta)
  }

  // troca a lista de filhos da cena pela curta e devolve quem desfaz (quem entrou ou saiu da cena no meio é repassado)
  trocarFilhos(curta) {
    const c = this.cena, inteira = c.children
    const copia = curta.slice()
    c.children = curta
    return () => {
      c.children = inteira
      let mudou = curta.length !== copia.length
      if (!mudou) for (let i = 0; i < copia.length; i++) if (curta[i] !== copia[i]) { mudou = true; break }
      if (!mudou) return
      for (const o of curta) if (o.parent === c && !inteira.includes(o)) inteira.push(o)
      for (let i = inteira.length - 1; i >= 0; i--) if (inteira[i].parent !== c) inteira.splice(i, 1)
      this.sujo = true
    }
  }

  // E3 (01/12/2026): o mesmo efeito, sem tocar em 7,6 mil "visible" duas vezes por sombra (0,2 ms no perfil) e sem o
  // three passar por eles no percurso (0,4 ms por sombra): durante o passe, a lista de filhos da cena é a curta.
  // Quem entra ou sai da cena durante o passe (não acontece hoje) é repassado à lista inteira na volta.
  soComSombraDinamica() {
    const c = this.cena, inteira = c.children
    if (this.sujo || this.nFilhos !== inteira.length) this.refazerListas()
    const curta = this.comSombra.slice()
    const n = curta.length
    c.children = curta
    return () => {
      c.children = inteira
      let mudou = curta.length !== n
      if (!mudou) for (let i = 0; i < n; i++) if (curta[i] !== this.comSombra[i]) { mudou = true; break }
      if (!mudou) return
      for (const o of curta) if (o.parent === c && !inteira.includes(o)) inteira.push(o)
      for (let i = inteira.length - 1; i >= 0; i--) if (inteira[i].parent !== c) inteira.splice(i, 1)
      this.sujo = true
    }
  }
}
