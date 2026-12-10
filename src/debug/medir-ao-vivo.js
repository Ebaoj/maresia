// Medidor repetível no jogo publicado (?medir, docs/specs/2026-12-10-medidor-repetivel.md).
// O laço do jogo (main.js) chama antes() logo antes do passo, que aplica o percurso e devolve o dt fixo, e depois()
// com o intervalo do requestAnimationFrame e o custo do quadro (render/custo-quadro.js). No fim, o quadro do
// resultado na tela, o botão "Copiar resultado" e window.__medicao.
// Só é carregado com ?medir na URL (import() em main.js): o jogo normal não muda.

import { criarColeta, textoResultado, formatarBateria } from './medicao-conta.js'
import { planejarPercurso, comandosDoQuadro, HORA_MEDIR } from './percurso-medir.js'
import { criarRastreador } from './rastreador.js'

/* global __COMMIT__, __DATA_BUILD__ */
// o commit e a data do build vêm do define do Vite (vite.config.js)
const VERSAO = {
  commit: typeof __COMMIT__ !== 'undefined' ? __COMMIT__ : 'dev',
  dataBuild: typeof __DATA_BUILD__ !== 'undefined' ? __DATA_BUILD__ : null,
}

// gerador com semente (mulberry32): Math.random fica igual em toda medição
function gerador(semente) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function ambienteNavegador() {
  const g = globalThis
  return {
    innerWidth: g.innerWidth, innerHeight: g.innerHeight, devicePixelRatio: g.devicePixelRatio,
    userAgent: g.navigator?.userAgent ?? '',
    bateria: null, // preenchida por getBattery() abaixo, quando existe
  }
}

