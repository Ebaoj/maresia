// A montagem dos blocos de casas com orçamento por quadro (docs/specs/2026-12-09-montagem-casas-orcamento.md).
//
// O jogo travava de 150 a 860 ms quando um bloco de casas de 96 m entrava no raio de perto: o bloco inteiro era
// montado dentro de um quadro (quarteirao.js, montarBloco). Com cfg.desempenho.montagemOrcamentoMs > 0 o bloco passa
// pela fila com orçamento de tempo (ou pelo worker), a caixa pintada segura o lugar até ele ficar pronto, e a geometria
// pronta é a mesma do caminho de antes. Com 0 (ou sem cfg, como na bancada do kit) tudo fica como era.
import { describe, it, expect, vi, afterEach } from 'vitest'
import * as THREE from 'three'

// a textura pintada carrega imagem (precisa do DOM): aqui só importa a montagem
vi.mock('../../src/materiais.js', async (original) => ({ ...(await original()), texturizar: (m) => m }))

const { criarCasas } = await import('../../src/mundo/quarteirao.js')
const { gerarBlocoInteiro } = await import('../../src/mundo/casa1932.js')

// casas num bloco de 96 m que começa em (x0, z0)
function casasNoBloco(x0, z0, n = 6) {
  const lista = []
  for (let i = 0; i < n; i++) {
    lista.push({ x: x0 + 12 + (i % 3) * 25, z: z0 + 15 + Math.floor(i / 3) * 30, w: 6 + (i % 4), d: 10, frente: [0, 1], rot: 0, cor: '#efe6d2', chao: 0, y: 0, h: 5 })
  }
  return lista
}

function cfgCom(desempenho = {}) {
  return {
    mundo: { casasPerto: 70, casasDissolve: 6, dissolveCelula: 0.05 },
    desempenho: { casasPorQuadro: 1, montagemOrcamentoMs: 4, montagemWorker: false, montagemAnteciparM: 96, montagemUploadMB: 16, ...desempenho },
  }
}

function camera(x, z) {
  const c = new THREE.PerspectiveCamera()
  c.position.set(x, 2, z)
  return c
}

// as malhas detalhadas de um bloco (a origem da malha é o centro do bloco)
function malhasDoBloco(casas, x0, z0) {
  return casas.grupo.children.filter((m) => m.isMesh && m.name.startsWith('casas-') && !m.userData.aquecimento
    && m.position.x === x0 + 48 && m.position.z === z0 + 48)
}

// a caixa de longe do bloco (o que o Lote do casario cria), uma cópia no centro do bloco
function caixaDeLonge(x0, z0) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 1)
  im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x0 + 48, 0, z0 + 48))
  return im
}

// orçamento mínimo: cada chamada de atualizar faz um passo só (a primeira unidade da fila sempre roda)
const MINIMO = 1e-9

afterEach(() => { delete globalThis.Worker })

