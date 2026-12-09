// Material PBR da chave ?pbr=1 (docs/specs/2026-12-02-pbr-chave.md), irmão do MaterialPintado de arcane-tsl.js:
// - vértice: o mesmo do pintado (posicaoPintada: vento, cópias, virtual geometry, morph, esqueleto, âncora do pontilhado)
// - cor: a de sempre (mapa, cor por vértice e por cópia), o código extra do material (fachada...), o pontilhado da troca
//   de LOD, e por cima a textura REALISTA em três eixos (cor dividida pela média dela: o tom médio fica o do jogo)
// - aspereza e normal da textura realista em três eixos (normal pela mistura "whiteout")
// - luz: a física do three (MeshStandardNodeMaterial), sem faixas, sem pincelada, sem tom; os lampiões a gás entram
//   como luz própria (a mesma poça do pintado)
// - segunda saída (gLuz): um valor fixo, só para o MRT da cena continuar igual (o pós do PBR não lê)
// Etapa 2 (docs/specs/2026-12-02-pbr-etapa2.md), ganchos que só o PBR lê (o pintado não muda):
// - userData.tsl.corPbr: a cor do material no PBR, no lugar do tsl.cor (grama sem faixas, árvore sem o halo pintado)
// - userData.tsl.superficiePbr(ctx, { aspereza }): devolve { aspereza } (o vidro das fachadas, a areia molhada)
// - userData.pbr.translucidez (e translucidezAlt: só onde aTexAlt = 1): a luz do sol que atravessa a folha, somada
//   como luz própria quando o sol está atrás dela (sem olhar a sombra)

import { globais } from '../globais.js'
import { ref, modulo } from './gpu/comum.js'
import { tslFica } from './dissolver.js'
import { materialArcane, copiarPropriedades, posicaoPintada } from './arcane-tsl.js'
import { conjuntoPbr, pbrLigado, passosPbr, uPbrTom } from './pbr.js'

export { passosPbr }

// os números do painel (cfg.estilo.pbr*), repassados por sincronizarPbr a cada quadro
export const uPbr = { texForca: { value: 1 }, texMatiz: { value: 0 }, relevo: { value: 1 } }
export function sincronizarPbr(cfg) {
  const e = cfg.estilo
  uPbr.texForca.value = e.pbrTexForca ?? 1
  uPbr.texMatiz.value = e.pbrTexMatiz ?? 0
  uPbr.relevo.value = e.pbrRelevo ?? 1
  uPbrTom.exposicao.value = e.pbrExposicao ?? 1
  // o céu do PBR passa pelo inverso do ACES (ceu-pintado.js): com outro tom ele vai como está
  uPbrTom.ceuInverso.value = (e.pbrTom ?? 'agx') === 'aces' ? 1 : 0
}

let Classe = null

// quanto do sol atravessa a folha (antes do dia e da translucidez do material): s = para o sol, v = para a câmera,
// n = a normal da folha; tudo normalizado, no mundo. Só depende de o sol estar do outro lado da folha em relação à
// câmera: forte olhando para o sol através dela (atras) e um pouco quando o sol bate no lado que a câmera não vê
// (verso). Trocar n por -n não muda nada, então as duas faces acendem igual. Antes o verso usava a normal da face:
// na grama (duas faces, normal sempre para cima) a face de trás de metade das folhas acendia ~15% ao meio-dia, sem
// sol atrás (sal e pimenta, revisão da etapa 2)
export function pesoTranslucido(W, { s, v, n }) {
  const { pow, max, dot, sign } = W
  const atras = pow(max(dot(v.negate(), s), 0.0), 4.0)
  const verso = max(dot(n, s).mul(sign(dot(n, v))).negate(), 0.0)
  return atras.mul(0.7).add(verso.mul(0.3))
}

