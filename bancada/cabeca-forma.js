// A cabeça do neto escrita em código. Uma superfície contínua (como um torno), anel por anel do alto do crânio até
// baixo do queixo. 02/12/2026: refeita pelas folhas novas (bancada/ref/folha-cabeca-5vistas.jpg para as alturas e o
// perfil do rosto, folha-cranio-cabelo.jpg para a forma do crânio sem cabelo, folha-detalhes-rosto.jpg para o desenho
// fino de nariz, lábios, orelha e olho). A folha antiga (folha-cabeca.png) continua valendo para cor e acabamento.
// 02/12, 2ª rodada (o Joabe: "os ossos do crânio estão incorretos, principalmente na cavidade dos olhos"; de cima o
// rosto saía em V): crânio mais largo pela careca (LARGURA), frente mais cheia (CHATO 2,5 a 3, o rosto em U visto de
// cima), queixo e lábios mais largos (LARGO_BOSSA), órbita rasa com um globo de verdade e a pálpebra por cima (GLOBO),
// arco da sobrancelha suave, têmpora côncava e zigoma de lado (LADOS).
//
// Unidade das tabelas: pixels da folha de 5 vistas. py = linha (para baixo), fx = coluna na vista de frente relativa
// ao centro do rosto, sx = coluna na vista de perfil (o rosto olha para +sx). A careca da outra folha foi casada com
// esta pelos olhos, narinas e boca (escala 1,027, desvio < 2 px no perfil do rosto).
// Conversão: x = fx·S, y = (PY0 - py)·S (y = 0 no queixo), z = (sx - SX0)·S.
// Medidas (5 vistas): alto do cabelo 77, alto do crânio 151 (careca), linha do cabelo 195..205, sobrancelha 270,
// olhos 301, ponta do nariz 346, base do nariz 367, boca 397, queixo 457. As linhas-guia impressas na folha batem até
// os olhos; abaixo deles estão uns 30 px mais baixas que o desenho (base do nariz 385, boca 436, queixo 487): vale o desenho.
export const S = 0.26 / (457 - 77) // m por pixel: do alto do cabelo ao queixo são 0,26 m (folha do corpo)
export const FX0 = 337.5, PY0 = 457, SX0 = 1064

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
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * (p2[0] - p1[0])
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * (p2[0] - p1[0])
    const t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2
  }
}

export const TOPO = 151, BASE = 478 // polos: alto do crânio careca e embaixo do queixo (dentro do pescoço)

