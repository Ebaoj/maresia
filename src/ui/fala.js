// Falas das cenas no estilo de quadrinho do HUD (docs/specs/2026-12-10-camada-narrativa.md, R10): balão sobre a
// cabeça de quem fala, com o nome; quem está fora da tela (ou a narração) vira caixa de legenda embaixo. Escolhas
// numeradas (teclas 1 a 9) e o papel legível em tela cheia (uma ficha, uma lista). Avança com E, Espaço ou Enter.
// Todo texto entra por textContent (roteiro nunca vira HTML).
// É a porta `hud` do diretor de cena: fala, escolhas, papel, fechar. atualizar() reposiciona o balão a cada quadro.

import * as THREE from 'three'

const _v = new THREE.Vector3()

function el(tag, classe, pai) {
  const e = document.createElement(tag)
  if (classe) e.className = classe
  pai?.appendChild(e)
  return e
}

export function criarFalas({ camera, raiz = document.getElementById('hud') }) {
  const balao = el('div', 'balao-fala', raiz)
  const nome = el('span', 'balao-fala-nome', balao)
  const texto = el('p', 'balao-fala-texto', balao)
  const seguir = el('span', 'balao-fala-seguir', balao)
  seguir.textContent = 'E ▸'

  const escolhas = el('ol', 'escolhas-fala', raiz)

  const papel = el('div', 'papel-tela', raiz)
  const folha = el('div', 'papel-folha', papel)
  const titulo = el('h2', 'papel-titulo', folha)
  const linhas = el('ul', 'papel-linhas', folha)
  const fechar = el('p', 'papel-fechar', folha)
  fechar.textContent = 'E fecha'

  let ponto = null

  function esconder() {
    balao.classList.remove('mostrar', 'embaixo')
    escolhas.classList.remove('mostrar')
    papel.classList.remove('mostrar')
  }

  function posicionar() {
    if (!balao.classList.contains('mostrar')) return
    if (!ponto) { balao.classList.add('embaixo'); return }
    const p = typeof ponto === 'function' ? ponto() : ponto
    _v.set(p.x, (p.y ?? 0) + 2.05, p.z).project(camera)
    const fora = _v.z > 1 || Math.abs(_v.x) > 0.92 || _v.y > 0.9 || _v.y < -0.75
    balao.classList.toggle('embaixo', fora)
    if (fora) return
    balao.style.left = `${(_v.x * 0.5 + 0.5) * innerWidth}px`
    balao.style.top = `${(-_v.y * 0.5 + 0.5) * innerHeight}px`
  }

  return {
    fala({ nome: n, texto: t, ponto: p }) {
      esconder()
      nome.textContent = n || ''
      nome.style.display = n ? '' : 'none'
      texto.textContent = t || ''
      ponto = p || null
      balao.classList.add('mostrar')
      posicionar()
    },
    escolhas(opcoes) {
      escolhas.replaceChildren()
      opcoes.slice(0, 9).forEach((o, i) => {
        const li = el('li', '', escolhas)
        const k = el('kbd', '', li)
        k.textContent = String(i + 1)
        li.appendChild(document.createTextNode(o.texto))
      })
      escolhas.classList.add('mostrar')
    },
    papel({ titulo: t, linhas: ls }) {
      esconder()
      titulo.textContent = t || ''
      linhas.replaceChildren()
      for (const l of ls || []) el('li', '', linhas).textContent = l
      papel.classList.add('mostrar')
    },
    fechar() {
      esconder()
      ponto = null
    },
    atualizar: posicionar,
  }
}
