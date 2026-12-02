// Escreve bancada/cabeca-forma-tripo.js a partir das tabelas destiladas (D, em mm) — o arquivo é código legível,
// com as tabelas em linhas [h, valor]. Também monta as tabelas iniciais a partir das medidas das fatias (medir.mjs).
import { writeFileSync } from 'node:fs'

const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100
const COM = {
  PERFIL: 'o ponto mais à frente da pele no meio do rosto (z, mm): testa, nariz, lábios, queixo',
  PLANO: 'o perfil sem nariz, boca e queixo: o plano das bochechas (z, mm)',
  LARGURA: 'meia largura da cabeça sem as orelhas (x, mm)',
  MEIO: 'onde fica a maior largura em profundidade (z, mm): o meio do anel',
  NUCA: 'o fundo do perfil: nuca e crânio por trás (z, mm)',
  CHATO: 'expoente da superelipse da frente (2 = redondo, maior = mais chato)',
  CHATO_NUCA: 'expoente da superelipse de trás (o neto usa 2, elipse; o Tripo tem a nuca um pouco mais cheia)',
  LARGO_BOSSA: 'meia largura lateral de cada saliência do perfil (mm): nariz estreito, boca, queixo',
}
const tabela = (t, dec) => {
  const f = dec === 2 ? r2 : r1, linhas = []
  for (let i = 0; i < t.length; i += 8) linhas.push('    ' + t.slice(i, i + 8).map(([h, v]) => `[${r1(h)}, ${f(v)}]`).join(', ') + ',')
  return '[\n' + linhas.join('\n') + '\n  ]'
}
const obj = (o) => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'number' ? r2(v) : Array.isArray(v) ? '[' + v.map((q) => Math.round(q * 1000) / 1000).join(', ') + ']' : typeof v === 'object' ? obj(v) : JSON.stringify(v)}`).join(', ') + ' }'
const lista = (l) => '[\n' + l.map((m) => '    ' + obj(m) + ',' + (m.nome ? '' : '')).join('\n') + '\n  ]'

export function fonte(D, nota = '') {
  const t = (k) => `  // ${COM[k]}\n  ${k}: ${tabela(D[k], k.startsWith('CHATO') ? 2 : 1)},`
  return `// A cabeça do neto destilada do Tripo (bancada/ref/tripo-u10.glb, o rosto aprovado em 02/12/2026), escrita em código.
// O GLB é RÉGUA: não entra no jogo. Estas tabelas foram MEDIDAS em fatias horizontais de 2 mm da pele de fora do Tripo
// (bancada/destilar/medir.mjs) e depois AJUSTADAS por descida por coordenadas (bancada/destilar/ajustar.mjs) para
// a nossa superfície casar com a pele dele (distância de chamfer nos dois sentidos).
// Gerado por bancada/destilar/escrever-forma.mjs: rode o ajuste de novo em vez de editar à mão, ou edite e rode
// bancada/destilar/conferir.mjs para ver a distância.
${nota ? nota.split('\n').map((l) => '// ' + l).join('\n') + '\n' : ''}//
// Unidade: milímetros, na escala real (altura total 1,36 m). h = altura acima do ponto mais baixo do queixo (para cima),
// x = para a esquerda do neto (0 no plano de simetria), z = para a frente (0 no meio da cabeça na altura dos olhos).
// Cada tabela é uma lista [h, valor] lida por Catmull-Rom (curva() de cabeca-forma.js). MARCAS, LADOS, GLOBO, ORELHA
// e ROSTO usam os mesmos eixos (fx = x, h = altura). O motor é o mesmo do neto (criarForma), que trabalha com py
// para baixo: montarTripo() só converte (py = -h).
import { curva, criarForma } from './cabeca-forma.js'

export const TABELAS = {
  TOPO: ${r1(D.TOPO)}, // o alto do crânio (couro cabeludo, sob o cabelo)
  BASE: ${r1(D.BASE)}, // o polo de baixo, embaixo do queixo, dentro do pescoço
${['PERFIL', 'PLANO', 'LARGURA', 'MEIO', 'NUCA', 'CHATO', 'CHATO_NUCA', 'LARGO_BOSSA'].map(t).join('\n')}
  // cavidades e volumes do rosto, para a frente (fx, h, raios rx e ry, a = mm para fora)
  MARCAS: ${lista(D.MARCAS)},
  // volumes na normal da seção, só na frente (th = ângulo do anel: 0 frente, 1,57 lado; dth, h, ry, a em mm)
  LADOS: ${lista(D.LADOS)},
  // o mesmo, em qualquer ângulo (lado e trás): os volumes do crânio que a superelipse não pega
  MARCAS_LADO: ${lista(D.MARCAS_LADO)},
  // o globo do olho (elipsoide na órbita) e a abertura do olho (a mesma do rosto pintado)
  GLOBO: ${obj(D.GLOBO)},
  // a orelha (h e sz = centro; raiz = z da frente da orelha; a e b = meia altura e meia largura; abre = abano em rad)
  ORELHA: ${obj(D.ORELHA)},
  // o pescoço: tronco de cone elíptico (h do topo dentro da cabeça; comp para baixo; frente e trás em z)
  PESCOCO: ${obj(D.PESCOCO)},
  // o rosto pintado no shader (pelos pontos da malha do Tripo, em mm)
  ROSTO: ${obj(D.ROSTO)},
  // cores (sRGB) amostradas na textura do Tripo: pele, sombra, lábios, íris, sobrancelha
  CORES: ${obj(D.CORES)},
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
`
}

export function escrever(D, arq, nota) { writeFileSync(arq, fonte(D, nota)) }

// tabelas iniciais pelas medidas: mediana de 5 fatias e uma linha a cada 4 mm; as pontas fecham no eixo
export function inicial(medidas, passo = 4) {
  const M = medidas
  // mediana de 5 fatias (tira os fios de cabelo pintados de pele) e depois média de 5 (1, 2, 3, 2, 1)
  const suave = (k) => {
    const med = M.map((l, i) => {
      const v = M.slice(Math.max(0, i - 2), i + 3).map((q) => q[k]).filter((x) => x !== null).sort((a, b) => a - b)
      return v[Math.floor(v.length / 2)]
    })
    return M.map((l, i) => {
      let s = 0, w = 0
      for (let d = -2; d <= 2; d++) { const j = i + d; if (j < 0 || j >= M.length) continue; const p = 3 - Math.abs(d); s += p * med[j]; w += p }
      return [l.h, s / w]
    })
  }
  const topo = M[M.length - 1].h, base = M[0].h
  const D = { TOPO: topo + 1, BASE: base - 2 }
  const zTopo = (M[M.length - 1].PERFIL + M[M.length - 1].NUCA) / 2, zBase = 5
  for (const k of ['PERFIL', 'PLANO', 'LARGURA', 'MEIO', 'NUCA', 'CHATO', 'CHATO_NUCA', 'LARGO_BOSSA']) {
    const s = suave(k).filter(([h]) => (h - base) % passo === 0)
    const fim = { PERFIL: zTopo, PLANO: zTopo, MEIO: zTopo, NUCA: zTopo, LARGURA: 0, CHATO: 2, CHATO_NUCA: 2, LARGO_BOSSA: 10 }[k]
    const ini = { PERFIL: zBase, PLANO: zBase, MEIO: zBase, NUCA: zBase, LARGURA: 0, CHATO: 2, CHATO_NUCA: 2, LARGO_BOSSA: 10 }[k]
    D[k] = [[D.BASE, ini], ...s, [D.TOPO, fim]]
  }
  return D
}
