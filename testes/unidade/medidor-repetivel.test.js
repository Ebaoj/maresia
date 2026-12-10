// Medidor repetível (?medir, docs/specs/2026-12-10-medidor-repetivel.md): o jogo publicado faz sozinho um percurso
// fixo e mostra p50/p90/p99/máximo do intervalo do rAF e do custo do quadro, os piores quadros, o fps médio, a
// condição (renderizador, tela, bateria, versão) e o aviso do teto de 30 fps. Sem ?medir, nada muda.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  percentil, resumir, contarAcima, piores, detectarTetoTrinta, lerOpcoesMedir, criarColeta, textoResultado,
} from '../../src/debug/medicao-conta.js'
import { planejarPercurso, comandosDoQuadro, HORA_MEDIR, DT_MEDIR, TECLAS_MEDIR } from '../../src/debug/percurso-medir.js'
import { criarMedicaoAoVivo } from '../../src/debug/medir-ao-vivo.js'

const raiz = path.resolve(import.meta.dirname, '../..')

describe('[R3] percentis e contagens', () => {
  it('percentil pelo posto (o valor abaixo do qual está p% dos quadros)', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1) // 1..100
    expect(percentil(v, 50)).toBe(50)
    expect(percentil(v, 90)).toBe(90)
    expect(percentil(v, 99)).toBe(99)
    expect(percentil([], 50)).toBe(0)
  })

  it('resumir dá p50, p90, p99, máximo e média', () => {
    const v = [...Array(98).fill(16), 40, 120]
    const r = resumir(v)
    expect(r).toEqual({ p50: 16, p90: 16, p99: 40, max: 120, media: +((98 * 16 + 160) / 100).toFixed(2) })
  })

  it('conta os intervalos acima de 33, 50 e 100 ms (estritamente acima)', () => {
    expect(contarAcima([16, 33, 34, 50, 51, 100, 101, 250])).toEqual({ 33: 5, 50: 3, 100: 2 })
  })

  it('os 5 piores, do pior para o melhor, com instante, trecho e posição', () => {
    const qs = [10, 90, 20, 70, 30, 80, 40, 60].map((ms, i) => ({ intervaloMs: ms, custoMs: ms / 2, t: i, trecho: 'praça', pos: [i, -i], pistas: [] }))
    const p = piores(qs, 5)
    expect(p.map((q) => q.ms)).toEqual([90, 80, 70, 60, 40])
    expect(p[0]).toMatchObject({ ms: 90, custoMs: 45, t: 1, trecho: 'praça', pos: [1, -1] })
  })
})

describe('[R5] teto de 30 fps', () => {
  it('intervalo em ~33 ms com custo bem abaixo: o navegador segura a taxa', () => {
    const r = detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(8))
    expect(r.suspeito).toBe(true)
    expect(r.mensagem).toMatch(/segurando a taxa em ~30 fps/)
    expect(r.dica).toMatch(/tomada/)
    expect(r.dica).toMatch(/chrome:\/\/settings\/performance/)
  })
  it('16,7 ms não é teto de 30', () => {
    expect(detectarTetoTrinta(Array(300).fill(16.7), Array(300).fill(8)).suspeito).toBe(false)
  })
  it('33 ms com custo de 30 ms é a placa que não dá conta, não o navegador', () => {
    expect(detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(30)).suspeito).toBe(false)
  })
})