// perfil do rosto: o ponto mais à frente da pele, linha por linha (perfil da folha de 5 vistas; o crânio, da careca)
export const PERFIL = curva([
  [151, 1088], [156, 1116], [162, 1136], [170, 1155], [180, 1170], [190, 1182], [200, 1190], [210, 1197], [222, 1202],
  [235, 1206], [250, 1210], [265, 1212], [278, 1212], [289, 1208], [298, 1205], [306, 1205], [316, 1210], [325, 1217],
  [333, 1227], [340, 1234], [346, 1237], [352, 1236], [358, 1232], [363, 1226], [368, 1223], [374, 1226], [380, 1231],
  [385, 1232], [391, 1229], [397, 1223], [403, 1227], [408, 1228], [413, 1225], [419, 1217], [425, 1213], [436, 1213],
  [444, 1211], [450, 1207], [455, 1199], [459, 1180], [463, 1150], [468, 1128], [473, 1112], [478, 1088],
])
// o plano do rosto: o perfil sem nariz, boca e queixo (o canto da boca e a dobra da asa do nariz ficam em 1200)
export const PLANO = curva([
  [151, 1088], [156, 1116], [162, 1136], [170, 1155], [180, 1170], [190, 1182], [200, 1190], [210, 1197], [222, 1202],
  [235, 1205], [250, 1207], [265, 1207], [280, 1203], [295, 1199], [310, 1197], [330, 1198], [350, 1199], [370, 1200],
  [390, 1200], [405, 1199], [420, 1197], [435, 1195], [445, 1190], [452, 1183], [458, 1168], [463, 1148], [468, 1128],
  [473, 1112], [478, 1088],
])
// meia largura do crânio e do rosto, sem as orelhas (crânio pela careca; da têmpora para baixo pelo contorno da frente)
export const LARGURA = curva([
  [151, 0], [154, 28], [160, 47], [170, 66], [180, 80], [190, 89], [205, 99], [220, 105], [235, 110], [250, 113],
  [265, 114], [280, 113.5], [295, 110], [310, 104], [325, 98.5], [340, 95], [360, 92], [375, 90], [390, 87], [400, 84], [410, 79],
  [420, 73], [430, 66], [440, 57], [446, 50], [451, 43], [455, 35], [460, 30], [468, 25], [474, 16], [478, 0],
])
// onde fica a maior largura em profundidade (o meio do anel) e a nuca (perfil da careca)
export const MEIO = curva([[151, 1088], [180, 1070], [220, 1062], [330, 1062], [400, 1072], [440, 1085], [478, 1088]])
export const NUCA = curva([
  [151, 1088], [155, 1060], [160, 1033], [170, 1011], [180, 997], [190, 986], [200, 977], [210, 970], [220, 965],
  [235, 959], [250, 954], [265, 950], [280, 949], [295, 948], [310, 950], [325, 955], [340, 961], [355, 969],
  [370, 982], [385, 997], [400, 1009], [415, 1013], [440, 1014], [455, 1018], [465, 1035], [473, 1060], [478, 1088],
])
// quão chato é o rosto (expoente da superelipse da frente): 2 = redondo, maior = mais chato
export const CHATO = curva([[151, 2], [200, 2.3], [250, 2.55], [290, 2.7], [330, 2.75], [370, 2.75], [400, 2.8], [420, 3.0], [440, 2.9], [455, 2.5], [478, 2]])
// largura lateral de cada saliência do perfil (meia largura, px): sobrancelha larga, nariz estreito, boca, queixo
export const LARGO_BOSSA = curva([
  [255, 90], [275, 88], [292, 35], [303, 15], [320, 16], [334, 20], [346, 22], [358, 20], [367, 28], [378, 34],
  [386, 40], [397, 46], [407, 48], [418, 50], [427, 56], [440, 60], [452, 58], [478, 40],
])

// cavidades e volumes do rosto (na vista de frente: fx relativo ao centro, py; a = profundidade em px, + para fora)
export const MARCAS = [
  { fx: 56, py: 302, rx: 32, ry: 22, a: -8 }, // a órbita: rasa e larga (o globo, em GLOBO, assenta nela)
  { fx: -56, py: 302, rx: 32, ry: 22, a: -8 },
  { fx: 48, py: 274, rx: 46, ry: 11, a: 2.5 }, // o arco da sobrancelha: volume suave e contínuo por cima da órbita
  { fx: -48, py: 274, rx: 46, ry: 11, a: 2.5 },
  { fx: 70, py: 334, rx: 24, ry: 17, a: 5 }, // maçã do rosto
  { fx: -70, py: 334, rx: 24, ry: 17, a: 5 },
  { fx: 66, py: 375, rx: 34, ry: 36, a: 6 }, // a bochecha (menino magro: menos cheia que antes)
  { fx: -66, py: 375, rx: 34, ry: 36, a: 6 },
  { fx: 56, py: 425, rx: 30, ry: 20, a: 4 }, // a mandíbula redonda
  { fx: -56, py: 425, rx: 30, ry: 20, a: 4 },
  { fx: 21, py: 354, rx: 9, ry: 8, a: 15 }, // asas do nariz, cheias (folha de detalhes: base 1,2 da altura)
  { fx: -21, py: 354, rx: 9, ry: 8, a: 15 },
  { fx: 0, py: 344, rx: 12, ry: 9, a: 4 }, // a bola da ponta do nariz
  { fx: 13, py: 362, rx: 6, ry: 3.5, a: -7 }, // narinas por baixo
  { fx: -13, py: 362, rx: 6, ry: 3.5, a: -7 },
  { fx: 0, py: 364, rx: 4, ry: 3, a: 3 }, // a columela entre as narinas
  { fx: 0, py: 438, rx: 34, ry: 18, a: 3 }, // o queixo arredondado
  { fx: 38, py: 397, rx: 8, ry: 8, a: -4 }, // cantos da boca
  { fx: -38, py: 397, rx: 8, ry: 8, a: -4 },
  { fx: 0, py: 375, rx: 5, ry: 6, a: -2 }, // o filtro (sulco acima do lábio)
]

