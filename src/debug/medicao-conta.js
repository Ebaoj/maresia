// As contas do medidor repetível (?medir, docs/specs/2026-12-10-medidor-repetivel.md). Puras: os testes chamam direto.
// O percentil é o mesmo do medidor de desenvolvimento (debug/medidor.js usa este).

const r2 = (x) => +x.toFixed(2)

// o percentil p dos tempos (p em %): o valor abaixo do qual está p% dos quadros
export function percentil(v, p) {
  if (!v.length) return 0
  const s = [...v].sort((a, b) => a - b)
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))
  return r2(s[i])
}

export function resumir(v) {
  if (!v.length) return { p50: 0, p90: 0, p99: 0, max: 0, media: 0 }
  let max = 0
  let soma = 0
  for (const x of v) { soma += x; if (x > max) max = x }
  return { p50: percentil(v, 50), p90: percentil(v, 90), p99: percentil(v, 99), max: r2(max), media: r2(soma / v.length) }
}

// quantos passaram de cada limite (estritamente acima)
export function contarAcima(v, limites = [33, 50, 100]) {
  return Object.fromEntries(limites.map((l) => [l, v.filter((x) => x > l).length]))
}

// os n piores quadros pelo intervalo, do pior para o melhor
export function piores(quadros, n = 5) {
  return [...quadros]
    .sort((a, b) => b.intervaloMs - a.intervaloMs)
    .slice(0, n)
    .map((q) => ({ ms: r2(q.intervaloMs), custoMs: r2(q.custoMs), t: r2(q.t), trecho: q.trecho, pos: q.pos, pistas: q.pistas || [] }))
}

// O navegador segurando a taxa em 30 (economia de energia do Chrome, bateria): o intervalo do rAF fica em ~33 ms
// mesmo com o quadro custando bem menos. Se o custo também está perto de 33, é a placa que não dá conta.
export const DICA_TETO = 'ligue o Mac na tomada e desligue a "Economia de energia" em chrome://settings/performance, depois meça de novo'
// Custo de 17 a 20 ms também dá 33 ms (o vsync de 60 Hz espera o refresh seguinte): é a máquina que não dá conta.
// Por isso o custo mediano tem de ficar abaixo de 14 ms e de 45% do intervalo (revisão S1). Sem cronômetro da placa
// (WebGL sem a extensão) o custo é só a CPU: o aviso sai como "provável".
export function detectarTetoTrinta(intervalos, custos, { cronometroPlaca = true } = {}) {
  const intervaloP50 = percentil(intervalos, 50)
  const custoP50 = percentil(custos, 50)
  const suspeito = intervalos.length > 0 && intervaloP50 >= 30 && intervaloP50 <= 37 && custoP50 < Math.min(14, 0.45 * intervaloP50)
  const certeza = cronometroPlaca === false ? 'provável' : 'forte'
  const nota = certeza === 'provável' ? ' (provável: sem cronômetro da placa, o custo medido é só a CPU)' : ''
  return {
    suspeito,
    certeza,
    intervaloP50,
    custoP50,
    mensagem: suspeito ? `o navegador está segurando a taxa em ~30 fps (intervalo mediano ${intervaloP50} ms, custo mediano ${custoP50} ms)${nota}` : '',
    dica: suspeito ? DICA_TETO : '',
  }
}

// lerOpcoesMedir mora em opcoes-medir.js (o main importa só ele); sai daqui também para quem já importava daqui
export { lerOpcoesMedir } from './opcoes-medir.js'

