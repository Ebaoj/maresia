// O corpo do neto escrito em código (01/12/2026), pelo mesmo método da cabeça: superfícies contínuas anel por anel,
// com as medidas tiradas da folha do corpo (bancada/ref/folha-corpo.png, 1448×1086) em PIXELS da folha.
//
// Vistas da folha: frente nas colunas 98..500 (fx), perfil nas colunas 581..803 (sx, o rosto olha para +sx), linha py
// para baixo, sola na linha 1057. Conversão: x = (fx - FX0)·K, y = (PY0 - py)·K (y = 0 no chão), z = (sx - SZ0)·K.
// A esquerda do neto é +x (na vista de frente, à direita da imagem). Lado D = direito dele (x < 0), E = esquerdo.
import { curva } from './cabeca-forma.js'
export { curva }

export const K = 0.0012989 // m por pixel: 1,36 m do alto do cabelo à sola
export const FX0 = 300, PY0 = 1057, SZ0 = 695
export const m = (fx, py, sx) => [(fx - FX0) * K, (PY0 - py) * K, (sx - SZ0) * K]

// a cabeça (cabeca-forma.js) casada na folha do corpo pela silhueta (sobreposição 0,89 de frente e de perfil):
// a origem dela (queixo, meio, sx 250 da folha da cabeça) cai na coluna 302 da frente, linha 217,5 e coluna 695 do perfil
export const CABECA = { fx: 300, py: 217.5, sx: 695, inclina: 0 }

// ---------------------------------------------------------------- esqueleto (juntas em px da folha: fx, py, sx)
// o braço desce abrindo um pouco (cotovelo e pulso medidos pelo meio do braço na frente e no perfil)
export const JUNTAS = {
  raiz: [300, 600, 705], coluna: [300, 500, 708], peito: [300, 380, 703], pescoco: [303, 262, 700], cabeca: [302, 212, 706],
  topo: [302, 100, 700],
  ombroD: [222, 318, 702], cotoveloD: [158, 485, 686], pulsoD: [128, 572, 697], maoD: [110, 680, 706],
  ombroE: [384, 318, 702], cotoveloE: [442, 485, 686], pulsoE: [472, 572, 697], maoE: [490, 680, 706],
  quadrilD: [248, 640, 704], joelhoD: [230, 800, 690], tornozeloD: [221, 1008, 675], dedoD: [205, 1045, 790],
  quadrilE: [352, 640, 704], joelhoE: [370, 800, 690], tornozeloE: [372, 1008, 675], dedoE: [388, 1045, 790],
}
// osso: [nome, pai, junta de início, junta do fim (para o peso da pele)]
export const OSSOS = [
  ['raiz', null, 'raiz', 'coluna'], ['coluna', 'raiz', 'coluna', 'peito'], ['peito', 'coluna', 'peito', 'pescoco'],
  ['pescoco', 'peito', 'pescoco', 'cabeca'], ['cabeca', 'pescoco', 'cabeca', 'topo'],
  ['bracoD', 'peito', 'ombroD', 'cotoveloD'], ['antebracoD', 'bracoD', 'cotoveloD', 'pulsoD'], ['maoD', 'antebracoD', 'pulsoD', 'maoD'],
  ['bracoE', 'peito', 'ombroE', 'cotoveloE'], ['antebracoE', 'bracoE', 'cotoveloE', 'pulsoE'], ['maoE', 'antebracoE', 'pulsoE', 'maoE'],
  ['coxaD', 'raiz', 'quadrilD', 'joelhoD'], ['canelaD', 'coxaD', 'joelhoD', 'tornozeloD'], ['peD', 'canelaD', 'tornozeloD', 'dedoD'],
  ['coxaE', 'raiz', 'quadrilE', 'joelhoE'], ['canelaE', 'coxaE', 'joelhoE', 'tornozeloE'], ['peE', 'canelaE', 'tornozeloE', 'dedoE'],
]

