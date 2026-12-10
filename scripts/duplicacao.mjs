// Caça a duplicação (10/12/2026; pesquisa de boas práticas de 09/12, item 14; docs/ARQUITETURA.md).
// Acha blocos grandes de código repetidos ENTRE arquivos de src/: o defeito mais citado em jogo feito por agente é o
// conserto que entra numa cópia só. Sem dependência nova: só node.
//
// Uso: node scripts/duplicacao.mjs [--janela 10] [--pasta src] [--mostrar 30]
//   --janela   quantas linhas úteis seguidas iguais contam como repetição (padrão 10)
//   --pasta    onde procurar (padrão src); lê .js e .mjs
//   --mostrar  quantos blocos listar no relatório (padrão 30; o total sai sempre)
// Não está no CI (decisão de 10/12): é para rodar à mão antes de mexer num assunto e ver se ele tem cópia.
//
// Como funciona:
// 1. Cada arquivo vira a lista das linhas úteis: sem linha vazia, sem comentário de linha inteira (// e /* */), sem
//    linha só de chave, parêntese ou colchete, e com os espaços juntados (recuo diferente não esconde a cópia).
// 2. Cada janela de N linhas úteis seguidas vira um hash. Hash igual em dois arquivos é semente de repetição.
// 3. Cada semente cresce para a frente enquanto as linhas forem iguais; as sementes de dentro do bloco já achado
//    são descartadas. O tamanho do bloco é em linhas úteis; o lugar é dado nas linhas do arquivo original.

import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'

const SO_PONTUACAO = /^[\s{}()[\];,]*$/
const MAX_POR_HASH = 50 // tabela de dados repetida não explode em pares

// As linhas que contam, com o número da linha no arquivo original (começa em 1).
export function linhasUteis(texto) {
  const saida = []
  let emComentario = false
  const linhas = texto.split('\n')
  for (let k = 0; k < linhas.length; k++) {
    let l = linhas[k].trim()
    if (emComentario) {
      const fim = l.indexOf('*/')
      if (fim < 0) continue
      emComentario = false
      l = l.slice(fim + 2).trim()
    }
    if (l.startsWith('/*')) {
      const fim = l.indexOf('*/', 2)
      if (fim < 0) { emComentario = true; continue }
      l = l.slice(fim + 2).trim()
    }
    if (l.startsWith('//')) continue
    if (SO_PONTUACAO.test(l)) continue
    saida.push({ n: k + 1, texto: l.replace(/\s+/g, ' ') })
  }
  return saida
}

const hashDe = (linhas, i, janela) => {
  const h = createHash('sha1')
  for (let k = i; k < i + janela; k++) h.update(linhas[k].texto).update('\n')
  return h.digest('base64')
}

// arquivos: [{ caminho, texto }]. Devolve [{ linhas, a: { caminho, inicio, fim }, b: {...}, amostra }], do maior bloco
// para o menor. "a" é sempre o arquivo que veio antes na lista.
export function acharDuplicados(arquivos, { janela = 10 } = {}) {
  const uteis = arquivos.map((a) => linhasUteis(a.texto))
  const porHash = new Map()
  uteis.forEach((linhas, f) => {
    for (let i = 0; i + janela <= linhas.length; i++) {
      const h = hashDe(linhas, i, janela)
      let lista = porHash.get(h)
      if (!lista) porHash.set(h, (lista = []))
      if (lista.length < MAX_POR_HASH) lista.push({ f, i })
    }
  })

  const sementes = []
  for (const lista of porHash.values()) {
    if (lista.length < 2) continue
    for (let p = 0; p < lista.length; p++) {
      for (let q = p + 1; q < lista.length; q++) {
        const [x, y] = lista[p].f <= lista[q].f ? [lista[p], lista[q]] : [lista[q], lista[p]]
        if (x.f === y.f) continue // dentro do mesmo arquivo fica de fora
        sementes.push({ fa: x.f, ia: x.i, fb: y.f, ib: y.i })
      }
    }
  }
  sementes.sort((s, t) => s.fa - t.fa || s.fb - t.fb || s.ia - t.ia || s.ib - t.ib)

  const coberto = new Set()
  const achados = []
  for (const s of sementes) {
    const chave = `${s.fa}:${s.ia}:${s.fb}:${s.ib}`
    if (coberto.has(chave)) continue
    const A = uteis[s.fa]
    const B = uteis[s.fb]
    let len = 0
    while (s.ia + len < A.length && s.ib + len < B.length && A[s.ia + len].texto === B[s.ib + len].texto) len++
    if (len < janela) continue // hash igual com texto diferente (não deve acontecer)
    for (let m = 0; m + janela <= len; m++) coberto.add(`${s.fa}:${s.ia + m}:${s.fb}:${s.ib + m}`)
    achados.push({
      linhas: len,
      a: { caminho: arquivos[s.fa].caminho, inicio: A[s.ia].n, fim: A[s.ia + len - 1].n },
      b: { caminho: arquivos[s.fb].caminho, inicio: B[s.ib].n, fim: B[s.ib + len - 1].n },
      amostra: A[s.ia].texto.slice(0, 100),
    })
  }
  achados.sort((d, e) => e.linhas - d.linhas || d.a.caminho.localeCompare(e.a.caminho) || d.a.inicio - e.a.inicio)
  return achados
}

export function relatorio(achados, { janela, arquivos, mostrar = 30 } = {}) {
  const total = achados.reduce((s, d) => s + d.linhas, 0)
  const linhas = [
    `Caça a duplicação: ${arquivos} arquivos, janela de ${janela} linhas úteis.`,
    achados.length
      ? `${achados.length} blocos repetidos entre arquivos (${total} linhas úteis repetidas, contando cada par uma vez).`
      : 'Nenhum bloco repetido entre arquivos.',
  ]
  for (const d of achados.slice(0, mostrar)) {
    linhas.push(`- ${d.linhas} linhas: ${d.a.caminho}:${d.a.inicio}-${d.a.fim} = ${d.b.caminho}:${d.b.inicio}-${d.b.fim}`)
    linhas.push(`    começa com: ${d.amostra}`)
  }
  if (achados.length > mostrar) linhas.push(`(mais ${achados.length - mostrar} blocos; use --mostrar ${achados.length})`)
  return linhas.join('\n')
}

function listarJs(pasta) {
  const saida = []
  for (const nome of readdirSync(pasta).sort()) {
    const p = join(pasta, nome)
    if (statSync(p).isDirectory()) saida.push(...listarJs(p))
    else if (/\.m?js$/.test(nome)) saida.push(p)
  }
  return saida
}

function argumento(nome, padrao) {
  const i = process.argv.indexOf(`--${nome}`)
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const janela = Number(argumento('janela', 10))
  const pasta = argumento('pasta', 'src')
  const mostrar = Number(argumento('mostrar', 30))
  const arquivos = listarJs(pasta).map((p) => ({ caminho: relative(process.cwd(), p), texto: readFileSync(p, 'utf8') }))
  console.log(relatorio(acharDuplicados(arquivos, { janela }), { janela, arquivos: arquivos.length, mostrar }))
}
