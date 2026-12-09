// A passada de oclusão (meia resolução, 12 amostras por pixel) só roda se alguém usa o resultado: o escurecer dos
// cantos (no visual Arcane, estilo.arcOclusao; fora dele, estilo.oclusao) ou a hachura dos cantos (hachuraOclusao).
// 02/12/2026: o Joabe desligou a sombra de contato e a hachura; com as duas em 0 a passada sai do quadro.
export function precisaOclusao(e) {
  const escurece = e.visual === 'arcane' ? (e.arcOclusao ?? e.oclusao) : e.oclusao
  return escurece > 0 || e.hachuraOclusao > 0
}
