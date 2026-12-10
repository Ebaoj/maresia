// Portas falsas do diretor de cena, para os testes da revisão (não é arquivo de teste: não termina em .test.js).
import { Elenco } from '../../src/narrativa/elenco.js'
import { EstadoHistoria } from '../../src/narrativa/estado.js'

export function portasFalsas() {
  const jogador = { x: 0, y: 0, z: 0, yaw: 0 }
  const elenco = new Elenco({ jogador: () => jogador })
  const nada = () => {}
  let pausado = false
  return {
    jogador,
    camera: { enquadrar: nada, mover: nada, cortar: nada, olharPara: nada, voltar: nada },
    elenco,
    hud: { fala: nada, escolhas: nada, papel: nada, fechar: nada },
    relogio: { pausado: () => pausado, parar: (p) => { pausado = p }, definir: nada },
    estado: new EstadoHistoria({ armazenamento: null }),
    controle: { tomado: false, tomar() { this.tomado = true }, devolver() { this.tomado = false } },
    resolver: (n) => (n === 'jogador' ? jogador : elenco.posicao(n)),
  }
}
