// Casas de 1932 com geometria de verdade (nasceu como fatia vertical numa rua; hoje é todo o casario
// e, na variante simples, as casas do morro). Em vez de caixa com janela pintada:
//   - fachada com espessura e vãos recuados (porta e janela), alguns em arco abatido
//   - moldura saliente, peitoril, cunhais (pilastras nas quinas), embasamento
//   - folhas de madeira em 3D, fechadas, entreabertas ou abertas para a rua
//   - interior escuro e quente atrás dos vãos
//   - platibanda com cornija em degraus, ou beiral com telha canal (capa e canal)
//   - sacada de ferro em parte dos sobrados
//   - calçada alta com meio-fio (é um deck: o personagem sobe nela)
// As casas são juntadas por bloco de 96 m em 3 malhas (reboco, peças, interior): poucas chamadas de
// desenho, e o three pula o bloco inteiro fora da tela ou da sombra.
// A geometria da casa mora em casa1932.js (a mesma no worker); aqui ficam os materiais e a montagem dos blocos, com
// orçamento de tempo por quadro (docs/specs/2026-12-09-montagem-casas-orcamento.md).

import * as THREE from 'three'
import { pintar, gradienteToon, luzFixa, texturizar } from '../materiais.js'
import { globais } from '../globais.js'
import { CAL } from '../paleta.js'
import { adicionarDeck } from './colisao.js'
import { MuitoLonge } from './muito-longe.js'
import { TAM_LOD, instanciarEmBlocos } from './blocos.js'
import { registrarEstatico } from '../render/sombra-estatica.js'
import { ref } from '../render/gpu/comum.js'
import { marcarDissolver, faixasDissolver } from '../render/dissolver.js'
import { GLSL_DESGASTE, envelhecerTsl } from './desgaste.js'
import { GLSL_CASCA_MARCO, ligarCascaGlsl, cascaMarcoTsl } from './desgaste-marcos.js'
import { Pilha, PILHAS, planejarCasa, definirDeck, gerarBloco, gerarBlocoInteiro, loteParaGerar } from './casa1932.js'
import { criarFilaMontagem } from './fila-montagem.js'
import { criarAleatorio } from '../utils.js'
import { marcar } from '../debug/marcas.js'

// o kit de 1932 e os testes planejam a casa por aqui (src/mundo/kit1932.js, testes/unidade/kit1932.test.js)
export { planejarCasa }
// o deck da calçada vai para a colisão da thread do jogo (o worker não planeja)
definirDeck(adicionarDeck)

// rua de referência da fatia vertical (z ≈ 152, x -72 a -36): bom lugar para comparar com os filmes
export const FATIA = { x0: -73, x1: -35, z0: 134, z1: 170 }