export function criarMedicaoAoVivo(m, opcoes, {
  agora = () => performance.now(),
  mostrar = mostrarResultado,
  progresso = mostrarProgresso,
  rastreador = criarRastreador,
  global = globalThis,
  ambiente = ambienteNavegador(),
  condicaoExtra = () => ({}),
  documento = globalThis.document,
  prazoProntoMs = 60000, // revisão S2: o carregamento que não termina não segura a medição para sempre
  fatorPrazo = 6, // revisão S2: passou de 6 vezes o tempo pedido (em tempo real), termina com o que tem
} = {}) {
  const plano = planejarPercurso(opcoes.segundos)
  const coleta = criarColeta()
  let n = 0
  let comecou = false
  let t0 = 0
  let anterior = 0
  let atual = null
  let rast = null
  const guardado = {}
  const trocasGovernador = []
  let degrauAntes = null
  let bateria = null
  let prontoAtrasou = false
  let parcial = false
  // revisão S4: a aba saiu de vista (ou o Mac dormiu) desde o último quadro: esse intervalo não é do jogo
  let escondeu = false
  const aoMudarVista = () => { if (documento?.hidden) escondeu = true }
  documento?.addEventListener?.('visibilitychange', aoMudarVista)
  const tCriado = agora()

  const nomeDegrau = () => (m.governador ? m.governador.nome : null)
  const lerBateria = () => (bateria ? { carregando: !!bateria.charging, nivel: bateria.level } : ambiente.bateria)
  const condicao = () => ({
    renderizador: m.webgpu ? 'webgpu' : 'webgl',
    pixelRatio: m.pixelRatio ? +m.pixelRatio().toFixed(3) : null,
    resolucaoPainel: m.cfg.desempenho?.resolucao ?? null,
    degrau: nomeDegrau(),
    janela: `${ambiente.innerWidth}x${ambiente.innerHeight}`,
    devicePixelRatio: ambiente.devicePixelRatio,
    userAgent: ambiente.userAgent,
    bateria: lerBateria(),
    ...condicaoExtra(),
  })

  const med = {
    ativo: true,
    resultado: null,
    pronto: null,
    // logo antes do passo: aplica o percurso deste quadro e devolve o dt fixo (null = não está medindo)
    antes() {
      if (!med.ativo) return null
      if (!comecou) {
        if (agora() - tCriado <= prazoProntoMs) return null
        prontoAtrasou = true // o jogo não terminou de carregar no prazo: mede assim mesmo, e o resultado diz
        comecar()
      }
      atual = comandosDoQuadro(plano, n)
      if (!atual) return null
      if (atual.teleporte) {
        const { x, z, yaw, hora } = atual.teleporte
        m.irPara(x, z, yaw, hora)
        if (m.cam) m.cam.pitch = guardado.pitch
      }
      Object.assign(m.teclas, atual.teclas)
      return plano.dt
    },
    // depois do passo: o intervalo do rAF (ms) e o custo do quadro (ms)
    depois(intervaloMs, custoMs) {
      if (!med.ativo || !comecou || !atual) return
      const t = agora()
      const pistas = rast ? rast.quadro(anterior, t, 50) : null
      anterior = t
      const p = m.jogador?.pos
      // mais de 5 s num quadro não é o jogo: é a aba escondida ou o Mac dormindo
      if (escondeu || intervaloMs > 5000) {
        coleta.escondido({ intervaloMs })
        if (!documento?.hidden) escondeu = false
      } else if (atual.assentando) coleta.descartado({ intervaloMs })
      else {
        coleta.quadro({ intervaloMs, custoMs, t: (t - t0) / 1000, trecho: atual.trecho,
          pos: p ? [Math.round(p.x), Math.round(p.z)] : null, pistas: pistas ? pistas.pistas : [] })
      }
      const d = nomeDegrau()
      if (d !== degrauAntes) { trocasGovernador.push({ t: +((t - t0) / 1000).toFixed(1), degrau: d }); degrauAntes = d }
      n++
      if (n % 30 === 0) progresso(`medindo (não mexa): ${atual.trecho} · ${Math.round(n * plano.dt)} de ${opcoes.segundos} s de percurso`)
      if (n >= plano.total) terminar(t)
      else if (t - t0 > fatorPrazo * opcoes.segundos * 1000) { parcial = true; terminar(t) }
    },
  }

  function comecar() {
    if (comecou || !med.ativo) return
    guardado.pausado = m.cfg.tempo.pausado
    guardado.hora = m.cfg.tempo.hora
    guardado.mostrarFps = m.cfg.desempenho?.mostrarFps
    guardado.pitch = m.cam ? m.cam.pitch : 0
    guardado.random = Math.random
    m.cfg.tempo.pausado = true // o relógio do jogo parado (a hora vem do teleporte)
    if (m.cfg.desempenho) m.cfg.desempenho.mostrarFps = true // o contador de FPS do jogo (ui/contador-fps.js) à vista
    Math.random = gerador(opcoes.semente)
    rast = rastreador(m)
    degrauAntes = nomeDegrau()
    trocasGovernador.push({ t: 0, degrau: degrauAntes })
    t0 = agora()
    anterior = t0
    comecou = true
    progresso(`medindo (não mexa): ${opcoes.segundos} s de percurso`)
  }

  function terminar(t) {
    med.ativo = false
    rast?.parar()
    for (const k in m.teclas) m.teclas[k] = false
    m.cfg.tempo.pausado = guardado.pausado
    if (m.cfg.desempenho) m.cfg.desempenho.mostrarFps = guardado.mostrarFps
    Math.random = guardado.random
    // revisão S3: a hora do jogo e a inclinação da câmera voltam ao que eram
    m.cfg.tempo.hora = guardado.hora
    if (m.cam) m.cam.pitch = guardado.pitch
    documento?.removeEventListener?.('visibilitychange', aoMudarVista)
    const r = coleta.resultado({
      versao: VERSAO,
      quando: new Date().toISOString(),
      percurso: { segundos: opcoes.segundos, semente: opcoes.semente, hora: HORA_MEDIR, dt: +plano.dt.toFixed(5),
        quadrosPlanejados: plano.total, trechos: plano.trechos.map((x) => x.nome) },
      prontoAtrasou,
      parcial,
      duracaoRealS: +((t - t0) / 1000).toFixed(1),
      condicao: condicao(),
      governador: { inicio: trocasGovernador[0]?.degrau ?? null, fim: nomeDegrau(), trocas: trocasGovernador.slice(1) },
    })
    med.resultado = r
    global.__medicao = r
    progresso(null)
    mostrar(r)
  }

  // a bateria (Chrome): o objeto se atualiza sozinho, então a leitura no fim já é a do fim
  const nav = globalThis.navigator
  if (nav?.getBattery) nav.getBattery().then((b) => { bateria = b }).catch(() => {})
  // começa com o jogo carregado (modelos em segundo plano: maresia.pronto)
  progresso('esperando o jogo carregar para medir (não mexa)')
  med.pronto = Promise.resolve(m.pronto).then(comecar)
  return med
}

