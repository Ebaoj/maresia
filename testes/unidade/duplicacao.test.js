// Caça a duplicação (10/12/2026, pesquisa de boas práticas item 14; docs/ARQUITETURA.md): scripts/duplicacao.mjs acha
// blocos grandes repetidos entre arquivos de src/ (janelas de N linhas normalizadas, com hash). Fora do CI por ora.
import { describe, expect, it } from 'vitest'
import { linhasUteis, acharDuplicados, relatorio } from '../../scripts/duplicacao.mjs'

// um bloco de n linhas distintas, com recuo e variável própria
const bloco = (n, recuo = '  ', nome = 'x') =>
  Array.from({ length: n }, (_, i) => `${recuo}const ${nome}${i} = calcular(${i}, ${i * 3}) + ${nome}${i - 1 || 0}`)

describe('caça a duplicação (scripts/duplicacao.mjs)', () => {
  it('normaliza: tira linha vazia, comentário de linha inteira e linha só de fecha-chave, e junta os espaços', () => {
    const texto = ['// cabeçalho', '', 'function a() {', '    return   1 +  2', '  }', '/* bloco */', '  * meio', '*/', 'a()'].join('\n')
    const u = linhasUteis(texto)
    expect(u.map((l) => l.texto)).toEqual(['function a() {', 'return 1 + 2', 'a()'])
    expect(u.map((l) => l.n)).toEqual([3, 4, 9]) // número da linha no arquivo original (começa em 1)
  })

  it('acha um bloco de 15 linhas repetido entre dois arquivos, com recuo diferente, e diz onde está em cada um', () => {
    const repetido = bloco(15)
    const a = ['import x from "y"', 'function so_em_a() {}', ...repetido, 'export const fimA = 1'].join('\n')
    const b = ['// outro arquivo', '', 'let soEmB = 2', ...repetido.map((l) => '      ' + l.trim()), 'fimB()'].join('\n')
    const achados = acharDuplicados([{ caminho: 'src/a.js', texto: a }, { caminho: 'src/b.js', texto: b }], { janela: 8 })
    expect(achados).toHaveLength(1)
    const [d] = achados
    expect(d.linhas).toBe(15)
    expect(d.a).toEqual({ caminho: 'src/a.js', inicio: 3, fim: 17 })
    expect(d.b).toEqual({ caminho: 'src/b.js', inicio: 4, fim: 18 })
  })

  it('linha vazia ou comentário no meio de uma das cópias não quebra o bloco', () => {
    const repetido = bloco(12)
    const comBuraco = [...repetido.slice(0, 6), '', '  // um comentário a mais', ...repetido.slice(6)]
    const achados = acharDuplicados(
      [{ caminho: 'src/a.js', texto: repetido.join('\n') }, { caminho: 'src/b.js', texto: comBuraco.join('\n') }],
      { janela: 8 },
    )
    expect(achados).toHaveLength(1)
    expect(achados[0].linhas).toBe(12)
    expect(achados[0].b).toEqual({ caminho: 'src/b.js', inicio: 1, fim: 14 })
  })

  it('bloco menor que a janela não conta', () => {
    const curto = bloco(5)
    const achados = acharDuplicados(
      [{ caminho: 'src/a.js', texto: curto.join('\n') }, { caminho: 'src/b.js', texto: curto.join('\n') }],
      { janela: 8 },
    )
    expect(achados).toEqual([])
  })

  it('repetição dentro do mesmo arquivo fica de fora (o alvo é a cópia entre arquivos)', () => {
    const repetido = bloco(10)
    const a = [...repetido, 'meio()', ...repetido].join('\n')
    expect(acharDuplicados([{ caminho: 'src/a.js', texto: a }], { janela: 8 })).toEqual([])
  })

  it('os achados saem do maior para o menor, e o relatório diz arquivos, linhas e o total', () => {
    const grande = bloco(20, '  ', 'g')
    const pequeno = bloco(9, '  ', 'p')
    const achados = acharDuplicados(
      [
        { caminho: 'src/a.js', texto: [...pequeno, 'sep()', ...grande].join('\n') },
        { caminho: 'src/b.js', texto: [...grande, 'outro()', ...pequeno].join('\n') },
      ],
      { janela: 8 },
    )
    expect(achados.map((d) => d.linhas)).toEqual([20, 9])
    const texto = relatorio(achados, { janela: 8, arquivos: 2 })
    expect(texto).toContain('src/a.js:11-30')
    expect(texto).toContain('src/b.js:1-20')
    expect(texto).toContain('20 linhas')
    expect(texto).toContain('2 blocos repetidos')
  })
})
