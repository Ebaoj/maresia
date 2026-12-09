// Medições do trabalho "fluido" (22/10/2026, docs/fluido-22-10.md), carregadas DENTRO da página pelo
// scripts/fluido.mjs (import('/scripts/fluido-pagina.js'), o Vite serve a pasta). Só leitura do jogo: nada aqui
// muda o código do jogo, só o cfg (desfeito no fim) e ganchos de contagem.
//
// - lugares(): os 4 lugares da meta (Coluna da Hora, Praça dos Leões, rua do Centro, Campo do Urubu)
// - perfil(): custo de GPU de cada passe (cronômetro do WebGPU, timestamp-query), por lugar
// - medir(): maresia.medir com variantes como remendos do cfg, alternadas
// - andar(): o laço real do jogo andando por uma rota; tempos de quadro, percentis e tropeços (> 50 ms)

const m = () => window.maresia

// remendo do cfg: { 'estilo.estabilizar': 0 }; devolve a função que desfaz
export function remendar(patch = {}) {
  const cfg = m().cfg
  const antes = []
  for (const [k, v] of Object.entries(patch)) {
    const p = k.split('.')
    let o = cfg
    while (p.length > 1) o = o[p.shift()]
    antes.push([o, p[0], o[p[0]]])
    o[p[0]] = v
  }
  return () => { for (const [o, k, v] of antes.reverse()) o[k] = v }
}

export async function lugares() {
  const { VISTAS } = await import('/src/mundo/marcos1932/vistas.js')
  const { VISTAS_URUBU } = await import('/src/mundo/urubu-lugares.js')
  const fort = await import('/src/mundo/fortaleza1932.js')
  void fort
  // a rua do Centro: a rua da grade (sentido v, o da Major Facundo) com o trecho de rua mais longo ao norte da praça,
  // a 220 m da praça olhando para ela: a fileira de casas dos dois lados e o centro ao fundo
  const rua = await (async () => {
    if (window.__ruaFluido) return window.__ruaFluido
    const { tipoChao1932, CHAO_RUA } = await import('/src/mundo/chao1932.js')
    const { naGrade } = await import('/src/mundo/marcos1932/grade.js')
    const { CENTRO } = await import('/src/mundo/praca1932.js')
    let melhor = [0, -1]
    for (let u = -160; u <= 160; u += 1) {
      let n = 0
      for (let v = -320; v <= -120; v += 2) { const [x, z] = naGrade(CENTRO, u, v); if (tipoChao1932(x, z) === CHAO_RUA) n++ }
      if (n > melhor[1]) melhor = [u, n]
    }
    const [x, z] = naGrade(CENTRO, melhor[0], -220)
    const [tx, tz] = naGrade(CENTRO, melhor[0], -100)
    window.__ruaFluido = { x, z, yaw: Math.atan2(-(tx - x), -(tz - z)), hora: 16.5, pitch: 0.1, u: melhor[0], cobertura: melhor[1] / 101 }
    return window.__ruaFluido
  })()
  return {
    coluna: { ...VISTAS.colunaHora, pitch: 0.1 },
    leoes: { ...VISTAS.leoes, pitch: 0.1 },
    rua,
    campo: { ...VISTAS_URUBU.urubuCozinha, hora: 9.5 },
    // só para as fotos: a Coluna vista do alto (câmera a 45 m, com cfg camera.distancia), onde o longe aparece
    colunaAlto: { ...VISTAS.colunaHora, pitch: 0.45 },
  }
}

export async function ir(nome, { passos = 40, distancia = null } = {}) {
  const L = await lugares()
  const v = L[nome]
  const g = m()
  g.cfg.fatia.travar = false
  g.irPara(v.x, v.z, v.yaw, v.hora)
  if (v.pitch != null) g.cam.pitch = v.pitch
  if (distancia != null) g.cfg.camera.distancia = distancia
  for (let i = 0; i < passos; i++) passoQuadro()
  return v
}

// um passo com o quadro do WebGPU andando (como o medidor): a sombra e o que é "por quadro" entram
export function passoQuadro(dt = 1 / 60, desenhar = true) {
  const g = m()
  if (g.webgpu) g.renderer._nodes.nodeFrame.update()
  g.passo(dt, desenhar)
}

