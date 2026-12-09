// Visual PBR, padrão desde 02/12/2026 (?pbr=0 volta ao pintado; era a chave de teste ?pbr=1, docs/specs/2026-12-02-pbr-chave.md): no WebGPU, o visual pintado (toon "Arcane" e
// filtro de quadrinho) dá lugar a um visual realista: luz física do three, texturas realistas CC0 no lugar das
// pintadas (public/texturas-pbr/, FONTES.md), tone mapping e luz de ambiente feita do céu. Vale só nesta abertura:
// não muda o painel salvo nem o padrão. No WebGL a chave é ignorada.
// Este arquivo não usa TSL (o teste e o WebGL importam sem o three/webgpu); o material fica em pbr-tsl.js.

import * as THREE from 'three'
import { geracaoTexturas } from '../globais.js'

// Desde 02/12/2026 o PBR é o padrão (decisão do Joabe); ?pbr=0 (ou nao) abre o pintado, para comparar
export function lerChavePbr(busca = globalThis.location?.search || '') {
  const p = new URLSearchParams(busca || '')
  if (!p.has('pbr')) return true
  const v = p.get('pbr')
  return !(v === '0' || v === 'nao' || v === 'não')
}

let ligado = null
// a chave lida uma vez (main.js e renderizador.js perguntam a mesma coisa); ligarPbr só para teste
export function pbrLigado() {
  if (ligado === null) ligado = lerChavePbr()
  return ligado
}
export function ligarPbr(v) { ligado = !!v }

// As 9 texturas pintadas e a realista de cada uma. media: a cor média linear da cor.jpg (tirada ao preparar as
// texturas, 64 x 64 em caixa): a cor da textura é dividida por ela, então o tom médio do material fica o do jogo e a
// textura só põe o detalhe. aspereza: a média da aspereza.jpg (só referência). metros: quanto cobre uma repetição.
export const TEXTURAS_PBR = {
  areia: { media: [0.6064, 0.4878, 0.3007], aspereza: 0.582, metros: 2.0 },
  cal: { media: [0.6933, 0.6688, 0.6449], aspereza: 0.548, metros: 2.0 },
  folha: { media: [0.3113, 0.2295, 0.1011], aspereza: 0.685, metros: 1.0 },
  madeira: { media: [0.4959, 0.3239, 0.1452], aspereza: 0.581, metros: 1.5 },
  palha: { media: [0.1564, 0.1229, 0.0887], aspereza: 0.696, metros: 1.5 },
  pedra: { media: [0.2046, 0.1681, 0.1121], aspereza: 0.619, metros: 1.5 },
  telha: { media: [0.3817, 0.118, 0.0621], aspereza: 0.619, metros: 1.5 },
  tronco: { media: [0.3375, 0.2834, 0.225], aspereza: 0.699, metros: 1.0 },
  vela: { media: [0.5398, 0.4056, 0.3372], aspereza: 0.802, metros: 0.8 },
}

// todas cruas (NoColorSpace): a cor passa para linear no shader (pbr-tsl.js, paraLinear). A geração das texturas sobe
// ao carregar, como na pintada: o observador de parados refaz a ligação de quem já desenhou com a textura vazia
function carregarPadrao(url) {
  let pronta
  const carregada = new Promise((r) => { pronta = r })
  const t = new THREE.TextureLoader().load(url, () => { geracaoTexturas.valor++; pronta() }, undefined, () => pronta())
  t.userData.carregada = carregada
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.NoColorSpace
  t.anisotropy = 8
  return t
}
let carregar = carregarPadrao
export function definirCarregadorPbr(f) { carregar = f || carregarPadrao }

const conjuntos = new Map()
// { nome, cor, aspereza, normal, media, metros } do nome pintado, carregado uma vez; null se o nome não tem realista
export function conjuntoPbr(nome) {
  if (!nome || !TEXTURAS_PBR[nome]) return null
  if (!conjuntos.has(nome)) {
    const base = `${import.meta.env?.BASE_URL ?? '/'}texturas-pbr/${nome}/`
    const t = TEXTURAS_PBR[nome]
    conjuntos.set(nome, {
      nome, media: t.media, metros: t.metros,
      cor: carregar(base + 'cor.jpg', true),
      aspereza: carregar(base + 'aspereza.jpg', false),
      normal: carregar(base + 'normal.jpg', false),
    })
  }
  return conjuntos.get(nome)
}

// Carrega as 9 de uma vez e espera (main.js, antes do primeiro quadro). Na bancada do WebGPU, a textura criada no meio
// do desenho (na troca do material, renderizador.js) e carregada depois ficava preta para sempre; criada e carregada
// antes do primeiro desenho, sai certa
export function precarregarPbr() {
  const espera = []
  for (const nome in TEXTURAS_PBR) {
    const c = conjuntoPbr(nome)
    for (const t of [c.cor, c.aspereza, c.normal]) if (t.userData?.carregada) espera.push(t.userData.carregada)
  }
  return Promise.all(espera)
}

// Os passes do quadro com a chave ligada (aranhaverso-gpu.js, desenharPbr): a cena, o que não é estilo (estabilização
// no tempo e antisserrilhado, que só tiram pisca e serrilhado) e o tom. Sem filtro de quadrinho, pincelada na tela,
// brilho, oclusão pintada nem profundidade de campo.
export function passosPbr(e, b) {
  const p = ['cena']
  if (b.estabLigado) p.push('estabilizar')
  if (e.smaa) p.push('smaa')
  p.push('tom')
  return p
}

