// O formato do arquivo de cena (docs/specs/2026-12-10-camada-narrativa.md, seção 6). Devolve a lista de erros
// (vazia = cena no formato). O testador de fluxo chama isto antes de tudo.

import { TIPOS_PASSO, ACOES_CAMERA, ACOES_ATOR, INTERATIVOS } from './diretor.js'
import { TIPOS_GATILHO, areaVazia, horaValida } from './gatilhos.js'

function pontoValido(p) {
  if (typeof p === 'string') return true
  if (Array.isArray(p)) return p.length === 2 && p.every((n) => typeof n === 'number')
  if (p && Array.isArray(p.relativo)) return p.relativo.length === 2 && p.relativo.every((n) => typeof n === 'number')
  return !!p && typeof p.x === 'number' && typeof p.z === 'number'
}

function validarGatilho(g, erro) {
  if (!g || typeof g !== 'object') return erro('gatilho sem formato')
  if (!TIPOS_GATILHO.includes(g.tipo)) return erro(`gatilho de tipo desconhecido "${g.tipo}" (vale: ${TIPOS_GATILHO.join(', ')})`)
  const formaArea = (a) => (Array.isArray(a?.centro) && typeof a.raio === 'number') || (Array.isArray(a?.min) && Array.isArray(a?.max))
  if (g.tipo === 'area') {
    if (!formaArea(g)) erro('gatilho area precisa de centro e raio, ou de min e max')
    else if (areaVazia(g)) erro('gatilho area é uma área vazia (raio menor ou igual a 0, ou min maior que max): inalcançável')
  }
  if (g.tipo === 'tecla' && g.area) {
    if (!formaArea(g.area)) erro('gatilho tecla: a area precisa de centro e raio, ou de min e max')
    else if (areaVazia(g.area)) erro('gatilho tecla com área vazia (raio menor ou igual a 0, ou min maior que max): inalcançável')
  }
  if (g.tipo === 'perto' && typeof g.ator !== 'string') erro('gatilho perto precisa de ator')
  if (g.tipo === 'hora' && !horaValida(g.hora)) erro('gatilho hora precisa de hora entre 0 e menos de 24')
  if (g.tipo === 'condicao' && !g.se) erro('gatilho condicao precisa de se')
}

export function validarCena(cena) {
  const erros = []
  const nome = typeof cena?.nome === 'string' && cena.nome ? cena.nome : '(sem nome)'
  const erro = (m) => erros.push(`cena "${nome}": ${m}`)
  if (nome === '(sem nome)') erro('falta o nome')
  if (!Array.isArray(cena?.passos)) { erro('falta a lista de passos'); return erros }
  if (cena.quando?.gatilho) validarGatilho(cena.quando.gatilho, erro)
  const elenco = cena.elenco || {}
  for (const [n, def] of Object.entries(elenco)) if (def?.em !== undefined && !pontoValido(def.em)) erro(`ator "${n}": ponto "em" fora do formato`)
  const quemVale = (q) => q === null || q === undefined || q === 'jogador' || q in elenco
  const alvoVale = (a) => typeof a !== 'string' || a === 'jogador' || a in elenco

  cena.passos.forEach((p, i) => {
    const aqui = (m) => erro(`passo ${i + 1} (${p?.tipo}): ${m}`)
    if (!TIPOS_PASSO.includes(p?.tipo)) { erro(`passo ${i + 1}: tipo desconhecido "${p?.tipo}" (vale: ${TIPOS_PASSO.join(', ')})`); return }
    if (p.paralelo && INTERATIVOS.includes(p.tipo)) aqui('passo que espera o jogador não pode ser paralelo')
    switch (p.tipo) {
      case 'fala':
        if (!quemVale(p.quem)) aqui(`quem "${p.quem}" não está no elenco`)
        if (typeof p.texto !== 'string') aqui('falta o texto')
        break
      case 'legenda':
        if (typeof p.texto !== 'string') aqui('falta o texto')
        break
      case 'papel':
        if (!Array.isArray(p.linhas)) aqui('papel precisa de linhas')
        break
      case 'esperar':
        if (p.sinal !== undefined && typeof p.limite !== 'number') aqui(`esperar o sinal "${p.sinal}" precisa de limite (segundos), para a cena sempre terminar`)
        if (p.sinal === undefined && typeof p.segundos !== 'number') aqui('esperar precisa de segundos ou de sinal')
        break
      case 'sinal':
        if (typeof p.nome !== 'string') aqui('sinal precisa de nome')
        break
      case 'marcar':
        if (typeof p.marca !== 'string') aqui('marcar precisa de marca')
        break
      case 'hora':
        if (typeof p.definir !== 'number' && typeof p.parar !== 'boolean') aqui('hora precisa de definir (número) ou parar (verdadeiro ou falso)')
        break
      case 'camera':
        if (!ACOES_CAMERA.includes(p.acao)) { aqui(`ação de câmera desconhecida "${p.acao}" (vale: ${ACOES_CAMERA.join(', ')})`); break }
        if (p.acao === 'enquadrar') {
          if (!Array.isArray(p.alvos) || !p.alvos.length) aqui('enquadrar precisa de alvos')
          else for (const a of p.alvos) { if (!pontoValido(a)) aqui('alvo fora do formato'); else if (!alvoVale(a)) aqui(`alvo "${a}" não está no elenco`) }
        }
        if ((p.acao === 'mover' || p.acao === 'cortar') && !(pontoValido(p.posicao) && pontoValido(p.olhar))) aqui(`${p.acao} precisa de posicao e olhar`)
        if (p.acao === 'olhar' && !(pontoValido(p.alvo) && alvoVale(p.alvo))) aqui(`olhar precisa de um alvo do elenco ou de um ponto`)
        break
      case 'ator':
        if (!(p.ator in elenco)) aqui(`ator "${p.ator}" não está no elenco`)
        if (!ACOES_ATOR.includes(p.acao)) { aqui(`ação de ator desconhecida "${p.acao}" (vale: ${ACOES_ATOR.join(', ')})`); break }
        if (p.acao === 'ir' && !pontoValido(p.para)) aqui('ir precisa de para')
        if (p.acao === 'seguir' && !alvoVale(p.alvo ?? 'jogador')) aqui(`alvo "${p.alvo}" não está no elenco`)
        if (p.acao === 'olhar' && !(pontoValido(p.alvo) && alvoVale(p.alvo))) aqui('olhar precisa de alvo')
        break
      case 'conversa': {
        if (p.ink !== undefined) { if (typeof p.ink !== 'string') aqui('ink precisa do nome do arquivo'); break }
        const nos = p.nos || {}
        if (!(p.inicio in nos)) aqui(`o nó de início "${p.inicio}" não existe`)
        const destino = (v) => v === null || v === undefined || v in nos
        for (const [nn, no] of Object.entries(nos)) {
          for (const f of no.falas || []) {
            if (!Array.isArray(f) || typeof f[1] !== 'string') aqui(`nó "${nn}": fala fora do formato ["quem", "texto"]`)
            else if (!quemVale(f[0])) aqui(`nó "${nn}": quem "${f[0]}" não está no elenco`)
          }
          if (!destino(no.vai)) aqui(`nó "${nn}": vai para o nó "${no.vai}", que não existe`)
          for (const e of no.escolhas || []) {
            if (typeof e.texto !== 'string') aqui(`nó "${nn}": escolha sem texto`)
            if (!destino(e.vai)) aqui(`nó "${nn}": a escolha "${e.texto}" vai para o nó "${e.vai}", que não existe`)
          }
        }
        break
      }
      default: break
    }
  })
  return erros
}
