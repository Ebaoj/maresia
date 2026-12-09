// A cabeça do neto destilada do Tripo (bancada/ref/tripo-u10.glb, o rosto aprovado em 02/12/2026), escrita em código.
// O GLB é RÉGUA: não entra no jogo. Estas tabelas foram MEDIDAS em fatias horizontais de 2 mm da pele de fora do Tripo
// (bancada/destilar/medir.mjs) e depois AJUSTADAS por descida por coordenadas (bancada/destilar/ajustar.mjs) para
// a nossa superfície casar com a pele dele (distância de chamfer nos dois sentidos).
// Gerado por bancada/destilar/escrever-forma.mjs: rode o ajuste de novo em vez de editar à mão, ou edite e rode
// bancada/destilar/conferir.mjs para ver a distância.
// Histórico (distância de chamfer média nos dois sentidos, p95 entre parênteses, mm):
//   medidas cruas das fatias (iniciar.mjs) 2,49 (7,03) -> ajuste fatia a fatia, Nelder-Mead (ajustar-fatias.mjs) 1,93 (5,60)
//   -> 14 marcas pelo resto (marcas.mjs) 1,91 (5,49) -> travas embaixo do queixo (limitar.mjs) 1,74 (5,09)
//   -> orelha, pescoço, globo e marcas por descida (ajustar.mjs, 2 passadas) 1,52 (4,24)
//   [uma passada nas tabelas piorou para 1,54: desfeita] -> suavizar (tira as listras) 1,57 (4,36) -> polo em cúpula 1,55 (4,41)
//   -> 8 marcas novas 1,54 (4,35) -> mais uma passada em partes e marcas 1,47 (4,13).
//
// Unidade: milímetros, na escala real (altura total 1,36 m). h = altura acima do ponto mais baixo do queixo (para cima),
// x = para a esquerda do neto (0 no plano de simetria), z = para a frente (0 no meio da cabeça na altura dos olhos).
// Cada tabela é uma lista [h, valor] lida por Catmull-Rom (curva() de cabeca-forma.js). MARCAS, LADOS, GLOBO, ORELHA
// e ROSTO usam os mesmos eixos (fx = x, h = altura). O motor é o mesmo do neto (criarForma), que trabalha com py
// para baixo: montarTripo() só converte (py = -h).
import { curva, criarForma } from './cabeca-forma.js'