// O ACES do three (ACESFilmicToneMapping: exposição / 0,6, ajuste RRT+ODT) num canal cinza, em JS: as matrizes de
// entrada e saída têm linhas que somam 1, então no cinza elas não mudam nada. tomAcesInverso(y, e) dá a cor linear
// que sai como y depois do tom (o céu do PBR, ceu-pintado.js, sai na tela com a cor da paleta)
export function tomAces(x, exposicao = 1) {
  const v = (x * exposicao) / 0.6
  const a = v * (v + 0.0245786) - 0.000090537
  const b = v * (0.983729 * v + 0.432951) + 0.238081
  return Math.min(1, Math.max(0, a / b))
}
// o inverso do ajuste: (1 - 0,983729 y) v² + (0,0245786 - 0,432951 y) v - (0,000090537 + 0,238081 y) = 0, a raiz
// positiva; y até 0,98 (o ajuste não chega a 1)
export function tomAcesInverso(y, exposicao = 1) {
  const t = Math.min(Math.max(y, 0), 0.98)
  const A = 1 - 0.983729 * t, B = 0.0245786 - 0.432951 * t, C = -(0.000090537 + 0.238081 * t)
  const v = (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A)
  return (v * 0.6) / exposicao
}
// O ACES do three com cor (ToneMappingFunctions.js, acesFilmicToneMapping): exposição / 0,6, matriz de entrada, o
// ajuste canal a canal, matriz de saída e o corte em 0..1. As matrizes misturam os canais: no cinza se anulam, na cor
// não (o rosa das 18h18 saía salmão claro com o inverso só da curva, revisão da etapa 2). Matrizes por linha, como o
// mat3 de 9 números do TSL (Matrix3.set)
export const ACES_ENTRADA = [0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777]
export const ACES_SAIDA = [1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602]
const inversaPorLinha = (m) => {
  const e = new THREE.Matrix3().set(...m).invert().elements // elements é por coluna
  return [e[0], e[3], e[6], e[1], e[4], e[7], e[2], e[5], e[8]]
}
export const ACES_ENTRADA_INV = inversaPorLinha(ACES_ENTRADA)
export const ACES_SAIDA_INV = inversaPorLinha(ACES_SAIDA)
const vezes = (m, c) => [0, 1, 2].map((i) => m[i * 3] * c[0] + m[i * 3 + 1] * c[1] + m[i * 3 + 2] * c[2])
const ajuste = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
// a raiz positiva do ajuste (tomAcesInverso sem a exposição)
const ajusteInverso = (y) => tomAcesInverso(y, 0.6)

// [r, g, b] linear -> [r, g, b] na tela (antes da passagem para sRGB), em JS
export function tomAcesCor(c, exposicao = 1) {
  const v = vezes(ACES_ENTRADA, c.map((x) => (x * exposicao) / 0.6)).map(ajuste)
  return vezes(ACES_SAIDA, v).map((x) => Math.min(1, Math.max(0, x)))
}
// o inverso exato: a cor linear que sai como c depois do ACES do three (inversa da saída, inverso do ajuste canal a
// canal, inversa da entrada, exposição). O que o ACES não alcança (canal acima de 0,98 depois da inversa da saída) e
// o negativo (fora da gama) ficam no limite
export function tomAcesInversoCor(c, exposicao = 1) {
  const v = vezes(ACES_SAIDA_INV, c).map(ajusteInverso)
  return vezes(ACES_ENTRADA_INV, v).map((x) => Math.max(0, (x * 0.6) / exposicao))
}
// A cor da névoa no PBR (ceu.js) com o céu pelo inverso: a névoa do three entra antes do tom e o céu sai com a cor da
// paleta, então a névoa crua ficava muito mais escura que o céu logo acima dela (degrau no horizonte, revisão da etapa
// 2). Aqui a névoa sai na tela com a mesma distância do céu do horizonte que tinha quando os dois passavam pelo mesmo
// ACES (etapa 1): na tela, o horizonte da paleta mais (névoa - horizonte) depois do tom. Devolve a cor linear de entrada
export function nevoaPbr(nevoa, horizonte, exposicao = 1) {
  const a = tomAcesCor(nevoa, exposicao), b = tomAcesCor(horizonte, exposicao)
  const tela = horizonte.map((h, i) => Math.min(0.98, Math.max(0, h + a[i] - b[i])))
  return tomAcesInversoCor(tela, exposicao)
}

// a mesma conta do inverso em TSL (o céu do PBR); e o número que ela lê (sincronizarPbr, pbr-tsl.js)
export const uPbrTom = { exposicao: { value: 0.8 }, ceuInverso: { value: 1 } }
export function tslTomAcesInverso(W, cor, exposicao) {
  // W.vec3(cor): a cor do céu vem de uniform de THREE.Color (tipo 'color' no TSL); com ela o clamp e o max saíam com
  // número solto no WGSL e o shader do céu não montava (céu preto no Chrome, 09/12)
  const v = W.mat3(...ACES_SAIDA_INV).mul(W.vec3(cor))
  const t = W.clamp(v, 0.0, 0.98)
  const A = W.float(1.0).sub(t.mul(0.983729)), B = W.float(0.0245786).sub(t.mul(0.432951)), C = t.mul(0.238081).add(0.000090537).negate()
  const u = B.negate().add(W.sqrt(B.mul(B).sub(A.mul(C).mul(4.0)))).div(A.mul(2.0))
  return W.max(W.mat3(...ACES_ENTRADA_INV).mul(u), 0.0).mul(0.6).div(exposicao)
}
