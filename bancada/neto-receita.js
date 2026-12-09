// O neto escrito em números (01/12/2026, prova de conceito do personagem em código).
// Metros, y para cima, pés em y = 0, o neto olha para +z (a esquerda dele é +x). 9 a 10 anos, ~1,36 m,
// cabeça grande para o corpo (cerca de 6,2 cabeças), formas simples e um pouco gordas (bíblia, 03-estilo.md).
//
// Cada volume tem: forma, grupo (pele, cabelo, camisa, calça), osso dono e a suavidade da fusão (k, em metros).
// O osso dono decide os pesos da pele da malha (sdf-malha.js): ninguém pinta peso à mão.

export const GRUPOS = { pele: 0, cabelo: 1, camisa: 2, calca: 3 }

// ossos: nome, pai, posição no mundo em repouso
export const OSSOS = [
  ['raiz', null, [0, 0.77, 0]],
  ['coluna', 'raiz', [0, 0.90, 0]],
  ['peito', 'coluna', [0, 1.03, 0]],
  ['pescoco', 'peito', [0, 1.09, 0]],
  ['cabeca', 'pescoco', [0, 1.15, 0]],
  ['ombroE', 'peito', [0.125, 1.05, 0]],
  ['cotoveloE', 'ombroE', [0.17, 0.875, 0]],
  ['maoE', 'cotoveloE', [0.186, 0.705, 0.01]],
  ['ombroD', 'peito', [-0.125, 1.05, 0]],
  ['cotoveloD', 'ombroD', [-0.17, 0.875, 0]],
  ['maoD', 'cotoveloD', [-0.186, 0.705, 0.01]],
  ['coxaE', 'raiz', [0.068, 0.735, 0]],
  ['joelhoE', 'coxaE', [0.072, 0.415, 0.006]],
  ['peE', 'joelhoE', [0.072, 0.075, -0.004]],
  ['coxaD', 'raiz', [-0.068, 0.735, 0]],
  ['joelhoD', 'coxaD', [-0.072, 0.415, 0.006]],
  ['peD', 'joelhoD', [-0.072, 0.075, -0.004]],
]

const E = 1, D = -1
const lado = (s, [x, y, z]) => [s * x, y, z]

// formas: esfera(c, r), elipsoide(c, raios), cone(a, b, ra, rb) (cápsula de raio variável), anel(c, R, r) (toro deitado)
function membros(s, l) {
  const o = (n) => n + l
  return [
    // braço: manga larga da camisa até acima do cotovelo, braço de pele por dentro (mais cheio: criança)
    { f: 'cone', a: lado(s, [0.132, 1.058, 0]), b: lado(s, [0.163, 0.925, 0.002]), ra: 0.05, rb: 0.047, g: 'camisa', osso: o('ombro'), k: 0.03 },
    { f: 'cone', a: lado(s, [0.134, 1.04, 0]), b: lado(s, [0.17, 0.875, 0]), ra: 0.036, rb: 0.031, g: 'pele', osso: o('ombro'), k: 0.012 },
    { f: 'cone', a: lado(s, [0.17, 0.875, 0]), b: lado(s, [0.185, 0.71, 0.01]), ra: 0.03, rb: 0.022, g: 'pele', osso: o('cotovelo'), k: 0.014 },
    // mão: uma luva simples (palma para dentro) e o polegar
    { f: 'elipsoide', c: lado(s, [0.19, 0.665, 0.014]), r: [0.016, 0.042, 0.03], g: 'pele', osso: o('mao'), k: 0.014 },
    { f: 'cone', a: lado(s, [0.184, 0.695, 0.034]), b: lado(s, [0.181, 0.667, 0.049]), ra: 0.011, rb: 0.01, g: 'pele', osso: o('mao'), k: 0.008 },
    // perna: calça clara até o meio da canela, com a barra dobrada
    { f: 'cone', a: lado(s, [0.068, 0.735, 0]), b: lado(s, [0.072, 0.415, 0.006]), ra: 0.074, rb: 0.055, g: 'calca', osso: o('coxa'), k: 0.035 },
    { f: 'cone', a: lado(s, [0.072, 0.415, 0.006]), b: lado(s, [0.073, 0.27, 0.0]), ra: 0.054, rb: 0.052, g: 'calca', osso: o('joelho'), k: 0.015 },
    { f: 'anel', c: lado(s, [0.073, 0.265, 0.0]), R: 0.05, r: 0.013, g: 'calca', osso: o('joelho'), k: 0.006 },
    { f: 'cone', a: lado(s, [0.072, 0.415, 0.006]), b: lado(s, [0.072, 0.075, -0.004]), ra: 0.042, rb: 0.029, g: 'pele', osso: o('joelho'), k: 0.012 },
    // pé descalço (é menino de praia), achatado embaixo
    { f: 'elipsoide', c: lado(s, [0.074, 0.033, 0.035]), r: [0.039, 0.034, 0.088], g: 'pele', osso: o('pe'), k: 0.022, chao: true },
  ]
}