describe('[R1][R7] ?medir', () => {
  it('sem ?medir não há medição', () => {
    expect(lerOpcoesMedir('')).toBe(null)
    expect(lerOpcoesMedir('?foto&pbr=1')).toBe(null)
    expect(lerOpcoesMedir('?medirX=3')).toBe(null)
  })
  it('?medir dá 120 s; ?medir=60 dá 60; fora de 10 a 1800 fica no limite; semente padrão 1932', () => {
    expect(lerOpcoesMedir('?medir')).toEqual({ segundos: 120, semente: 1932 })
    expect(lerOpcoesMedir('?medir=60')).toEqual({ segundos: 60, semente: 1932 })
    expect(lerOpcoesMedir('?medir=3').segundos).toBe(10)
    expect(lerOpcoesMedir('?medir=99999').segundos).toBe(1800)
    expect(lerOpcoesMedir('?medir=abc').segundos).toBe(120)
    expect(lerOpcoesMedir('?pbr=1&medir=45&semente=7')).toEqual({ segundos: 45, semente: 7 })
  })
  it('o main só carrega a medição por import() dentro do teste de ?medir e o passo normal não muda', () => {
    const main = fs.readFileSync(path.join(raiz, 'src/main.js'), 'utf8')
    expect(main).not.toMatch(/from ['"]\.\/debug\/medir-ao-vivo\.js['"]/)
    expect(main).toMatch(/if \(opcoesMedir\)[^\n]*import\(['"]\.\/debug\/medir-ao-vivo\.js['"]\)/)
    expect(main).toMatch(/opcoesMedir = lerOpcoesMedir\(location\.search\)/)
    // sem medição, o dt é o de sempre
    expect(main).toMatch(/passo\(dtMedir \?\? Math\.min\(real, 1 \/ 20\)\)/)
  })
})

describe('[R2] percurso fixo', () => {
  it('3 trechos, passo de 1/60 s, a mesma hora, o total de quadros do tempo pedido', () => {
    const p = planejarPercurso(60)
    expect(p.dt).toBe(DT_MEDIR)
    expect(DT_MEDIR).toBeCloseTo(1 / 60)
    expect(p.total).toBe(3600)
    expect(p.trechos.map((t) => t.nome)).toEqual(['praça do Ferreira', 'rua com casas', 'beira-mar'])
    for (const t of p.trechos) expect(t.hora).toBe(HORA_MEDIR)
    expect(p.trechos[0].inicio).toBe(0)
    expect(p.trechos.at(-1).fim).toBe(3600)
  })

  it('teleporte só no primeiro quadro de cada trecho; parado ao assentar; teclas sempre completas', () => {
    const p = planejarPercurso(30)
    const tele = []
    for (let n = 0; n < p.total; n++) {
      const c = comandosDoQuadro(p, n)
      expect(Object.keys(c.teclas).sort()).toEqual([...TECLAS_MEDIR].sort())
      if (c.teleporte) tele.push(n)
      if (c.assentando) expect(Object.values(c.teclas).every((v) => v === false)).toBe(true)
    }
    expect(tele).toEqual(p.trechos.map((t) => t.inicio))
    expect(comandosDoQuadro(p, p.total)).toBe(null)
    // cada trecho anda em algum momento
    for (const t of p.trechos) {
      let andou = false
      for (let n = t.inicio; n < t.fim; n++) if (comandosDoQuadro(p, n).teclas.frente) andou = true
      expect(andou).toBe(true)
    }
  })

  it('duas execuções com um jogo falso dão os mesmos teleportes e teclas, quadro a quadro', async () => {
    const rodar = async () => {
      const m = jogoFalso()
      const log = []
      m.irPara = (x, z, yaw, hora) => { log.push(['ir', x, z, yaw, hora]); m.jogador.pos.set(x, 0, z) }
      const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, opcoesTeste())
      await med.pronto
      let n = 0
      while (med.ativo && n < 10000) {
        const dt = med.antes()
        log.push(['t', JSON.stringify(m.teclas), dt])
        m.jogador.pos.x += m.teclas.frente ? 0.05 : 0
        med.depois(16.7, 6)
        n++
      }
      return log
    }
    const a = await rodar()
    const b = await rodar()
    expect(a.length).toBe(600 + 3) // 3 teleportes e um registro por quadro
    expect(a).toEqual(b)
  })
})

describe('[R3][R4][R6] resultado', () => {
  it('coleta: números, piores, descartados e por trecho', () => {
    const c = criarColeta()
    c.descartado({ intervaloMs: 200 })
    for (let i = 0; i < 100; i++) c.quadro({ intervaloMs: i === 50 ? 120 : 16, custoMs: 5, t: i / 60, trecho: i < 50 ? 'a' : 'b', pos: [i, 0], pistas: [] })
    const r = c.resultado({ condicao: { renderizador: 'webgpu' } })
    expect(r.quadros).toBe(100)
    expect(r.descartados).toEqual({ quadros: 1, piorMs: 200 })
    expect(r.intervalo.max).toBe(120)
    expect(r.custo.p50).toBe(5)
    expect(r.acima).toEqual({ 33: 1, 50: 1, 100: 1 })
    expect(r.piores[0]).toMatchObject({ ms: 120, trecho: 'b', pos: [50, 0] })
    expect(r.fpsMedio).toBeCloseTo(100 / ((99 * 16 + 120) / 1000), 1)
    expect(r.porTrecho.a.quadros).toBe(50)
    expect(r.porTrecho.b.andouM).toBe(49)
    expect(r.condicao.renderizador).toBe('webgpu')
    expect(r.tetoTrinta.suspeito).toBe(false)
  })

  it('a medição ao vivo devolve o resultado em window.__medicao, com condição e versão, e restaura o jogo', async () => {
    const m = jogoFalso()
    const global = {}
    let mostrado = null
    const aleatorioAntes = Math.random
    const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, { ...opcoesTeste(), global, mostrar: (r) => { mostrado = r } })
    await med.pronto
    expect(m.cfg.tempo.pausado).toBe(true)
    expect(Math.random).not.toBe(aleatorioAntes)
    while (med.ativo) { med.antes(); med.depois(33.3, 8) }
    const r = global.__medicao
    expect(r).toBeTruthy()
    expect(mostrado).toBe(r)
    for (const k of ['versao', 'percurso', 'condicao', 'intervalo', 'custo', 'acima', 'piores', 'fpsMedio', 'tetoTrinta', 'porTrecho', 'descartados', 'governador']) {
      expect(r).toHaveProperty(k)
    }
    expect(r.versao).toHaveProperty('commit')
    for (const k of ['renderizador', 'pixelRatio', 'janela', 'devicePixelRatio', 'userAgent', 'bateria']) expect(r.condicao).toHaveProperty(k)
    expect(r.condicao.renderizador).toBe('webgl')
    expect(r.percurso).toMatchObject({ segundos: 10, semente: 1932, hora: HORA_MEDIR })
    expect(r.tetoTrinta.suspeito).toBe(true)
    // o jogo volta ao normal
    expect(m.cfg.tempo.pausado).toBe(false)
    expect(Object.values(m.teclas).every((v) => v === false)).toBe(true)
    expect(Math.random).toBe(aleatorioAntes)
    expect(med.antes()).toBe(null)
    // texto curto para colar
    const txt = textoResultado(r)
    expect(txt).toMatch(/p50/)
    expect(txt).toMatch(/p99/)
    expect(txt).toMatch(/fps médio/)
    expect(txt).toMatch(/30 fps/)
  })
})

function jogoFalso() {
  const pos = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z } }
  const m = {
    cfg: { tempo: { pausado: false, hora: 12 }, desempenho: { mostrarFps: false, resolucao: 1.25 } },
    teclas: Object.fromEntries(TECLAS_MEDIR.map((k) => [k, false])),
    jogador: { pos },
    cam: { pitch: 0.22, yaw: 0 },
    webgpu: false,
    governador: { degrau: 0, nome: 'cheio' },
    pixelRatio: () => 1.25,
    pronto: Promise.resolve(),
    irPara(x, z) { pos.set(x, 0, z) },
  }
  return m
}

function opcoesTeste() {
  let t = 0
  return {
    agora: () => (t += 16.7),
    mostrar: () => {},
    progresso: () => {},
    rastreador: () => ({ quadro: () => null, parar: () => {} }),
    global: {},
    ambiente: { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2, userAgent: 'teste', bateria: null },
  }
}