// Material de reboco: cor por vértice, pincelada (pintar) e desgaste preso ao mundo:
// salitre subindo da base e cal descascada mostrando a taipa.
// marco = true: o reboco dos marcos de 1932, com a cal caída em metros e presa à forma (desgaste-marcos.js); a
// geometria traz aCaixa. As casas ficam com o programa de sempre.
function materialReboco(desgaste, marco = false) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradienteToon() })
  const chave = marco ? 'reboco-marcos' : 'reboco-casas'
  mat.onBeforeCompile = (sh) => {
    if (marco) ligarCascaGlsl(sh)
    sh.uniforms.uDesgQ = { value: desgaste }
    sh.uniforms.uTaipa = { value: new THREE.Color(CAL.taipa) }
    sh.uniforms.uArcDesgaste = globais.uArcDesgaste
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aChao; varying float vChaoQ; varying vec3 vMundoQ; varying vec3 vNormalQ;' + (marco ? '\nattribute vec4 aCaixa; varying vec3 vLocalQ; varying vec4 vCaixaQ;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundoQ = (modelMatrix * vec4(transformed, 1.0)).xyz; vNormalQ = normal; vChaoQ = aChao;' + (marco ? '\nvLocalQ = transformed; vCaixaQ = aCaixa;' : ''))
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMundoQ; varying vec3 vNormalQ; varying float vChaoQ; uniform float uDesgQ; uniform vec3 uTaipa; uniform float uArcDesgaste;
        float hashQ(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float ruidoQ(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hashQ(vec3(i, 1.0)), hashQ(vec3(i + vec2(1, 0), 1.0)), f.x), mix(hashQ(vec3(i + vec2(0, 1), 1.0)), hashQ(vec3(i + vec2(1, 1), 1.0)), f.x), f.y);
        }
        ${marco ? 'varying vec3 vLocalQ; varying vec4 vCaixaQ;' + GLSL_CASCA_MARCO : ''}
        ${GLSL_DESGASTE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (abs(vNormalQ.y) < 0.5) {
          float hq = vMundoQ.y - vChaoQ;
          float uq = vMundoQ.x + vMundoQ.z;
          // pinceladas de caiação: faixas largas da broxa, em várias direções por demão
          float broxa = ruidoQ(vec2(uq * 0.9 + hq * 0.35, hq * 5.5)) * 0.6 + ruidoQ(vec2(uq * 4.0, hq * 1.2 - uq * 0.6)) * 0.4;
          diffuseColor.rgb *= 0.95 + 0.1 * broxa;
          // degradê de pintura: mais clara e quente em cima, mais fria e escura embaixo
          diffuseColor.rgb *= mix(vec3(0.9, 0.9, 0.95), vec3(1.04, 1.02, 0.97), smoothstep(0.0, 7.0, hq));
          // salitre: mancha esverdeada subindo da calçada, borda irregular
          float alt = 0.6 + 0.9 * ruidoQ(vec2(uq * 0.5, 0.0));
          diffuseColor.rgb *= mix(vec3(0.76, 0.78, 0.7), vec3(1.0), smoothstep(alt * 0.5, alt, hq));
          // cal descascada: placas de taipa, mais embaixo
          float n = ruidoQ(vec2(uq * 0.22, hq * 0.3)) * 0.65 + ruidoQ(vec2(uq * 1.6, hq * 1.9)) * 0.35;
          float lim = mix(0.84, 0.7, uDesgQ) + 0.2 * smoothstep(0.3, 3.5, hq);
          // (a casca miúda de antes dá lugar à grande de desgaste.js quando arcDesgaste sobe)
          float casca = smoothstep(lim, lim + 0.015, n) * (1.0 - uArcDesgaste);
          // dentro: taipa com fiadas de tijolo e manchas; borda: o reboco grosso, claro em cima e com sombra embaixo
          float fiada = smoothstep(0.82, 0.9, fract(hq * 6.5)) * 0.25;
          vec3 miolo = uTaipa * (0.88 + 0.2 * ruidoQ(vec2(uq * 5.0, hq * 5.0))) * (1.0 - fiada);
          float aro = smoothstep(lim - 0.035, lim - 0.005, n) * (1.0 - casca);
          float ny = ruidoQ(vec2(uq * 0.22, (hq + 0.06) * 0.3)) * 0.65 + ruidoQ(vec2(uq * 1.6, (hq + 0.06) * 1.9)) * 0.35;
          float sombraAro = casca * (1.0 - smoothstep(lim, lim + 0.015, ny));
          diffuseColor.rgb = mix(diffuseColor.rgb, miolo, casca);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.08 + 0.03, aro);
          diffuseColor.rgb *= 1.0 - 0.35 * sombraAro;
          // escorrido vertical de chuva
          diffuseColor.rgb *= 1.0 - 0.07 * smoothstep(0.6, 0.9, ruidoQ(vec2(uq * 3.0, hq * 0.25)));
          // reboco envelhecido que se lê de longe (desgaste.js)
          float cascaE;
          diffuseColor.rgb = envelhecer(diffuseColor.rgb, hq, uq, uDesgQ, uArcDesgaste, uTaipa, cascaE);
        }`)
  }
  mat.customProgramCacheKey = () => chave
  mat.userData.tsl = rebocoTsl(desgaste, marco)
  return texturizar(pintar(mat, chave), { topo: 'cal', lado: 'cal', tam: 2.5, contraste: 2.5 }) // reboco caiado pintado (visual Arcane)
}

// Reboco e telhas em TSL, para o modo webgpu (motor F2, KAN-68): as mesmas contas, com a posição no mundo
// tirada como no GLSL (modelMatrix * posição crua, sem a matriz da cópia)
function rebocoTsl(desgaste, marco = false) {
  let V = null
  const vars = (W) => V || (V = { mundo: W.varyingProperty('vec3', 'vMundoQ'), normal: W.varyingProperty('vec3', 'vNormalQ'), chao: W.varyingProperty('float', 'vChaoQ'),
    ...(marco ? { local: W.varyingProperty('vec3', 'vLocalQ'), caixa: W.varyingProperty('vec4', 'vCaixaQ') } : {}) })
  const uTaipa = { value: new THREE.Color(CAL.taipa) }
  return {
    nome: 'reboco',
    posicao({ W }) {
      const v = vars(W)
      v.mundo.assign(W.modelWorldMatrix.mul(W.vec4(W.positionLocal, 1.0)).xyz)
      v.normal.assign(W.attribute('normal', 'vec3'))
      v.chao.assign(W.attribute('aChao', 'float'))
      if (marco) { v.local.assign(W.positionLocal); v.caixa.assign(W.attribute('aCaixa', 'vec4')) }
      return W.positionLocal
    },
    // peças do kit na three-virtual-geometry (KAN-73): posição e normal já no mundo; o chão da casa ainda não vai
    // com a peça (a vg não leva atributo próprio por cópia): salitre e degradê contam a partir de y = 0 (no jogo, a
    // altura do terreno sob a casa; M5)
    posicaoVg({ W, mundo, normalMundo }) {
      const v = vars(W)
      v.mundo.assign(mundo)
      v.normal.assign(normalMundo)
      v.chao.assign(W.float(0))
    },
    cor({ W }, rgb0) {
      const { Fn, vec2, vec3, float, abs, floor, fract, sin, dot, mix, smoothstep, If } = W
      const v = vars(W)
      const hashQ = (p) => fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))).mul(43758.5453))
      const ruidoQ = (p) => {
        const i = floor(p)
        const f0 = fract(p)
        const f = f0.mul(f0).mul(float(3.0).sub(f0.mul(2.0)))
        return mix(mix(hashQ(vec3(i, 1.0)), hashQ(vec3(i.add(vec2(1, 0)), 1.0)), f.x), mix(hashQ(vec3(i.add(vec2(0, 1)), 1.0)), hashQ(vec3(i.add(vec2(1, 1)), 1.0)), f.x), f.y)
      }
      const taipa = ref(uTaipa)
      return Fn(() => {
        const rgb = vec3(rgb0).toVar()
        If(abs(v.normal.y).lessThan(0.5), () => {
          const hq = v.mundo.y.sub(v.chao)
          const uq = v.mundo.x.add(v.mundo.z)
          // pinceladas de caiação: faixas largas da broxa
          const broxa = ruidoQ(vec2(uq.mul(0.9).add(hq.mul(0.35)), hq.mul(5.5))).mul(0.6).add(ruidoQ(vec2(uq.mul(4.0), hq.mul(1.2).sub(uq.mul(0.6)))).mul(0.4))
          rgb.mulAssign(broxa.mul(0.1).add(0.95))
          rgb.mulAssign(mix(vec3(0.9, 0.9, 0.95), vec3(1.04, 1.02, 0.97), smoothstep(0.0, 7.0, hq)))
          // salitre
          const alt = ruidoQ(vec2(uq.mul(0.5), 0.0)).mul(0.9).add(0.6)
          rgb.mulAssign(mix(vec3(0.76, 0.78, 0.7), vec3(1.0), smoothstep(alt.mul(0.5), alt, hq)))
          // cal descascada
          const n = ruidoQ(vec2(uq.mul(0.22), hq.mul(0.3))).mul(0.65).add(ruidoQ(vec2(uq.mul(1.6), hq.mul(1.9))).mul(0.35))
          const lim = float(mix(0.84, 0.7, desgaste)).add(smoothstep(0.3, 3.5, hq).mul(0.2))
          const casca = smoothstep(lim, lim.add(0.015), n).mul(float(1.0).sub(ref(globais.uArcDesgaste)))
          const fiada = smoothstep(0.82, 0.9, fract(hq.mul(6.5))).mul(0.25)
          const miolo = taipa.mul(ruidoQ(vec2(uq.mul(5.0), hq.mul(5.0))).mul(0.2).add(0.88)).mul(float(1.0).sub(fiada))
          const aro = smoothstep(lim.sub(0.035), lim.sub(0.005), n).mul(float(1.0).sub(casca))
          const hy = hq.add(0.06)
          const ny = ruidoQ(vec2(uq.mul(0.22), hy.mul(0.3))).mul(0.65).add(ruidoQ(vec2(uq.mul(1.6), hy.mul(1.9))).mul(0.35))
          const sombraAro = casca.mul(float(1.0).sub(smoothstep(lim, lim.add(0.015), ny)))
          rgb.assign(mix(rgb, miolo, casca))
          rgb.assign(mix(rgb, rgb.mul(1.08).add(0.03), aro))
          rgb.mulAssign(float(1.0).sub(sombraAro.mul(0.35)))
          // escorrido vertical de chuva
          rgb.mulAssign(float(1.0).sub(smoothstep(0.6, 0.9, ruidoQ(vec2(uq.mul(3.0), hq.mul(0.25)))).mul(0.07)))
          // reboco envelhecido que se lê de longe (desgaste.js)
          const cascaM = marco ? cascaMarcoTsl(W, ruidoQ, v, hq) : null
          rgb.assign(envelhecerTsl(W, ruidoQ, rgb, hq, uq, float(desgaste), ref(globais.uArcDesgaste), taipa, cascaM, cascaM ? W.materialColor : null).rgb)
        })
        return rgb
      })()
    },
  }
}

function telhasTsl() {
  let V = null
  const vars = (W) => V || (V = { mundo: W.varyingProperty('vec3', 'vMundoT'), norm: W.varyingProperty('vec3', 'vNormT') })
  return {
    nome: 'telhas',
    posicao({ W }) {
      const { mat3, normalize, modelWorldMatrix, attribute, vec4, positionLocal } = W
      const v = vars(W)
      const m = modelWorldMatrix
      v.mundo.assign(m.mul(vec4(positionLocal, 1.0)).xyz)
      v.norm.assign(normalize(mat3(m.element(0).xyz, m.element(1).xyz, m.element(2).xyz).mul(attribute('normal', 'vec3'))))
      return positionLocal
    },
    posicaoVg({ W, mundo, normalMundo }) {
      const v = vars(W)
      v.mundo.assign(mundo)
      v.norm.assign(normalMundo)
    },
    cor({ W }, rgb) {
      const { vec2, vec3, float, floor, fract, sin, dot, normalize, mix, smoothstep, step } = W
      const v = vars(W)
      const norm = v.norm
      const hashT = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453))
      const desce = normalize(norm.xz.add(vec2(1e-4)))
      const lado = vec2(desce.y.negate(), desce.x)
      const u = dot(v.mundo.xz, lado).div(0.23)
      const vv = dot(v.mundo.xz, desce).div(0.42).add(v.mundo.y.mul(0.6))
      const coluna = floor(u)
      const capa = coluna.sub(floor(coluna.div(2.0)).mul(2.0)) // mod do GLSL
      const fu = fract(u)
      const curva = sin(fu.mul(3.14159))
      const tom = hashT(vec2(coluna, floor(vv.add(capa.mul(0.5))))).mul(0.2).add(0.9)
      const t0 = rgb.mul(tom)
      const t1 = t0.mul(mix(curva.mul(0.18).add(0.7), curva.mul(0.22).add(0.9), capa))
      const t2 = t1.mul(float(1.0).sub(smoothstep(0.82, 0.98, fract(vv.add(capa.mul(0.5)))).mul(0.28)))
      const limo = hashT(floor(v.mundo.xz.mul(0.7))).mul(smoothstep(0.4, 0.0, norm.y.sub(0.75)))
      const t = mix(t2, t2.mul(vec3(0.72, 0.74, 0.62)), limo.mul(0.35))
      return mix(rgb, t, step(0.35, norm.y))
    },
  }
}

const TAM_BLOCO = TAM_LOD // o mesmo bloco das caixas de longe (registrarLonge acha a caixa pelo bloco)

// casario: itens do Lote 'casario'; morro: itens do Lote 'favela' (variante simples)
// Telha canal: colunas de capa (clara, abaulada) e canal (escuro), fiadas a cada ~40 cm, cada telha
// com seu tom, sujeira e limo mais embaixo. Direção tirada da própria inclinação de cada água.
function materialTelhas() {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradienteToon(), side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundoT; varying vec3 vNormT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundoT = (modelMatrix * vec4(transformed, 1.0)).xyz; vNormT = normalize(mat3(modelMatrix) * normal);')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMundoT; varying vec3 vNormT;
        float hashT(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 desce = normalize(vNormT.xz + vec2(1e-4));
        vec2 lado = vec2(-desce.y, desce.x);
        float u = dot(vMundoT.xz, lado) / 0.23;
        float v = dot(vMundoT.xz, desce) / 0.42 + vMundoT.y * 0.6;
        float coluna = floor(u);
        float capa = mod(coluna, 2.0);
        float fu = fract(u);
        float curva = sin(fu * 3.14159);
        float tom = 0.9 + 0.2 * hashT(vec2(coluna, floor(v + capa * 0.5)));
        vec3 t = diffuseColor.rgb * tom;
        t *= mix(0.7 + 0.18 * curva, 0.9 + 0.22 * curva, capa); // canal escuro, capa clara e abaulada
        t *= 1.0 - 0.28 * smoothstep(0.82, 0.98, fract(v + capa * 0.5)); // sombra da telha de cima
        float limo = hashT(floor(vMundoT.xz * 0.7)) * smoothstep(0.4, 0.0, vNormT.y - 0.75);
        t = mix(t, t * vec3(0.72, 0.74, 0.62), limo * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, t, step(0.35, vNormT.y));`)
  }
  mat.customProgramCacheKey = () => 'telhas-1932'
  mat.userData.tsl = telhasTsl()
  return texturizar(pintar(mat, 'telhas-1932'), { topo: 'telha', lado: 'telha', tam: 1.5 }) // telha canal pintada (visual Arcane)
}