// volumes de lado (deslocam a pele para fora ou para dentro na normal da seção, não para a frente): a têmpora
// levemente côncava atrás do canto de fora do olho e o arco do zigoma marcando a lateral. th = ângulo do anel
// (0 = frente, pi/2 = lado); na frente e no lado puro (silhueta de frente) não mexem.
export const LADOS = [
  { th: 1.0, dth: 0.3, py: 292, ry: 20, a: -3.5 }, // têmpora
  { th: 0.92, dth: 0.32, py: 330, ry: 11, a: 3 }, // arco do zigoma
]

// o globo do olho: elipsoide (2,4 cm de altura e de fundo na escala da cabeça; mais largo, porque o olho do neto
// é grande) assentado na órbita; a pálpebra de cima é uma casca que acompanha o globo e termina na borda do olho.
// A abertura é a mesma que o shader pinta (ROSTO.olho, mais abaixo): o olho pintado fica em cima do globo.
export const GLOBO = { fx: 55, py: 301, rx: 23, ry: 17.5, rz: 17.5, frente: 1188 }
// orelha (folha de 5 vistas: perfil de 307 a 400 de altura, de 1015 a 1082 de fundo; de frente sai até fx 144).
// A folha de detalhes dá 4,6 cm de altura e 1,5 cm de espessura; na escala da cabeça a orelha mede 6,3 cm de altura:
// as réguas da folha de detalhes não batem com a cabeça (olho 2,6 x 3,6 cm, boca 3,8 x 5,0 cm). Valem as proporções.
export const ORELHA = { py: 354, sz: 1044, raiz: 1082, a: 47, b: 38, abre: 0.45 }
// o desenho do rosto (para a tinta no shader), em px da folha: fx relativo ao centro, py
export const ROSTO = {
  olho: { fx: 55, py: 301, meia: 26, cima: 12.5, baixo: 12, iris: 13 },
  sobrancelha: { de: 25, ate: 94, py: 271 },
  narina: { fx: 13.5, py: 357 },
  boca: { meia: 37, py: 396.5, cima: 384, baixo: 410 },
}

// pescoço (folha de 5 vistas: frente 1124, trás 1014, meia largura 58): tronco de cone elíptico entrando na cabeça
export const PESCOCO_NETO = { topo: 420, comp: 150, larg: 58, alarga: 505, abre: 0.55, frente: 1124, tras: 1014, desce: 470, recua: 0.25, recuaTras: 0.7 }
// cores do shader (sRGB direto na tela): pele iluminada, sombra, lábio, íris, sobrancelha
export const CORES_NETO = {
  pele: [0.63, 0.35, 0.2], sombra: [0.4, 0.19, 0.11], labioCima: [0.4, 0.18, 0.11], labioBaixo: [0.6, 0.29, 0.19],
  iris: [0.4, 0.22, 0.11], irisEscura: [0.16, 0.08, 0.045], sobrancelha: [0.11, 0.055, 0.035],
}

