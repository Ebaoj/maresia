// Maresia: protótipo de cosy game numa cidade misturada de Fortaleza, Recife e Rio,
// com estética de quadrinho (3D desenhado como 2D).
// Este arquivo só liga as peças; cada sistema mora no seu módulo.

import * as THREE from 'three'
import { carregarConfig } from './config.js'
import { criarTelemetria } from './telemetria/gravador.js'
import { globais } from './globais.js'
import { linhaCosta, larguraPraia, distCosta } from './mundo/mapa.js'
import { VISTAS } from './mundo/marcos1932/vistas.js'
import { criarTerreno, alturaTerreno } from './mundo/terreno.js'
import { criarFerrovia } from './mundo/ferrovia1932.js'
import { criarOficinas1932 } from './mundo/oficinas1932.js'
import { ocupacao as ocupacaoLivre } from './mundo/ocupacao.js'
import { congelar } from './mundo/congelar.js'
import { criarContadorFps } from './ui/contador-fps.js'
import { criarRenderizador, prepararCenaWebgpu, preaquecerWebgpu, modulo as moduloWebgpu } from './render/renderizador.js'
import { ligarMotorPlaca, prepararMotorPlaca } from './render/motor-placa.js'
import { definirTamBloco, atualizarBlocosLonge } from './mundo/blocos.js'
import { definirMuitoLonge } from './mundo/muito-longe.js'
import { alturaChao } from './mundo/colisao.js'
import { criarCeu } from './mundo/ceu.js'
import { CacheSombra } from './render/cache-sombra.js'
import { CacheSombraGpu } from './render/cache-sombra-gpu.js'
import { PercursoTopo } from './render/percurso-topo.js'
import { novoQuadroEstaticos } from './render/sombra-estatica.js'
import { SombraPerto } from './render/sombra-perto.js'
import { criarMar } from './mundo/mar.js'
import { criarFaixas } from './mundo/faixas.js'
import { criarCidade, RECUSA } from './mundo/cidade.js'
import { criarMarcosCentro } from './mundo/marcos1932/index.js'
import { criarMarcosNorte } from './mundo/marcos-norte.js'
import * as ocup1932 from './mundo/ocupacao1932.js'
import { calcularChao1932 } from './mundo/chao1932.js'
import { criarFachadas } from './mundo/fachadas.js'
import { criarRua } from './mundo/rua.js'
import { criarPraca } from './mundo/praca.js'
import { criarBondes } from './mundo/bondes-malha.js'
import { criarArvores } from './mundo/arvores.js'
import { criarPessoas } from './mundo/pessoas.js'
import { criarAtores } from './mundo/atores.js'
import { criarHorizonte } from './mundo/horizonte.js'
import { criarTelhadosLonge } from './mundo/telhados-longe.js'
import { criarMarcos } from './mundo/marcos.js'
import { criarPraia } from './mundo/praia.js'
import { criarCoqueiros } from './mundo/vegetacao.js'
import { criarQuintal1932 } from './mundo/quintal1932.js'
import { criarVida1932 } from './mundo/vida1932.js'
import { criarGrama } from './mundo/grama.js'
import { criarCenografia } from './mundo/cenografia.js'
import { criarUrubu1932 } from './mundo/urubu1932.js'
import { criarVilas } from './mundo/vilas.js'
import { criarObjetosFatia, FOGAREIROS } from './mundo/fatia-objetos.js'
import { criarParticulas } from './mundo/particulas.js'
import { criarAleatorio } from './utils.js'
import { criarMapa } from './ui/mapa.js'
import { trechosJogo } from './mundo/fortaleza1932.js'
import { criarToque } from './mundo/toque.js'
import { criarAreia } from './mundo/areia.js'
import { criarChaoSolto } from './mundo/chao-solto.js'
import { criarFisica } from './mundo/fisica.js'
import { distCosta as distCostaAreia, larguraPraia as larguraPraiaAreia } from './mundo/mapa.js'
import { Jogador } from './jogador/controle.js'
import { carregarCorpo } from './jogador/corpo.js'
import { definirTonsLuz } from './materiais.js'
import { definirFormaArvores } from './mundo/especies.js'
import { atualizarVento } from './mundo/vento-arvores.js'
import { atualizarLodArvores } from './mundo/lod-arvores.js'
import { CameraTerceiraPessoa } from './jogador/camera.js'
import { criarInteracoes } from './jogador/interacoes.js'
import { carregarAvo } from './jogador/avo.js'
import { carregarNetoTripo } from './jogador/neto-tripo.js'
import { Aranhaverso } from './pos/aranhaverso.js'
import { AranhaversoGpu } from './pos/aranhaverso-gpu.js'
import { ResolucaoDinamica } from './render/resolucao-dinamica.js'
import { modoAmpliar, pixelRatioTela } from './render/ampliar.js'
import { GovernadorQualidade, aplicarDegrau, Transicao } from './render/governador.js'
import { criarCustoQuadro } from './render/custo-quadro.js'
import { lerOpcoesMedir } from './debug/opcoes-medir.js'
import { instalarSombraLeve, procurarSombraLeve } from './render/simplificar.js'
import { tetoPixel } from './qualidade.js'
import { atualizarCorte } from './render/corte-tela.js'
import { criarHud } from './ui/hud.js'
// camada de narrativa: só o teste de "precisa?" é importado direto; a máquina vem por import dinâmico (R13)
import { precisaNarrativa } from './narrativa/url.js'
import { criarPainel } from './ui/painel.js'
import { criarSom } from './audio.js'
import { marcar as marcarEvento } from './debug/marcas.js'
import { lerChavePbr, ligarPbr, pbrLigado, precarregarPbr } from './render/pbr.js'
import { sincronizarPbr } from './render/pbr-tsl.js'
import { AmbientePbr } from './render/ambiente-pbr.js'