// ---------------------------------------------------------------- perfil de GPU por passe
let ganchos = null
function instalarGanchos() {
  if (ganchos) return ganchos
  const g = m()
  const be = g.renderer.backend
  if (!be || !be.device || !be.device.features.has('timestamp-query')) return null
  be.trackTimestamp = true
  const rotulos = new Map()
  const nomes = new Map()
  const pos = g.pos
  const nomear = (mat, nome) => { if (mat && mat.isMaterial) nomes.set(mat, nome) }
  const varrer = () => {
    nomear(pos.matOclusao, 'oclusao (1/2)')
    nomear(pos.matClaro, 'brilho: limiar (1/4)')
    ;(pos.matDesfoque || []).forEach((mt) => nomear(mt, 'brilho: desfoque x4 (1/4)'))
    nomear(pos.matTensor, 'pincel: tensor (1/2)')
    for (const mt of Object.values(pos.matsKuwahara || {})) nomear(mt, 'pincel: kuwahara')
    nomear(pos.matTela, 'tela: quadrinho final')
    if (pos.estab) for (const v of Object.values(pos.estab)) nomear(v, 'estabilizar')
    if (pos.dof) for (const v of Object.values(pos.dof)) nomear(v, 'profundidade de campo')
  }
  let atual = null
  const passo = pos.passo
  pos.passo = function (material, alvo) {
    if (!nomes.has(material)) varrer()
    atual = nomes.get(material) || 'pós (outro)'
    try { return passo.call(this, material, alvo) } finally { atual = null }
  }
  let ctx = null
  const begin = be.beginRender
  be.beginRender = function (rc) { ctx = rc; return begin.call(this, rc) }
  const init = be.initTimestampQuery
  const sol = g.cacheSombra.sol
  const perto = g.sombraPerto.luz
  be.initTimestampQuery = function (type, uid, desc) {
    init.call(this, type, uid, desc)
    let r = atual
    if (!r && ctx) {
      const rt = ctx.renderTarget
      if (rt && rt === pos.rtCor) r = 'cena (MRT cor + luz)'
      else if (ctx.camera === sol.shadow.camera) r = rt && rt === g.cacheSombra.alvoEstatico ? 'sombra sol: refazer parados' : 'sombra sol: dinâmicos'
      else if (ctx.camera === perto.shadow.camera) r = 'sombra perto'
      else r = `outro ${rt ? (rt.texture?.name || '') + ' ' + ctx.width + 'x' + ctx.height : 'tela'}`
    }
    rotulos.set(uid, r || 'sem rótulo')
  }
  ganchos = { be, rotulos, pool: () => be.timestampQueryPool.render }
  return ganchos
}

export async function perfil({ lugar, quadros = 30, largura = 1600, altura = 900, resolucao = 1.25, patch = {} } = {}) {
  const g = m()
  const h = instalarGanchos()
  if (!h) return { erro: 'sem timestamp-query' }
  g.controle.pausado = true
  g.cfg.tempo.pausado = true
  g.renderer.setPixelRatio(resolucao)
  g.renderer.setSize(largura, altura, false)
  g.cam.camera.aspect = largura / altura
  g.cam.camera.updateProjectionMatrix()
  g.pos.tamanho(largura, altura, resolucao)
  const desfaz = remendar(patch)
  try {
    if (lugar) await ir(lugar)
    const soma = {}
    const n = {}
    const totais = []
    for (let q = 0; q < quadros + 5; q++) {
      h.rotulos.clear()
      passoQuadro()
      await g.renderer.resolveTimestampsAsync('render')
      if (q < 5) continue // aquece
      let total = 0
      const pool = h.pool()
      const porQuadro = {}
      for (const [uid, dur] of pool.timestamps) {
        const r = h.rotulos.get(uid) || 'sem rótulo'
        porQuadro[r] = (porQuadro[r] || 0) + dur
        total += dur
      }
      for (const [r, v] of Object.entries(porQuadro)) { (soma[r] ||= []).push(v); n[r] = (n[r] || 0) + 1 }
      totais.push(total)
    }
    const med = (v) => { const s = [...v].sort((a, b) => a - b); return +s[s.length >> 1].toFixed(3) }
    const passes = Object.fromEntries(Object.entries(soma).map(([r, v]) => [r, { ms: med(v), quadros: n[r] }]).sort((a, b) => b[1].ms - a[1].ms))
    const info = g.renderer.info.render
    return { pixels: `${Math.round(largura * resolucao)}x${Math.round(altura * resolucao)}`, gpuTotal: med(totais), passes, chamadas: info.drawCalls ?? info.calls, triangulos: info.triangles }
  } finally {
    desfaz()
    dispatchEvent(new Event('resize'))
    g.controle.pausado = false
  }
}

// variante: remendo do cfg ({ 'estilo.dof': false }) ou { patch, esconder: 'regex de nome' } (some das câmeras pela
// máscara de camadas, que os sistemas não mexem; a máscara volta no fim)
export function aplicarVariante(v = {}) {
  const patch = v.patch || v.esconder ? (v.patch || {}) : v
  const desfaz = remendar(patch)
  const guardadas = []
  if (v.esconder) {
    const re = new RegExp(v.esconder)
    m().cena.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && re.test(o.name || '')) { guardadas.push([o, o.layers.mask]); o.layers.mask = 0 } })
  }
  return () => { for (const [o, k] of guardadas) o.layers.mask = k; desfaz() }
}