describe('montagem dos blocos de casas com orçamento por quadro', () => {
  it('R3: orçamento 0 monta o bloco inteiro no primeiro quadro, como antes', () => {
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    casas.atualizar(camera(48, 48), 1, cfgCom({ montagemOrcamentoMs: 0 }))
    const m = malhasDoBloco(casas, 0, 0)
    expect(m.length).toBeGreaterThan(0)
    expect(m.every((x) => x.visible)).toBe(true)
  })

  it('R3: sem cfg (a bancada do kit) também monta na hora', () => {
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    casas.atualizar(camera(48, 48))
    expect(malhasDoBloco(casas, 0, 0).length).toBeGreaterThan(0)
  })

  it('R1: com orçamento, o bloco não sai num quadro só; sai aos passos e aparece pronto', () => {
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const cfg = cfgCom({ montagemOrcamentoMs: MINIMO })
    const cam = camera(48, 48)
    casas.atualizar(cam, 1, cfg)
    expect(malhasDoBloco(casas, 0, 0).length).toBe(0)
    let quadros = 1
    while (!malhasDoBloco(casas, 0, 0).length && quadros < 500) { casas.atualizar(cam, 1, cfg); quadros++ }
    // 6 casas, vários passos cada (corpo, fachada, vãos, telhado, fundos) e a junção das pilhas
    expect(quadros).toBeGreaterThan(10)
    expect(quadros).toBeLessThan(500)
    const m = malhasDoBloco(casas, 0, 0)
    expect(m.every((x) => x.visible)).toBe(true)
    expect(casas.estadoMontagem().pendentes).toBe(0)
  })

  it('R2: a geometria pronta pela fila é igual à do caminho de antes (orçamento 0)', () => {
    const a = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    a.atualizar(camera(48, 48), 1, cfgCom({ montagemOrcamentoMs: 0 }))
    const b = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const cfg = cfgCom({ montagemOrcamentoMs: MINIMO })
    for (let q = 0; q < 500 && !malhasDoBloco(b, 0, 0).length; q++) b.atualizar(camera(48, 48), 1, cfg)
    const ma = malhasDoBloco(a, 0, 0)
    const mb = malhasDoBloco(b, 0, 0)
    expect(mb.map((m) => m.name)).toEqual(ma.map((m) => m.name))
    for (let k = 0; k < ma.length; k++) {
      const ga = ma[k].geometry, gb = mb[k].geometry
      expect(Object.keys(gb.attributes)).toEqual(Object.keys(ga.attributes))
      // igual número a número (toEqual em arrays deste tamanho leva mais de 5 s)
      for (const nome of Object.keys(ga.attributes)) {
        const x = ga.attributes[nome].array, y = gb.attributes[nome].array
        expect(y.length).toBe(x.length)
        let difere = 0
        for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) difere++
        expect(difere).toBe(0)
      }
      expect(gb.boundingSphere.center.toArray()).toEqual(ga.boundingSphere.center.toArray())
      expect(gb.boundingSphere.radius).toBe(ga.boundingSphere.radius)
      expect(mb[k].material.type).toBe(ma[k].material.type)
      expect(mb[k].castShadow).toBe(ma[k].castShadow)
    }
  })

  it('R4: a caixa de longe segura o lugar até o bloco ficar pronto, e some depois', () => {
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const im = caixaDeLonge(0, 0)
    casas.registrarLonge([im], false)
    const cfg = cfgCom({ montagemOrcamentoMs: MINIMO })
    const cam = camera(48, 48)
    casas.atualizar(cam, 1, cfg)
    casas.atualizar(cam, 1, cfg)
    expect(malhasDoBloco(casas, 0, 0).length).toBe(0)
    expect(im.visible).toBe(true)
    for (let q = 0; q < 500 && !malhasDoBloco(casas, 0, 0).length; q++) casas.atualizar(cam, 1, cfg)
    expect(malhasDoBloco(casas, 0, 0).length).toBeGreaterThan(0)
    expect(im.visible).toBe(false)
  })

  it('R6: o destino do teletransporte fica pronto antes do bloco de perto da câmera', () => {
    const casas = criarCasas(new THREE.Scene(), [...casasNoBloco(0, 0), ...casasNoBloco(960, 960)], [])
    const cfg = cfgCom({ montagemOrcamentoMs: MINIMO })
    const cam = camera(48, 48)
    casas.atualizar(cam, 1, cfg)
    casas.prefetch(960 + 48, 960 + 48)
    for (let q = 0; q < 1000 && !malhasDoBloco(casas, 960, 960).length; q++) casas.atualizar(cam, 1, cfg)
    expect(malhasDoBloco(casas, 960, 960).length).toBeGreaterThan(0)
    expect(malhasDoBloco(casas, 0, 0).length).toBe(0)
  })

  it('R7: o anel à frente monta o bloco antes de ele entrar no raio de perto (0 desliga)', () => {
    const cam = camera(48, -100) // 100 m do bloco: fora de perto (76 m), dentro do anel (76 + 96)
    const com = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    for (let q = 0; q < 50; q++) com.atualizar(cam, 1, cfgCom({ montagemOrcamentoMs: 50 }))
    const m = malhasDoBloco(com, 0, 0)
    expect(m.length).toBeGreaterThan(0)
    expect(m.every((x) => !x.visible)).toBe(true) // pronto, mas ainda longe: a caixa continua à vista
    const sem = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    for (let q = 0; q < 50; q++) sem.atualizar(cam, 1, cfgCom({ montagemOrcamentoMs: 50, montagemAnteciparM: 0 }))
    expect(malhasDoBloco(sem, 0, 0).length).toBe(0)
  })

  it('R8: a subida à placa respeita o orçamento de bytes do quadro (a primeira malha sempre passa)', () => {
    const casas = criarCasas(new THREE.Scene(), [...casasNoBloco(0, 0), ...casasNoBloco(96, 0)], [])
    const cfg = cfgCom({ montagemOrcamentoMs: 1000, montagemUploadMB: 1e-6 })
    const cam = camera(96, 48)
    casas.atualizar(cam, 1, cfg) // pede os dois
    casas.atualizar(cam, 1, cfg) // gera os dois; só um sobe
    const prontos = () => [malhasDoBloco(casas, 0, 0).length > 0, malhasDoBloco(casas, 96, 0).length > 0].filter(Boolean).length
    expect(prontos()).toBe(1)
    casas.atualizar(cam, 1, cfg)
    expect(prontos()).toBe(2)
  })

  it('R5: com Worker, a geração sai da thread do jogo e o resultado é o mesmo', async () => {
    const pedidos = []
    globalThis.Worker = class {
      constructor(url) { this.url = String(url) }
      postMessage(msg) {
        pedidos.push(msg)
        // o worker de verdade roda gerarBlocoInteiro (src/mundo/gerador-bloco.worker.js)
        const pilhas = gerarBlocoInteiro(msg.casas, msg.cx, msg.cz)
        queueMicrotask(() => this.onmessage({ data: { id: msg.id, pilhas } }))
      }
      terminate() {}
    }
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const cfg = cfgCom({ montagemOrcamentoMs: MINIMO, montagemWorker: true })
    const cam = camera(48, 48)
    casas.atualizar(cam, 1, cfg)
    casas.atualizar(cam, 1, cfg)
    expect(pedidos.length).toBe(1)
    expect(pedidos[0].casas.length).toBe(6)
    // o pedido leva só dados (clonável): nada de função nem objeto do three
    expect(() => structuredClone(pedidos[0])).not.toThrow()
    await new Promise((r) => setTimeout(r, 0))
    for (let q = 0; q < 5 && !malhasDoBloco(casas, 0, 0).length; q++) casas.atualizar(cam, 1, cfg)
    const mw = malhasDoBloco(casas, 0, 0)
    expect(mw.length).toBeGreaterThan(0)
    const ref = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    ref.atualizar(cam, 1, cfgCom({ montagemOrcamentoMs: 0 }))
    const mr = malhasDoBloco(ref, 0, 0)
    expect(mw.map((m) => m.name)).toEqual(mr.map((m) => m.name))
    for (let k = 0; k < mr.length; k++) expect(mw[k].geometry.attributes.position.array).toEqual(mr[k].geometry.attributes.position.array)
  })

  it('R5: o worker quebrado não trava o casario (a geração volta para a fila)', () => {
    globalThis.Worker = class {
      postMessage() { queueMicrotask(() => this.onerror?.(new Error('quebrou'))) }
      terminate() {}
    }
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const cfg = cfgCom({ montagemOrcamentoMs: 1000, montagemWorker: true })
    const cam = camera(48, 48)
    casas.atualizar(cam, 1, cfg)
    casas.atualizar(cam, 1, cfg)
    return new Promise((r) => setTimeout(r, 0)).then(() => {
      for (let q = 0; q < 5 && !malhasDoBloco(casas, 0, 0).length; q++) casas.atualizar(cam, 1, cfg)
      expect(malhasDoBloco(casas, 0, 0).length).toBeGreaterThan(0)
    })
  })

  it('R9: uma malha invisível por material das casas, para o pré-aquecimento do WebGPU', () => {
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const aq = casas.grupo.children.filter((m) => m.userData.aquecimento)
    expect(aq.length).toBe(5) // reboco, reboco do morro, peças, telhas, interior aceso
    expect(aq.every((m) => m.visible === false && m.castShadow && !m.userData.nuncaDesenha)).toBe(true)
    expect(new Set(aq.map((m) => m.material)).size).toBe(5)
    for (const m of aq) expect(Object.keys(m.geometry.attributes)).toEqual(['position', 'normal', 'color', 'aChao'])
  })
})
