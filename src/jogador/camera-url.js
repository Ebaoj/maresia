// Câmera escolhida pela URL, só nesta abertura (não grava no painel salvo).
// ?camera=baixa (Joabe, 02/12/2026: "a camera mais baixa, na altura dele"): a lente na altura dos olhos do neto
// (1,36 m, olhos a ~1,22 m), quase reta e mais perto. A câmera de sempre (alvo a 1 m, 5 m atrás, 0,22 rad para
// baixo) deixa a lente a ~2,1 m, olhando de cima.

const PRESETS = {
  baixa: { altura: 1.12, distancia: 3.2, pitch: 0.04 },
}

export function cameraDaUrl(busca = globalThis.location?.search || '') {
  const nome = new URLSearchParams(busca || '').get('camera')
  return PRESETS[nome] ? { ...PRESETS[nome] } : null
}

// altura da lente acima dos pés: o alvo (pés + altura) mais a subida da distância inclinada
export function alturaDaLente(c) { return c.altura + c.distancia * Math.sin(c.pitch) }