// ---------------------------------------------------------------- maresia.medir com remendos
export async function medir({ lugares: nomes = ['coluna', 'leoes', 'rua', 'campo'], variantes = { base: {} }, repeticoes = 5, quadros = 20, largura = 1600, altura = 900, resolucao = 1.25 } = {}) {
  const g = m()
  for (let i = 0; i < 100 && !g.medir; i++) await new Promise((r) => setTimeout(r, 200))
  const L = await lugares()
  const lista = nomes.map((n) => [L[n].x, L[n].z, L[n].yaw, L[n].hora])
  const pitch = Object.fromEntries(nomes.map((n) => [`${Math.round(L[n].x)},${Math.round(L[n].z)}`, n]))
  const vs = Object.fromEntries(Object.entries(variantes).map(([k, p]) => [k, () => aplicarVariante(p)]))
  g.cfg.fatia.travar = false
  const r = await g.medir({ lugares: lista, variantes: vs, repeticoes, quadros, largura, altura, resolucao })
  const res = {}
  for (const [k, v] of Object.entries(r.res)) res[pitch[k] || k] = v
  return { pixels: r.pixels, res }
}

// ---------------------------------------------------------------- o laço real, andando
// rota: [[nome do lugar ou {x,z}, segundos], ...]: vai (teleporte) ao primeiro ponto e anda com W (correndo) para a
// frente, girando a câmera devagar se pedido; registra o intervalo entre quadros do navegador
export async function andar({ trechos = [{ lugar: 'coluna', segundos: 12 }], correr = true, giro = 0.25, horaPausada = false } = {}) {
  const g = m()
  const L = await lugares()
  g.controle.pausado = false
  g.cfg.fatia.travar = false
  const pausadoAntes = g.cfg.tempo.pausado
  g.cfg.tempo.pausado = horaPausada
  // contadores de montagem de programa (shader novo no meio do jogo = tropeço). No WebGL não há backend: conta o
  // tamanho da lista de programas do WebGLRenderer
  const be = g.renderer.backend || {}
  const cria = be.createRenderPipeline
  if (!g.webgpu) window.__pipelinesNovos = 0
  const programasGl = () => (g.renderer.info.programs || []).length
  const novosGl0 = g.webgpu ? 0 : programasGl()
  const novos = () => (g.webgpu ? (window.__pipelinesNovos || 0) : programasGl() - novosGl0)
  if (cria && !be.__contaPipeline) {
    be.__contaPipeline = true
    be.createRenderPipeline = function (...a) { window.__pipelinesNovos = (window.__pipelinesNovos || 0) + 1; return cria.apply(this, a) }
  }
  const resultado = []
  for (const t of trechos) {
    const v = typeof t.lugar === 'string' ? L[t.lugar] : t.lugar
    g.irPara(v.x, v.z, t.yaw ?? v.yaw, t.hora ?? v.hora)
    if (v.pitch != null) g.cam.pitch = v.pitch
    // assenta 1 s parado (o teleporte não conta como andar)
    await new Promise((r) => setTimeout(r, 1000))
    const tempos = []
    const tropecos = []
    const p0 = novos()
    // o que pode tropeçar: o mapa dos parados refeito (cache da sombra do sol), a escolha do recorte de perto
    const cs = g.cacheSombra.stats
    const rc = g.cacheSombra.recorte?.stats
    let sombraAntes = cs.refeitos, recorteAntes = rc ? rc.refeitos : 0
    const sombra0 = cs.refeitos, recorte0 = recorteAntes
    const motivos0 = { ...cs.motivos }
    let ultimo = performance.now()
    const fim = ultimo + t.segundos * 1000
    g.teclas.frente = true
    g.teclas.correr = correr
    await new Promise((resolve) => {
      const quadro = () => {
        const agora = performance.now()
        const dt = agora - ultimo
        ultimo = agora
        tempos.push(dt)
        const ds = cs.refeitos - sombraAntes, dr = (rc ? rc.refeitos : 0) - recorteAntes
        sombraAntes = cs.refeitos; recorteAntes = rc ? rc.refeitos : 0
        if (dt > 50) tropecos.push({ t: +((agora - (fim - t.segundos * 1000)) / 1000).toFixed(2), ms: +dt.toFixed(1), pipelines: novos() - p0, sombra: ds, recorte: dr })
        g.cam.yaw += (t.giro ?? giro) * dt / 1000
        if (agora < fim) requestAnimationFrame(quadro)
        else resolve()
      }
      requestAnimationFrame(quadro)
    })
    g.teclas.frente = false
    g.teclas.correr = false
    tempos.shift()
    const s = [...tempos].sort((a, b) => a - b)
    const pct = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1)
    const media = tempos.reduce((a, b) => a + b, 0) / tempos.length
    resultado.push({
      trecho: typeof t.lugar === 'string' ? t.lugar : 'ponto', quadros: tempos.length, fps: +(1000 / media).toFixed(1),
      p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), max: +s[s.length - 1].toFixed(1),
      acima33: tempos.filter((x) => x > 33.4).length, acima50: tropecos.length,
      pipelinesNovos: novos() - p0, tropecos: tropecos.slice(0, 20),
      sombraRefeita: cs.refeitos - sombra0, recorteRefeito: (rc ? rc.refeitos : 0) - recorte0,
      motivos: Object.fromEntries(Object.entries(cs.motivos).map(([k, v]) => [k, v - (motivos0[k] || 0)]).filter(([, v]) => v)),
      tropecoComSombra: tropecos.filter((x) => x.sombra).length, msRefazerUltimo: +cs.msRefazer.toFixed(1),
      escala: g.cfg.desempenho.resolucaoDinamica ? g.resolucaoDinamica.escala : g.cfg.desempenho.resolucao,
    })
  }
  g.cfg.tempo.pausado = pausadoAntes
  return resultado
}