const cfg = carregarConfig()
definirTonsLuz(cfg.estilo.visual === 'arcane' ? 'liso' : cfg.estilo.tonsLuz) // antes de qualquer material ser criado (Arcane: as faixas são do pintor de luz)
definirFormaArvores(cfg.arvores) // a forma das árvores pintadas (recarregar): antes de qualquer espécie ser montada
const canvas = document.getElementById('tela')
// WebGL de sempre ou WebGPU (cfg.desempenho.renderizador, motor F1, KAN-67): criado no começo de iniciar(),
// porque o WebGPU espera a placa responder
let renderer
let webgpu = false
let preaquecido = false

// a cena nunca se move; congelada, ela para de obrigar todos os filhos a refazer a matriz do mundo
const cena = congelar(new THREE.Scene())
// O jogo atualiza as matrizes uma vez por quadro, em passo(). No WebGPU o three chamaria cena.updateMatrixWorld()
// em todo render() (passe principal + passe de sombra aninhado): 1,2 ms + 0,9 ms por quadro na T4, porque 1.232
// objetos ainda têm matrixAutoUpdate (747 ossos de 25 esqueletos etc.)
cena.matrixWorldAutoUpdate = false
const camera = new THREE.PerspectiveCamera(cfg.camera.fov, innerWidth / innerHeight, 0.3, 6000)

