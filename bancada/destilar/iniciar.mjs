// Primeira versão de cabeca-forma-tripo.js, só pelas medidas das fatias (sem ajuste).
// node bancada/destilar/iniciar.mjs medidas.json
import { readFileSync } from 'node:fs'
import { inicial, escrever } from './escrever-forma.mjs'
const D = inicial(JSON.parse(readFileSync(process.argv[2])))
Object.assign(D, {
  MARCAS: [], LADOS: [], MARCAS_LADO: [],
  GLOBO: { fx: 37, h: 104, rx: 16, ry: 12.5, rz: 12, frente: 101 }, // medido na frente do Tripo (olho de 36 x 13 mm)
  ORELHA: { h: 90, sz: 6, raiz: 22, a: 30, b: 16, abre: 0.45, base: 0.93 }, // relevo de lado: z -10 a 22, h 60 a 120
  PESCOCO: { topo: 30, comp: 100, larg: 44, alarga: -20, abre: 0.8, frente: 46, tras: -33, desce: -5, recua: 0.25, recuaTras: 0.4 },
  // medidos na frente do Tripo (ortográfica, grade de 1 cm): olho, sobrancelha, narinas e boca
  ROSTO: { olho: { fx: 37, h: 104, meia: 18, cima: 7, baixo: 6, iris: 8 }, sobrancelha: { de: 10, ate: 58, h: 130 }, narina: { fx: 10, h: 64 }, boca: { meia: 32, h: 45, cima: 50.5, baixo: 36 } },
  CORES: { pele: [0.63, 0.35, 0.2], sombra: [0.4, 0.19, 0.11], labioCima: [0.4, 0.18, 0.11], labioBaixo: [0.6, 0.29, 0.19], iris: [0.4, 0.22, 0.11], irisEscura: [0.16, 0.08, 0.045], sobrancelha: [0.11, 0.055, 0.035] },
})
escrever(D, new URL('../cabeca-forma-tripo.js', import.meta.url), 'Versão inicial: só as medidas das fatias, sem ajuste.')
