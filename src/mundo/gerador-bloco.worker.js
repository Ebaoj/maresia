// O worker que gera a geometria de um bloco de casas (outubro: 3c24044; trazido sem o lote do BatchedMesh em 09/12/2026,
// docs/specs/2026-12-09-montagem-casas-orcamento.md).
//
// Com a pilha que escreve direto nos arrays, um bloco de 96 m leva 20 a 30 ms (T4, outubro): fatiado na thread do jogo
// isso ainda é um custo espalhado pelos quadros. Aqui o bloco é gerado fora da thread do jogo, com o mesmo código
// (src/mundo/casa1932.js), e a thread só cria as malhas com os arrays que chegam. A memória é transferida, não copiada.
//
// Pedido: { id, casas: [{ it, semente, simples }], cx, cz }. Resposta: { id, pilhas } (ver gerarBloco).
import { gerarBlocoInteiro } from './casa1932.js'

self.onmessage = (evento) => {
  const { id, casas, cx, cz } = evento.data
  const pilhas = gerarBlocoInteiro(casas, cx, cz)
  const transferir = []
  for (const p of Object.values(pilhas)) transferir.push(p.pos.buffer, p.nor.buffer, p.cor.buffer, p.chao.buffer)
  self.postMessage({ id, pilhas }, transferir)
}