export const VOLUMES = [
  // cabeça: crânio, rosto de baixo, bochechas, queixo pequeno
  { f: 'elipsoide', c: [0, 1.236, -0.008], r: [0.088, 0.1, 0.097], g: 'pele', osso: 'cabeca', k: 0.02 },
  { f: 'elipsoide', c: [0, 1.188, 0.018], r: [0.067, 0.066, 0.067], g: 'pele', osso: 'cabeca', k: 0.035 },
  { f: 'esfera', c: [0.043, 1.182, 0.054], r: 0.034, g: 'pele', osso: 'cabeca', k: 0.03 },
  { f: 'esfera', c: [-0.043, 1.182, 0.054], r: 0.034, g: 'pele', osso: 'cabeca', k: 0.03 },
  { f: 'esfera', c: [0, 1.143, 0.043], r: 0.026, g: 'pele', osso: 'cabeca', k: 0.025 },
  // nariz largo de ponta cheia e as asas
  { f: 'cone', a: [0, 1.222, 0.09], b: [0, 1.188, 0.106], ra: 0.0095, rb: 0.017, g: 'pele', osso: 'cabeca', k: 0.012 },
  { f: 'esfera', c: [0.0175, 1.182, 0.094], r: 0.013, g: 'pele', osso: 'cabeca', k: 0.01 },
  { f: 'esfera', c: [-0.0175, 1.182, 0.094], r: 0.013, g: 'pele', osso: 'cabeca', k: 0.01 },
  // lábios cheios
  { f: 'elipsoide', c: [0, 1.162, 0.081], r: [0.02, 0.0085, 0.011], g: 'pele', osso: 'cabeca', k: 0.008 },
  { f: 'elipsoide', c: [0, 1.151, 0.079], r: [0.018, 0.009, 0.011], g: 'pele', osso: 'cabeca', k: 0.008 },
  // orelhas
  { f: 'elipsoide', c: [0.092, 1.205, -0.004], r: [0.013, 0.03, 0.02], g: 'pele', osso: 'cabeca', k: 0.01 },
  { f: 'elipsoide', c: [-0.092, 1.205, -0.004], r: [0.013, 0.03, 0.02], g: 'pele', osso: 'cabeca', k: 0.01 },
  // pescoço
  { f: 'cone', a: [0, 1.075, 0], b: [0, 1.16, -0.008], ra: 0.034, rb: 0.032, g: 'pele', osso: 'pescoco', k: 0.02 },
  // camisa de malha listrada, larga: peito, barriga (um pouco cheia), ombros e a gola
  { f: 'elipsoide', c: [0, 0.995, 0], r: [0.136, 0.12, 0.092], g: 'camisa', osso: 'peito', k: 0.04 },
  { f: 'elipsoide', c: [0, 0.86, 0.01], r: [0.132, 0.12, 0.098], g: 'camisa', osso: 'coluna', k: 0.05 },
  { f: 'esfera', c: [0.122, 1.058, 0], r: 0.053, g: 'camisa', osso: 'peito', k: 0.04 },
  { f: 'esfera', c: [-0.122, 1.058, 0], r: 0.053, g: 'camisa', osso: 'peito', k: 0.04 },
  { f: 'anel', c: [0, 1.09, 0.006], R: 0.046, r: 0.008, g: 'camisa', osso: 'peito', k: 0.01 },
  // calça: quadril
  { f: 'elipsoide', c: [0, 0.745, 0], r: [0.126, 0.085, 0.094], g: 'calca', osso: 'raiz', k: 0.03 },
  ...membros(E, 'E'),
  ...membros(D, 'D'),
  // cabelo crespo: uma massa por cima do crânio com cachos (ruído), recortada na linha do cabelo
  { f: 'cabelo', c: [0, 1.262, -0.016], r: [0.112, 0.116, 0.116], cachos: 0.03, g: 'cabelo', osso: 'cabeca', k: 0.004 },
]

// cabeça de criança: tudo o que é da cabeça cresce 8% em volta da base do crânio (o rosto 2D acompanha, personagem.js)
export const CABECA = { centro: [0, 1.15, 0.0], escala: 1.08 }
const esc = (p) => p.map((v, i) => CABECA.centro[i] + (v - CABECA.centro[i]) * CABECA.escala)
for (const v of VOLUMES) {
  if (v.osso !== 'cabeca') continue
  if (v.c) v.c = esc(v.c)
  if (v.a) { v.a = esc(v.a); v.b = esc(v.b); v.ra *= CABECA.escala; v.rb *= CABECA.escala }
  if (Array.isArray(v.r)) v.r = v.r.map((x) => x * CABECA.escala)
  else if (typeof v.r === 'number') v.r *= CABECA.escala
  if (v.cachos) v.cachos *= CABECA.escala
  v.k = (v.k || 0) * CABECA.escala
}