export const TABELAS = {
  TOPO: 230, // o alto do crânio (couro cabeludo, sob o cabelo)
  BASE: -18, // o polo de baixo, embaixo do queixo, dentro do pescoço
  // o ponto mais à frente da pele no meio do rosto (z, mm): testa, nariz, lábios, queixo
  PERFIL: [
    [-18, 5], [-16, 44.1], [-12, 44.9], [-8, 47.7], [-4, 60], [0, 85.1], [4, 104.5], [8, 110.3],
    [12, 111.8], [16, 111.5], [20, 111.6], [24, 112.8], [28, 115.7], [32, 118.4], [36, 119.8], [40, 121.3],
    [44, 124.5], [48, 126.7], [52, 126.8], [56, 127.1], [60, 130.6], [64, 135.3], [68, 138.1], [72, 139.1],
    [76, 138.1], [80, 134.4], [84, 129.2], [88, 124.4], [92, 120.7], [96, 118.1], [100, 117.2], [104, 117.4],
    [108, 118.3], [112, 119.6], [116, 121.1], [120, 122.7], [124, 123.8], [128, 124.1], [132, 123.5], [136, 122.6],
    [140, 121.8], [144, 121.3], [148, 120.9], [152, 120.7], [156, 120.5], [160, 119.7], [164, 117.9], [168, 116.2],
    [172, 114.7], [176, 113], [180, 111.2], [184, 109.2], [188, 106.9], [192, 104.4], [196, 101.6], [200, 98.2],
    [204, 94.4], [208, 90], [212, 84.8], [216, 78.6], [220, 71.6], [223, 64], [226, 54.6], [228, 46],
    [229.2, 38.4], [230, 25.3],
  ],
  // o perfil sem nariz, boca e queixo: o plano das bochechas (z, mm)
  PLANO: [
    [-18, 5], [-16, 39.9], [-12, 40.1], [-8, 40.4], [-4, 41.3], [0, 42.5], [4, 44.9], [8, 55],
    [12, 76.1], [16, 94.1], [20, 102.5], [24, 107.5], [28, 110.2], [32, 110.3], [36, 109.2], [40, 108.9],
    [44, 110.1], [48, 112.4], [52, 114.9], [56, 116], [60, 115.4], [64, 113.8], [68, 112.2], [72, 110.8],
    [76, 109.4], [80, 107.8], [84, 105.5], [88, 103.5], [92, 102.3], [96, 101.9], [100, 102.4], [104, 103.5],
    [108, 104.7], [112, 106], [116, 107.5], [120, 110.2], [124, 114.5], [128, 118.8], [132, 121.1], [136, 121.5],
    [140, 121.2], [144, 120.6], [148, 119.9], [152, 119.1], [156, 118.3], [160, 117.2], [164, 116], [168, 114.9],
    [172, 113.7], [176, 112.1], [180, 110.2], [184, 108.1], [188, 105.6], [192, 102.8], [196, 99.9], [200, 96.9],
    [204, 93.3], [208, 88.8], [212, 83.4], [216, 77.5], [220, 70.6], [223, 63.2], [226, 54], [228, 45.6],
    [229.2, 38.1], [230, 25.3],
  ],
  // meia largura da cabeça sem as orelhas (x, mm)
  LARGURA: [
    [-18, 0], [-16, 43.3], [-12, 42.8], [-8, 42.4], [-4, 42], [0, 41.5], [4, 41.2], [8, 40.9],
    [12, 41], [16, 42], [20, 44.1], [24, 47.4], [28, 51.4], [32, 55.5], [36, 59.2], [40, 62.3],
    [44, 64.7], [48, 66.7], [52, 68.4], [56, 70], [60, 71.4], [64, 72.7], [68, 73.8], [72, 74.9],
    [76, 75.8], [80, 76.7], [84, 77.6], [88, 78.4], [92, 79.2], [96, 79.8], [100, 80.2], [104, 80.2],
    [108, 79.9], [112, 79.5], [116, 79.2], [120, 79], [124, 79], [128, 79.2], [132, 79.4], [136, 79.8],
    [140, 80], [144, 80], [148, 79.7], [152, 79.2], [156, 78.6], [160, 78], [164, 77.5], [168, 77],
    [172, 76.2], [176, 75.3], [180, 74], [184, 72.4], [188, 70.5], [192, 68.1], [196, 65.4], [200, 62.4],
    [204, 59], [208, 54.9], [212, 49.9], [216, 44.4], [220, 38.7], [223, 32.4], [226, 24.5], [228, 17.3],
    [229.2, 10.9], [230, 0],
  ],
  // onde fica a maior largura em profundidade (z, mm): o meio do anel
  MEIO: [
    [-18, 5], [-16, -11.8], [-12, -4.7], [-8, -0.7], [-4, 4.1], [0, 8.9], [4, 13.5], [8, 17.9],
    [12, 23.3], [16, 31.3], [20, 42.1], [24, 53.4], [28, 62], [32, 66.4], [36, 66.7], [40, 64.5],
    [44, 61.3], [48, 58.3], [52, 55.1], [56, 51.1], [60, 46.2], [64, 40.5], [68, 34.9], [72, 29.7],
    [76, 25], [80, 20.8], [84, 17], [88, 13.4], [92, 10.2], [96, 7.8], [100, 6.2], [104, 5.3],
    [108, 5], [112, 4.8], [116, 4.5], [120, 4.2], [124, 4], [128, 4.3], [132, 5.2], [136, 6.4],
    [140, 7.5], [144, 8.3], [148, 8.8], [152, 9.2], [156, 9.8], [160, 10.6], [164, 11.7], [168, 12.9],
    [172, 14.4], [176, 15.9], [180, 17.4], [184, 18.9], [188, 20.3], [192, 21.8], [196, 23.1], [200, 24.2],
    [204, 24.8], [208, 24.9], [212, 24.9], [216, 24.9], [220, 25.3], [223, 25.3], [226, 25.3], [228, 25.3],
    [229.2, 25.3], [230, 25.3],
  ],
  // o fundo do perfil: nuca e crânio por trás (z, mm)
  NUCA: [
    [-18, 5], [-16, -35.9], [-12, -34.3], [-8, -33.2], [-4, -31.9], [0, -30.8], [4, -29.8], [8, -28.9],
    [12, -28.2], [16, -27.7], [20, -27.4], [24, -27.2], [28, -27.2], [32, -27.5], [36, -28.2], [40, -29.2],
    [44, -30.5], [48, -31.8], [52, -33], [56, -34.5], [60, -36.2], [64, -38.1], [68, -40.1], [72, -42.2],
    [76, -44.4], [80, -46.7], [84, -49.1], [88, -51.4], [92, -53.6], [96, -55.5], [100, -57.2], [104, -58.6],
    [108, -59.8], [112, -60.8], [116, -61.7], [120, -62.5], [124, -63.1], [128, -63.7], [132, -64], [136, -64.2],
    [140, -64.3], [144, -64.3], [148, -64.2], [152, -63.8], [156, -63.3], [160, -62.7], [164, -61.9], [168, -60.9],
    [172, -59.7], [176, -58.3], [180, -56.7], [184, -54.8], [188, -52.6], [192, -50.1], [196, -47.3], [200, -44.2],
    [204, -40.5], [208, -36.2], [212, -31], [216, -24.6], [220, -17], [223, -10.1], [226, -1.5], [228, 6.4],
    [229.2, 13.3], [230, 25.3],
  ],
  // expoente da superelipse da frente (2 = redondo, maior = mais chato)
  CHATO: [
    [-18, 2], [-16, 2.69], [-12, 2.61], [-8, 2.54], [-4, 2.45], [0, 2.41], [4, 2.48], [8, 2.65],
    [12, 2.86], [16, 2.98], [20, 2.89], [24, 2.62], [28, 2.31], [32, 2.11], [36, 2.04], [40, 2.07],
    [44, 2.13], [48, 2.16], [52, 2.16], [56, 2.19], [60, 2.28], [64, 2.4], [68, 2.56], [72, 2.71],
    [76, 2.84], [80, 2.96], [84, 3.07], [88, 3.14], [92, 3.19], [96, 3.22], [100, 3.25], [104, 3.29],
    [108, 3.34], [112, 3.38], [116, 3.38], [120, 3.33], [124, 3.21], [128, 3.05], [132, 2.88], [136, 2.73],
    [140, 2.63], [144, 2.57], [148, 2.55], [152, 2.56], [156, 2.56], [160, 2.56], [164, 2.55], [168, 2.52],
    [172, 2.5], [176, 2.47], [180, 2.44], [184, 2.41], [188, 2.39], [192, 2.36], [196, 2.33], [200, 2.29],
    [204, 2.26], [208, 2.23], [212, 2.2], [216, 2.17], [220, 2.13], [223, 2.13], [226, 2.13], [228, 2.13],
    [229.2, 2.13], [230, 2.13],
  ],
  // expoente da superelipse de trás (o neto usa 2, elipse; o Tripo tem a nuca um pouco mais cheia)
  CHATO_NUCA: [
    [-18, 2], [-16, 1.71], [-12, 2.02], [-8, 2.16], [-4, 2.32], [0, 2.46], [4, 2.57], [8, 2.6],
    [12, 2.58], [16, 2.54], [20, 2.5], [24, 2.45], [28, 2.37], [32, 2.26], [36, 2.14], [40, 2.02],
    [44, 1.93], [48, 1.88], [52, 1.86], [56, 1.85], [60, 1.84], [64, 1.83], [68, 1.82], [72, 1.81],
    [76, 1.79], [80, 1.77], [84, 1.74], [88, 1.71], [92, 1.69], [96, 1.69], [100, 1.71], [104, 1.74],
    [108, 1.79], [112, 1.83], [116, 1.88], [120, 1.91], [124, 1.94], [128, 1.97], [132, 2], [136, 2.03],
    [140, 2.05], [144, 2.07], [148, 2.09], [152, 2.11], [156, 2.13], [160, 2.14], [164, 2.15], [168, 2.16],
    [172, 2.17], [176, 2.18], [180, 2.2], [184, 2.22], [188, 2.25], [192, 2.26], [196, 2.26], [200, 2.24],
    [204, 2.2], [208, 2.15], [212, 2.09], [216, 2.05], [220, 2.02], [223, 2.02], [226, 2.02], [228, 2.02],
    [229.2, 2.02], [230, 2.02],
  ],
  // meia largura lateral de cada saliência do perfil (mm): nariz estreito, boca, queixo
  LARGO_BOSSA: [
    [-18, 10], [-16, 18.2], [-12, 20.3], [-8, 21.2], [-4, 21.7], [0, 22], [4, 23.1], [8, 25.1],
    [12, 27.5], [16, 29.3], [20, 30], [24, 29.8], [28, 29.3], [32, 29.1], [36, 29.5], [40, 30],
    [44, 30.5], [48, 30.3], [52, 29.6], [56, 28.5], [60, 27.8], [64, 27.7], [68, 27.9], [72, 27.8],
    [76, 27.3], [80, 26.7], [84, 26.2], [88, 25.5], [92, 24.6], [96, 23.7], [100, 23.3], [104, 24],
    [108, 25.9], [112, 28.6], [116, 30.9], [120, 31.4], [124, 29.6], [128, 26.2], [132, 23.4], [136, 22.1],
    [140, 21.3], [144, 20.2], [148, 19], [152, 18.3], [156, 19], [160, 21.2], [164, 24.2], [168, 26.3],
    [172, 27.3], [176, 27.8], [180, 28.4], [184, 28.5], [188, 27.5], [192, 25.3], [196, 22.5], [200, 20],
    [204, 18], [208, 16.1], [212, 13.8], [216, 11.1], [220, 8.3], [223, 8.3], [226, 8.3], [228, 8.3],
    [229.2, 8.3], [230, 8.3],
  ],
  // cavidades e volumes do rosto, para a frente (fx, h, raios rx e ry, a = mm para fora)
  MARCAS: [
    { nome: "olhos e palpebras", fx: 52, h: 106.5, rx: 2, ry: 1.5, a: 11.83 },
    { nome: "olhos e palpebras", fx: -48, h: 108, rx: 2.5, ry: 0.5, a: 12.33 },
    { nome: "testa", fx: 67, h: 173, rx: 14, ry: 18, a: 7.46 },
    { nome: "testa", fx: -53, h: 158, rx: 1.5, ry: 9.5, a: 10.71 },
    { nome: "testa", fx: 0, h: 155, rx: 4.5, ry: 2, a: 9.02 },
    { nome: "queixo", fx: 0, h: 13, rx: 25.5, ry: 34, a: -0.83 },
    { nome: "queixo", fx: 17, h: 12, rx: 10, ry: 5.5, a: 11.55 },
    { nome: "queixo", fx: -15, h: 12.5, rx: 8.5, ry: 7, a: 10.55 },
    { nome: "mandibula", fx: 35, h: 3, rx: 26, ry: 16, a: 1.46 },
    { nome: "mandibula", fx: -27, h: 11, rx: 36, ry: 36, a: -4.04 },
    { nome: "queixo", fx: 25, h: 12.5, rx: 8.5, ry: 2, a: 10.5 },
    { nome: "queixo", fx: -19.5, h: 12, rx: 7.5, ry: 4, a: 10 },
    { nome: "olhos e palpebras", fx: 57, h: 103.5, rx: 3, ry: 2, a: 9.54 },
    { nome: "olhos e palpebras", fx: -53, h: 103.5, rx: 1.5, ry: 2, a: 10.29 },
    { nome: "nariz", fx: 12.5, h: 61, rx: 2.5, ry: 1.5, a: -8.43 },
    { nome: "nariz", fx: -11, h: 60, rx: 11, ry: 3, a: -4.93 },
    { nome: "olhos e palpebras", fx: 34.5, h: 103.5, rx: 8.5, ry: 3.5, a: -7.75 },
    { nome: "olhos e palpebras", fx: -41, h: 109.5, rx: 14, ry: 9, a: -5.25 },
    { nome: "bochecha", fx: 61, h: 33, rx: 0, ry: 11, a: -1.89 },
    { nome: "bochecha", fx: -62, h: 47, rx: 12, ry: 25, a: -8.39 },
    { nome: "labios", fx: 23, h: 55, rx: 36, ry: 30, a: 2.7 },
    { nome: "labios", fx: -15, h: 37, rx: 28, ry: 17.5, a: 0.95 },
    { nome: "mandibula", fx: 29, h: 15, rx: 19.5, ry: 35, a: -1.72 },
    { nome: "mandibula", fx: -38, h: -1, rx: 28, ry: 28, a: -5.22 },
    { nome: "labios", fx: 8, h: 59, rx: 34, ry: 4.5, a: -3.4 },
    { nome: "queixo", fx: 29, h: 15, rx: 11, ry: 4, a: 9.79 },
    { nome: "queixo", fx: -28, h: 16, rx: 11, ry: 4, a: 9.29 },
    { nome: "queixo", fx: 30, h: 8, rx: 10, ry: 4, a: -9.73 },
    { nome: "queixo", fx: -28, h: 8, rx: 11, ry: 6, a: -9.73 },
    { nome: "queixo", fx: 9, h: 7, rx: 10, ry: 4, a: 8.02 },
    { nome: "queixo", fx: -9, h: 8, rx: 7, ry: 4, a: 8.02 },
    { nome: "bochecha", fx: 47, h: 25, rx: 9, ry: 30, a: 4.31 },
    { nome: "bochecha", fx: -45, h: 25, rx: 10, ry: 25, a: 3.31 },
    { nome: "olhos e palpebras", fx: 41, h: 107, rx: 4, ry: 0, a: 5.15 },
    { nome: "olhos e palpebras", fx: -45, h: 111, rx: 4, ry: 6, a: 5.15 },
    { nome: "cranio (sob o cabelo)", fx: 73, h: 135, rx: 2, ry: 22, a: -0.64 },
    { nome: "cranio (sob o cabelo)", fx: -68, h: 135, rx: 10, ry: 30, a: -4.64 },
    { nome: "tempora e lado", fx: 65, h: 120, rx: 8, ry: 10, a: 6.98 },
    { nome: "tempora e lado", fx: -63, h: 120, rx: 3, ry: 6, a: 5.48 },
    { nome: "olhos e palpebras", fx: 55, h: 99, rx: 19, ry: 24, a: 1.76 },
    { nome: "olhos e palpebras", fx: -47, h: 107, rx: 11, ry: 16, a: 0.26 },
  ],
  // volumes na normal da seção, só na frente (th = ângulo do anel: 0 frente, 1,57 lado; dth, h, ry, a em mm)
  LADOS: [

  ],
  // o mesmo, em qualquer ângulo (lado e trás): os volumes do crânio que a superelipse não pega
  MARCAS_LADO: [

  ],
  // o globo do olho (elipsoide na órbita) e a abertura do olho (a mesma do rosto pintado)
  GLOBO: { fx: 31, h: 101, rx: 12, ry: 10.5, rz: 12, frente: 95.5 },
  // a orelha (h e sz = centro; raiz = z da frente da orelha; a e b = meia altura e meia largura; abre = abano em rad)
  ORELHA: { h: 86, sz: -1, raiz: 26, a: 29, b: 18, abre: 0.59, base: 0.94 },
  // o pescoço: tronco de cone elíptico (h do topo dentro da cabeça; comp para baixo; frente e trás em z)
  PESCOCO: { topo: 30, comp: 100, larg: 41, alarga: -13, abre: 1.6, frente: 47, tras: -30, desce: 2, recua: 0.35, recuaTras: 0.48 },
  // o rosto pintado no shader (pelos pontos da malha do Tripo, em mm)
  ROSTO: { olho: { fx: 37, h: 104, meia: 18, cima: 7, baixo: 6, iris: 8 }, sobrancelha: { de: 10, ate: 58, h: 130 }, narina: { fx: 10, h: 64 }, boca: { meia: 32, h: 45, cima: 50.5, baixo: 36 } },
  // cores (sRGB) amostradas na textura do Tripo: pele, sombra, lábios, íris, sobrancelha
  CORES: { pele: [0.634, 0.348, 0.157], sombra: [0.403, 0.189, 0.086], labioBaixo: [0.607, 0.318, 0.164], labioCima: [0.425, 0.197, 0.095], iris: [0.375, 0.266, 0.197], irisEscura: [0.15, 0.096, 0.069], sobrancelha: [0.251, 0.138, 0.064], cabelo: { meio: [0.27, 0.147, 0.078], escuro: [0.148, 0.081, 0.047], claro: [0.418, 0.235, 0.117], casca: [0.102, 0.056, 0.033] } },
}