// chamadas e triângulos de UM quadro (o three só zera a contagem no laço dele, que o jogo não usa)
export function contagens() {
  const g = m()
  const info = g.renderer.info
  const auto = info.autoReset
  if (!g.webgpu) info.autoReset = false
  try {
    info.reset()
    passoQuadro()
    return { chamadas: g.webgpu ? info.render.drawCalls : info.render.calls, triangulos: info.render.triangles }
  } finally {
    info.autoReset = auto
  }
}

// chamadas e triângulos de um quadro num dos lugares
export async function contagensEm({ lugar }) {
  await ir(lugar)
  return { lugar, ...contagens() }
}

// O que o jogo ocupa depois de abrir (régua do épico leve, docs/specs/2026-11-30-leve-epico.md): tempos da abertura,
// heap de JS, objetos, blocos de cópias, geometrias e o que elas guardam no JS, materiais, texturas, shaders e
// pipelines montados. Só lê.
export function inventario() {
  const g = m()
  const r = g.renderer
  const geos = new Set(), mats = new Set(), texs = new Map()
  let objetos = 0, malhas = 0, blocos = 0, copias = 0, triangulosMundo = 0, bytesCopias = 0
  g.cena.traverse((o) => {
    objetos++
    if (!o.isMesh) return
    malhas++
    const n = o.isInstancedMesh ? o.count : 1
    if (o.isInstancedMesh) {
      blocos++
      copias += n
      bytesCopias += o.instanceMatrix.array.byteLength + (o.instanceColor ? o.instanceColor.array.byteLength : 0)
    }
    const geo = o.geometry
    geos.add(geo)
    const tri = geo.index ? geo.index.count / 3 : (geo.attributes.position ? geo.attributes.position.count / 3 : 0)
    triangulosMundo += tri * n
    for (const mt of [].concat(o.material)) {
      if (!mt) continue
      mats.add(mt)
      for (const v of Object.values(mt)) if (v && v.isTexture && v.image) texs.set(v, (v.image.width || 0) * (v.image.height || 0) * 4)
    }
  })
  let bytesGeo = 0
  const vistos = new Set()
  const somar = (arr) => { if (arr && !vistos.has(arr)) { vistos.add(arr); bytesGeo += arr.byteLength } }
  for (const geo of geos) {
    for (const a of Object.values(geo.attributes)) somar(a.isInterleavedBufferAttribute ? a.data.array : a.array)
    if (geo.index) somar(geo.index.array)
  }
  const MB = (b) => Math.round(b / 1048576)
  const pm = performance.memory || {}
  const shaders = g.webgpu
    ? { pipelines: r._pipelines.caches.size, vertice: r._pipelines.programs.vertex.size, fragmento: r._pipelines.programs.fragment.size, montagensGuardadas: r._nodes.nodeBuilderCache.size }
    : { programas: (r.info.programs || []).length }
  return {
    tempos: window.__tempos, primeiroQuadroMs: window.__primeiroQuadroMs,
    heapJS_MB: MB(pm.usedJSHeapSize || 0), objetos, malhas, blocosDeCopias: blocos, copias, geometrias: geos.size,
    geometriaNoJS_MB: MB(bytesGeo), matrizesCopias_MB: MB(bytesCopias), materiais: mats.size, texturas: texs.size,
    texturas_MB: MB([...texs.values()].reduce((s, x) => s + x, 0)), triangulosMundo: Math.round(triangulosMundo), shaders,
  }
}

