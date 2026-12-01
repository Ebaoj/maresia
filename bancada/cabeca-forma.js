// A cabeça do neto escrita em código (01/12/2026). Sem bolas fundidas: uma superfície contínua (como um torno),
// anel por anel do alto do crânio até baixo do queixo, com o perfil do rosto (testa, nariz, lábios, queixo)
// lido na folha de modelo da cabeça (bancada/ref/folha-cabeca.png, vistas de frente e de perfil).
//
// Unidade das tabelas: pixels da folha. py = linha (para baixo), fx = coluna na vista de frente, sx = coluna no perfil
// (o rosto olha para +sx). Conversão: x = (fx - FX0)·S, y = (PY0 - py)·S (y = 0 no queixo), z = (sx - SX0)·S.
export const S = 0.00054 // m por pixel: do alto do cabelo ao queixo são 0,26 m na folha do corpo
export const FX0 = 258, PY0 = 512, SX0 = 250

// tabela [py, valor] -> função suave (Catmull-Rom com as pontas presas)
export function curva(pontos) {
  const n = pontos.length
  return (py) => {
    if (py <= pontos[0][0]) return pontos[0][1]
    if (py >= pontos[n - 1][0]) return pontos[n - 1][1]
    let i = 0
    while (pontos[i + 1][0] < py) i++
    const p0 = pontos[Math.max(0, i - 1)], p1 = pontos[i], p2 = pontos[i + 1], p3 = pontos[Math.min(n - 1, i + 2)]
    const t = (py - p1[0]) / (p2[0] - p1[0])
    // tangentes pelos vizinhos, em unidade de valor por t
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * (p2[0] - p1[0])
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * (p2[0] - p1[0])
    const t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2
  }
}

export const TOPO = 95, BASE = 530 // polos do crânio (sob o cabelo) e de baixo do queixo

// perfil do rosto: o ponto mais à frente da pele, linha por linha (vista de perfil)
export const PERFIL = curva([
  [95, 236], [110, 282], [130, 325], [160, 368], [190, 396], [220, 414], [245, 426], [262, 431], [280, 426],
  [298, 420], [318, 428], [340, 444], [358, 460], [368, 465], [378, 459], [386, 446], [392, 442], [400, 449],
  [410, 455], [418, 451], [425, 444], [432, 450], [440, 452], [452, 442], [465, 431], [478, 438], [490, 440],
  [500, 434], [509, 418], [518, 392], [525, 368], [530, 345],
])
// o plano do rosto: o perfil sem nariz, boca e queixo (o que fica nas bochechas)
export const PLANO = curva([
  [95, 236], [110, 282], [130, 325], [160, 368], [190, 396], [220, 414], [245, 424], [262, 424], [280, 418],
  [300, 412], [330, 414], [360, 418], [390, 420], [420, 420], [450, 416], [470, 410], [490, 400], [505, 385], [518, 368], [530, 345],
])
// meia largura do crânio e do rosto (vista de frente, sem as orelhas)
export const LARGURA = curva([
  [95, 0], [100, 40], [112, 78], [130, 104], [160, 122], [200, 131], [250, 133], [300, 131], [350, 126],
  [400, 118], [440, 105], [470, 86], [492, 66], [506, 52], [518, 38], [526, 22], [530, 0],
])
// onde fica a maior largura em profundidade (o meio do anel) e a nuca (vista de perfil, crânio sob o cabelo)
export const MEIO = curva([[95, 236], [200, 250], [400, 255], [470, 290], [530, 345]])
export const NUCA = curva([
  [95, 236], [105, 175], [125, 125], [160, 88], [200, 72], [250, 66], [300, 70], [350, 84], [400, 112], [440, 160],
  [470, 215], [495, 280], [515, 325], [530, 345],
])
// quão chato é o rosto (expoente da superelipse da frente): 2 = redondo, maior = mais chato
export const CHATO = curva([[95, 2], [180, 2.0], [260, 1.85], [330, 1.85], [400, 2.1], [460, 2.2], [530, 2]])
// largura lateral de cada saliência do perfil (meia largura, px): sobrancelha larga, nariz estreito, boca, queixo
export const LARGO_BOSSA = curva([
  [240, 110], [262, 110], [285, 40], [300, 20], [330, 24], [350, 30], [368, 38], [384, 46], [395, 48], [412, 50],
  [430, 48], [445, 46], [465, 40], [485, 46], [500, 50], [530, 40],
])