const PX = 0.26 / 380 * 1000 // 1 px da folha do neto em mm (as constantes de tamanho do motor e do shader)
export function montarTripo(D = TABELAS) {
  const tab = (t) => curva(t.map(([h, v]) => [-h, v]).reverse())
  const py = (m) => { const { h, ...r } = m; return { ...r, py: -h } }
  const R = D.ROSTO
  return criarForma({
    S: 0.001, PY0: 0, SX0: 0, px: PX, TOPO: -D.TOPO, BASE: -D.BASE,
    PERFIL: tab(D.PERFIL), PLANO: tab(D.PLANO), LARGURA: tab(D.LARGURA), MEIO: tab(D.MEIO), NUCA: tab(D.NUCA),
    CHATO: tab(D.CHATO), CHATO_NUCA: tab(D.CHATO_NUCA), LARGO_BOSSA: tab(D.LARGO_BOSSA),
    MARCAS: D.MARCAS.map(py), LADOS: D.LADOS.map(py), MARCAS_LADO: D.MARCAS_LADO.map(py), GLOBO: py(D.GLOBO), ORELHA: py(D.ORELHA),
    PESCOCO: { ...D.PESCOCO, topo: -D.PESCOCO.topo, alarga: -D.PESCOCO.alarga, desce: -D.PESCOCO.desce },
    ROSTO: {
      olho: { ...R.olho, py: -R.olho.h }, sobrancelha: { ...R.sobrancelha, py: -R.sobrancelha.h }, narina: { ...R.narina, py: -R.narina.h },
      boca: { meia: R.boca.meia, py: -R.boca.h, cima: -R.boca.cima, baixo: -R.boca.baixo },
    },
    CORES: D.CORES, QUEIXO: 0,
  })
}
export const TRIPO = montarTripo()