// nome de cada material do pós (para o perfil)
function nomesPos() {
  const pos = m().pos
  const nomes = new Map()
  const nomear = (mat, nome) => { if (mat && mat.isMaterial) nomes.set(mat, nome) }
  nomear(pos.matOclusao, 'oclusao (1/2)')
  nomear(pos.matClaro, 'brilho: limiar (1/4)')
  ;(pos.matDesfoque || []).forEach((mt) => nomear(mt, 'brilho: desfoque x4 (1/4)'))
  nomear(pos.matTensor, 'pincel: tensor (1/2)')
  for (const mt of Object.values(pos.matsKuwahara || {})) nomear(mt, 'pincel: kuwahara')
  nomear(pos.matTela, 'tela: quadrinho final')
  if (pos.estab) for (const v of Object.values(pos.estab)) nomear(v, 'estabilizar')
  if (pos.dof) for (const v of Object.values(pos.dof)) nomear(v, 'profundidade de campo')
  return nomes
}

// Custo de cada passe por vazão (o mesmo princípio do medidor): depois de um quadro normal, cada passe do pós é
// repetido K vezes seguidas, com as mesmas entradas, e uma leitura de 1 pixel no fim espera a placa; o custo é
// (tempo - tempo da leitura sozinha) / K. Os passes não dependem uns dos outros na repetição, então a placa os
// enfileira sem esperar: é o custo de placa do passe. O cronômetro do WebGPU (timestamp-query) no M1 dá números sem
// sentido por passe (soma de 200+ ms num quadro de 30 ms: a placa de ladrilhos sobrepõe os passes).
// A cena é medida igual (o passe principal sem a sombra, que só é refeita uma vez por quadro do three); a sombra e
// o resto do quadro saem da diferença para o quadro inteiro.
export async function custoPasses({ lugar, K = 30, largura = 1600, altura = 900, resolucao = 1.25, patch = {} } = {}) {
  const g = m()
  const r = g.renderer
  const pos = g.pos
  g.controle.pausado = true
  g.cfg.tempo.pausado = true
  r.setPixelRatio(resolucao)
  r.setSize(largura, altura, false)
  g.cam.camera.aspect = largura / altura
  g.cam.camera.updateProjectionMatrix()
  pos.tamanho(largura, altura, resolucao)
  const desfaz = remendar(patch)
  const Alvo = g.gpu ? g.gpu.W.RenderTarget : null
  const tela = new Alvo(Math.round(largura * resolucao), Math.round(altura * resolucao))
  const passoOrig = pos.passo
  const ler = () => r.readRenderTargetPixelsAsync(tela, 0, 0, 1, 1)
  try {
    if (lugar) await ir(lugar)
    // um quadro gravando a sequência do pós
    const seq = []
    pos.passo = function (material, alvo) { seq.push([material, alvo ?? tela]); return passoOrig.call(this, material, alvo ?? tela) }
    passoQuadro()
    pos.passo = function (material, alvo) { return passoOrig.call(this, material, alvo ?? tela) }
    const nomes = nomesPos()
    const cronometrar = async (f, k = K) => {
      await ler()
      const t0 = performance.now()
      let cpu = 0
      for (let i = 0; i < k; i++) { const a = performance.now(); f(); cpu += performance.now() - a }
      await ler()
      return { t: performance.now() - t0, cpu }
    }
    const leitura = []
    for (let i = 0; i < 5; i++) leitura.push((await cronometrar(() => {}, 0)).t)
    leitura.sort((a, b) => a - b)
    const lt = leitura[2]
    const rep = async (f) => {
      const v = []
      for (let i = 0; i < 3; i++) { const c = await cronometrar(f); v.push({ ms: (c.t - lt) / K, cpu: c.cpu / K }) }
      v.sort((a, b) => a.ms - b.ms)
      return v[1]
    }
    const res = {}
    const soma = (nome, c) => { const o = (res[nome] ||= { ms: 0, cpu: 0, passes: 0 }); o.ms += c.ms; o.cpu += c.cpu; o.passes++ }
    // a cena (MRT), sem a sombra
    soma('cena (MRT cor + luz)', await rep(() => { r.setRenderTarget(pos.rtCor); r.setMRT(pos.mrtCena); r.render(g.cena, g.cam.camera); r.setMRT(null) }))
    for (const [mat, alvo] of seq) soma(nomes.get(mat) || 'pós (outro)', await rep(() => passoOrig.call(pos, mat, alvo)))
    // o quadro inteiro (com a sombra), como o medidor
    const quadro = await rep(passoQuadro)
    for (const o of Object.values(res)) { o.ms = +o.ms.toFixed(2); o.cpu = +o.cpu.toFixed(2) }
    const somaPasses = Object.values(res).reduce((a, o) => a + o.ms, 0)
    const c = contagens()
    return { pixels: `${tela.width}x${tela.height}`, quadro: { ms: +quadro.ms.toFixed(2), cpu: +quadro.cpu.toFixed(2) }, somaPasses: +somaPasses.toFixed(2), passes: res, ...c, leituraMs: +lt.toFixed(2) }
  } finally {
    pos.passo = passoOrig
    tela.dispose()
    desfaz()
    dispatchEvent(new Event('resize'))
    g.controle.pausado = false
  }
}