// o reboco dos marcos de 1932 (obra1932.js): o das casas com a cal caída medida em metros (desgaste-marcos.js)
export function materialRebocoMarco(desgaste) { return materialReboco(desgaste, true) }

// os materiais das casas (o kit de 1932 usa os mesmos, KAN-73)
export function materiaisDasCasas() {
  return {
    reboco: materialReboco(0.4),
    rebocoMorro: materialReboco(0.85),
    pecas: texturizar(pintar(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradienteToon() }), 'toon-pintado'), { topo: 'madeira', lado: 'madeira', tam: 1 }), // portas, janelas, beirais
    telhas: materialTelhas(),
  }
}

// os nomes das malhas de cada pilha (a ordem de PILHAS é a ordem das malhas no grupo)
const NOME_MALHA = { reboco: 'casas-reboco', pecas: 'casas-pecas', interior: 'casas-interior', aceso: 'casas-interior-aceso', telhas: 'casas-telhas' }
const MB = 1048576

export function criarCasas(cena, casario, morro) {
  const { reboco: matReboco, rebocoMorro: matRebocoMorro, pecas: matPecas, telhas: matTelhas } = materiaisDasCasas()
  // a casa detalhada é a versão de perto da troca por pontilhado (render/dissolver.js); a caixa, a de longe
  for (const m of [matReboco, matRebocoMorro, matPecas, matTelhas]) marcarDissolver(m, -1, faixasDissolver.casas, 'bloco')
  const grupo = new THREE.Group()
  grupo.name = 'casas-1932'
  const blocos = new Map()
  const bloco = (it, simples) => {
    const k = `${simples ? 'm' : 'c'}${Math.floor(it.x / TAM_BLOCO)},${Math.floor(it.z / TAM_BLOCO)}`
    if (!blocos.has(k)) {
      const kx = Math.floor(it.x / TAM_BLOCO)
      const kz = Math.floor(it.z / TAM_BLOCO)
      blocos.set(k, { chave: k, simples, itens: [], malhas: [], longe: [], x0: kx * TAM_BLOCO, z0: kz * TAM_BLOCO, perto: false, montado: false })
    }
    return blocos.get(k)
  }
  // cada casa tem o próprio sorteio: montar agora ou depois (ou no worker) dá a mesma casa. O planejamento (altura,
  // fachada, deck da calçada) é feito aqui, na carga, para todas
  const todas = [...casario.map((it) => [it, false]), ...morro.map((it) => [it, true])]
  todas.forEach(([it, simples], i) => {
    const semente = 1932 + i * 7919
    planejarCasa(it, criarAleatorio(semente), simples)
    bloco(it, simples).itens.push({ it, semente, simples })
  })
  // interior aceso: escuro de dia, candeeiro quente à noite (não recebe luz; brilha no filtro)
  const matAceso = luzFixa(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.6, globais.uNoite)
  const materialDa = (nome, b) => (nome === 'reboco' ? (b.simples ? matRebocoMorro : matReboco) : nome === 'aceso' ? matAceso : nome === 'telhas' ? matTelhas : matPecas)
  // a malha fica centrada no bloco: a origem dela é a âncora da troca por pontilhado (render/dissolver.js, 'bloco')
  const centro = (b) => [b.x0 + TAM_BLOCO / 2, b.z0 + TAM_BLOCO / 2]
  const bytesDe = (dados) => {
    let n = 0
    for (const d of Object.values(dados)) n += d.pos.byteLength + d.nor.byteLength + d.cor.byteLength + d.chao.byteLength
    return n
  }

  // As malhas do bloco, com os arrays prontos (gerados aqui ou no worker, src/mundo/casa1932.js gerarBloco). A geometria e
  // a esfera saem iguais às do caminho de antes (testes/unidade/quarteirao-geometria.test.js); a esfera vem pronta, e o
  // three não percorre os vértices no quadro em que o bloco aparece.
  function publicar(b, dados) {
    const [cx, cz] = centro(b)
    const visivel = b.perto && !b.unidade?.suspenso
    for (const nome of PILHAS) {
      const d = dados[nome]
      if (!d) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3))
      g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3))
      g.setAttribute('color', new THREE.BufferAttribute(d.cor, 3))
      g.setAttribute('aChao', new THREE.BufferAttribute(d.chao, 1))
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(d.esfera.centro), d.esfera.raio)
      const m = new THREE.Mesh(g, materialDa(nome, b))
      m.name = NOME_MALHA[nome]
      m.castShadow = nome !== 'interior' && nome !== 'aceso'
      m.receiveShadow = true
      m.position.set(cx, 0, cz)
      m.updateMatrixWorld(true)
      m.visible = visivel
      grupo.add(m)
      b.malhas.push(m)
    }
    // S2 (revisão, 09/12): a malha entra no registro dos parados só quando aparece. Registrar o bloco escondido (anel,
    // destino do teletransporte) mudava a assinatura dos estáticos e o cache-sombra-gpu.js redesenhava o mapa dos
    // parados e o do sol duas vezes por bloco antecipado. Sem orçamento o bloco nasce visível: registra já, como antes
    b.semRegistro = true
    if (visivel) registrarMalhas(b)
    b.montado = true
    b.gerador = b.dados = null
    b.comCaixa = b.recorta = undefined // o laço refaz a caixa e o recorte neste quadro (sem um quadro de buraco)
    if (visivel) for (const m of b.longe) m.visible = false
  }
  function registrarMalhas(b) {
    if (!b.semRegistro) return
    b.semRegistro = false
    for (const m of b.malhas) registrarEstatico(m)
  }
  // o bloco inteiro de uma vez (montagemOrcamentoMs 0: como era antes)
  const montarBloco = (b) => publicar(b, gerarBlocoInteiro(b.itens, ...centro(b)))

  // ---- montagem com orçamento por quadro (docs/specs/2026-12-09-montagem-casas-orcamento.md) ----
  // Cada bloco pedido é uma unidade da fila: ou avança o gerador da geometria (sem worker) dentro do que sobra do
  // orçamento, ou publica as malhas com os arrays que o worker mandou. A publicação respeita o orçamento de bytes do
  // quadro (a subida para a placa acontece no primeiro desenho da malha).
  const fila = criarFilaMontagem()
  const agora = () => performance.now()
  let worker = null
  let workerQuebrado = false
  let emVoo = null // o bloco que o worker está gerando (um por vez)
  const esperamWorker = new Set()
  let bytesQuadro = 0
  let limiteBytes = 16 * MB
  let alvo = null // o destino do teletransporte (prefetch)

  function enfileirar(b, tipo) {
    fila.enfileirar(b.chave, (resto) => passo(b, resto), { prioridade: b.prioridade ?? 0, tipo })
  }
  function tentarPublicar(b) {
    const bytes = bytesDe(b.dados)
    if (bytesQuadro > 0 && bytesQuadro + bytes > limiteBytes) return
    bytesQuadro += bytes
    publicar(b, b.dados)
    fila.remover(b.chave)
  }
  function passo(b, resto) {
    if (b.montado) { fila.remover(b.chave); return }
    const t0 = agora()
    if (b.gerador) {
      let r
      do { r = b.gerador.next() } while (!r.done && agora() - t0 < resto)
      if (!r.done) return
      b.gerador = null
      b.dados = r.value
      enfileirar(b, 'publicar') // daqui em diante a unidade é barata: a fila aprende o custo pelo tipo
      if (agora() - t0 >= resto) return
    }
    if (b.dados) tentarPublicar(b)
  }
  function gerarAqui(b) {
    b.gerador = gerarBloco(b.itens, ...centro(b))
    enfileirar(b, 'gerar')
  }
  function quebrou(erro) {
    if (workerQuebrado) return
    workerQuebrado = true
    console.warn('casas: o worker da montagem falhou; a geometria volta a ser gerada na thread do jogo', erro?.message ?? erro)
    try { worker?.terminate() } catch { /* já foi */ }
    worker = null
    const voltam = [...esperamWorker]
    if (emVoo) voltam.push(emVoo)
    esperamWorker.clear()
    emVoo = null
    for (const b of voltam) if (!b.montado) gerarAqui(b)
  }
  function usarWorker(cfg) {
    if (workerQuebrado || cfg?.desempenho?.montagemWorker === false || typeof Worker === 'undefined') return false
    if (worker) return true
    try {
      worker = new Worker(new URL('./gerador-bloco.worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = (e) => {
        const b = emVoo
        if (!b || b.chave !== e.data?.id) return
        emVoo = null
        if (b.montado) return // montado sem orçamento enquanto esperava (a chave do painel mudou)
        b.dados = e.data.pilhas
        enfileirar(b, 'publicar')
      }
      worker.onerror = quebrou
      worker.onmessageerror = quebrou
      return true
    } catch (erro) {
      quebrou(erro)
      return false
    }
  }
  function despachar() {
    if (!worker || emVoo || !esperamWorker.size) return
    let b = null
    for (const x of esperamWorker) if (!b || x.prioridade < b.prioridade) b = x
    esperamWorker.delete(b)
    emVoo = b
    const [cx, cz] = centro(b)
    try {
      worker.postMessage({ id: b.chave, casas: b.itens.map((c) => ({ it: loteParaGerar(c.it), semente: c.semente, simples: c.simples })), cx, cz })
    } catch (erro) { quebrou(erro) }
  }
  function pedir(b, cfg, prioridade) {
    b.pedido = true
    b.prioridade = prioridade
    if (usarWorker(cfg)) esperamWorker.add(b)
    else gerarAqui(b)
  }
  // a chave mudou para 0 no meio: o que estava pendente sai da fila e é montado do jeito de antes
  function cancelar(b) {
    fila.remover(b.chave)
    esperamWorker.delete(b)
    b.gerador = b.dados = null
    b.pedido = false
  }

  // As malhas de aquecimento (R9): uma invisível por material das casas. Os blocos são montados depois do primeiro
  // desenho, e o preaquecerWebgpu (render/renderizador.js) só compila o que está na cena: sem elas o programa das casas
  // compilaria no quadro em que o primeiro bloco aparece. O preaquecer liga tudo para um desenho e devolve como estava.
  {
    const p = new Pilha()
    p.caixa(new THREE.Matrix4(), 0, 0, 0, 0.01, 0.01, 0.01, '#ffffff')
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p.pPos.slice(0, p.n * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(p.pNor.slice(0, p.n * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(p.pCor.slice(0, p.n * 3), 3))
    g.setAttribute('aChao', new THREE.BufferAttribute(p.pChao.slice(0, p.n), 1))
    for (const [mat, nome] of [[matReboco, 'reboco'], [matRebocoMorro, 'reboco-morro'], [matPecas, 'pecas'], [matTelhas, 'telhas'], [matAceso, 'aceso']]) {
      const m = new THREE.Mesh(g, mat)
      m.name = `casas-aquecimento-${nome}`
      m.visible = false
      m.castShadow = true
      m.receiveShadow = true
      m.position.set(0, -500, 0)
      m.userData.aquecimento = true
      grupo.add(m)
    }
  }
  // a câmera colide com caixas simples, uma por casa (invisíveis). Raio contra a malha detalhada
  // testava centenas de milhares de triângulos por quadro e derrubava o jogo para 40 ms.
  const caixas = []
  const eixo = new THREE.Vector3(0, 1, 0)
  for (const it of [...casario, ...morro]) {
    const f = it.fachada
    if (!f) continue
    caixas.push(new THREE.Matrix4().compose(
      new THREE.Vector3(it.x, f.chao, it.z),
      new THREE.Quaternion().setFromAxisAngle(eixo, f.ang),
      new THREE.Vector3(f.F, f.H + 0.8, f.D)
    ))
  }
  const geoCaixa = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const matInvisivel = luzFixa(new THREE.MeshBasicMaterial()) // nunca é desenhado; luzFixa só por contrato
  // nuncaDesenha: o pré-aquecimento do WebGPU (render/renderizador.js) não liga estas caixas
  for (const m of instanciarEmBlocos(grupo, geoCaixa, matInvisivel, caixas, null, { nome: 'casas-colisao-camera', sombra: false, recebe: false, solido: true, tam: TAM_LOD })) { m.visible = false; m.userData.nuncaDesenha = true }
  cena.add(grupo)
  const escuro = new THREE.Color('#4a3a30')
  const quente = new THREE.Color('#ffb860').multiplyScalar(2.2)
  // LOD por bloco: perto da câmera a casa detalhada; longe, a caixa com fachada pintada (Lote.criar).
  // Troca por pontilhado (27/10/2026, render/dissolver.js, modo 'bloco'): na faixa [PERTO - w, PERTO + w] da
  // distância da câmera ao bloco (cfg.mundo.casasPerto, casasDissolve) as duas versões do bloco ficam à vista e o
  // pontilhado preso ao mundo passa de uma para a outra enquanto se anda 2w metros, em vez de o bloco de 96 m trocar
  // inteiro num quadro. Antes de a detalhada estar montada, a caixa usa o material sem recorte (senão abriria buraco)
  let PERTO = 70
  let FAIXA = 6
  // de muito longe, as caixas de fachada pintada dos blocos se juntam por célula grande (muito-longe.js)
  const muitoLonge = new MuitoLonge(grupo, { nome: 'casas' })
  return {
    grupo,
    muitoLonge,
    // depois do registrarLonge do casario e do morro
    montarMuitoLonge() {
      for (const b of blocos.values()) {
        b.unidade = {
          x: b.x0 + TAM_BLOCO / 2, z: b.z0 + TAM_BLOCO / 2, r: TAM_BLOCO * Math.SQRT1_2,
          longe: b.longe,
          get todas() { return [...b.malhas, ...b.longe] },
          distancia: (camera) => Math.hypot(Math.max(b.x0 - camera.position.x, 0, camera.position.x - (b.x0 + TAM_BLOCO)), Math.max(b.z0 - camera.position.z, 0, camera.position.z - (b.z0 + TAM_BLOCO))),
          // volta ao estado de longe (a caixa à vista); o laço decide de novo neste quadro
          retomar: () => { b.perto = false; b.comCaixa = b.recorta = undefined; for (const m of b.malhas) m.visible = false; for (const m of b.longe) { m.visible = true; m.material = b.matLonge?.get(m) ?? m.material } },
        }
        muitoLonge.adicionar(b.unidade)
      }
      muitoLonge.montar()
    },
    // malhas instanciadas das caixas de longe (instanciarEmBlocos usa os mesmos blocos de 96 m)
    // matDissolver: a versão do material da caixa com a troca por pontilhado (render/dissolver.js)
    registrarLonge(malhas, simples, matDissolver = null) {
      const v = new THREE.Vector3()
      const mt = new THREE.Matrix4()
      for (const im of malhas) {
        im.getMatrixAt(0, mt)
        v.setFromMatrixPosition(mt)
        const b = blocos.get(`${simples ? 'm' : 'c'}${Math.floor(v.x / TAM_BLOCO)},${Math.floor(v.z / TAM_BLOCO)}`)
        if (b) {
          b.longe.push(im)
          im.visible = !(b.perto && b.montado)
          ;(b.matLonge ||= new Map()).set(im, im.material)
          if (matDissolver) (b.matDissolver ||= new Map()).set(im, matDissolver)
        } else im.visible = true
      }
    },
    // Fase 1: o destino do teletransporte (main.js irPara) entra na frente da fila
    prefetch(x, z) { alvo = { x, z } },
    // para o painel, o rastreador e os testes
    estadoMontagem() {
      let montados = 0
      for (const b of blocos.values()) if (b.montado) montados++
      return { pendentes: fila.pendentes + esperamWorker.size + (emVoo ? 1 : 0), montados, blocos: blocos.size, worker: !!worker }
    },
    // porQuadro (cfg.desempenho.casasPorQuadro): quantos blocos de casas detalhadas montar por quadro, sem orçamento
    // cfg.desempenho.montagemOrcamentoMs > 0: a montagem passa pela fila com esse orçamento (ms por quadro); 0, ou
    // sem cfg (a bancada do kit), monta o bloco inteiro no quadro em que ele entra, como era antes
    atualizar(camera, porQuadro = 2, cfg = null) {
      matAceso.color.copy(escuro).lerp(quente, globais.uNoite.value)
      if (!camera) return
      PERTO = cfg?.mundo?.casasPerto ?? 70
      FAIXA = Math.max(0, cfg?.mundo?.casasDissolve ?? 6)
      // sem faixa: a detalhada não recorta nada (a distância vai longe) e a troca volta a ser por bloco
      faixasDissolver.casas.value.set(FAIXA > 0 ? PERTO : 1e9, Math.max(FAIXA, 1e-3), cfg?.mundo?.dissolveCelula ?? 0.05, TAM_BLOCO)
      const cx = camera.position.x
      const cz = camera.position.z
      let montou = 0
      const entra = PERTO + FAIXA
      muitoLonge.atualizar(camera, entra + 8)
      const des = cfg?.desempenho
      const orcamento = cfg ? Math.max(0, des?.montagemOrcamentoMs ?? 4) : 0
      const antecipar = Math.max(0, des?.montagemAnteciparM ?? 96)
      // o trabalho da fila primeiro: o bloco que ficar pronto já tem a visibilidade decidida no laço deste quadro
      if (orcamento > 0) {
        bytesQuadro = 0
        limiteBytes = Math.max(0, des?.montagemUploadMB ?? 16) * MB
        const r = fila.processar({ orcamentoMs: orcamento })
        if (r.feitos) marcar('montagem', { feitos: r.feitos, ms: Math.round(r.ms * 10) / 10, resto: r.resto })
      }
      let destinoPendente = false
      for (const b of blocos.values()) {
        const dx = Math.max(b.x0 - cx, 0, cx - (b.x0 + TAM_BLOCO))
        const dz = Math.max(b.z0 - cz, 0, cz - (b.z0 + TAM_BLOCO))
        const d = Math.hypot(dx, dz)
        const perto = b.perto ? d < entra + 8 : d < entra // folga para não piscar na divisa
        if (orcamento > 0 && !b.montado) {
          // pede o bloco de perto, o do anel à frente (montagemAnteciparM) e o do destino do teletransporte; o mais
          // perto vai antes, e o destino antes de todos. Vale também para o bloco suspenso na célula de muito longe:
          // a malha nasce escondida e o laço decide quando ele voltar
          const dAlvo = alvo ? Math.hypot(Math.max(b.x0 - alvo.x, 0, alvo.x - (b.x0 + TAM_BLOCO)), Math.max(b.z0 - alvo.z, 0, alvo.z - (b.z0 + TAM_BLOCO))) : Infinity
          const noDestino = dAlvo < entra + antecipar
          if (noDestino) destinoPendente = true
          const prioridade = noDestino ? -1e6 + dAlvo : d
          if (!b.pedido) {
            if (perto || d < entra + antecipar || noDestino) pedir(b, cfg, prioridade)
          } else {
            b.prioridade = prioridade
            fila.mudarPrioridade(b.chave, prioridade)
          }
        }
        if (b.unidade?.suspenso) continue
        // a caixa ainda aparece (pontilhada) enquanto o bloco não entrou todo em PERTO - w
        const caixa = FAIXA > 0 && d > PERTO - FAIXA
        // sem orçamento: bloco perto e ainda não montado é montado agora (no máximo porQuadro por quadro; 25/10/2026:
        // cada bloco leva 150 a 300 ms na T4, e dois no mesmo quadro davam o pico de ~650 ms depois de um teleporte)
        if (orcamento <= 0 && perto && !b.montado) {
          if (montou >= porQuadro) continue
          if (b.pedido) cancelar(b)
          b.perto = true
          montarBloco(b)
          montou++
        }
        const comCaixa = !(perto && b.montado) || caixa
        const recorta = perto && b.montado && caixa
        if (perto === b.perto && comCaixa === b.comCaixa && recorta === b.recorta) continue
        b.perto = perto
        b.comCaixa = comCaixa
        b.recorta = recorta
        for (const m of b.malhas) m.visible = perto
        if (perto) registrarMalhas(b) // a primeira vez que o bloco aparece (S2)
        for (const m of b.longe) {
          m.visible = comCaixa
          m.material = (recorta ? b.matDissolver?.get(m) : null) ?? b.matLonge?.get(m) ?? m.material
        }
      }
      // o destino vale até os blocos dele ficarem prontos; depois a ordem volta a ser só a distância
      if (alvo && !destinoPendente) alvo = null
      // o worker leva um bloco por vez, o de menor prioridade (o destino e o mais perto primeiro)
      if (orcamento > 0) despachar()
    },
  }
}
