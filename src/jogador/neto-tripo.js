// O neto feito no Tripo (02/12/2026), só para o Joabe julgar no jogo: ?netoTripo=pbr (o material do Tripo como
// veio: cor, aspereza e relevo reagindo à luz do jogo), ?netoTripo=toon (a textura do Tripo como cor no toon do
// jogo) ou ?netoTripo=ambos (os dois lado a lado). Estático, sem esqueleto. O arquivo fica na bancada e não vai
// para o jogo publicado: sem ele, nada aparece.
import * as THREE from 'three'
import { carregar } from './retarget.js'
import { toon } from '../materiais.js'

export const ARQUIVO_NETO_TRIPO = '/bancada/ref/tripo-u10.glb'
const ALTURA = 1.36 // m

export async function carregarNetoTripo(modo) {
  let g
  try { g = await carregar(ARQUIVO_NETO_TRIPO) } catch (e) { console.warn('Neto do Tripo: não carregou', e); return null }
  const raiz = g.raiz
  raiz.updateMatrixWorld(true)
  const caixa = new THREE.Box3().setFromObject(raiz)
  raiz.scale.multiplyScalar(ALTURA / (caixa.max.y - caixa.min.y))
  raiz.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    if (modo === 'toon') {
      const map = o.material.map
      if (map) map.colorSpace = THREE.SRGBColorSpace
      o.material = toon('#ffffff', { opacity: 0.5, blending: THREE.NoBlending, semCache: true, map })
    }
  })
  const base = new THREE.Group()
  base.add(raiz)
  base.position.y = -caixa.min.y * (ALTURA / (caixa.max.y - caixa.min.y))
  const fora = new THREE.Group()
  fora.add(base)
  return fora
}