const teclas = { frente: false, tras: false, esquerda: false, direita: false, correr: false, girarEsq: false, girarDir: false }
const MAPA_TECLAS = {
  KeyW: 'frente', ArrowUp: 'frente',
  KeyS: 'tras', ArrowDown: 'tras',
  KeyA: 'esquerda', ArrowLeft: 'esquerda',
  KeyD: 'direita', ArrowRight: 'direita',
  ShiftLeft: 'correr', ShiftRight: 'correr',
  KeyZ: 'girarEsq', KeyC: 'girarDir',
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

async function iniciar() {
  await esperar(50) // deixa a capa de carregamento aparecer antes do trabalho pesado
  ;({ renderer, webgpu } = await criarRenderizador(cfg, canvas))
  // chave de teste ?pbr=1 (render/pbr.js): visual realista, só no WebGPU e só nesta abertura (no WebGL é ignorada)
  ligarPbr(webgpu && lerChavePbr())
  if (lerChavePbr() && !webgpu) console.warn('o PBR só vale no WebGPU: no WebGL o jogo abre pintado')
  const texturasPbr = pbrLigado() ? precarregarPbr() : null // as 9 realistas, prontas antes do primeiro quadro
  ligarMotorPlaca(webgpu && cfg.desempenho.motorPlaca) // antes de criar o mundo: instanciarEmBlocos consulta

  const tempos = {}
  let tMarca = performance.now()
  const marcar = (nome) => { const t = performance.now(); tempos[nome] = Math.round(t - tMarca); tMarca = t }
  definirTamBloco(cfg.desempenho.tamBloco, cfg.desempenho.copiasMinBloco, cfg.desempenho.tamBlocoMax)
  definirMuitoLonge(cfg) // a camada de muito longe dos blocos de LOD (mundo/muito-longe.js)
  await ocup1932.carregarOcupacao1932() // a planta de 1932: onde havia lote, onde era rua (o terreno pergunta isso)
  marcar('ocupacao')
  calcularChao1932() // o chão da cidade: rua, quintal e o rodeiro da carroça (depende da planta)
  marcar('chao')
  const terreno = criarTerreno(cena, cfg)
  marcar('terreno')
  const { mapaAltura } = terreno
  const ceu = criarCeu(cena, cfg)
  const ambientePbr = pbrLigado() ? new AmbientePbr(renderer, cena, moduloWebgpu()) : null // luz de céu de verdade no PBR
  // sombra de perto (21/10/2026): mapa pequeno e denso em volta do jogador, misturado ao do sol (render/sombra-perto.js)
  const sombraPerto = new SombraPerto({ cena, sol: ceu.sol, cfg, W: webgpu ? moduloWebgpu() : null })
  const toque = criarToque(renderer, mapaAltura, cfg)
  const mar = criarMar(cena, mapaAltura, cfg, toque.publico)
  // calçadão e avenida saíram em 1932 (criarFaixas fica no código para referência)
  void criarFaixas
  const { predios, casas, grade, quadras, frente } = criarCidade(cena, cfg)
  // os marcos do centro (Coluna da Hora, cinemas, Excelsior, Leões, Mercado de Ferro): src/mundo/marcos1932/
  const marcos1932 = criarMarcosCentro(cena, cfg)
  const marcosNorte = criarMarcosNorte(cena, cfg) // a velha Sé, a Estação Central e o Passeio Público de 1932
  const urubu = criarUrubu1932(cena, cfg) // o Campo do Urubu: galpões, redes, cozinha, portão, registro, cerca, trilho e a gente
  const ferrovia = criarFerrovia(cena, alturaTerreno, ocupacaoLivre) // a via férrea de 1932 no traçado da planta (ferrovia1932.js)
  criarOficinas1932(cena, alturaTerreno, cfg.mundo.oficinas) // os prédios das Oficinas da RVC, ao lado do campo (oficinas1932.js)
  marcar('cidade')
  criarFachadas(cena, predios)
  marcar('fachadas')
  const marcos = criarMarcos(cena)
  const praia = criarPraia(cena)
  const casasPalha = criarVilas(cena)
  const nObjetosFatia = criarObjetosFatia(cena, casasPalha) // fatia vertical: densidade na altura do personagem
  void nObjetosFatia
  // A praça vem antes da rua: assim os canteiros, o coreto e os lampiões já estão
  // reservados na grade de ocupação, e nenhum poste da rua cai em cima
  criarPraca(cena, cfg) // a Praça do Ferreira de 1932 com o coreto (só quando a reforma está desligada)
  const lugares = criarRua(cena, predios, grade)
  // a cenografia vem depois da rua: os lampiões a gás de coluna das ruas (rua.js) entram no mesmo mapa de luz
  const cenografia = criarCenografia(cena, predios.filter((p) => p.tipo === 'casario'), marcos1932.lampioes)
  lugares.bancos.push(...marcos1932.bancos) // os bancos de ferro das praças dos marcos: dá para sentar
  marcar('rua')
  criarBondes(cena) // os trilhos das linhas de bonde da Light sobre a rede viária de 1932
  const vida1932 = criarVida1932(cena, cfg, predios) // carroças, jumentos, carga, potes, varais e o fio do bonde
  marcar('vida')
  criarArvores(cena, predios, grade)
  marcar('arvores')
  const { coqueiros, pecas } = criarCoqueiros(cena, cfg)
  marcar('coqueiros')
  const quintal1932 = criarQuintal1932(cena, cfg, pecas) // as árvores dos quintais de 1932, atrás das casas
  marcar('quintal')
  const pessoas = criarPessoas(cena, grade, cfg)
  const horizonte = criarHorizonte(cena)
  const telhadosLonge = criarTelhadosLonge(cena, cfg) // a silhueta dos telhados de 1932 até o horizonte
  const grama = criarGrama(cena, mapaAltura, cfg, toque.publico)
  marcar('grama')
  const areia = criarAreia(cena, renderer, mapaAltura, cfg)
  marcar('areia')
  const chaoSolto = criarChaoSolto(cena, cfg) // pedrisco, conchas, torrões e touceiras secas perto da câmera
  marcar('chaoSolto')
  const fisica = await criarFisica(cena, cfg, { coqueiros, toque, areia })
  marcar('fisica')

  // começa na Praça do Ferreira (pedido do Joabe, 27/10/2026), do lado leste da praça, olhando para a Coluna da
  // Hora (a vista do conceito praca-ferreira.png, marcos1932/vistas.js). ?inicio=praia volta ao começo antigo: a
  // Praia de Iracema, entre as jangadas, olhando para o oeste (o porto)
  const naPraia = new URLSearchParams(location.search).get('inicio') === 'praia'
  let inicio, yawInicio, yawCamInicio
  if (naPraia) {
    const x0 = (trechosJogo.praiaIracema[0] + trechosJogo.praiaIracema[1]) / 2
    const z0 = linhaCosta(x0) + larguraPraia(x0) + 3.5
    inicio = new THREE.Vector3(x0, alturaChao(x0, z0), z0)
    yawInicio = -Math.PI / 2
    yawCamInicio = Math.PI / 2
  } else {
    const v = VISTAS.colunaHora
    inicio = new THREE.Vector3(v.x, alturaChao(v.x, v.z), v.z)
    yawCamInicio = v.yaw // a câmera olha para -(sen yaw, cos yaw); o jogador, para o mesmo lado
    yawInicio = v.yaw + Math.PI
  }
  const jogador = new Jogador(cena, cfg, inicio, yawInicio)
  let atores = null
  let clipesCorpo = null // os movimentos do corpo novo, para os bonecos das cenas (narrativa/elenco-visual.js)
  const carregamentos = [] // modelos em segundo plano (a foto justa espera todos)
  // corpo novo (esqueleto padrão + mocap do Mixamo): carrega em segundo plano e substitui o boneco antigo
  if (cfg.personagem.corpoNovo) {
    carregamentos.push(carregarCorpo({ modelo: cfg.personagem.modeloJogador, chapeu: cfg.personagem.chapeu, rostoDesenhado: cfg.personagem.rostoNeto, estiloRosto: cfg.personagem.estiloRostoNeto, ombros: cfg.personagem.ombros, folgaCamisa: cfg.personagem.folgaCamisa, roupaJolt: cfg.personagem.roupaJolt, fisicaRoupa: cfg.personagem }).then((c) => {
      if (!c) return
      jogador.trocarCorpo(c)
      clipesCorpo = c.clipes
      // a gente mais próxima vira ator animado, com os mesmos movimentos (mundo/atores.js)
      atores = criarAtores(cena, pessoas, c.clipes, { passadaAndar: c.passadas.andar || 1.4, vat: webgpu && cfg.desempenho.atoresVat, quantos: cfg.personagem.quantosAtores })
    }).catch((e) => console.error('Corpo novo:', e)))
  }
  // o avô parado perto de onde o jogo começa, de frente para o neto (para julgar o modelo com o filtro)
  let avo = null
  if (cfg.personagem.avo) {
    carregamentos.push(carregarAvo({ movimento: cfg.personagem.avoMovimento, rostoDesenhado: cfg.personagem.rostoAvo, estiloRosto: cfg.personagem.estiloRostoNeto }).then((a) => {
      if (!a) return
      const x = inicio.x - 2.6, z = inicio.z + 0.9
      a.raiz.position.set(x, alturaChao(x, z), z)
      a.raiz.rotation.y = Math.PI / 2 // olha para +x, para onde o neto começa
      cena.add(a.raiz)
      avo = a
      if (window.maresia) window.maresia.avo = a
    }).catch((e) => console.error('Avô:', e)))
  }
  // segundo avô para comparar (o do Tripo), 1,2 m ao lado do primeiro
  let avo2 = null
  if (cfg.personagem.avoTripo) {
    // o do Tripo vem de coluna reta (17/10/2026): a postura de velho vem só do movimento
    carregamentos.push(carregarAvo({ movimento: cfg.personagem.avoTripoMovimento, arquivo: '/arte/finais/avo-tripo.glb' }).then((a) => {
      if (!a) return
      const x = inicio.x - 2.6, z = inicio.z + 2.1
      a.raiz.position.set(x, alturaChao(x, z), z)
      a.raiz.rotation.y = Math.PI / 2
      cena.add(a.raiz)
      avo2 = a
      if (window.maresia) window.maresia.avo2 = a
    }).catch((e) => console.error('Avô do Tripo:', e)))
  }
  // o neto do Tripo para julgar no jogo (?netoTripo=pbr|toon|ambos), parado na frente de onde o jogo começa
  const netoTripo = new URLSearchParams(location.search).get('netoTripo')
  if (netoTripo) {
    const modos = netoTripo === 'ambos' ? ['pbr', 'toon'] : [netoTripo]
    modos.forEach((modo, i) => carregamentos.push(carregarNetoTripo(modo).then((n) => {
      if (!n) return
      const x = inicio.x + 2.2, z = inicio.z - 0.6 + i * 1.2
      n.position.set(x, alturaChao(x, z), z)
      n.rotation.y = -Math.PI / 2 // de frente para o jogador
      cena.add(n)
    }).catch((e) => console.error('Neto do Tripo:', e))))
  }
  const cam = new CameraTerceiraPessoa(camera, canvas, cfg, yawCamInicio)
  const interacoes = criarInteracoes({ jogador, fisica, lugares, camera })
  // partículas (visual Arcane): fumaça dos fogareiros, poeira, borrifo da arrebentação, pó no ar
  const particulas = criarParticulas(cena, renderer, camera)
  const rndFx = criarAleatorio(41)
  let esperaBorrifo = 0
  const ondaFila = [] // jatos de uma onda quebrando, um atrás do outro
  const VENTO_FX = new THREE.Vector3(-1, 0, -0.35).normalize()
  // filtro de quadrinho: o mesmo nos dois renderizadores (no webgpu, as passadas em TSL)
  const pos = webgpu
    ? new AranhaversoGpu(renderer, cena, camera, cfg, globais)
    : new Aranhaverso(renderer, cena, camera, cfg, globais)
  pos.coletarExcecoes()
  pos.focarEm(cam.alvo) // autofoco da profundidade de campo: o ponto que a câmera segue
  // F4 (KAN-74): sombra dos objetos parados em cache, no WebGL e no WebGPU; liga em cfg.mundo.cacheSombra e vale ao vivo
  const cacheSombra = webgpu ? new CacheSombraGpu(renderer, cena, camera, ceu.sol, cfg, moduloWebgpu()) : new CacheSombra(renderer, cena, camera, ceu.sol, cfg)
  // sombra leve da gente animada (27/10/2026, render/simplificar.js): só no WebGL (o WebGPU desenha a sombra por outro caminho)
  if (!webgpu && cfg.desempenho.sombraLeve !== false) {
    instalarSombraLeve(renderer)
    Promise.allSettled(carregamentos).then(() => procurarSombraLeve(cena))
  }
  ceu.usarCache(cacheSombra)
  sombraPerto.luz.userData.cacheSombraVizinho = cacheSombra // WebGPU: o mapa de perto desenha os parados também
  // percurso do topo (01/12/2026, render/percurso-topo.js): matrizes sem entrar nas árvores congeladas, e as sombras de
  // quem se mexe sem percorrer o que só tem parados
  const percurso = new PercursoTopo(cena)
  cacheSombra.percurso = percurso
  if (import.meta.env.DEV && !webgpu) {
    // todo material da cena precisa escrever a saída de luz (gLuz); avisa se algum esqueceu
    const faltando = new Set()
    cena.traverse((o) => {
      if (!o.material) return
      for (const mt of [].concat(o.material)) {
        const ok = mt.userData.luzMRT || (mt.fragmentShader && mt.fragmentShader.includes('gLuz'))
        if (!ok) faltando.add(`${mt.type} em ${o.name || o.type}`)
      }
    })
    if (faltando.size) console.warn('Materiais sem saída de luz:', [...faltando])
    window.__materiaisSemLuz = [...faltando]
    // shader que não compila some da tela sem aviso visível: depois dos primeiros quadros, lista os quebrados
    setTimeout(() => {
      const quebrados = renderer.info.programs
        .filter((pr) => pr.diagnostics && !pr.diagnostics.runnable)
        .map((pr) => `${(pr.cacheKey || '').split(',').pop()}: ${(pr.diagnostics.fragmentShader.log || pr.diagnostics.vertexShader.log || '').split('\n')[0]}`)
      if (quebrados.length) console.error('Shaders que não compilaram:', quebrados)
      window.__shadersQuebrados = quebrados
    }, 4000)
  }
  const hud = criarHud(camera)
  const mapa = criarMapa({ casasPalha })
  const som = criarSom(cfg)
  const painel = criarPainel(cfg)
  // camada de narrativa (src/narrativa/, docs/specs/2026-12-10-camada-narrativa.md): só carrega com ?cena=<nome> ou
  // com cena de gatilho no catálogo; sem isso, o jogo é o de sempre
  let narrativa = null
  if (precisaNarrativa()) {
    const { criarNarrativaDoJogo } = await import('./narrativa/jogo.js')
    narrativa = criarNarrativaDoJogo({ cena, camera, cam, jogador, cfg, clipes: () => clipesCorpo, chao: alturaChao })
  }

  // R1: resolução dinâmica guiada pelo tempo de quadro (cfg.desempenho.resolucaoDinamica, desligada por padrão).
  // O teto é a resolução do painel; a escala viva fica em dinamica.escala
  // o teto é o que a tela usa de fato (resolução do painel limitada pelo devicePixelRatio: num monitor de 1x, 1,25 vira
  // 1,0 e as primeiras descidas não mudavam nada); a guarda de eficácia desfaz a descida que não melhorou o quadro
  const tetoResolucao = () => Math.min(cfg.desempenho.resolucao, tetoPixel(cfg))
  const dinamica = new ResolucaoDinamica({
    alvo: tetoResolucao(),
    minimo: cfg.desempenho.resolucaoMin,
    orcamentoMs: cfg.desempenho.orcamentoQuadroMs,
    eficacia: true,
  })
  // custo do quadro (render/custo-quadro.js) para o governador e a resolução dinâmica: o trabalho da CPU no passo e o
  // tempo da placa. O intervalo do requestAnimationFrame anda em degraus do vsync (16,7 / 33,3 ms) e não mostra folga
  const custo = criarCustoQuadro(renderer, { webgpu, cfg })
  let custoQuadroMs = 0
  let resolucaoDoPainel = cfg.desempenho.resolucao // para notar quando o usuário mexe nela
  let dinamicaLigada = false
  let tamanhoTravado = false // a foto justa fixa o tamanho (tamanhoFixo): a resolução dinâmica não roda nesse tempo
  const escalaAtual = () => (cfg.desempenho.resolucaoDinamica ? dinamica.escala : cfg.desempenho.resolucao)

  // governador (27/10/2026, perf-governador): escada de degraus sobre o perfil escolhido; a resolução é o último
  // degrau e, com ele ligado, a resolução dinâmica (que descia sozinha pelo p75) fica desligada: quem mexe no pixel
  // ratio é só o governador, com piso de 0,75 fora de emergência
  const governador = cfg.desempenho.governador && !cfg.desempenho.qualidadeFixa
    ? new GovernadorQualidade({ orcamentoMs: cfg.desempenho.orcamentoQuadroMs })
    : null
  const baseGovernador = {}
  const transicaoGovernador = new Transicao() // os números da escada mudam em 0,5 s, não num quadro
  if (governador) aplicarDegrau(cfg, governador, baseGovernador)
  const tetoGovernador = () => (governador ? governador.capPixel() : Infinity)
  let resolucao = 0
  let ampliando = null
  function redimensionar() {
    resolucao = Math.min(escalaAtual(), tetoPixel(cfg), tetoGovernador())
    // ampliar com qualidade (01/12/2026, render/ampliar.js): no WebGPU, abaixo de 1 a tela fica cheia, a cena e o pós
    // desenham pequenos e o FSR 1 amplia; no WebGL (ou no modo bilinear) a tela é que fica pequena e o navegador estica
    ampliando = modoAmpliar(cfg, webgpu, resolucao)
    renderer.setPixelRatio(pixelRatioTela(ampliando, resolucao))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    pos.modoAmpliar = ampliando
    pos.tamanho(innerWidth, innerHeight, resolucao)
  }
  redimensionar()
  addEventListener('resize', redimensionar)

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return
    // na cena, E/Espaço/Enter avançam a fala, 1 a 9 escolhem e Esc pula (narrativa/controle.js)
    if (narrativa?.tecla(e.code, e.repeat)) { e.preventDefault(); return }
    if (MAPA_TECLAS[e.code]) teclas[MAPA_TECLAS[e.code]] = true
    if (e.code === 'Space') { e.preventDefault(); jogador.pular() }
    if (e.code === 'KeyE' && !e.repeat) interacoes.acao()
    if (e.code === 'KeyH') painel.alternar()
    if (e.code === 'KeyN') som.alternar()
    if (e.code === 'KeyM') mapa.alternar()
    if (e.code === 'KeyT') cfg.tempo.hora = (cfg.tempo.hora + 1) % 24
  })
  addEventListener('keyup', (e) => {
    if (MAPA_TECLAS[e.code]) teclas[MAPA_TECLAS[e.code]] = false
  })
  addEventListener('blur', () => { for (const k in teclas) teclas[k] = false })

  const TEXTO = { tchibum: 'TCHIBUM!', 'chuá': 'CHUÁ!', pouso: 'PLOFT!' }
  const relogio = new THREE.Clock()
  const centroSombra = new THREE.Vector3()
  const centroPerto = new THREE.Vector3()
  let esperaGota = 0
  const frenteCam = new THREE.Vector3()
  let t = 0

  const estatistica = { msQuadro: 16 }
  // telemetria de desempenho anônima (src/telemetria/gravador.js); ?semTelemetria desliga
  const tele = criarTelemetria({ renderer, canvas, cena })
  if (tele && governador) tele.estadoExtra(() => governador.estado())
  // o gravador pausa o laço e chama passo() com tempo fixo. Com ?foto na URL o jogo já abre pausado: a foto
  // justa (debug/foto-justa.js) roda a mesma sequência de passos fixos nos dois renderizadores, então o mundo
  // (partículas, ondas, animação) fica no mesmo estado nas duas fotos
  const controle = { pausado: new URLSearchParams(location.search).has('foto') }

  // Um passo da simulação + desenho. dt em segundos. desenhar = false: só simula (a foto justa avança o mundo
  // sem gastar desenho)
  function passo(dt, desenhar = true) {
    t += dt
    globais.uTempo.value = t
    if (!cfg.tempo.pausado) cfg.tempo.hora = (cfg.tempo.hora + (dt * cfg.tempo.velocidade) / 60) % 24

    narrativa?.atualizar(dt) // a cena (se houver) antes do jogador e da câmera
    // com o controle tomado pela cena o jogador e a câmera de seguir recebem teclas vazias (Z e C não giram)
    const teclasAgora = narrativa ? narrativa.teclasDoJogador(teclas) : teclas
    jogador.update(dt, teclasAgora, cam.yaw)
    cam.update(dt, jogador.pos, jogador.velHoriz, teclasAgora)

    // a área de sombra fica à frente da câmera, onde se olha (o alinhamento fino é em ceu.js)
    camera.getWorldDirection(frenteCam)
    frenteCam.y = 0
    frenteCam.normalize()
    centroSombra.copy(jogador.pos).addScaledVector(frenteCam, 30)
    const paleta = ceu.atualizar(cfg.tempo.hora, centroSombra, dt, cfg)
    if (ambientePbr) { sincronizarPbr(cfg); ambientePbr.atualizar(paleta, cfg.tempo.hora, cfg) }
    centroPerto.copy(jogador.pos).addScaledVector(frenteCam, cfg.mundo.sombraPertoAFrente ?? 8)
    sombraPerto.atualizar(ceu.dirContinua, centroPerto)
    horizonte.atualizar(paleta)
    telhadosLonge.atualizar(camera, paleta)
    quintal1932.atualizar(camera)
    casasPalha.atualizarLonge?.(camera, cfg.mundo.palhaPerto)
    pessoas.atualizar(dt, t, cfg.tempo.hora, camera) // a câmera escolhe a figura de perto ou a de longe (multidao.js)
    urubu.atualizar(cfg.tempo.hora, camera) // o Campo do Urubu: a gente do dia, a da noite, os miúdos de longe somem
    atores?.atualizar(dt, jogador.pos)
    const fpsAvo = cfg.estilo.visual === 'arcane' ? cfg.personagem.fpsAcao : cfg.personagem.fpsPose // Arcane: 24 poses
    avo?.atualizar(dt, fpsAvo)
    avo2?.atualizar(dt, fpsAvo)
    mar.atualizar(jogador.pos)
    grama.atualizar(jogador.pos, camera)
    const t0Chunks = tele ? performance.now() : 0
    terreno.atualizar(camera)
    chaoSolto.atualizar(camera)
    if (tele) tele.marcar('chunks', performance.now() - t0Chunks)
    praia.atualizar(t)
    cenografia.atualizar()
    marcosNorte.atualizar(camera)
    const t0Casas = tele ? performance.now() : 0
    casas.atualizar(camera, cfg.desempenho.casasPorQuadro ?? 1, cfg)
    if (tele) tele.marcar('casas', performance.now() - t0Casas)
    marcos1932.atualizar(camera)
    marcos.atualizar(t)

    // camada 1: quem toca o mundo
    const pj = jogador.pos
    if (!jogador.nadando) toque.tocar(pj.x, pj.z, 0.9, jogador.noChao ? 1 : 0.25, jogador.vel.x, jogador.vel.z)
    esperaGota -= dt
    if ((jogador.molhado || jogador.nadando) && jogador.velHoriz > 0.4 && esperaGota <= 0) {
      toque.gota(pj.x, pj.z, jogador.nadando ? 0.7 : 0.5, jogador.nadando ? 0.6 : 0.45)
      esperaGota = jogador.nadando ? 0.22 : 0.14
    }
    for (const ev of jogador.eventos) {
      if (ev.tipo === 'pisada' && jogador.molhado) {
        // água rasa: o passo abre um anel na água, sem pegada
        toque.gota(ev.pos.x, ev.pos.z, jogador.velHoriz > 3 ? 0.3 : 0.22, jogador.velHoriz > 3 ? 0.5 : 0.3)
        continue
      }
      if (ev.tipo === 'pisada') {
        const correndo = jogador.velHoriz > (jogador.animador ? cfg.personagem.corridaNova * 0.75 : 6)
        areia.pisar(ev.pos.x, ev.pos.z, ev.yaw, ev.lado, correndo ? 1.25 : 1)
        if (correndo && jogador.naAreiaSeca) {
          if (cfg.estilo.visual === 'arcane') particulas.poeira(new THREE.Vector3(ev.pos.x, pj.y, ev.pos.z), 1, jogador.vel)
          else areia.poeira(ev.pos.x, pj.y, ev.pos.z, 3)
        }
      }
      if (ev.tipo === 'pouso' && jogador.naAreiaSeca && cfg.estilo.visual === 'arcane') {
        particulas.poeira(ev.pos, 2.5)
      }
      if (ev.tipo === 'tchibum' || ev.tipo === 'chuá') toque.gota(ev.pos.x, ev.pos.z, 0.9, ev.tipo === 'tchibum' ? 0.9 : 0.6)
      if (TEXTO[ev.tipo]) hud.onomatopeia(TEXTO[ev.tipo], ev.pos)
    }
    jogador.eventos.length = 0
    // fumaça dos fogareiros perto (sobe devagar e vai com o vento) e borrifo na arrebentação
    for (const f of FOGAREIROS) if (f.distanceToSquared(pj) < 45 * 45) particulas.fumaca(f, dt, VENTO_FX)
    // arrebentação: de tempos em tempos uma onda quebra num trecho de 3 a 5 m perto do jogador e solta
    // jatos em sequência ao longo dele
    esperaBorrifo -= dt
    if (esperaBorrifo <= 0) {
      esperaBorrifo = rndFx.entre(0.8, 1.6)
      const x0 = pj.x + rndFx.entre(-7, 7)
      const zC = linhaCosta(x0)
      if (Math.abs(zC - pj.z) < 30) {
        const dz = rndFx.entre(0.8, 2.2)
        for (let k = 0; k < 5; k++) {
          const x = x0 + (k - 2) * rndFx.entre(0.7, 1.0)
          ondaFila.push({ t: k * 0.07, pos: new THREE.Vector3(x, 0.4, linhaCosta(x) - dz) })
        }
      }
    }
    for (let i = ondaFila.length - 1; i >= 0; i--) {
      const o = ondaFila[i]
      o.t -= dt
      if (o.t > 0) continue
      particulas.borrifo(o.pos)
      ondaFila.splice(i, 1)
    }
    if (cfg.estilo.visual === 'arcane') particulas.poNoAr(pj, dt)
    particulas.atualizar(dt, { vento: VENTO_FX, forcaVento: cfg.interacao.ventoCoqueiros })
    globais.uVentoPalm.value = cfg.interacao.ventoCoqueiros
    atualizarVento(cfg) // o vento das árvores (o painel muda ao vivo)
    atualizarLodArvores(camera, cfg) // perto: corpo e cartões de folha; longe: a copa simples
    atualizarBlocosLonge(camera, cfg) // os blocos sem LOD, juntos por célula grande quando todos estão longe
    atualizarCorte(camera, cfg) // a peça menor que cortePx na tela sai do desenho (render/corte-tela.js)
    interacoes.atualizar()
    fisica.atualizar(dt, jogador)
    toque.atualizar(dt, pj)
    areia.atualizar(dt, pj)
    hud.atualizar(dt, jogador)
    mapa.atualizar(jogador)
    som.atualizar(distCosta(jogador.pos.x, jogador.pos.z), jogador.pos.y)

    if (!desenhar) return
    // a única do quadro; só ao desenhar, onde o three a fazia (a foto justa não muda)
    novoQuadroEstaticos()
    if (cfg.desempenho.percursoMatrizes !== false) { percurso.passo(); percurso.atualizarMatrizes() } else cena.updateMatrixWorld()
    if (webgpu) {
      prepararCenaWebgpu(cena) // material novo já sai com a versão do WebGPU no primeiro desenho
      // primeiro desenho: tudo montado de uma vez (KAN-70 T1), não bloco a bloco andando
      if (!preaquecido) { preaquecido = true; preaquecerWebgpu(cena, () => pos.desenhar()) }
    }
    pos.render(t, jogador.velHoriz)
  }

  // motor guiado pela placa (KAN-72): ainda na capa de carregamento, as malhas da vg e os programas dela ficam
  // prontos (sem isso as árvores apareciam de 2 a 4 s depois do resto); materiais já na versão do WebGPU antes
  // (o compileAsync da vg monta listas de desenho e precisa das matrizes do mundo já calculadas)
  if (texturasPbr) await texturasPbr // antes de qualquer shader do WebGPU usar as texturas realistas
  if (webgpu) { prepararCenaWebgpu(cena); cena.updateMatrixWorld(); await prepararMotorPlaca(renderer, cena, camera) }

  // ?medir na URL (docs/specs/2026-12-10-medidor-repetivel.md): null no jogo normal
  const opcoesMedir = lerOpcoesMedir(location.search)
  let medicao = null
  const contadorFps = criarContadorFps(cfg, () => (governador && governador.degrau > 0 ? governador.nome : ''))
  function quadro() {
    requestAnimationFrame(quadro)
    contadorFps.quadro()
    tele?.quadro()
    const real = relogio.getDelta()
    estatistica.msQuadro += (real * 1000 - estatistica.msQuadro) * 0.05
    if (controle.pausado) return
    // R1: o usuário mexeu na resolução do painel (ou ligou a chave agora): recomeça do teto. Senão, a escala segue o tempo
    // de quadro; ao mudar, o teste logo abaixo refaz o tamanho do desenho
    if (cfg.desempenho.resolucao !== resolucaoDoPainel || (cfg.desempenho.resolucaoDinamica && !governador) !== dinamicaLigada) {
      resolucaoDoPainel = cfg.desempenho.resolucao
      dinamicaLigada = !!cfg.desempenho.resolucaoDinamica && !governador
      dinamica.redefinir(tetoResolucao())
    }
    if (dinamicaLigada && !tamanhoTravado) {
      dinamica.minimo = cfg.desempenho.resolucaoMin
      dinamica.orcamentoMs = cfg.desempenho.orcamentoQuadroMs
      dinamica.quadro(webgpu && custoQuadroMs > 0 ? custoQuadroMs : real * 1000)
    }
    // governador (27/10/2026): um degrau por vez, pelo p95 sustentado do CUSTO do quadro anterior (não do intervalo do
    // rAF); a resolução só no fim da escada; os números vão ao valor novo em 0,5 s
    if (governador && !tamanhoTravado) {
      const degrau = custoQuadroMs > 0 ? governador.quadro(custoQuadroMs, real * 1000) : null
      if (degrau !== null) {
        aplicarDegrau(cfg, governador, baseGovernador, transicaoGovernador)
        marcarEvento('governador', { degrau: governador.nome })
      }
      if (transicaoGovernador.ativa) transicaoGovernador.avancar(cfg, real)
    }
    const resolucaoQuer = Math.min(escalaAtual(), tetoPixel(cfg), tetoGovernador())
    if (!tamanhoTravado && (resolucaoQuer !== resolucao || modoAmpliar(cfg, webgpu, resolucaoQuer) !== ampliando)) {
      const t0r = performance.now()
      redimensionar() // realoca os alvos do pós
      tele?.marcar('resolucao', performance.now() - t0r)
    }
    const t0Quadro = performance.now()
    const marcado0 = tele ? tele.somaMarcas() : 0
    // medidor repetível (?medir, debug/medir-ao-vivo.js): o percurso fixo e o passo de 1/60 s; sem ?medir, dtMedir é
    // vazio e o passo é o de sempre
    const dtMedir = medicao?.antes()
    custo.inicio()
    passo(dtMedir ?? Math.min(real, 1 / 20))
    custoQuadroMs = custo.fim()
    if (dtMedir) medicao.depois(real * 1000, custoQuadroMs)
    // o resto do passo (jogador, câmera, mundo) sem o que já tem marca própria (casas, chunks, sombra, cena, pós)
    if (tele) tele.marcar('atualizar', Math.max(0, performance.now() - t0Quadro - (tele.somaMarcas() - marcado0)))
    // tempo até o primeiro quadro desenhado de verdade (com os shaders montados), para comparar renderizadores
    if (window.__primeiroQuadroMs === undefined) window.__primeiroQuadroMs = Math.round(performance.now())
  }
  quadro()

  document.getElementById('carregando').classList.add('sumir')
  // para inspecionar pelo console do navegador
  // irPara(x, z, yawCamera, hora): teletransporte para depurar
  const irPara = (x, z, yaw = cam.yaw, hora = cfg.tempo.hora) => {
    marcarEvento('teleporte', { x: Math.round(x), z: Math.round(z) })
    jogador.pos.set(x, alturaChao(x, z) + 0.05, z)
    jogador.vel.set(0, 0, 0)
    cam.yaw = yaw
    cam.iniciado = false
    cfg.tempo.hora = hora
    // os blocos de casas do destino entram na frente da fila de montagem (docs/specs/2026-12-09-montagem-casas-orcamento.md)
    casas.prefetch(x, z)
  }
  window.__tempos = tempos
  // tamanho fixo do desenho (foto justa): mesma resolução nos dois renderizadores, sem depender da janela
  const tamanhoFixo = (w, h) => {
    tamanhoTravado = !!w
    if (!w) { redimensionar(); return }
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    pos.modoAmpliar = null // a foto justa desenha em tamanho cheio, sem ampliar
    pos.tamanho(w, h, 1)
  }
  window.maresia = { ferrovia: () => ferrovia, cfg, jogador, cena, renderer, cam, estatistica, pos, cacheSombra, sombraPerto, irPara, teclas, passo, controle, canvas, governador, telemetria: tele, pixelRatio: () => renderer.getPixelRatio(), toque, areia, fisica, interacoes, grama, lugares, particulas, fogareiros: FOGAREIROS, tamanhoFixo, resolucaoDinamica: dinamica, webgpu, atores: () => atores, pronto: Promise.allSettled(carregamentos), predios, quadras, recusa: RECUSA, frente, vida1932, pessoas, ocupacao1932: ocup1932, urubu, marcos1932,
    // para os testes: o módulo three/webgpu e a troca de materiais que o jogo usa (a mesma instância do módulo)
    pbr: pbrLigado(), // a chave ?pbr=1 ligada nesta abertura
    gpu: webgpu ? { W: moduloWebgpu(), preparar: prepararCenaWebgpu } : null,
    narrativa } // null sem ?cena (src/narrativa/jogo.js)
  if (opcoesMedir) import('./debug/medir-ao-vivo.js').then((g) => { medicao = g.criarMedicaoAoVivo(window.maresia, opcoesMedir, { condicaoExtra: () => ({ resolucaoEfetiva: +resolucao.toFixed(3), ampliando: ampliando || null, cronometroPlaca: custo.temCronometroGpu }) }) })
  // ?cena=<nome>: a cena toca depois que os modelos carregam (os bonecos já andam com os movimentos do corpo)
  if (narrativa) Promise.allSettled(carregamentos).then(() => narrativa.tocarDaUrl())
  if (import.meta.env.DEV) import('./debug/gravador.js').then((g) => g.instalar(window.maresia))
  if (import.meta.env.DEV) import('./debug/medidor.js').then((g) => g.instalar(window.maresia))
  if (import.meta.env.DEV) import('./debug/foto-justa.js').then((g) => g.instalar(window.maresia))
  if (import.meta.env.DEV) import('./debug/roupa-pele.js').then((g) => g.instalar(window.maresia))
}

iniciar()
