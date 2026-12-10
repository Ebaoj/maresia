// O percurso fixo do medidor repetível (?medir, docs/specs/2026-12-10-medidor-repetivel.md). Puro: o mesmo número de
// segundos dá sempre os mesmos comandos, quadro a quadro (passo fixo de 1/60 s).
// Os pontos são fixos de propósito (não recalculados do mapa): medir duas versões no mesmo lugar é o que importa.

export const DT_MEDIR = 1 / 60
export const HORA_MEDIR = 16.5 // a luz do conceito da Praça do Ferreira (marcos1932/vistas.js, colunaHora)
export const ASSENTAR_QUADROS = 90 // 1,5 s parado depois de cada teleporte: fica fora das estatísticas
export const TECLAS_MEDIR = ['frente', 'tras', 'esquerda', 'direita', 'correr', 'girarEsq', 'girarDir']

// A câmera olha para -(sen yaw, cos yaw) e "frente" anda para onde ela olha: yaw = atan2(-dx, -dz)
const yawPara = (dx, dz) => Math.atan2(-dx, -dz)

// Cada ação vale até a fração `ate` da parte andada do trecho (depois do assentamento).
export const TRECHOS_MEDIR = [
  // a vista do conceito da Coluna da Hora (VISTAS.colunaHora, o começo do jogo): anda para a coluna (1,8 m/s; a
  // coluna fica a 50 m e, em 120 s, ele para a uns 40 m, antes dela) e gira a câmera no fim, para ver a praça inteira
  { nome: 'praça do Ferreira', x: 4240.84, z: 2164.09, yaw: 1.4573,
    acoes: [{ ate: 0.6, teclas: { frente: true } }, { ate: 1, teclas: { girarEsq: true } }] },
  // uma rua com casas dos dois lados, ~400 m a oeste da praça (casario1932.js, cadeia 414: de (3789, 2350) a
  // (4010, 2425), 233 m reto), correndo (4,5 m/s): pega a montagem dos blocos de casas chegando
  { nome: 'rua com casas', x: 3792, z: 2346, yaw: yawPara(0.947, 0.321),
    acoes: [{ ate: 1, teclas: { frente: true, correr: true } }] },
  // a beira-mar da Praia de Iracema (o começo antigo, ?inicio=praia): corre para o oeste e gira no fim (mar,
  // jangadas, areia)
  { nome: 'beira-mar', x: 5263.65, z: 1119.71, yaw: Math.PI / 2,
    acoes: [{ ate: 0.8, teclas: { frente: true, correr: true } }, { ate: 1, teclas: { girarDir: true } }] },
]

export function planejarPercurso(segundos, trechos = TRECHOS_MEDIR) {
  const total = Math.round(segundos / DT_MEDIR)
  let inicio = 0
  const plano = trechos.map((t, i) => {
    const fim = i === trechos.length - 1 ? total : Math.round((total * (i + 1)) / trechos.length)
    const p = { ...t, hora: HORA_MEDIR, inicio, fim }
    inicio = fim
    return p
  })
  return { dt: DT_MEDIR, total, trechos: plano }
}

const parado = () => Object.fromEntries(TECLAS_MEDIR.map((k) => [k, false]))

// Os comandos do quadro n: o trecho, o teleporte (só no primeiro quadro do trecho) e todas as teclas
export function comandosDoQuadro(plano, n) {
  if (n < 0 || n >= plano.total) return null
  const indiceTrecho = plano.trechos.findIndex((t) => n >= t.inicio && n < t.fim)
  const t = plano.trechos[indiceTrecho]
  const quadroNoTrecho = n - t.inicio
  const assentar = Math.min(ASSENTAR_QUADROS, Math.floor((t.fim - t.inicio) / 3))
  const assentando = quadroNoTrecho < assentar
  const teclas = parado()
  if (!assentando) {
    const fracao = (quadroNoTrecho - assentar) / Math.max(1, t.fim - t.inicio - assentar)
    const acao = t.acoes.find((a) => fracao < a.ate) || t.acoes[t.acoes.length - 1]
    Object.assign(teclas, acao.teclas)
  }
  return {
    trecho: t.nome,
    indiceTrecho,
    quadroNoTrecho,
    assentando,
    teleporte: quadroNoTrecho === 0 ? { x: t.x, z: t.z, yaw: t.yaw, hora: t.hora } : null,
    teclas,
  }
}