// ---- tela (só no navegador) ----

let selo = null
function mostrarProgresso(texto) {
  if (typeof document === 'undefined') return
  if (texto === null) { selo?.remove(); selo = null; return }
  if (!selo) {
    selo = document.createElement('div')
    selo.style.cssText = 'position:fixed;top:36px;right:12px;z-index:60;pointer-events:none;' +
      'font:600 13px/1.3 ui-monospace,Menlo,monospace;color:#fff;background:rgba(120,20,20,.8);padding:4px 10px;border-radius:6px'
    document.body.appendChild(selo)
  }
  selo.textContent = texto
}

function mostrarResultado(r) {
  if (typeof document === 'undefined') return
  const texto = textoResultado(r)
  const json = JSON.stringify(r, null, 2)
  const caixa = document.createElement('div')
  caixa.style.cssText = 'position:fixed;inset:5% 8%;z-index:70;overflow:auto;background:rgba(15,15,18,.94);color:#eee;' +
    'font:13px/1.45 ui-monospace,Menlo,monospace;padding:18px 22px;border-radius:10px;box-shadow:0 8px 40px #000'
  const titulo = document.createElement('div')
  titulo.style.cssText = 'font-size:16px;font-weight:700;margin-bottom:10px'
  titulo.textContent = 'Medição do Maresia (?medir)'
  caixa.appendChild(titulo)
  if (r.tetoTrinta?.suspeito) {
    const aviso = document.createElement('div')
    aviso.style.cssText = 'background:#8a5a00;color:#fff;padding:8px 10px;border-radius:6px;margin-bottom:10px'
    aviso.textContent = `${r.tetoTrinta.mensagem}. Dica: ${r.tetoTrinta.dica}.`
    caixa.appendChild(aviso)
  }
  const pre = document.createElement('pre')
  pre.style.cssText = 'white-space:pre-wrap;margin:0 0 12px'
  const piores = (r.piores || []).map((p, i) => `  ${i + 1}. ${p.ms} ms (custo ${p.custoMs}) aos ${p.t} s, ${p.trecho}` +
    `${p.pos ? ` em ${p.pos.join(', ')}` : ''}${p.pistas?.length ? `: ${p.pistas.join('; ')}` : ''}`).join('\n')
  pre.textContent = `${texto}\n\nOs 5 piores quadros:\n${piores}\n\nbateria: ${formatarBateria(r.condicao?.bateria)}\n` +
    `user agent: ${r.condicao?.userAgent}\ndescartados (1,5 s depois de cada teleporte): ${r.descartados.quadros} quadros, pior ${r.descartados.piorMs} ms`
  caixa.appendChild(pre)
  const botao = (rotulo, f) => {
    const b = document.createElement('button')
    b.textContent = rotulo
    b.style.cssText = 'font:600 14px system-ui;padding:8px 14px;margin-right:10px;border-radius:6px;border:0;cursor:pointer'
    b.onclick = f
    caixa.appendChild(b)
    return b
  }
  const copiar = botao('Copiar resultado', async () => {
    const tudo = `${texto}\n\n${json}`
    try { await navigator.clipboard.writeText(tudo); copiar.textContent = 'Copiado' } catch {
      // sem permissão da área de transferência: mostra o texto selecionado para copiar à mão
      const area = document.createElement('textarea')
      area.value = tudo
      area.style.cssText = 'width:100%;height:240px;margin-top:10px'
      caixa.appendChild(area)
      area.select()
      copiar.textContent = 'Selecione e copie (Cmd+C)'
    }
  })
  botao('Fechar', () => caixa.remove())
  document.body.appendChild(caixa)
}
