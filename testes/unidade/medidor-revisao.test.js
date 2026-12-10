// Achados da revisão do medidor repetível (?medir, docs/specs/2026-12-10-medidor-repetivel.md, seção "Achados da
// revisão"). Trazidos de /tmp/claude-1001/revisao-medidor/revisao-medidor-suspeitas.test.js; o S5 lá olhava um build
// em /tmp, aqui olha a fonte (o que o main importa de forma estática).
import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { detectarTetoTrinta, criarColeta } from '../../src/debug/medicao-conta.js'
import { criarMedicaoAoVivo } from '../../src/debug/medir-ao-vivo.js'
import { TECLAS_MEDIR } from '../../src/debug/percurso-medir.js'

const raiz = path.resolve(import.meta.dirname, '../..')

function jogoFalso(pronto = Promise.resolve()) {
  const pos = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z } }
  const m = {
    cfg: { tempo: { pausado: false, hora: 12 }, desempenho: { mostrarFps: false, resolucao: 1.25 } },
    teclas: Object.fromEntries(TECLAS_MEDIR.map((k) => [k, false])),
    jogador: { pos }, cam: { pitch: 0.22, yaw: 0 }, webgpu: false,
    governador: { degrau: 0, nome: 'cheio' }, pixelRatio: () => 1.25, pronto,
    // igual ao irPara real (main.js): muda cfg.tempo.hora
    irPara(x, z, yaw, hora) { pos.set(x, 0, z); m.cfg.tempo.hora = hora },
  }
  return m
}
function opcoes(relogio, extra = {}) {
  return { agora: () => (relogio.t += 16.7), mostrar: () => {}, progresso: () => {},
    rastreador: () => ({ quadro: () => null, parar: () => {} }), global: {}, documento: null,
    ambiente: { innerWidth: 1, innerHeight: 1, devicePixelRatio: 1, userAgent: 't', bateria: null }, ...extra }
}

describe('revisão do medidor repetível', () => {
  it('S1 teto de 30: custo 18 ms (acima de 16,7) num monitor de 60 Hz trava em 33,3 pelo vsync; não é o navegador', () => {
    expect(detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(18)).suspeito).toBe(false)
    expect(detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(14)).suspeito).toBe(false)
    expect(detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(8)).suspeito).toBe(true)
  })

  it('S1 sem cronômetro da placa (WebGL), o custo é só a CPU: o aviso sai como provável', () => {
    const r = detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(8), { cronometroPlaca: false })
    expect(r.suspeito).toBe(true)
    expect(r.certeza).toBe('provável')
    expect(r.mensagem).toMatch(/provável/)
    expect(detectarTetoTrinta(Array(300).fill(33.3), Array(300).fill(8)).certeza).toBe('forte')
    const c = criarColeta()
    for (let i = 0; i < 100; i++) c.quadro({ intervaloMs: 33.3, custoMs: 8, t: i, trecho: 'a', pos: [0, 0] })
    expect(c.resultado({ condicao: { cronometroPlaca: false } }).tetoTrinta.certeza).toBe('provável')
  })

  it('S2 prazo: carregamento que nunca termina não pode deixar a medição pendurada para sempre', async () => {
    const relogio = { t: 0 }
    const avisos = []
    const m = jogoFalso(new Promise(() => {}))
    const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, opcoes(relogio, { progresso: (t) => avisos.push(t) }))
    await new Promise((r) => setTimeout(r, 20))
    expect(String(avisos[0])).toMatch(/esperando o jogo carregar/)
    // 20 min de quadros desenhados (72 mil a 60 fps)
    for (let i = 0; i < 72000 && med.ativo; i++) { med.antes(); med.depois(16.7, 5) }
    expect(med.ativo).toBe(false)
    expect(med.resultado.prontoAtrasou).toBe(true)
  })

  it('S2 prazo total: a medição que passa de 6 vezes o tempo pedido termina com resultado parcial', async () => {
    const relogio = { t: 0 }
    const m = jogoFalso()
    const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, opcoes(relogio))
    await med.pronto
    med.antes(); med.depois(16.7, 5)
    relogio.t += 61000 // o relógio real andou 61 s com 1 quadro (prazo: 60 s para 10 s pedidos)
    med.antes(); med.depois(16.7, 5)
    expect(med.ativo).toBe(false)
    expect(med.resultado.parcial).toBe(true)
  })

  it('S3 a hora do jogo volta ao que era depois de medir', async () => {
    const m = jogoFalso()
    const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, opcoes({ t: 0 }))
    await med.pronto
    while (med.ativo) { med.antes(); med.depois(16.7, 5) }
    expect(m.cfg.tempo.hora).toBe(12)
    expect(m.cam.pitch).toBe(0.22)
  })

  it('S4 aba escondida no meio: o intervalo de 60 s fica fora e é contado à parte', async () => {
    const m = jogoFalso()
    const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, opcoes({ t: 0 }))
    await med.pronto
    let n = 0
    while (med.ativo) { med.antes(); med.depois(n++ === 300 ? 60000 : 16.7, 5) }
    const r = med.resultado
    expect(r.intervalo.max).toBeLessThan(60000)
    expect(r.abaEscondida).toEqual({ quadros: 1, piorMs: 60000 })
  })

  it('S4 visibilitychange: o quadro em que a aba saiu de vista fica fora, mesmo curto', async () => {
    const ouvintes = {}
    const doc = { hidden: false, addEventListener: (e, f) => { ouvintes[e] = f }, removeEventListener: (e) => { delete ouvintes[e] } }
    const m = jogoFalso()
    const med = criarMedicaoAoVivo(m, { segundos: 10, semente: 1932 }, opcoes({ t: 0 }, { documento: doc }))
    await med.pronto
    expect(typeof ouvintes.visibilitychange).toBe('function')
    let n = 0
    while (med.ativo) {
      if (n === 200) { doc.hidden = true; ouvintes.visibilitychange(); doc.hidden = false; ouvintes.visibilitychange() }
      med.antes(); med.depois(n++ === 200 ? 400 : 16.7, 5)
    }
    expect(med.resultado.intervalo.max).toBeLessThan(400)
    expect(med.resultado.abaEscondida.quadros).toBe(1)
    expect(ouvintes.visibilitychange).toBeUndefined() // desligado no fim
  })

  it('S5 o main importa de forma estática só um módulo pequeno, sem as contas nem o texto do quadro', () => {
    const main = fs.readFileSync(path.join(raiz, 'src/main.js'), 'utf8')
    const imp = main.match(/import \{ lerOpcoesMedir \} from '(\.\/debug\/[^']+)'/)
    expect(imp).toBeTruthy()
    expect(imp[1]).not.toBe('./debug/medicao-conta.js')
    const fonte = fs.readFileSync(path.join(raiz, 'src', imp[1].replace('./', '')), 'utf8')
    expect(fonte).not.toMatch(/segurando a taxa|textoResultado|Copiar resultado/)
    expect(fonte).not.toMatch(/^import /m)
  })
})
