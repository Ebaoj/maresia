// A pele de fora da cabeça do Tripo (02/12/2026). A malha do Tripo é uma superfície só, fechada: a pele do rosto,
// o couro cabeludo por baixo do cabelo e as dobras de dentro (globo do olho por trás da pálpebra, boca por dentro,
// narinas) estão todas ligadas. Para medir só a pele de fora, cada fatia horizontal (2 mm) é vista do seu centro:
// em cada fatia angular de 2°, fica o ponto de pele mais longe do centro e os que estão a até 2,5 mm dele.
// O cabelo não entra nessa conta (é outra classe), então o couro cabeludo é a pele de fora por baixo dele.
export function peleExterna(p, { passo = 0.002, ang = 2, tol = 0.0025 } = {}) {
  const n = p.length / 3, ok = new Uint8Array(n)
  const fatias = new Map()
  for (let i = 0; i < n; i++) { const f = Math.round(p[i * 3 + 1] / passo); if (!fatias.has(f)) fatias.set(f, []); fatias.get(f).push(i) }
  for (const idx of fatias.values()) {
    let cx = 0, cz = 0
    for (const i of idx) { cx += p[i * 3]; cz += p[i * 3 + 2] }
    cx /= idx.length; cz /= idx.length
    const nb = Math.round(360 / ang), rmax = new Float32Array(nb).fill(-1), bin = new Int32Array(idx.length), r = new Float32Array(idx.length)
    for (const [k, i] of idx.entries()) {
      const dx = p[i * 3] - cx, dz = p[i * 3 + 2] - cz
      bin[k] = Math.floor(((Math.atan2(dx, dz) / Math.PI / 2 + 1) % 1) * nb) % nb; r[k] = Math.hypot(dx, dz)
      if (r[k] > rmax[bin[k]]) rmax[bin[k]] = r[k]
    }
    for (const [k, i] of idx.entries()) if (r[k] > rmax[bin[k]] - tol) ok[i] = 1
  }
  return ok
}
