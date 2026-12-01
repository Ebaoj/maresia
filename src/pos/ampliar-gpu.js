// Ampliar com qualidade no WebGPU (01/12/2026; regras em render/ampliar.js). O pós desenha a tela final num alvo do
// tamanho da cena (rtBaixa) e este passe amplia para a tela cheia:
// - 'fsr1': FSR 1 do three (EASU, que amplia seguindo a borda, e RCAS, a nitidez);
// (O SharpenNode sozinho não serve para ampliar: lê a entrada pixel a pixel na resolução dela e sairia quadriculado.)
// Os nós do three são carregados na primeira vez (import dinâmico: o WebGL não baixa nada disto); até chegarem, o pós
// desenha direto na tela, como antes. Ressalva: grão e reflexo de lente saem do passe da tela, então são ampliados
// junto (o pedido quer os dois em resolução cheia, depois de ampliar: próximo passo).

import * as THREE from 'three'

export class AmpliarGpu {
  constructor(W, material) {
    this.W = W
    this.rtBaixa = new W.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
    this.rtBaixa.texture.name = 'ampliar.baixa'
    this.uNitidez = W.uniform(0.2) // RCAS: 0 = máxima, 2 = nenhuma (padrão do three)
    this.mats = { fsr1: null }
    const fonte = W.texture(this.rtBaixa.texture)
    import('three/addons/tsl/display/FSR1Node.js').then(({ default: FSR1Node }) => {
      this.mats.fsr1 = material(W.nodeObject(new FSR1Node(fonte, this.uNitidez)))
    }).catch((e) => console.error('FSR 1 (WebGPU):', e))
  }

  tamanho(w, h) { this.rtBaixa.setSize(w, h) }

  // o alvo da tela final: o pequeno, quando o modo está pronto; senão a própria tela (null)
  alvo(modo) { return modo && this.mats[modo] ? this.rtBaixa : null }

  desenhar(filtro, modo) {
    if (modo && this.mats[modo]) filtro.passo(this.mats[modo], null)
  }
}