// Junta os quadros da medição. quadro(): um quadro que conta; descartado(): o assentamento depois do teleporte.
export function criarColeta() {
  const quadros = []
  let descartados = 0
  let piorDescartado = 0
  let escondidos = 0
  let piorEscondido = 0
  return {
    quadro(q) { quadros.push(q) },
    // aba escondida ou Mac dormindo (revisão S4): fica fora das estatísticas, contado à parte
    escondido({ intervaloMs }) { escondidos++; if (intervaloMs > piorEscondido) piorEscondido = intervaloMs },
    descartado({ intervaloMs }) { descartados++; if (intervaloMs > piorDescartado) piorDescartado = intervaloMs },
    resultado(extra = {}) {
      const intervalos = quadros.map((q) => q.intervaloMs)
      const custos = quadros.map((q) => q.custoMs)
      const somaMs = intervalos.reduce((a, b) => a + b, 0)
      const porTrecho = {}
      for (const q of quadros) {
        const t = (porTrecho[q.trecho] ||= { intervalos: [], primeiro: q.pos, ultimo: q.pos })
        t.intervalos.push(q.intervaloMs)
        t.ultimo = q.pos
      }
      for (const [nome, t] of Object.entries(porTrecho)) {
        const soma = t.intervalos.reduce((a, b) => a + b, 0)
        porTrecho[nome] = {
          quadros: t.intervalos.length,
          p50: percentil(t.intervalos, 50),
          p99: percentil(t.intervalos, 99),
          fps: soma > 0 ? +((t.intervalos.length * 1000) / soma).toFixed(1) : 0,
          andouM: t.primeiro && t.ultimo ? Math.round(Math.hypot(t.ultimo[0] - t.primeiro[0], t.ultimo[1] - t.primeiro[1])) : 0,
        }
      }
      return {
        ...extra,
        quadros: quadros.length,
        descartados: { quadros: descartados, piorMs: r2(piorDescartado) },
        abaEscondida: { quadros: escondidos, piorMs: r2(piorEscondido) },
        intervalo: resumir(intervalos),
        custo: resumir(custos),
        acima: contarAcima(intervalos),
        piores: piores(quadros, 5),
        fpsMedio: somaMs > 0 ? +((quadros.length * 1000) / somaMs).toFixed(1) : 0,
        porTrecho,
        tetoTrinta: detectarTetoTrinta(intervalos, custos, { cronometroPlaca: extra.condicao?.cronometroPlaca }),
      }
    },
  }
}

// O texto curto para colar na conversa
export function textoResultado(r) {
  const c = r.condicao || {}
  const v = r.versao || {}
  const g = r.governador || {}
  const linhas = [
    `Maresia ?medir: ${r.percurso?.segundos ?? '?'} s de percurso, ${r.quadros} quadros, ${r.duracaoRealS ?? '?'} s reais; versão ${v.commit ?? '?'} (${v.dataBuild ?? 'sem data'})`,
    `fps médio ${r.fpsMedio}`,
    `intervalo (rAF) ms: p50 ${r.intervalo.p50} · p90 ${r.intervalo.p90} · p99 ${r.intervalo.p99} · máx ${r.intervalo.max}`,
    `custo do quadro ms: p50 ${r.custo.p50} · p90 ${r.custo.p90} · p99 ${r.custo.p99} · máx ${r.custo.max}`,
    `acima de 33 ms: ${r.acima[33]} · de 50: ${r.acima[50]} · de 100: ${r.acima[100]}`,
    ...Object.entries(r.porTrecho || {}).map(([n, t]) => `  ${n}: p50 ${t.p50} · p99 ${t.p99} · ${t.fps} fps · andou ${t.andouM} m`),
    'piores: ' + (r.piores || []).map((p) => `${p.ms} ms (${p.t} s, ${p.trecho}${p.pos ? ` ${p.pos.join(',')}` : ''})`).join('; '),
    `condição: ${c.renderizador ?? '?'} · pixel ${c.pixelRatio ?? '?'} · janela ${c.janela ?? '?'} · dpr ${c.devicePixelRatio ?? '?'} · governador ${g.inicio ?? '-'} → ${g.fim ?? '-'}${g.trocas?.length ? ` (${g.trocas.length} trocas)` : ''} · bateria ${formatarBateria(c.bateria)}`,
  ]
  if (r.parcial) linhas.push('AVISO: resultado parcial (passou do prazo; a aba ficou escondida ou o jogo parou?)')
  if (r.prontoAtrasou) linhas.push('AVISO: o jogo não terminou de carregar em 60 s; a medição começou assim mesmo')
  if (r.abaEscondida?.quadros) linhas.push(`aba escondida ou pausa: ${r.abaEscondida.quadros} quadro(s) fora das contas, o maior de ${r.abaEscondida.piorMs} ms`)
  if (r.tetoTrinta?.suspeito) linhas.push(`AVISO: ${r.tetoTrinta.mensagem}. Dica: ${r.tetoTrinta.dica}`)
  return linhas.join('\n')
}

export function formatarBateria(b) {
  if (!b) return 'sem informação'
  return `${b.carregando ? 'na tomada' : 'na bateria'}, ${Math.round((b.nivel ?? 0) * 100)}%`
}