// ---------------------------------------------------------------- tronco (pele, quase todo escondido pela camisa)
// seção: superelipse na frente (peito chato), elipse atrás; meia largura W, frente F e costas C no perfil
export const TRONCO = {
  topo: 240, base: 610,
  W: curva([[240, 30], [258, 40], [272, 66], [288, 88], [305, 92], [330, 84], [380, 76], [440, 66], [500, 60], [560, 60], [610, 56]]),
  F: curva([[240, 735], [258, 742], [280, 748], [300, 754], [340, 762], [400, 770], [450, 778], [500, 778], [560, 766], [610, 750]]),
  C: curva([[240, 688], [258, 676], [280, 662], [310, 652], [360, 648], [420, 651], [480, 657], [540, 660], [610, 668]]),
  CHATO: curva([[240, 2], [280, 2.4], [330, 2.8], [420, 2.4], [520, 2.2], [640, 2.2]]),
}
// planos do tronco (frente: fx relativo ao meio, py; a = px para fora): clavículas, peito, omoplatas
export const MARCAS_TRONCO = [
  { fx: 30, py: 272, rx: 26, ry: 5, a: 2.5, frente: 1 }, { fx: -30, py: 272, rx: 26, ry: 5, a: 2.5, frente: 1 },
  { fx: 0, py: 262, rx: 9, ry: 8, a: -3, frente: 1 }, // a covinha entre as clavículas
  { fx: 36, py: 312, rx: 30, ry: 22, a: 3, frente: 1 }, { fx: -36, py: 312, rx: 30, ry: 22, a: 3, frente: 1 },
  { fx: 0, py: 330, rx: 7, ry: 30, a: -2.5, frente: 1 }, // o sulco do esterno
  { fx: 42, py: 330, rx: 30, ry: 40, a: 6, frente: -1 }, { fx: -42, py: 330, rx: 30, ry: 40, a: 6, frente: -1 }, // omoplatas
]

// ---------------------------------------------------------------- pescoço (tubo do tronco até dentro da cabeça)
export const PESCOCO = {
  topo: 175, base: 272,
  X: curva([[175, 302], [272, 303]]),
  Z: curva([[175, 712], [200, 714], [215, 712], [230, 707], [250, 700], [272, 698]]),
  A: curva([[175, 30], [215, 27], [232, 27.5], [250, 31], [272, 40]]), // meia largura de frente (folha: 277..333)
  B: curva([[175, 30], [215, 28], [232, 28], [250, 31], [272, 38]]), // meio fundo de perfil (folha: 683..738)
}

// ---------------------------------------------------------------- braço (pele): meia largura de frente A e meio fundo B
// t = 0 no ombro, 1 no cotovelo, 2 no pulso (pela folha: 41..47 px de largura no braço, 28..30 no pulso)
export const BRACO = {
  A: curva([[-0.15, 21], [0.3, 22.5], [0.75, 23.5], [1.0, 21], [1.3, 17.5], [1.65, 14.5], [1.92, 14], [2.05, 13]]),
  B: curva([[-0.15, 23], [0.3, 23], [0.75, 23], [1.0, 21.5], [1.2, 21], [1.55, 18], [1.9, 16.5], [2.05, 14]]),
}

// ---------------------------------------------------------------- perna (pele): anéis horizontais pela linha py
// meio em fx (lado D; o E é espelho) e em sx, meia largura A (frente) e meio fundo B (perfil)
export const PERNA = {
  topo: 625, base: 1030,
  X: curva([[625, 250], [700, 240], [800, 230], [860, 226.5], [900, 223], [940, 220.5], [1000, 220.5], [1030, 221]]),
  XE: curva([[625, 350], [700, 360], [800, 370], [860, 368], [900, 370], [940, 371.5], [1000, 371.5], [1030, 372]]),
  Z: curva([[625, 704], [700, 700], [800, 691], [861, 679], [901, 677], [941, 677], [973, 678], [1005, 678], [1030, 676]]),
  A: curva([[625, 34], [700, 32], [770, 28], [800, 26], [840, 27], [861, 29], [901, 24], [941, 18.5], [973, 16.5], [997, 22], [1015, 20], [1030, 17]]),
  B: curva([[625, 38], [700, 34], [770, 29], [800, 27], [840, 29], [861, 30], [901, 26], [941, 21], [973, 20], [997, 22], [1015, 20], [1030, 17]]),
}
// a panturrilha pesa atrás e a canela é um plano na frente: deslocamento do meio para trás com a barriga da perna
export const PANTURRILHA = curva([[800, 0], [850, 1], [890, 2], [930, 1], [970, 0]])

// ---------------------------------------------------------------- camisa (casca larga por cima do tronco)
// medidas pela silhueta: frente sem as mangas, perfil com as costas e a barriga da camisa
export const CAMISA = {
  topo: 238, barra: 578,
  W: curva([[238, 32], [248, 42], [260, 58], [270, 84], [282, 100], [296, 101], [320, 96], [360, 90], [400, 86], [440, 82],
    [470, 84], [500, 88], [520, 92], [545, 98], [565, 98], [578, 96]]),
  F: curva([[238, 734], [250, 740], [262, 746], [280, 750], [300, 756], [320, 762], [350, 768], [380, 775], [400, 781],
    [430, 788], [460, 796], [480, 798], [510, 797], [540, 796], [565, 798], [578, 797]]),
  C: curva([[238, 676], [248, 662], [262, 659], [280, 651], [300, 644], [320, 641], [380, 640], [430, 637], [460, 634],
    [490, 637], [510, 640], [530, 632], [550, 626], [570, 621], [578, 620]]),
  CHATO: curva([[238, 2.0], [270, 2.3], [300, 2.9], [380, 3.0], [470, 2.6], [578, 2.5]]),
  // a abertura da gola em V: meia largura da pele que aparece (folha: 262..346 em py 260, ponta do V em py 348)
  V: curva([[238, 34], [250, 40], [262, 42], [280, 35], [300, 27], [320, 15], [340, 6.5], [350, 0]]),
  pontaV: 350,
}
// furos pintados (fx, py, raio em px; frente = +1, costas = -1)
export const FUROS = [
  { fx: 407, py: 318, r: 9, f: 1 }, { fx: 248, py: 517, r: 6, f: 1 }, { fx: 296, py: 545, r: 4, f: 1 },
  { fx: 210, py: 318, r: 8, f: -1 },
]