// cavidades e volumes do rosto (na vista de frente: fx relativo ao centro, py; a = profundidade em px, + para fora)
export const MARCAS = [
  { fx: 70, py: 305, rx: 34, ry: 22, a: -11 }, // cavidade do olho
  { fx: -70, py: 305, rx: 34, ry: 22, a: -11 },
  { fx: 70, py: 300, rx: 22, ry: 14, a: 6 }, // o globo do olho por baixo da pálpebra
  { fx: -70, py: 300, rx: 22, ry: 14, a: 6 },
  { fx: 88, py: 348, rx: 30, ry: 22, a: 7 }, // maçã do rosto
  { fx: -88, py: 348, rx: 30, ry: 22, a: 7 },
  { fx: 82, py: 398, rx: 46, ry: 48, a: 16 }, // a bochecha cheia de criança, entre a boca e a orelha
  { fx: -82, py: 398, rx: 46, ry: 48, a: 16 },
  { fx: 70, py: 462, rx: 40, ry: 26, a: 6 }, // a mandíbula redonda
  { fx: -70, py: 462, rx: 40, ry: 26, a: 6 },
  { fx: 30, py: 384, rx: 15, ry: 11, a: 13 }, // asas do nariz, cheias
  { fx: -30, py: 384, rx: 15, ry: 11, a: 13 },
  { fx: 0, py: 366, rx: 20, ry: 14, a: 5 }, // a bola da ponta do nariz
  { fx: 0, py: 395, rx: 10, ry: 5, a: -6 }, // embaixo da ponta (a columela entra)
  { fx: 0, py: 470, rx: 60, ry: 30, a: 3 }, // o queixo arredondado
  { fx: 60, py: 428, rx: 12, ry: 12, a: -4 }, // cantos da boca
  { fx: -60, py: 428, rx: 12, ry: 12, a: -4 },
]

const g2 = (dx, dy) => Math.exp(-(dx * dx + dy * dy))

// ponto da superfície: u em [0, 1) dá a volta (0 = frente), v em [0, 1] vai do topo à base
export function pontoCabeca(u, v) {
  const py = TOPO + v * (BASE - TOPO)
  const th = u * Math.PI * 2
  const s = Math.sin(th), c = Math.cos(th)
  const W = LARGURA(py), M = MEIO(py)
  const frente = c >= 0
  const n = frente ? CHATO(py) : 2
  const ex = 2 / n
  const fx = W * Math.sign(s) * Math.pow(Math.abs(s), ex)
  const prof = frente ? PLANO(py) - M : M - NUCA(py)
  let sx = M + (frente ? 1 : -1) * prof * Math.pow(Math.abs(c), frente ? ex : 1)
  if (frente) {
    // as saliências do perfil (nariz, lábios, queixo, sobrancelha) caem para os lados
    const bossa = PERFIL(py) - PLANO(py)
    const L = LARGO_BOSSA(py)
    const q = Math.min(1, Math.abs(fx) / L)
    sx += bossa * (q < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * q) : 0)
    for (const m of MARCAS) sx += m.a * g2((fx - m.fx) / m.rx, (py - m.py) / m.ry) * Math.pow(c, 0.5)
  }
  return [fx * S, (PY0 - py) * S, (sx - SX0) * S]
}

// orelha: uma concha oval com a borda grossa (hélice) e o miolo fundo, presa no lado da cabeça e virada para fora
export function pontoOrelha(u, v, lado) {
  // u: volta pela borda (0..1), v: do miolo (0) à borda (1), mais a casca de trás
  const th = u * Math.PI * 2
  const a = 64, b = 42 // meia altura e meia largura em px (folha: 320..430 de altura, 175..255 de fundo)
  const r = v
  let py = 375 - a * r * Math.cos(th)
  let sz = 218 - b * r * Math.sin(th) * (1 + 0.15 * Math.cos(th)) // mais larga em cima
  // espessura: a borda enrola (hélice), o miolo afunda (concha)
  const rolo = Math.exp(-Math.pow((r - 0.88) / 0.12, 2)) * 9
  const concha = -10 * (1 - r * r)
  const fora = 12 + rolo + concha * (r < 0.8 ? 1 : 0.2)
  return { py, sz, fora }
}