// Triângulos e chamadas de um quadro por objeto (nome do objeto ou do primeiro pai com nome), separados em passe
// principal e sombra. Só conta: o three soma em info.update(objeto, contagem, cópias) a cada desenho.
export async function triangulos({ lugar, top = 40 } = {}) {
  const g = m()
  g.controle.pausado = true
  g.cfg.tempo.pausado = true
  try {
    if (lugar) await ir(lugar)
    const info = g.renderer.info
    const be = g.renderer.backend
    // a sombra é desenhada DENTRO do passe principal (aninhada): pilha de contextos
    const pilha = []
    const begin = be.beginRender
    const finish = be.finishRender
    be.beginRender = function (rc) { pilha.push(rc); return begin.call(this, rc) }
    be.finishRender = function (rc) { try { return finish.call(this, rc) } finally { pilha.pop() } }
    const sol = g.cacheSombra.sol, perto = g.sombraPerto.luz
    const camPos = g.cam.camera.getWorldPosition(new (g.cam.camera.position.constructor)())
    const upd = info.update
    const por = new Map()
    const nome = (o) => {
      let p = o
      let caminho = []
      while (p && caminho.length < 3) { if (p.name) caminho.push(p.name); p = p.parent }
      return (caminho.reverse().join(' / ') || o.type) + (o.isInstancedMesh ? ' [inst]' : '')
    }
    info.update = function (o, count, inst) {
      const ctx = pilha[pilha.length - 1]
      const passe = !ctx ? 'outro' : ctx.renderTarget === g.pos.rtCor ? 'cena' : ctx.camera === sol.shadow.camera ? 'sombraSol' : ctx.camera === perto.shadow.camera ? 'sombraPerto' : 'outro'
      const k = passe + ' | ' + nome(o)
      let e = por.get(k)
      if (!e) {
        let d = -1
        if (o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const c = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); d = Math.round(c.distanceTo(camPos)) }
        e = { tri: 0, chamadas: 0, dist: d }
      }
      e.tri += o.isMesh ? inst * count / 3 : 0
      e.chamadas++
      por.set(k, e)
      return upd.call(this, o, count, inst)
    }
    info.reset()
    passoQuadro()
    info.update = upd
    be.beginRender = begin
    be.finishRender = finish
    const lista = [...por.entries()].sort((a, b) => b[1].tri - a[1].tri)
    const tot = {}
    for (const [k, v] of lista) { const p = k.split(' | ')[0]; const t = (tot[p] ||= { tri: 0, chamadas: 0 }); t.tri += v.tri; t.chamadas += v.chamadas }
    return { total: tot, top: lista.slice(0, top).map(([k, v]) => [k, Math.round(v.tri), v.chamadas, v.dist]) }
  } finally {
    g.controle.pausado = false
  }
}

// As malhas de longe à vista (muito longe e mascaradas): triângulos por cópia, cópias, tamanho da peça e a distância
// das cópias até a câmera (para escolher um alcance por tamanho)
export async function familiasLonge({ lugar = 'coluna' } = {}) {
  const g = m()
  g.controle.pausado = true
  try {
    await ir(lugar)
    const cam = g.cam.camera.position
    const V = cam.constructor
    const p = new V(), s = new V(), q = new (g.cam.camera.quaternion.constructor)()
    const M = new (g.cam.camera.matrixWorld.constructor)()
    const out = {}
    g.cena.traverse((o) => {
      if (!o.isMesh || !o.visible || !/-muito-longe$|-mascarado$|^urubu-obra$/.test(o.name)) return
      let vis = true
      for (let n = o; n; n = n.parent) if (!n.visible) vis = false
      if (!vis) return
      const geo = o.geometry
      const tri = (geo.index ? geo.index.count : geo.attributes.position.count) / 3
      if (!geo.boundingBox) geo.computeBoundingBox()
      const b = geo.boundingBox
      const dims = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((a, c) => c - a)
      const n = o.isInstancedMesh ? o.count : 1
      const dist = []
      let escala = 1
      if (o.isInstancedMesh) {
        for (let i = 0; i < n; i++) {
          o.getMatrixAt(i, M)
          M.premultiply(o.matrixWorld)
          M.decompose(p, q, s)
          if (i === 0) escala = Math.max(s.x, s.y, s.z)
          dist.push(Math.hypot(p.x - cam.x, p.z - cam.z))
        }
      } else {
        if (!geo.boundingSphere) geo.computeBoundingSphere()
        dist.push(Math.max(0, geo.boundingSphere.center.clone().applyMatrix4(o.matrixWorld).distanceTo(cam) - geo.boundingSphere.radius))
      }
      dist.sort((a, c) => a - c)
      const e = (out[o.name] ||= { malhas: 0, tri: 0, triPorCopia: Math.round(tri), copias: 0, dims: dims.map((x) => +(x * escala).toFixed(2)), dist: [] })
      e.malhas++
      e.tri += tri * n
      e.copias += n
      e.dist.push(...dist)
    })
    for (const e of Object.values(out)) {
      e.dist.sort((a, c) => a - c)
      const d = e.dist
      e.distMin = Math.round(d[0]); e.distMed = Math.round(d[d.length >> 1]); e.distP10 = Math.round(d[Math.floor(d.length * 0.1)])
      e.acima600 = d.filter((x) => x > 600).length
      delete e.dist
      e.tri = Math.round(e.tri)
    }
    return Object.fromEntries(Object.entries(out).sort((a, c) => c[1].tri - a[1].tri))
  } finally { g.controle.pausado = false }
}