// ------------------------------------------------------------------ o motor (02/12/2026: uma função de várias formas)
// criarForma(T) monta a superfície a partir das tabelas de uma forma. T traz a conversão (S em m por unidade de
// tabela, PY0 e SX0) e `px`: o tamanho de 1 px da folha do neto na unidade da tabela (1 no neto; 0,684 numa forma em
// mm), usado nas poucas constantes de tamanho do motor (espessura da pálpebra, da orelha...). py cresce para baixo.
const g2 = (dx, dy) => Math.exp(-(dx * dx + dy * dy))
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25 }
const passo = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export function criarForma(T) {
  const { S, PY0, SX0, TOPO, BASE, PERFIL, PLANO, LARGURA, MEIO, NUCA, CHATO, LARGO_BOSSA, MARCAS, LADOS, GLOBO, ORELHA } = T
  const px = T.px ?? 1
  const OL = T.ROSTO.olho
  const MARCAS_EXTRA = T.MARCAS_LADO ?? [] // saliências na normal da seção, por (ângulo, py): a forma do Tripo usa
  // a abertura do olho (e.x > 0 para fora, e.y > 0 para baixo), igual à do shader
  function aberturaOlho(ex) {
    const qx = Math.max(-1, Math.min(1, ex / OL.meia))
    const topo = -OL.cima * (1 - qx * qx) * (1 - 0.14 * qx) + (-1 + 1.5 * qx) * px
    const base = OL.baixo * Math.pow(Math.max(0, 1 - qx * qx), 0.85) * (1 + 0.08 * qx) + (-1 + 1.5 * qx) * px
    return { topo, base }
  }
  function olho(fx, py, sx) {
    const ex = Math.abs(fx) - GLOBO.fx, ey = py - GLOBO.py
    const q = (ex / GLOBO.rx) ** 2 + (ey / GLOBO.ry) ** 2
    if (q >= 1.6) return sx
    // a frente do globo, um pouco inclinada para fora (o canto de fora fica bem atrás do de dentro)
    const g = GLOBO.frente - GLOBO.rz + GLOBO.rz * Math.sqrt(Math.max(0, 1 - Math.min(1, q))) - 0.12 * ex
    const { topo, base } = aberturaOlho(ex)
    const dentro = Math.abs(ex) < OL.meia && ey > topo && ey < base
    if (dentro) return q < 1 ? smax(sx, g, 2 * px) : sx
    // a pálpebra: casca de ~2 px por cima do globo, grossa na borda e sumindo na dobra (7 px acima) ou embaixo
    const acima = topo - ey, abaixo = ey - base
    let t = 0
    if (Math.abs(ex) < OL.meia + 2 * px) {
      if (acima > 0) t = 2.2 * px * (1 - passo(5 * px, 11 * px, acima))
      else if (abaixo > 0) t = 1.1 * px * (1 - passo(2 * px, 6 * px, abaixo))
    }
    const lid = g + t
    return q < 1 ? smax(sx, lid, 3 * px) : sx
  }
  // ponto da superfície: u em [0, 1) dá a volta (0 = frente), v em [0, 1] vai do topo à base
  function pontoCabeca(u, v) {
    const py = TOPO + v * (BASE - TOPO)
    const th = u * Math.PI * 2
    const s = Math.sin(th), c = Math.cos(th)
    const W = LARGURA(py), M = MEIO(py)
    const frente = c >= 0
    const n = frente ? CHATO(py) : (T.CHATO_NUCA ? T.CHATO_NUCA(py) : 2)
    const ex = 2 / n
    let fx = W * Math.sign(s) * Math.pow(Math.abs(s), ex)
    const prof = frente ? PLANO(py) - M : M - NUCA(py)
    let sx = M + (frente ? 1 : -1) * prof * Math.pow(Math.abs(c), frente || T.CHATO_NUCA ? ex : 1)
    if (frente) {
      // as saliências do perfil (nariz, lábios, queixo, sobrancelha) caem para os lados
      const bossa = PERFIL(py) - PLANO(py)
      const L = LARGO_BOSSA(py)
      const q = Math.min(1, Math.abs(fx) / L)
      sx += bossa * (q < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * q) : 0)
      for (const m of MARCAS) sx += m.a * g2((fx - m.fx) / m.rx, (py - m.py) / m.ry) * Math.pow(c, 0.5)
    }
    // têmpora e zigoma (e, nas formas destiladas, as saliências de lado e de trás): na normal da seção
    const ang = Math.abs(Math.atan2(s, c))
    let lado = 0
    if (frente) for (const m of LADOS) lado += m.a * g2((ang - m.th) / m.dth, (py - m.py) / m.ry)
    for (const m of MARCAS_EXTRA) lado += m.a * g2((ang - m.th) / m.dth, (py - m.py) / m.ry)
    if (Math.abs(lado) > 1e-3 && prof > px) {
      const nn = frente ? n : 2
      const nx = Math.pow(Math.abs(fx) / W, nn - 1) / W, nz = Math.pow(Math.max(0, (frente ? sx - M : M - sx) / prof), nn - 1) / prof
      const l = Math.hypot(nx, nz) || 1
      fx += Math.sign(s) * lado * nx / l; sx += (frente ? 1 : -1) * lado * nz / l
    }
    if (frente) sx = olho(fx, py, sx)
    return [fx * S, (PY0 - py) * S, (sx - SX0) * S]
  }
  function pontoOrelha(u, v) {
    // u: volta pela borda (0 = em cima, 0,25 = para trás), v: do miolo (0) à borda (1)
    const th = u * Math.PI * 2
    const { a, b } = ORELHA
    const r = v
    // contorno em C: larga em cima, afinando no lóbulo; o lóbulo um pouco para a frente
    const larg = b * (1 + 0.16 * Math.cos(th)) * (Math.cos(th) < -0.6 ? 0.85 : 1)
    const py = ORELHA.py - a * r * Math.cos(th)
    const sz = ORELHA.sz - larg * r * Math.sin(th) + 6 * px * r * Math.max(0, -Math.cos(th)) ** 2
    // espessura: a hélice enrola na borda (menos no lóbulo), a anti-hélice faz um C por dentro, a concha afunda
    const lobulo = Math.max(0, -Math.cos(th))
    const rolo = Math.exp(-Math.pow((r - 0.88) / 0.1, 2)) * 9.5 * px * (1 - 0.7 * lobulo * lobulo)
    const anti = Math.exp(-Math.pow((r - 0.6) / 0.09, 2)) * 3.5 * px * Math.max(0, 0.3 + Math.cos(th) * 0.7 + Math.sin(th) * 0.4)
    const concha = -12 * px * Math.max(0, 1 - Math.pow(r / 0.5, 2)) * (1 - 0.6 * Math.max(0, Math.cos(th)))
    const fora = 10 * px + rolo + anti + concha + 3 * px * lobulo * r
    return { py, sz, fora }
  }
  return { ...T, px, aberturaOlho, pontoCabeca, pontoOrelha, PESCOCO: T.PESCOCO ?? PESCOCO_NETO, CORES: T.CORES ?? CORES_NETO, QUEIXO: T.QUEIXO ?? PY0 }
}

// a forma do neto (folhas de 02/12) e os nomes de antes (cabeca-malha.js, cabelo-gerar.mjs e corpo.js usam)
export const NETO = criarForma({ S, PY0, SX0, px: 1, TOPO, BASE, PERFIL, PLANO, LARGURA, MEIO, NUCA, CHATO, LARGO_BOSSA, MARCAS, LADOS, GLOBO, ORELHA, ROSTO })
export const pontoCabeca = NETO.pontoCabeca, pontoOrelha = NETO.pontoOrelha, aberturaOlho = NETO.aberturaOlho