// ---------------------------------------------------------------- manga (tubo largo ao longo do braço)
// t = 0 no ombro (a cabeça da manga começa dentro da camisa, em t = -0,45), 0,62 na barra; A de frente, B de perfil
export const MANGA = {
  ini: -0.42, fim: 0.6,
  A: curva([[-0.42, 0], [-0.36, 18], [-0.25, 27], [-0.1, 31], [0.1, 31], [0.3, 30], [0.5, 30], [0.6, 31]]),
  B: curva([[-0.42, 0], [-0.36, 22], [-0.25, 32], [-0.1, 36], [0.1, 37], [0.3, 38], [0.5, 38], [0.6, 39]]),
  // a barra da manga é cortada torta: mais alta por fora (folha: 400 por fora, 430 por dentro)
  inclina: 0.08,
}

// ---------------------------------------------------------------- calça (duas pernas frouxas que se encostam no meio)
export const CALCA = {
  topo: 555, gancho: 648, barra: 852,
  X: curva([[555, 251], [600, 251], [648, 250], [700, 246], [750, 240], [780, 234], [800, 232], [820, 231.5], [852, 229]]),
  A: curva([[555, 47], [600, 47.5], [648, 48], [700, 45], [750, 44], [780, 47], [800, 40], [812, 45], [830, 47], [845, 45], [852, 40]]),
  Z: curva([[555, 712], [600, 711], [650, 710], [700, 707], [750, 701], [780, 693], [800, 688], [830, 683], [852, 683]]),
  B: curva([[555, 72], [600, 70], [650, 62], [700, 60], [750, 56], [780, 58], [800, 49], [812, 52], [830, 51], [845, 50], [852, 46]]),
  // a dobra da barra (rolo de pano): de 812 a 852
  dobra: [812, 852],
  // remendo na coxa direita (vista de frente: fx 205..245, py 700..745) e no perfil
  remendo: { fx: 222, py: 722, rx: 21, ry: 23 },
}

// ---------------------------------------------------------------- mão (folha de mãos: comprimento 0,14 m)
// referencial da mão: a = para baixo ao longo da mão, f = para a frente (lado do polegar), p = para dentro (palma)
export const MAO = {
  palma: 63, // comprimento da palma em px da folha do corpo
  meiaLarg: curva([[-8, 14], [0, 16], [15, 23], [40, 27], [58, 27], [63, 26]]),
  meiaEsp: curva([[-8, 12.5], [0, 11.5], [15, 9.5], [40, 9], [60, 7.5]]),
  dedos: [ // posição em f, comprimento, raio na base
    { f: 17.5, L: 45, r: 6 }, { f: 6, L: 51, r: 6.2 }, { f: -6, L: 48, r: 5.9 }, { f: -17.5, L: 39, r: 5.2 },
  ],
  polegar: { a: 18, f: 16, p: 6, L: 40, r: 7 },
}

// ---------------------------------------------------------------- pé (folha de pés: 0,19 m, dedos marcados)
// referencial do pé: z para a frente a partir do tornozelo, x para o lado de fora, y para cima a partir da sola (px)
export const PE = {
  calcanhar: -36, bola: 96,
  meiaLarg: curva([[-36, 4], [-31, 15], [-20, 20], [0, 21], [30, 23], [60, 27], [85, 30], [96, 29]]),
  altura: curva([[-36, 14], [-30, 26], [-20, 40], [-6, 52], [10, 54], [30, 52], [52, 48], [65, 41], [80, 32], [96, 23]]),
  dedos: [ // posição lateral (de dentro para fora, +x = fora), comprimento, raio
    { x: -19, L: 34, r: 8.5 }, { x: -5, L: 29, r: 6 }, { x: 6, L: 25, r: 5.5 }, { x: 15, L: 20, r: 5 }, { x: 23, L: 15, r: 4.5 },
  ],
  gira: 22 * Math.PI / 180, // ponta do pé para fora
}
