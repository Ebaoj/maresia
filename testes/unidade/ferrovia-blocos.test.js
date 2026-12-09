// Ferrovia em blocos maiores (01/12/2026, maresia-busca, E6): cada célula de 96 m da linha era um objeto (111 no
// total, 83 no passe principal da praça, ~9 us cada no processador). Em blocos de 384 m: as mesmas peças, menos objetos.
import { describe, it, expect, beforeAll } from 'vitest'
import * as THREE from 'three'

describe('ferrovia em blocos de 384 m', () => {
  let cena
  beforeAll(async () => {
    const terreno = await import('../../src/mundo/terreno.js')
    terreno.calcularAlturas()
    const { criarFerrovia } = await import('../../src/mundo/ferrovia1932.js')
    cena = new THREE.Scene()
    criarFerrovia(cena, terreno.alturaTerreno, null)
  }, 120000)

  const linhas = () => cena.children.filter((o) => o.name === 'ferrovia-linha')

  it('no máximo 30 objetos da linha (eram 111)', () => {
    expect(linhas().length).toBeGreaterThan(0)
    expect(linhas().length).toBeLessThanOrEqual(30)
  })

  it('as mesmas peças: o total de triângulos não muda (medido antes da mudança)', () => {
    const tri = linhas().reduce((s, o) => s + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, 0)
    expect(tri).toBe(TRI_ANTES)
  })

  it('cada bloco é parado, projeta e recebe sombra, e está na camada dos parados', () => {
    for (const o of linhas()) {
      expect(o.matrixAutoUpdate).toBe(false)
      expect(o.castShadow && o.receiveShadow).toBe(true)
      expect(o.layers.mask & 2).toBe(2)
    }
  })
})
const TRI_ANTES = 157356 // 01/12/2026, com as células de 96 m