// As cópias que o WebGPU desenha à toa: quantidadeFixa (render/renderizador.js) faz o three ver sempre a capacidade
// inteira e zera a escala das cópias além do count do jogo; a escala zero não aparece, mas o vértice roda
export async function copiasZeradas({ lugar = 'coluna' } = {}) {
  const g = m()
  g.controle.pausado = true
  try {
    await ir(lugar)
    const out = {}
    g.cena.traverse((o) => {
      if (!o.isInstancedMesh || !o.userData.quantidadeReal) return
      let vis = true
      for (let n = o; n; n = n.parent) if (!n.visible) vis = false
      const geo = o.geometry
      const tri = (geo.index ? geo.index.count : geo.attributes.position.count) / 3
      const cap = o.instanceMatrix.count
      const real = o.userData.quantidadeReal()
      const e = (out[o.name] ||= { malhas: 0, visiveis: 0, cap: 0, real: 0, triAToa: 0, triPorCopia: Math.round(tri) })
      e.malhas++
      e.cap += cap
      e.real += real
      if (vis && o.layers.mask & 1) { e.visiveis++; e.triAToa += (cap - real) * tri }
    })
    return Object.fromEntries(Object.entries(out).filter(([, e]) => e.cap > e.real).sort((a, b) => b[1].triAToa - a[1].triAToa))
  } finally { g.controle.pausado = false }
}

// Quem muda o "conjunto" dos parados andando (o que obriga o mapa de sombra dos parados a ser refeito inteiro):
// anda segundos com W e conta, por nome, os parados que aparecem, somem ou mudam de cópias entre um quadro e outro
export async function conjuntoQueMuda({ lugar = 'coluna', segundos = 15, horaPausada = true } = {}) {
  const g = m()
  const { estaticosRegistrados } = await import('/src/render/sombra-estatica.js')
  const L = await lugares()
  const v = L[lugar]
  g.controle.pausado = false
  g.cfg.fatia.travar = false
  g.cfg.tempo.pausado = horaPausada
  g.irPara(v.x, v.z, v.yaw, v.hora)
  await new Promise((r) => setTimeout(r, 1500))
  const estado = (o) => { for (let n = o; n; n = n.parent) if (n.visible === false) return 0; return 1 + ((o.count ?? 0) << 1) }
  const antes = new Map()
  for (const o of estaticosRegistrados()) antes.set(o, estado(o))
  const conta = {}
  const r0 = g.cacheSombra.stats.refeitos
  g.teclas.frente = true
  g.teclas.correr = true
  const fim = performance.now() + segundos * 1000
  await new Promise((resolve) => {
    const q = () => {
      for (const o of estaticosRegistrados()) {
        const e = estado(o)
        const a = antes.get(o)
        if (a !== e) {
          const k = (o.name || o.type) + (a === undefined ? ' (novo)' : (a && e ? ' (cópias)' : ' (vis)'))
          conta[k] = (conta[k] || 0) + 1
          antes.set(o, e)
        }
      }
      if (performance.now() < fim) requestAnimationFrame(q); else resolve()
    }
    requestAnimationFrame(q)
  })
  g.teclas.frente = false
  g.teclas.correr = false
  return { refeitos: g.cacheSombra.stats.refeitos - r0, motivos: g.cacheSombra.stats.motivos, muda: Object.fromEntries(Object.entries(conta).sort((a, b) => b[1] - a[1]).slice(0, 30)) }
}