function criarClasse(W) {
  const { vec3, vec4, float, mix, max, dot, abs, pow, normalize, texture, positionWorld, diffuseColor, varyingProperty, mrt,
    attribute, step, min, smoothstep, cameraViewMatrix, faceDirection, materialRoughness, cameraPosition } = W
  const LUM = vec3(0.299, 0.587, 0.114)

  const paraLinear = (c) => mix(c.div(12.92), pow(c.add(0.055).div(1.055), vec3(2.4)), step(vec3(0.04045), c))
  // pesos dos três eixos pela normal no mundo (os mesmos do pintado)
  const pesos = (n) => {
    const w = pow(abs(n), vec3(4.0)).toVar()
    w.divAssign(w.x.add(w.y).add(w.z).add(1e-4))
    return w
  }
  // a cor da textura dividida pela média dela (matiz 0: o matiz do material manda) ou pela luminância da média (matiz
  // 1: o matiz da textura entra)
  const corNorm = (c, uv) => {
    // a cor vem crua (NoColorSpace, pbr.js) e vira linear aqui
    const s = paraLinear(texture(c.cor, uv).rgb)
    const m = vec3(...c.media)
    return mix(s.div(m), s.div(dot(m, LUM)), ref(uPbr.texMatiz))
  }
  // as três projeções do pintado (lado: zy e xy; topo: xz), cada conjunto com o próprio tamanho em metros
  const tri = (topo, lado, p, w, f) => {
    const pl = p.div(lado.metros), pt = p.div(topo.metros)
    return f(lado, pl.zy).mul(w.x).add(f(topo, pt.xz).mul(w.y)).add(f(lado, pl.xy).mul(w.z))
  }
  // normal em três eixos, mistura "whiteout": a normal de cada projeção somada à da geometria no plano da projeção
  const normalTri = (topo, lado, p, w, n) => {
    const r = ref(uPbr.relevo)
    const tn = (c, uv) => { const t = texture(c.normal, uv).xyz.mul(2.0).sub(1.0); return vec3(t.x.mul(r), t.y.mul(r), t.z) }
    const pl = p.div(lado.metros), pt = p.div(topo.metros)
    const tx = tn(lado, pl.zy), ty = tn(topo, pt.xz), tz = tn(lado, pl.xy)
    const nx = vec3(tx.xy.add(n.zy), abs(tx.z).mul(n.x))
    const ny = vec3(ty.xy.add(n.xz), abs(ty.z).mul(n.y))
    const nz = vec3(tz.xy.add(n.xy), abs(tz.z).mul(n.z))
    return normalize(nx.zyx.mul(w.x).add(ny.xzy.mul(w.y)).add(nz.mul(w.z)))
  }

  return class MaterialPbr extends W.MeshStandardNodeMaterial {
    constructor(original) {
      super()
      this.isMaterialPbr = true
      this.original = original
      this.pbrTex = null
      this.translucidez = 0
      this.translucidezAlt = false
      this.nMundo = varyingProperty('vec3', 'vNMundo')
      this.mrtNode = mrt({ gLuz: vec4(1.0, 0.0, 0.0, 1.0) })
    }

    // a three-virtual-geometry clona o material (new this.constructor().copy(this)): o original vai junto
    copy(fonte) {
      super.copy(fonte)
      if (fonte.original) this.original = fonte.original
      if (fonte.pbrTex !== undefined) this.pbrTex = fonte.pbrTex
      if (fonte.translucidez !== undefined) { this.translucidez = fonte.translucidez; this.translucidezAlt = fonte.translucidezAlt }
      return this
    }

    setupPosition(builder) { return posicaoPintada(this, W, builder) }

    // o pintado sem o pintor: cor de sempre, código extra do material, pontilhado, textura realista
    setupDiffuseColor(builder) {
      super.setupDiffuseColor(builder)
      const dis = this.original.userData.dissolver
      if (dis) tslFica(W, ref, dis, this.ancora || positionWorld, positionWorld).not().discard()
      const extra = this.original.userData.tsl
      const ctx = { W, builder, material: this.original }
      let rgb = diffuseColor.rgb
      const cor = extra?.corPbr || extra?.cor
      if (cor) rgb = cor(ctx, rgb)
      const tp = this.pbrTex
      if (tp) {
        const n = normalize(this.nMundo)
        const w = pesos(n)
        const p = this.pPintura || positionWorld
        let det = tri(tp.topo, tp.lado, p, w, corNorm)
        const alt = tp.alt ? step(0.5, attribute('aTexAlt', 'float')) : null
        if (alt) det = mix(det, tri(tp.alt, tp.alt, p, w, corNorm), alt)
        rgb = rgb.mul(mix(vec3(1.0), max(det, vec3(0.0)), ref(uPbr.texForca)))
        // aspereza da textura (a do material quando a força é 0)
        let asp = tri(tp.topo, tp.lado, p, w, (c, uv) => texture(c.aspereza, uv).r)
        if (alt) asp = mix(asp, tri(tp.alt, tp.alt, p, w, (c, uv) => texture(c.aspereza, uv).r), alt)
        this.roughnessNode = mix(materialRoughness, asp, ref(uPbr.texForca))
        // relevo: a normal da textura no mundo, levada para a vista (o normalNode do three é em espaço de vista)
        if (!this.normalNode) {
          const nLado = this.side === 2 ? n.mul(faceDirection) : n // 2 = DoubleSide
          let nW = normalTri(tp.topo, tp.lado, p, w, nLado)
          if (alt) nW = normalize(mix(nW, normalTri(tp.alt, tp.alt, p, w, nLado), alt))
          this.normalNode = normalize(cameraViewMatrix.mul(vec4(nW, 0.0)).xyz)
        }
      }
      if (extra?.superficiePbr) {
        const sp = extra.superficiePbr(ctx, { aspereza: this.roughnessNode || materialRoughness })
        if (sp?.aspereza) this.roughnessNode = sp.aspereza
      }
      diffuseColor.assign(vec4(rgb, diffuseColor.a))
    }

    // a luz do sol que atravessa a folha: forte olhando para o sol através dela, um pouco no verso virado para ele
    translucida() {
      const s = normalize(ref(globais.uSolDir))
      const v = normalize(cameraPosition.sub(positionWorld))
      const dia = smoothstep(0.0, 0.15, s.y).mul(float(1.0).sub(ref(globais.uNoite)))
      let k = pesoTranslucido(W, { s, v, n: normalize(this.nMundo) }).mul(dia).mul(this.translucidez)
      if (this.translucidezAlt) k = k.mul(step(0.5, attribute('aTexAlt', 'float')))
      return diffuseColor.rgb.mul(ref(globais.uSolCor)).mul(ref(globais.uSolInt)).mul(vec3(1.0, 1.0, 0.7)).mul(k).mul(1 / Math.PI)
    }

    setup(builder) {
      const extra = this.original.userData.tsl
      const ctx = { W, builder, material: this.original }
      // a normal própria do material (o metal: a da forma grande) vale para toda a luz
      this.normalNode = extra?.normal ? extra.normal(ctx) : null
      this.roughnessNode = null
      const emissivo = extra?.emissivo ? extra.emissivo(ctx, W.materialEmissive) : W.materialEmissive
      // lampiões a gás (cenografia.js): a mesma poça de luz quente do pintado, somada como luz própria
      const uvL = positionWorld.xz.sub(ref(globais.uLampMin)).div(ref(globais.uLampTam))
      const dentro = step(0.0, uvL.x).mul(step(uvL.x, 1.0)).mul(step(0.0, uvL.y)).mul(step(uvL.y, 1.0))
      const lamp = texture(globais.tLampioes.value, uvL)
      const dyL = positionWorld.y.sub(lamp.g)
      const faixaL = float(1.0).sub(smoothstep(0.3, 2.5, dyL)).mul(float(1.0).sub(smoothstep(4.5, 7.0, dyL.negate())))
      const uNoite = ref(globais.uNoite)
      const lampiao = diffuseColor.rgb.mul(ref(globais.uCorLamp)).mul(min(lamp.r, 0.8)).mul(faixaL).mul(uNoite).mul(1.5 / Math.PI)
        .mul(dentro).mul(step(0.01, uNoite))
      this.emissiveNode = this.translucidez > 0 ? emissivo.add(lampiao).add(this.translucida()) : emissivo.add(lampiao)
      return super.setup(builder)
    }
  }
}

// Material PBR equivalente a um material que passou por pintar()
export function materialPbr(m) {
  const W = modulo()
  if (!Classe) Classe = criarClasse(W)
  const nm = new Classe(m)
  copiarPropriedades(m, nm)
  const pbr = m.userData.pbr || {}
  nm.roughness = pbr.aspereza ?? 0.85
  nm.metalness = pbr.metalness ?? 0
  nm.translucidez = pbr.translucidez ?? 0
  nm.translucidezAlt = !!pbr.translucidezAlt
  const nomes = m.userData.texPintada?.nomes
  if (nomes) {
    const topo = conjuntoPbr(nomes.topo)
    const lado = conjuntoPbr(nomes.lado) || topo
    if (topo || lado) nm.pbrTex = { topo: topo || lado, lado, alt: conjuntoPbr(nomes.alt) }
  }
  return nm
}

// A troca de um material pintado no WebGPU (renderizador.js): o PBR com a chave, o pintado de sempre sem ela
export function materialDoPintado(m, pbr = pbrLigado()) {
  return pbr ? materialPbr(m) : materialArcane(m)
}
