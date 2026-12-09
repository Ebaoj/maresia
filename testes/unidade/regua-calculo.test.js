// [leve-f1 R5] As contas da régua (scripts/regua.mjs): por lugar, triângulos, chamadas e os tempos de quadro andando
// (p50, p90, p99, máximo, quadros acima de 50 ms); e a comparação com as metas. A revisão achou o p90 faltando.
import { describe, expect, it } from 'vitest'
import { porLugarDe, conferirMetas } from '../../scripts/regua-calculo.mjs'

const LUGARES = ['coluna', 'leoes']
const contagens = { coluna: { triangulos: 4e6, chamadas: 700 }, leoes: { triangulos: 9e5, chamadas: 250 } }
const trechos = {
  coluna: { fps: 40, p50: 23.2, p90: 31, p99: 60, max: 120, acima50: 3 },
  leoes: { fps: 60, p50: 16.7, p90: 17.1, p99: 18, max: 20, acima50: 0 },
}
const METAS = {
  _origem: 'teste',
  primeiroQuadro_s: { max: 10, rotulo: 'abrir' },
  triangulos: { max: 1e6, rotulo: 'triângulos', porLugar: true },
  p50_ms: { max: 17.5, rotulo: 'p50', porLugar: true },
}

describe('régua: contas por lugar', () => {
  it('leva p50, p90, p99, máximo e quadros acima de 50 ms de cada lugar', () => {
    const r = porLugarDe(LUGARES, contagens, trechos)
    expect(r.coluna).toMatchObject({ triangulos: 4e6, chamadas: 700, p50_ms: 23.2, p90_ms: 31, p99_ms: 60, max_ms: 120, acima50: 3, fps: 40 })
    expect(r.leoes.p90_ms).toBe(17.1)
  })

  it('lugar sem medida fica com null (e falha a meta, não passa calado)', () => {
    const r = porLugarDe(['rua'], {}, {})
    expect(r.rua.triangulos).toBe(null)
    const { linhas, estourou } = conferirMetas(METAS, { primeiroQuadro_s: 5 }, r, ['rua'])
    expect(linhas.find((l) => l.medida.startsWith('triângulos')).ok).toBe(false)
    expect(estourou).toBe(2)
  })
})

describe('régua: metas', () => {
  it('confere cada meta, por lugar quando é por lugar, e conta as estouradas', () => {
    const r = porLugarDe(LUGARES, contagens, trechos)
    const { linhas, estourou } = conferirMetas(METAS, { primeiroQuadro_s: 21 }, r, LUGARES)
    expect(linhas.map((l) => [l.medida, l.ok])).toEqual([
      ['abrir', false],
      ['triângulos [coluna]', false], ['triângulos [leoes]', true],
      ['p50 [coluna]', false], ['p50 [leoes]', true],
    ])
    expect(estourou).toBe(3)
  })

  it('no modo só de fotos, as metas por lugar ficam de fora', () => {
    const { linhas } = conferirMetas(METAS, { primeiroQuadro_s: 5 }, {}, LUGARES, { soFotos: true })
    expect(linhas.map((l) => l.medida)).toEqual(['abrir'])
  })
})