// Quanto cada peça do mundo custa no quadro (30/11/2026, pedido do Joabe: "o que pesa, para eu decidir se fica, sai
// ou refaço"). As peças são os filhos diretos da cena (e, nos grupos grandes, os filhos deles). Para cada peça:
// triângulos e chamadas que ela põe no quadro (cena e sombras) e o tempo do quadro inteiro com ela escondida, contra o
// quadro com tudo. Esconder é só visible = false e volta no fim. Remendos de cfg (variantes) medem o que não é objeto
// (sombra de perto, pós). Tempo pelo mesmo cronômetro do custoPasses (leitura de 1 pixel antes e depois de K quadros).
export async function custoPorPeca({ lugar = 'coluna', K = 6, largura = 1280, altura = 720, resolucao = 1, minTri = 20000, variantes = {} } = {}) {
  const g = m()
  const r = g.renderer
  g.controle.pausado = true
  g.cfg.tempo.pausado = true
  r.setPixelRatio(resolucao)
  r.setSize(largura, altura, false)
  g.cam.camera.aspect = largura / altura
  g.cam.camera.updateProjectionMatrix()
  g.pos.tamanho(largura, altura, resolucao)
  const Alvo = g.gpu ? g.gpu.W.RenderTarget : null
  const tela = Alvo ? new Alvo(4, 4) : null
  const ler = () => tela ? r.readRenderTargetPixelsAsync(tela, 0, 0, 1, 1) : Promise.resolve()
  const cronometrar = async () => {
    await ler()
    const t0 = performance.now()
    for (let i = 0; i < K; i++) passoQuadro()
    await ler()
    return (performance.now() - t0) / K
  }
  const mediana = async () => { const v = []; for (let i = 0; i < 3; i++) v.push(await cronometrar()); v.sort((a, b) => a - b); return v[1] }
  const nomeDe = (o, i) => o.name || `${o.type}#${i}`
  try {
    if (lugar) await ir(lugar)
    // as peças: filhos da cena; grupo com muitos filhos entra também quebrado em filhos
    const pecas = []
    g.cena.children.forEach((o, i) => {
      pecas.push({ nome: nomeDe(o, i), o })
      if (o.children.length >= 3 && o.children.length <= 60) o.children.forEach((f, j) => pecas.push({ nome: nomeDe(o, i) + ' / ' + nomeDe(f, j), o: f, dentro: true }))
    })
    // triângulos por peça num quadro (cena e sombra juntas), pela mesma contagem do three
    const info = r.info
    const upd = info.update
    const dono = new Map()
    for (const p of pecas) p.o.traverse((x) => { if (!dono.has(x) || p.dentro) dono.set(x, p) })
    const topo = new Map(pecas.filter((p) => !p.dentro).map((p) => [p.o, p]))
    for (const p of pecas) { p.tri = 0; p.chamadas = 0 }
    info.update = function (o, count, inst) {
      const t = o.isMesh ? inst * count / 3 : 0
      const p = dono.get(o)
      if (p) { p.tri += t; p.chamadas++ }
      let a = o
      while (a && a.parent !== g.cena) a = a.parent
      const pt = a && topo.get(a)
      if (pt && pt !== p) { pt.tri += t; pt.chamadas++ }
      return upd.call(this, o, count, inst)
    }
    info.reset()
    passoQuadro()
    info.update = upd
    const tudo = contagens()
    const base = await mediana()
    const res = []
    for (const p of pecas) {
      if (p.tri < minTri && p.chamadas < 20) continue
      if (!p.o.visible) continue
      p.o.visible = false
      try { passoQuadro(); res.push({ peca: p.nome, tri: Math.round(p.tri), chamadas: p.chamadas, semElaMs: +(await mediana()).toFixed(1) }) } finally { p.o.visible = true }
    }
    const vars = []
    for (const [nome, patch] of Object.entries(variantes)) {
      const desfaz = remendar(patch)
      try { for (let i = 0; i < 3; i++) passoQuadro(); vars.push({ variante: nome, ...contagens(), ms: +(await mediana()).toFixed(1) }) } finally { desfaz() }
    }
    const base2 = await mediana()
    for (const x of res) x.ganhoMs = +(((base + base2) / 2) - x.semElaMs).toFixed(1)
    res.sort((a, b) => b.ganhoMs - a.ganhoMs)
    return { lugar, pixels: `${Math.round(largura * resolucao)}x${Math.round(altura * resolucao)}`, quadroMs: +base.toFixed(1), quadroMsFim: +base2.toFixed(1), ...tudo, pecas: res, variantes: vars }
  } finally {
    tela?.dispose()
    dispatchEvent(new Event('resize'))
    g.controle.pausado = false
  }
}
