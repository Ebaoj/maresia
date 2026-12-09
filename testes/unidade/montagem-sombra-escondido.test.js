// Achado S2 da revisão da montagem com orçamento (docs/specs/2026-12-09-montagem-casas-orcamento.md).
//
// O bloco do anel à frente (montagemAnteciparM) e o do destino do teletransporte são publicados escondidos. Se as malhas
// dele entram já no registro dos parados (render/sombra-estatica.js), a assinatura dos estáticos muda (ela começa pelo
// tamanho do registro) e o cache-sombra-gpu.js redesenha o mapa dos parados de perto e o do sol: dois redesenhos por
// bloco antecipado em vez de um. A malha só entra no registro quando aparece pela primeira vez.
import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'

vi.mock('../../src/materiais.js', async (original) => ({ ...(await original()), texturizar: (m) => m }))
const { criarCasas } = await import('../../src/mundo/quarteirao.js')
const { assinaturaEstaticos, limparEstaticos, estaticosRegistrados } = await import('../../src/render/sombra-estatica.js')

function casasNoBloco(x0, z0, n = 6) {
  const l = []
  for (let i = 0; i < n; i++) l.push({ x: x0 + 12 + (i % 3) * 25, z: z0 + 15 + Math.floor(i / 3) * 30, w: 6 + (i % 4), d: 10, frente: [0, 1], rot: 0, cor: '#efe6d2', chao: 0, y: 0, h: 5 })
  return l
}
const cfgCom = (d = {}) => ({ mundo: { casasPerto: 70, casasDissolve: 6, dissolveCelula: 0.05 }, desempenho: { casasPorQuadro: 1, montagemOrcamentoMs: 4, montagemWorker: false, montagemAnteciparM: 96, montagemUploadMB: 16, ...d } })
const camera = (x, z) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, 2, z); return c }
const malhas = (casas, x0, z0) => casas.grupo.children.filter((m) => m.isMesh && m.name.startsWith('casas-') && !m.userData.aquecimento && m.position.x === x0 + 48 && m.position.z === z0 + 48)
const registradas = (lista) => lista.filter((m) => estaticosRegistrados().has(m)).length

describe('bloco publicado escondido não mexe na sombra estática (S2)', () => {
  it('o bloco do anel, pronto e escondido, não muda a assinatura dos parados', () => {
    limparEstaticos()
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    const cam = camera(48, -100) // fora de perto (76 m), dentro do anel (76 + 96)
    const antes = assinaturaEstaticos()
    for (let q = 0; q < 50; q++) casas.atualizar(cam, 1, cfgCom({ montagemOrcamentoMs: 50 }))
    const m = malhas(casas, 0, 0)
    expect(m.length).toBeGreaterThan(0)
    expect(m.every((x) => !x.visible)).toBe(true)
    expect(assinaturaEstaticos()).toBe(antes)
  })

  it('quando o bloco aparece, as malhas com sombra entram no registro (uma vez)', () => {
    limparEstaticos()
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    for (let q = 0; q < 50; q++) casas.atualizar(camera(48, -100), 1, cfgCom({ montagemOrcamentoMs: 50 }))
    const m = malhas(casas, 0, 0)
    expect(registradas(m)).toBe(0)
    casas.atualizar(camera(48, 48), 1, cfgCom({ montagemOrcamentoMs: 50 }))
    const comSombra = m.filter((x) => x.castShadow)
    expect(m.every((x) => x.visible)).toBe(true)
    expect(registradas(m)).toBe(comSombra.length)
    expect(comSombra.length).toBeGreaterThan(0)
    // sai e volta: nada é registrado de novo
    const n = estaticosRegistrados().size
    casas.atualizar(camera(48, -200), 1, cfgCom({ montagemOrcamentoMs: 50 }))
    casas.atualizar(camera(48, 48), 1, cfgCom({ montagemOrcamentoMs: 50 }))
    expect(estaticosRegistrados().size).toBe(n)
  })

  it('com orçamento 0 o bloco é registrado no quadro em que é montado, como antes', () => {
    limparEstaticos()
    const casas = criarCasas(new THREE.Scene(), casasNoBloco(0, 0), [])
    casas.atualizar(camera(48, 48), 1, cfgCom({ montagemOrcamentoMs: 0 }))
    const m = malhas(casas, 0, 0)
    expect(m.length).toBeGreaterThan(0)
    expect(registradas(m)).toBe(m.filter((x) => x.castShadow).length)
  })
})
