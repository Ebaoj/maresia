// Um documento falso para os testes em node que criam materiais com textura de canvas (texturaCanvas) ou textura
// carregada por <img> (texturizar): o canvas aceita qualquer desenho e não guarda nada; a imagem nunca carrega.
// Só serve para montar o material, não para ver a textura.

function contextoFalso() {
  const alvo = { canvas: null }
  const p = new Proxy(alvo, {
    get(t, k) {
      if (k in t) return t[k]
      if (k === 'data') return new Uint8ClampedArray(4 * 4 * 4)
      return () => p
    },
    set(t, k, v) { t[k] = v; return true },
  })
  return p
}

export function domFalso() {
  if (globalThis.document?.__falso) return
  globalThis.document = {
    __falso: true,
    createElement(tag) {
      if (tag === 'canvas') return { width: 1, height: 1, style: {}, getContext: (tipo) => (tipo === '2d' ? contextoFalso() : null), addEventListener() {}, removeEventListener() {} }
      return { style: {}, addEventListener() {}, removeEventListener() {} }
    },
    createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {}, set src(v) {} }),
  }
}
