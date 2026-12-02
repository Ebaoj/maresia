// O rosto pintado da forma tripo (02/12/2026): os pontos do rosto medidos na frente do Tripo (ortográfica com grade
// de 1 cm, destilar/comparar.html?quem=tripo&vista=frente) e as cores amostradas na textura dele (cores.mjs).
// As cores da textura são albedo; o shader pinta a pele iluminada: pele = albedo x 0,87 (com essa conta a pele do
// neto e a do Tripo dão quase o mesmo número). A sombra, o lábio de cima e a íris escura seguem as razões do neto.
// node bancada/destilar/rosto.mjs  (reescreve ROSTO e CORES em cabeca-forma-tripo.js)
import { escrever } from './escrever-forma.mjs'
import { coresTripo } from './cores.mjs'
const ARQ = new URL('../cabeca-forma-tripo.js', import.meta.url)
const fonteAtual = (await import('node:fs')).readFileSync(ARQ, 'utf8')
const nota = fonteAtual.split('\n').filter((l) => l.startsWith('// ') && /Ajust|Tabelas ajustadas|Marcas|Rosto/.test(l)).map((l) => l.slice(3)).join('\n')
const { TABELAS } = await import(ARQ.href + '?' + Date.now())
const D = structuredClone(TABELAS)
// pontos (mm): o olho de 36 x 13 mm com o centro em x 37, h 104; a íris com 8 mm de raio; a sobrancelha de x 10 a 58
// na altura 130; as narinas em x 10, h 64; a boca de 64 mm de largura com a linha em h 45, o lábio de cima até 50,5
// e o de baixo até 36
D.ROSTO = { olho: { fx: 37, h: 104, meia: 18, cima: 7, baixo: 6, iris: 8 }, sobrancelha: { de: 10, ate: 58, h: 130 }, narina: { fx: 10, h: 64 }, boca: { meia: 32, h: 45, cima: 50.5, baixo: 36 } }
const C = coresTripo(), k = 0.87, x = (c, f = [1, 1, 1]) => c.map((v, i) => Math.round(v * k * f[i] * 1000) / 1000)
const pele = x(C.pele.cor)
D.CORES = {
  pele, sombra: pele.map((v, i) => Math.round(v * [0.635, 0.543, 0.55][i] * 1000) / 1000),
  labioBaixo: x(C.labio.cor), labioCima: x(C.labio.cor, [0.7, 0.62, 0.58]),
  iris: x(C.iris.cor), irisEscura: x(C.iris.cor, [0.4, 0.36, 0.35]), sobrancelha: x(C.sobrancelha.cor, [0.75, 0.75, 0.75]),
  cabelo: { meio: x(C.cabelo.cor), escuro: x(C.cabelo.cor, [0.55, 0.55, 0.6]), claro: x(C.cabelo.cor, [1.55, 1.6, 1.5]), casca: x(C.cabelo.cor, [0.38, 0.38, 0.42]) },
}
escrever(D, ARQ, nota)
console.log(JSON.stringify(D.CORES))
