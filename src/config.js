// Todos os números ajustáveis do jogo. O painel de debug (tecla H) mexe aqui.
// O que você ajusta no painel fica salvo no navegador; "Restaurar padrão" volta a isto.

import { aplicarQualidadeDaUrl } from './qualidade.js'

export const PADRAO = {
  tempo: {
    hora: 15,            // 27/10/2026: o jogo abre às 15 h (era 16,6, a hora dourada, que em 1 min já virava 17 h e o canteiro da Praça ficava marrom-violeta: docs/relatorio-visual.md, 4). A hora não vem do salvo; ?hora= na URL escolhe
    velocidade: 0.1,     // horas do jogo por minuto real (27/10/2026: era 1,0; 0,1 = 10 min reais por hora, das 15 às 17 h em 20 min)
    pausado: false,
  },
  estilo: {
    // 'arcane' (pintor de luz nos materiais, sem retícula, docs/pesquisa-arcane.md; escolha do Joabe em
    // 17/10/2026, para ver como fica) ou 'quadrinho' (o filtro Aranhaverso). Trocar pede recarregar
    visual: 'arcane',
    arcSombra: 0.38,       // abaixo disso de luz, a faixa de sombra
    arcLuz: 0.72,          // acima disso, a faixa de luz; entre as duas, o meio-tom
    arcSuave: 0.08,        // largura da passagem entre as faixas
    arcPincel: 0.35,       // quanto a pincelada recorta a borda das faixas
    arcCorSombra: '#6e6aa6', // sombra azul-violeta: fria ao meio-dia, violeta no fim de tarde (pacote de luz 01/12/2026; era #6b7190; a #4f5fa8 saturava a areia de azul, a #7a5a9e deixava o meio-dia lilás)
    arcNivelSombra: 0.6,
    arcNivelMeio: 0.8,
    arcNivelLuz: 1.1,
    arcLinha: 0,           // contorno automático: o Arcane não tem (linha só desenhada na textura, em detalhe); 0,7 escurecia os troncos
    arcSaturacao: 1.05,
    arcGrao: 0.04,
    arcContraste: 1.0,    // gradação: contraste (curva em S) e exposição, menos lavado
    arcExposicao: 0.86,    // 3b: 0,93 deixava a imagem alta demais (chão estourado) contra a referência
    arcTextura: 0,
    reflexoLente: 1.0,     // lens flare quando a câmera olha para o sol (fantasmas, faixa anamórfica, anel); 0 desliga
    arcRecorte: 0.6,       // luz de recorte quente nas bordas contra o sol
    arcAr: 2.0,            // profundidade de ar: o fundo se separa em camadas (multiplica névoa e maresia); 1,8 deixava o fundo tão nítido quanto a frente, 2,6 lavava tudo de bege (3b)
    arcCeu: 0,           // céu pintado: pinceladas longas e nuvens de pincel (0 = céu liso)
    arcCeuPintado: 1.0,    // o passe do céu: gradiente de verdade (azul no alto, quente no horizonte), nuvens em massas e halo pintado no sol (0 = o céu de antes)
    arcLuzEstrutura: 1.0,  // a luz: sombra que esfria sem mudar a cor do objeto, estrutura de valor e ar tingido pela hora (0 = a luz de antes)
    arcGradeCal: 0,      // a gradação final: curva de contraste e saturação pela paleta "cal e sal" (0 = sem gradação)
    arcGradeContraste: 1.15,
    arcGradeSaturacao: 1.05,
    arcGradeSombraIni: 0.12,  // a curva da gradação: abaixo daqui, as sombras ganham 1,25 (gradacao-final.js)
    arcGradeSombraFim: 0.45,  // acima daqui, a reta de contraste; entre os dois, uma emenda suave (o piso de 0,3 de antes chapava 0,24 a 0,33)
    // hora dourada (luz-arcane, item 3): sol baixo de dia = luz laranja, sombra longa e azul funda, mais contraste
    arcDourada: 1.0,             // força (0 = a luz de antes em todas as horas)
    arcDouradaLuz: '#ffb36b',    // para onde a luz do sol puxa (3b: '#ff9d55' alaranjava tudo)
    arcDouradaSombra: '#5a4a8e', // para onde a sombra e a luz de céu puxam (conceito-sertão 2: sombra violeta no fim de tarde; era o azul '#36508a')
    arcDouradaAltura: 0.2,       // altura mínima da luz que faz sombra no auge da hora dourada (0,42 = sombra curta de antes)
    arcDouradaContraste: 0.08,   // contraste extra no auge
    // 3b (revisão do orquestrador, alvo forte-1932-joabe): menos véu, céu petróleo, faixa de valor larga, sombra fria
    arcCeuTopo: '#1d4a86',       // azul fundo do alto do céu de dia (sertão, 21/10: azul, não mais petróleo '#1c4a63')
    arcCeuPetroleo: 0.85,        // quanto o alto do céu puxa para ele
    arcCeuRampa: 0.75,           // sertão: altura (seno) em que o azul fundo chega; perto do horizonte o céu fica desbotado e quente (0,45 era o céu petróleo do 3b)
    arcSertao: 1.0,              // sertão ao meio-dia: sombra curta, dura e escura (luz de céu mais fraca, faixa de sombra mais funda)
    arcArPoeira: 0.55,           // sertão: de dia a distância vai para a poeira clara e quente do horizonte (0,2 = o azul frio do item 6)
    arcCeuPincel: 0,           // item 5: riscos de pincel seco, grão e banco de cúmulos no horizonte
    arcCeuMeio: '#d3d9d0',       // a parada do meio do céu (azul claro esverdeado entre o horizonte e o alto)
    // céu de agosto em Fortaleza ao meio-dia (21/10/2026, pedido do Joabe): azul fundo, limpo e saturado da estação seca,
    // só um pouco mais claro no horizonte, pouca névoa. Entra com o sol alto (das ~9h às ~15h); a hora dourada e a noite
    // ficam como estavam
    arcCeuAzul: 1.0,               // força (0 = o céu desbotado do sertão em todas as horas)
    arcCeuAzulTopo: '#1a56b8',     // o alto
    arcCeuAzulMeio: '#5e98d9',     // o meio
    arcCeuAzulHorizonte: '#dde8f0', // o horizonte: névoa clara, quase branca, de sal e sol (revisão 2: '#9cc3ea' saturava até o chão)
    arcCeuAzulRampa: 0.6,          // altura (seno) em que o azul fundo chega com o sol alto (0,32 dava azul chapado até o horizonte)
    arcCeuAzulAr: '#c3d5e5',       // a cor do ar na distância ao meio-dia (névoa clara e azulada)
    arcCeuCumulos: 0,           // cúmulos redondos pintados rente ao horizonte ao meio-dia: fração das posições com nuvem
    arcCeuCumulosTamanho: 1.2,     // tamanho deles
    nuvens: 70,                    // cúmulos de alísio no céu (quantos); vale ao recarregar
    nuvensVento: 4.0,              // velocidade com que vão para oeste, levados pelo alísio de leste (m/s)
    arcGradeNeutro: 0.12,        // quanto o neutro puxa para o cal na gradação (0,45 dava véu bege em tudo)
    arcArTinta: 0.75,            // força da cor do ar na distância (conceito-sertão: o fundo lavado, pálido, de baixo contraste; o peso cresce no fundo, km * (0,4 + 0,6 km), então o meio não lava)
    arcArClareia: 0.45,          // item 6: quanto o fundo clareia para a cor do ar (perspectiva atmosférica)
    arcPreto: 0.04,              // níveis: o que vira preto (conceito-sertão: escuro com cor, nunca preto; era 0,07)
    arcBranco: 0.94,             // níveis: o que vira branco (a cal ao sol)
    arcSombraFria: 1.0,          // a luz do chão puxa para a do céu (sombra azul, não marrom)
    arcOclusao: 0,               // sombra de contato no visual Arcane. 01/12/2026: desligada pelo Joabe (era 0,55: fazia penumbra em volta dos personagens e ele não viu diferença com e sem em 4 lugares e 2 horas; fotos em maresia-pesquisa/biblia/testes/penumbra)
    // reboco envelhecido (item 4, src/mundo/desgaste.js) e quina clara (na tela)
    arcDesgaste: 1.0,            // manchas de caiação, escorridos, umidade, sujeira na base, reboco caído mostrando a pedra
    arcAresta: 0.7,              // quina gasta e clara (perto, até ~45 m)
    arcFx2d: 0,                  // item 7: traços de tinta verde e amarela e spray de retícula por cima (fx2d.js); 0 = desligado
    // pincelada na tela (src/pos/pintura.js): Kuwahara anisotrópico sobre a cor da cena, a superfície vira mancha de tinta
    arcPintura: 0,       // força (0 desliga o passe e o custo); 0 desde o pacote de luz de 01/12/2026 (era 0,85: quase não mudava a imagem e custava metade do quadro)
    arcPinturaRaio: 2.5,    // raio da pincelada, em pixels CSS (x pixel ratio; não muda o custo). 27/10/2026: era 3 px da imagem, que mudava de tamanho com o Retina e o governador
    arcPinturaAniso: 1.0,   // quanto a pincelada se estica ao longo das bordas (menor = mais esticada)
    arcPinturaAnisoLimiar: 0.04, // 27/10/2026: gradiente (na raiz da cor) em que a pincelada já se estica toda; abaixo de ~1/3 disso ela fica redonda (no liso a direção é ruído)
    arcPinturaNitidez: 7,   // quanto a borda forte resiste (setor de menor variância ganha). 27/10/2026: era 10 (expoente 5): com poucas amostras o setor vencedor trocava por ruído
    arcPinturaBorda: 1.0,   // borda forte e traço fino (fio, poste, rosto) pintados com raio menor (0 = raio cheio também na borda)
    arcPinturaBordaRaio: 0.35, // 27/10/2026: fração do raio na borda forte (antes a borda voltava crua, serrilhada)
    arcPinturaSuavizar: true, // 27/10/2026: borra o tensor de estrutura (gaussiana de 2 px) antes do Kuwahara: a direção do traço não ferve
    arcPinturaMeia: false,  // passe da pincelada em meia resolução (um quarto do custo, borda mais mole)
    arcPinturaAmostras: 5,  // grade de amostras: 4 (12 amostras), 5 (21, padrão desde 27/10/2026) ou 7 (37, mais limpo e mais caro)
    arcTela: 0,          // trama da tela de pintura por cima de tudo
    espessuraLinha: 1.3,
    limiarProfundidade: 0.07,
    limiarNormal: 0.55,
    distanciaLinha: 160,
    pesoCenario: 0.55,      // força do traço no cenário (personagem = 1)
    tremorLinha: 1.4,      // o traço "ferve", como desenho à mão
    fpsTraco: 8,           // quantas vezes por segundo o traço muda
    corTinta: '#1a1033',
    intensidadeTinta: 0.92,
    aberracao: 0.0,        // canais RGB descasados nas bordas (desligado no presente: quadrinho baixo)
    desalinho: 0.6,        // cor deslocada do traço, como gibi mal impresso (na memória vai a 3,2)
    tamanhoPonto: 6.5,     // retícula (pontinhos) nas sombras
    limiarReticula: 0.4,
    intensidadeReticula: 0.85,
    corReticula: '#3b1d8f',
    tintaReticula: 0.4,
    hachura: 0.55,         // risquinhos nas sombras mais fundas
    espacoHachura: 7,
    limiarHachura: 0.24,
    saturacao: 1.28,
    exposicao: 1.0,
    grao: 0.045,
    papel: 0.07,
    vinheta: 0.38,
    desfoqueFundo: 0.7,
    focoDistancia: 140,    // (desfoque antigo, de 8 amostras na tela: só vale com a profundidade de campo desligada)
    // profundidade de campo (src/pos/profundidade.js, docs/profundidade-de-campo.md): o jogador nítido, a frente e o
    // fundo moles, desfoque pintado (caixa, sem bokeh). Raio em pixels de uma imagem de 720 de altura
    dof: false,
    dofAutoFoco: true,     // o foco segue o jogador (distância da câmera até ele, suavizada); desligado = dofFocoManual
    dofFocoManual: 8,      // foco fixo (m), com o autofoco desligado
    dofFocoAjuste: 0,      // soma no foco (m): positivo põe o foco atrás do jogador
    dofFocoSuave: 0,       // atraso do foco (s, 63% do caminho); 0 = o foco é a distância da câmera ao jogador em cada quadro (22/10: 0,35 ficava para trás no zoom)
    dofAbertura: 1.0,      // força geral (multiplica frente e fundo; 0 = nada desfoca)
    dofPerto: 1.0,         // força do desfoque da frente (o que está entre a câmera e o jogador)
    dofPertoFator: 0.65,   // a frente começa a desfocar em foco x isso (a faixa nítida cresce com o zoom, como numa lente)
    dofPertoEscala: 3.5,   // quanto a frente desfoca por dioptria (1/m) a mais que o começo dela
    dofPertoRef: 6,        // plano aberto: com o foco além disso (m) a frente desfoca menos, com o quadrado (a 45 m, quase nada)
    dofPertoMargem: 1.0,   // mínimo nítido antes do jogador (m): o corpo dele com a câmera colada
    dofLongeFator: 2.6,    // o fundo começa a amolecer em foco x isso
    dofLongeInicio: 2,     // mínimo nítido depois do jogador (m)
    dofLongeCheio: 900,    // distância (m) em que o fundo chega ao desfoque máximo
    dofLonge: 0.7,         // desfoque máximo do fundo (fração do raio)
    dofRaio: 10,           // raio máximo (px numa imagem de 720 de altura)
    dofOrdem: 'antes',     // 'antes' ou 'depois' da pincelada na tela (A/B em docs/capturas/profundidade/)
    // estabilização no tempo (src/pos/estabilizar.js, docs/pisca-22-10.md): o que é mais fino que um pixel deixa de piscar
    // andando; quanto da cor do quadro anterior fica (0 desliga o passe e o custo)
    estabilizar: 0.85,
    estabilizarGama: 1.25, // largura da faixa das cores vizinhas em que a cor de antes pode ficar (menor = menos rastro, mais pisca)
    smaa: true,            // 27/10/2026 (src/pos/smaa.js): antisserrilhado SMAA 1x depois da estabilização e antes do desfoque e da pincelada (a escada parada das quinas e silhuetas)
    // chave de teste ?pbr=1 (02/12/2026, docs/specs/2026-12-02-pbr-chave.md; só WebGPU, só nesta abertura): visual realista
    pbrExposicao: 0.8,     // exposição antes do tone mapping (02/12: 1,0 com AgX saía lavado; grade na L4, combinação C)
    pbrTom: 'aces',        // tone mapping: 'agx', 'aces' ou 'neutro'
    pbrAmbiente: 0.5,      // força da luz de ambiente feita do céu (environment PMREM)
    pbrCeu: 0.6,           // multiplica a luz de céu (hemisfério) só no PBR: quem está contra o sol não fica preto
    pbrTexForca: 1.0,      // quanto a textura realista entra na cor e na aspereza (0 = cor lisa do material)
    pbrTexMatiz: 0.0,      // 0 = a cor do material manda (a textura só põe o detalhe); 1 = o matiz da textura entra
    pbrRelevo: 1.0,        // força da normal da textura realista (0 desliga)
    linhasVelocidade: true,
    pincel: 0.35,          // variação de pincelada nos materiais
    pincelEscala: 0.6,
    oclusao: 0.3,          // cantos escurecem (pouco: o principal virou hachura, ver hachuraOclusao)
    raioOclusao: 1.4,
    brilho: 0,           // lâmpadas, janelas e sol estouram em halo
    limiarBrilho: 0.95,
    nevoaDensidade: 0.00076, // névoa em camadas, mais densa embaixo: a densidade é por unidade de jogo, e a praca descomprimida levou o centro a 1:1 (fator 2,88)
    nevoaQueda: 0.045,
    maresia: 0.0021,         // ao longe a cor perde saturação e contraste (perspectiva atmosférica): taxa por metro de verdade, e a praca descomprimida levou o centro a 1:1 (fator 2,88)
    corSombra: '#7f8bb0',  // sombra lavanda clara (direção de arte: sombra com luz rebatida, nunca roxo escuro)
    tomSombra: 0.18,
    corLuz: '#ffd08a',     // luz puxa para o quente
    tomLuz: 0.22,
    // luz como máscara (fase A): pontos na luz, hachura na sombra, decididos pela luz recebida
    pontosNaLuz: true,       // desligado: volta ao modo antigo (retícula escurece a sombra)
    limiarLuzPontos: 1.1,    // a partir de quanta luz aparecem pontos (só realces fortes)
    intensidadePontosLuz: 0.4,
    corPontoLuz: '#fff1c9',
    limiarHachuraLuz: 0.16,  // abaixo de quanta luz entra hachura (só no quase breu: hachura tem função)
    hachuraOclusao: 0,       // cantos (oclusão) viram hachura. 02/12/2026: desligada pelo Joabe junto com a sombra de contato (era 1,0); com as duas em 0 a passada de oclusão não roda (pos/oclusao-usada.js)
    hachuraCruzada: 0.7,     // segunda camada de hachura nas sombras mais fundas
    brilhoEmPontos: 0.85,    // o brilho das luzes vira pontos que crescem com a intensidade
    distanciaReticula: 120,  // pontos e hachura somem até essa distância (m), contra cintilação ao longe
    // época (direção de arte): 0 = 1932, presente em quadrinho baixo; 1 = 1881, memória impressa em cinco tintas
    memoria: 0,
    tonsLuz: 5,            // degraus do toon (5 = o do quadrinho; 2 = chapado, só para testar); recarregar
  },
  personagem: {
    velocidade: 4.5,
    corrida: 9.0,
    pulo: 9.0,
    gravidade: 25,
    quantosAtores: 16,     // atores de fundo perto do jogador (0 desliga; recarregar)
    fpsPose: 12,           // animação "em 2": 12 poses por segundo
    posicaoEm2: false,     // ligado: o corpo inteiro anda em 2 (mais Aranhaverso, mais travado)
    corpoNovo: true,       // esqueleto padrão com os movimentos do Mixamo (jogador/corpo.js); desligado = boneco antigo
    // corpo do jogador: 'neto-v6' (o corpo novo, de 19/10/2026: tronco e mãos novos, corpo inteiro, roupa
    // como superfície), 'neto-vestido' (o de 17/10), 'neto-tripo' (o menino do Tripo), 'neto' (MakeHuman,
    // arte/finais/neto-mpfb.glb) ou 'boneco' (cápsulas, para testes); recarregar. Nome novo para o valor salvo
    // no navegador de antes não passar por cima
    // 02/12/2026: padrão 'neto-tripo-u10' (o neto novo do Tripo com esqueleto Mixamo; Joabe: "sim")
    modeloJogador: 'neto-tripo-u10',
    chapeu: false,         // chapéu de palha no neto (o Joabe tirou em 16/10/2026); recarregar
    ombros: 0.9,           // largura dos ombros do neto (1 = como veio do modelo, largo de adulto); recarregar
    folgaCamisa: 0.012,    // folga máxima da camisa sobre a pele no ombro e na manga, em metros (0 = como veio); recarregar
    dobras: 1.0,           // dobras do pano desenhadas no cotovelo, joelho e cintura (dobras.js); 0 desliga
    dedosReferenciaAndar: 'mm-curva-andando', // falanges de caminhada gravada; recarregar
    dedosFecharCiclo: .12, // fração final para emendar a repetição das falanges; recarregar
    ammoClusters: 128, // compatibilidade com o comparador anterior arquivado
    ammoSubpassos: 2, // subpassos nativos por atualização da camisa; recarregar
    ammoPassosAssentar: 48, // pré-simulação amortecida antes de exibir a camisa; recarregar
    ammoIteracoes: 4, // costuras e contatos nativos por subpasso; recarregar
    ammoPeleMargem: .008, // margem da superfície animada do tórax (m); recarregar
    ammoPeleAltura: 0, // início do contato detalhado, fração da altura do tórax; recarregar
    ammoPeleLargura: 1, // fração da meia largura do tórax com contato detalhado; recarregar
    ammoBracoMargem: .01, // margem local para o contato rápido na manga (m); recarregar
    ammoBracoInicio: .18, // distância do centro em T onde começa a região do braço (m); recarregar
    ammoBracoFim: .40, // termina perto do cotovelo (m); recarregar
    ammoBracoReducao: .6, // redução só da superfície de contato dos braços; recarregar
    ammoCalcaAltura: .77, // início do contato detalhado na calça em repouso (m); recarregar
    ammoCalcaReducao: .8, // redução só do colisor da calça; recarregar
    ammoPeleReducao: .6, // redução de vértices só do colisor, corpo visível intacto; recarregar
    ammoEncaixeFolga: .012, // folga inicial para vestir a camisa fora da pele (m); recarregar
    ammoEncaixeMaximo: .05, // limite do ajuste inicial da peça (m); recarregar
    ammoBarraExtra: .01, // extensão do molde na barra (m); recarregar
    ammoBarraTransicao: .025, // faixa que suaviza essa extensão (m); recarregar
    roupaEspessura: 0.006, // margem de contato do tecido com a pele (m); recarregar
    roupaFolga: 0.045,     // liberdade no tronco da camisa (m); recarregar
    roupaBarra: 0.08,      // liberdade da barra (m); recarregar
    roupaManga: 0.06,      // liberdade das mangas (m); recarregar
    roupaGola: 0.015,      // faixa superior sustentada (m); recarregar
    roupaFlexao: 0.02,     // compliance de flexão: maior dobra mais; recarregar
    roupaAmortecimento: 0.5, // dissipa movimento do tecido; recarregar
    roupaIteracoes: 8,     // iterações dos contatos e costuras; recarregar
    panoSolto: 1.0,        // barra da camisa, mangas e boca da calça soltas (pano.js); 0 desliga
    avo: true,             // o avô parado perto do começo do jogo (avo.js), para julgar o modelo. Vale ao recarregar
    avoTripo: true,        // segundo avô ao lado, o do Tripo (textura pintada), para comparar; recarregar
    avoTripoMovimento: 'velho-parado', // o do Tripo nasce de coluna reta: a curva vem do movimento de velho
    rostoAvo: true,        // avô de rosto liso com olhos e sobrancelhas desenhados (sem boca: o bigode cobre)
    avoMovimento: 'parado', // 'parado' ou 'velho-parado' (curva de novo por cima da coluna curvada do modelo)
    roupaJolt: false,      // roupa inteira como pano no Jolt (roupa.js). Desligado por padrão (decisão do Joabe, 20/10/2026): a roupa segue o esqueleto, como na imagem aprovada. Com o pano ligado a camisa ainda atravessa a pele em 2,58% dos raios ao andar; mede-se pelo painel. Vale ao recarregar
    clavicula: 18,         // inclinação da clavícula para baixo, em graus (o neto nasce com 28 a 33°: ombro caído)
    rostoNeto: true,       // neto de rosto liso com olhos e boca desenhados em 2D (rosto.js), a escolha de 16/10/2026; desligado = rosto modelado; recarregar
    estiloRostoNeto: 'minimo-brilho', // desenho do rosto (rosto.js, ESTILOS); o Joabe gostou do mínimo brilho (16/10/2026)
    velocidadeNova: 1.8,   // com o corpo novo: gente de verdade anda a ~1,4 m/s e corre a ~3,5 m/s
    corridaNova: 4.5,
    peNoChao: true,        // IK: cada pé pisa no chão de verdade (ladeira, degrau, duna)
    inclinar: true,        // o corpo inclina na curva e na arrancada
    afundaAreia: 0.02,     // m que o corpo afunda na areia seca (era 0,045: os dedos sumiam no chão)
    joelhos: 6,            // graus: parado, o quadril sobe até o joelho mais dobrado ficar nisso (o mocap vem com 15 a 40°)
    motionMatching: true,  // locomoção por motion matching (motion-matching.js); desligado = mistura antiga por velocidade
    aceleracao: 10,        // 1/s: rapidez com que a raiz chega à velocidade pedida (90% em 0,23 s)
    frenagem: 16,          // 1/s: rapidez com que a raiz para ao soltar a tecla (era a mesma da aceleração: 0,3 s deslizando)
    giroClipeMin: 2.2,     // rad: giro gravado (meia-volta, virar no lugar) só a partir deste ângulo; abaixo, o controle vira (126°)
    ritmoGiro: 1.5,        // o giro gravado toca a esta velocidade (1 = como no mocap: a meia-volta levava 0,8 s)
    velNoGiro: 0.3,        // fração da velocidade enquanto o corpo ainda está de costas no giro gravado (cresce ao encarar)
    mmBuscaNaHora: true,   // o motion matching procura o movimento no quadro em que o pedido muda (senão espera até 0,1 s)
    giroAndando: 10,       // 1/s: rapidez com que o corpo encara a direção pedida andando (era 3: 90% de uma curva de 45° em 0,7 s; docs/controle-22-10.md)
    fpsAcao: 24,           // correndo e no ar a pose anda "em 1" (Aranhaverso: ação mais fluida, calma em 2)
    pausaPulo: true,       // a pose segura alguns quadros no alto do pulo
    multiplos: 1.0,        // cópias do corpo em retícula ficando para trás na corrida e no pulo (0 desliga)
  },
  camera: {
    // 02/12/2026: na altura dos olhos do neto (Joabe: "a camera mais baixa, na altura dele"; era 5 m, 1 m e 0,22 rad,
    // a lente a ~2,1 m olhando de cima)
    distancia: 3.2,
    altura: 1.12,
    inclinacao: 0.04,      // rad para baixo ao abrir (arrastar muda)
    fov: 50,
    inclinacaoCorrida: 0.05,
  },
  grama: {
    raio: 109,          // unidades de jogo em volta do jogador: o mundo comprimido valia 38, e a praca descomprimida levou o centro a 1:1 (fator 2,88)
    quantidade: 200000, // 24/10/2026: 50000 ficou no ruído na T4 (61 contra 72 quadros >33 ms, dentro da variação); voltou a 200000. O perfil baixo usa 25000
    altura: 0.75,
    largura: 0.07,
    lodPerto: 8,           // até quantos metros da câmera ficam todas as folhas
    fracaoLonge: 0.3,      // fração de folhas que sobra longe
    larguraLonge: 2.0,     // quanto as folhas de longe engrossam para compensar
    virarCamera: 0.6,      // 0 = direção sorteada, 1 = sempre de frente para a câmera
    ventoForca: 0.65,
    ventoVelocidade: 0.35,
    ventoEscala: 0.07,
  },
  interacao: {
    recuperaGrama: 0.5,    // quão rápido a grama amassada volta a ficar de pé (por segundo)
    amorteceOnda: 0.96,    // quanto das ondinhas sobra a cada 1/60 s (mais perto de 1 = duram mais; 0,96 some em ~2 s)
    velocidadeOnda: 1.8,   // a que velocidade o anel da água se abre (m/s); até 22/10/2026 eram ~10 m/s e o anel ia a 7 m
    pegadas: true,
    duracaoPegada: 25,     // segundos até a pegada sumir na areia seca
    ventoCoqueiros: 1.0,   // quanto as folhas dos coqueiros e as roupas balançam
  },
  // o vento das árvores (mundo/vento-arvores.js): um só, o alísio de leste, para todas as espécies e o coqueiro
  vento: {
    de: 110,               // de onde vem, em graus (0 norte, 90 leste, 180 sul): o alísio de lés-sudeste
    forca: 1.0,            // força geral
    rajada: 0.6,           // quanto as rajadas reforçam o vento (frentes que andam pelo chão)
    rajadaVel: 1.1,        // velocidade com que as rajadas passam
    tronco: 1.0,           // a árvore inteira inclinando e balançando devagar
    galhos: 1.0,           // galhos e cachos, cada um na sua fase
    folhas: 1.0,           // as folhas dos cartões tremulando
  },
  // as árvores pintadas (mundo/arvore-forma.js, especies.js, lod-arvores.js)
  arvores: {
    lodPerto: 65,          // m: até aqui os cartões de folha em tamanho cheio
    lodLonge: 85,          // m: aqui eles já sumiram (encolhem no meio)
    lodBloco: 90,          // m: bloco de árvores mais longe que isso troca para a copa simples
    lodDissolve: 8,        // 27/10/2026 (render/dissolver.js): meia largura (m) da faixa em volta de lodBloco em que a árvore cheia e a copa simples se trocam por pontilhado preso ao mundo; 0 = troca seca
    lodCopia: true,        // 27/10/2026 (lod-arvores.js): no bloco de perto, cada árvore escolhe corpo ou copa simples pela distância dela (era o bloco inteiro)
    borda: 0.12,           // luz do céu na borda de cima da copa
    bordaCor: '#cfe3ee',   // a cor dessa luz
    transluz: 0.6,         // contraluz: com o sol atrás, a folha deixa a luz passar e acende quente
    preenche: 0.45,        // luz de céu e de chão no lado da sombra da copa (a sombra fica verde-azulada, nunca preta)
    preencheCeu: '#9cc0d8', // a luz de céu, que entra por cima (fria)
    preencheChao: '#e0c08a', // a luz que o chão devolve, por baixo (quente: a areia e a cal)
    esfera: 0.72,          // quanto a luz lê a copa inteira como um volume só (0 = cada cacho uma bola); recarregar
    oclusao: 0.88,         // miolo da copa mais escuro (1 = sem); recarregar
    cartaoTam: 1.0,        // tamanho dos cartões de folha; recarregar
    cartaoDens: 1.0,       // quantidade de cartões; recarregar
    variacao: 1.0,         // cada árvore um pouco diferente na cor; recarregar
  },
  mar: {
    corFundo: '#0b4a8c',
    corRaso: '#25d0c4',
    corEspuma: '#f6fbff',
    ondas: 1.0,
  },
  calamento: {
    bloco: 0.3,        // comprimento do paralelepípedo (unidades de jogo; 1 unidade = 1 m no jogo)
    largura: 0.15,     // altura da fiada
    junta: 0.04,       // a fresta de areia entre dois blocos
    desencontro: 0.5,  // quanto a fiada seguinte desliza (0 = fiadas alinhadas, 0.5 = desencontradas)
  },
  chao: {
    centroRaio: 650,      // raio (em metros de verdade) do Centro calçado
    centroBorda: 180,     // a faixa em que o calçamento acaba
    rodeiroForca: 1.0,    // força do sulco da carroça na rua de terra
    rodeiroPos: 0.16,     // onde o sulco fica na rua (0 = meio da rua, 0.5 = borda)
    rodeiroLarg: 0.09,    // a largura do sulco (fração da meia-largura da rua)
    desgaste: 0.7,        // o quanto o meio da rua está polvilhado pelas rodas
    mato: 0.55,           // o mato ralo do quintal
    // relevo pintado do chão (src/mundo/relevo-chao.js, 21/10/2026): altura fina que vira luz e sombra
    relevo: 1.0,          // força geral (0 = o chão liso de antes)
    relevoAreia: 1.0,     // ondulação do vento, riscos e morrotes na praia e nas dunas
    relevoTerra: 1.0,     // torrões, pedrisco e o sulco da roda na rua e no quintal
    relevoPedra: 1.0,     // topo abaulado e junta funda do paralelepípedo
    relevoRacha: 1.0,     // placas e rachaduras da terra seca (Campo do Urubu)
    relevoLonge: 70,      // metros em que o relevo some (custo e chiado de longe)
    relevoCor: 0.8,       // quanto a fresta escurece e a pedra clareia
    relevoMeioDia: 0.8,   // relevo a mais com o sol a pino (a luz de cima quase não marca inclinação pequena)
    ondaAreia: 0.34,      // comprimento da ondulação da areia (m)
    poeiraManchas: 1.0,   // rua e quintal: manchas grandes de poeira clara sobre terra socada (rua-terra.js)
    poeiraParede: 1.0,    // rua: poeira juntada contra a parede
    pegadasRua: 1.0,      // rua: meio pisado mais escuro, com pegadas
    sulcoDuplo: 1.0,      // rua: o segundo par de sulcos de roda, mais raso
    solto: true,          // chão solto em 3D perto da câmera: pedrisco, conchas, torrões e touceiras secas (chao-solto.js)
    soltoRaio: 40,        // até quantos metros da câmera ele aparece
    soltoDensidade: 1.0,  // quantas peças (1 = o padrão); vale ao recarregar
  },
  // a gente do Centro de dia (src/mundo/pessoas.js); recarregar
  pessoas: {
    andandoCentro: 400,  // andando nas calçadas do Centro (além dos 150 da cidade inteira)
    raioCentro: 600,     // até onde (m de verdade da Praça do Ferreira)
    gruposPraca: 45,     // grupinhos conversando na Praça do Ferreira e na calçada dela
    gruposFeira: 30,     // na feira do Mercado de Ferro
    gruposEstacao: 14,   // na praça da Estação Central
    gruposSe: 8,         // no largo da Sé
    diaDe: 6,            // o movimento do dia começa (hora)
    diaAte: 18.5,        // e acaba
    ate: 400,            // além disso a gente não é desenhada (no Centro já está atrás das casas)
  },
  // a vida de rua de 1932 nos espaços abertos (src/mundo/vida1932.js); tudo muda ao recarregar
  vida: {
    ligada: true,
    feiraCarrocas: 5,     // carroças paradas em volta da feira do Mercado de Ferro
    feiraPilhas: 10,      // pilhas de sacos e caixotes na feira
    estacaoCarrocas: 4,   // carroças na praça da Estação Central
    estacaoPilhas: 8,     // pilhas de fardos de algodão e sacos na Estação
    raioCentro: 500,      // até onde (m de verdade da Praça do Ferreira) as ruas do Centro ganham pote, caixote e carroça
    passoRua: 45,         // de quantos em quantos metros de rua (média)
    raioBairros: 2500,    // até onde os bairros ganham pote e varal (m de verdade)
    potesBairro: 0.25,    // a chance de uma casa simples ter pote na porta
    varais: 0.15,         // a chance de uma casa simples ter varal no quintal
    bonde: true,          // o poste e o fio aéreo do bonde sobre o trilho
    raioBonde: 2500,      // até onde o fio do bonde vai (m de verdade)
    passoPoste: 32,       // de quantos em quantos metros de trilho um poste do bonde
  },
  casario: {
    larguraAlvo: 10,     // a largura de verdade que a casa deve ter (m): a testada longa da planta e partida em casas
    folgaParede: 0.12,   // a fresta entre duas casas geminadas (m)
    quintal: {
      densidade: 0.25,   // a chance de uma arvore nascer no quintal de um lote
      folga: 2.5,        // quantos metros atras da casa a arvore fica (m)
      ate: 320,          // longe disso (m da câmera) o bloco de quintais sai do desenho
    },
  },
  mundo: {
    // 21/10/2026: 0 (era 4). Com 4, o mapa de longe pulava ~1° a cada 4 s (1 min de jogo por segundo) e a sombra
    // inteira dava um tranco visível. Com 0 o cache dos parados refaz a cada 0,05° (~5 vezes por segundo, cada vez
    // só os parados), e o mapa de perto segue o sol contínuo. Só vale para o mapa de longe
    // 24/10/2026: sombraCacheIntervaloMin (espera entre dois refazimentos pelo sol) existe, mas fica em 0 (como era): na T4 ficou no ruído
    passoSombraMin: 0,
    sombras: true,
    resolucaoSombra: 4096, // mapa de longe (346 m): 4096 = 8,5 cm por texel, 2048 mais leve
    // mapa de perto (render/sombra-perto.js): janela pequena e densa em volta do jogador, refeita todo quadro
    sombraPerto: true,
    sombraPertoTamanho: 48,     // metros de lado (48 m em 1024 = 4,7 cm por texel; o de longe dá 8,5)
    sombraPertoResolucao: 1024,
    sombraPertoACada: 1,       // a cada quantos quadros o mapa de perto é refeito. 27/10/2026: 1 (era 2: a sombra de quem anda dava tranco a 30 Hz); custa +7,5% do quadro no SwiftShader; desde 30/11/2026 o governador não volta mais a 2 (dava tranco e pisca)
    cacheSombraFatias: 6,       // fluido 23/10/2026 (render/cache-sombra-gpu.js): o mapa novo dos parados é desenhado em tantas fatias, uma por quadro, e só então troca (1 = de uma vez, como antes; WebGPU)
    sombraPertoRecorte: true,   // fluido 22/10/2026 (render/sombra-perto-recorte.js): o bloco grande de cópias entra no mapa de perto só com as cópias da janela (WebGPU)
    sombraPertoCache: true,     // 01/12/2026 (ligado por decisão do Joabe: "guarda"; medido 1,3 ms, visual igual) (render/sombra-perto.js, cache-sombra-gpu.js; só WebGPU): os parados do mapa de perto guardados, refeitos só quando a janela anda sombraPertoCachePasso m ou o sol mexe meio texel na ponta de um parado de sombraPertoCacheAltura m; quem se mexe continua todo quadro. Em teste (maresia-busca)
    sombraPertoCachePasso: 2,
    paradosSoNaJanela: true, // 02/12/2026 (percurso-topo.js soParadosNaJanela): o refazer dos parados de perto só percorre os filhos com parado no volume da sombra
    sombraTrocaFilhos: true, // 01/12/2026 (E3, percurso-topo.js soComSombraDinamica): troca a lista de filhos em vez de esconder um a um
    sombraSemPercorrerParados: true, // 01/12/2026 (render/percurso-topo.js): nas sombras de quem se mexe, o three não percorre o que só tem parados (medido -0,8 a -1,3 ms)
    sombraPertoCacheAltura: 12,
    sombraPertoBorda: 0.12,     // fração da janela de perto em que ela se mistura com a de longe
    sombraPertoAFrente: 8,      // metros à frente do jogador (para onde a câmera olha) onde a janela de perto fica
    sombraVies: 0.03,           // metros: tira o "acne" (sombra de si mesmo); o de antes eram 0,86 m e a sombra descolava do pé
    sombraViesNormal: 1.0,      // texels do mapa: empurra o ponto pela normal antes de ler a sombra
    sombraSuave: 1.0,           // texels: espaçamento da grade 3 x 3 que alisa a borda (render/filtro-sombra.js)
    sombraCopaCheia: true,      // a sombra da copa do coqueiro sai de uma máscara própria, com folíolos em tufos irregulares (mundo/sombra-copa.js); recarregar
    sombraFiltro: 'pintado',    // 'pintado' (grade presa ao mapa) ou 'three' (o disco girado por ruído de tela, o de antes)
    cacheSombra: true,     // KAN-74 (F4): sombra dos objetos parados em cache (só WebGL); refaz com o sol, ao andar mais que cacheSombraRaio ou quando um parado aparece ou some. Ver docs/motor-f4-cache-sombra.md
    cacheSombraRaio: 43,   // metros que o jogador anda antes de a janela de sombra (173 m) se recentrar; a sombra sempre cobre pelo menos 173 - raio
    sombraCacheIntervaloMin: 0, // segundos (0 = como era; na T4, 0,5 ficou no ruído) entre dois refazimentos do cache por giro do sol (com passoSombraMin 0 o sol não para: era ~5x/s, cada vez um pico de quadro)
    nevoaPerto: 403,     // unidades de jogo: 140 no mundo comprimido, vezes o fator 2,88 da descompressao da praca
    nevoaLonge: 2593,
    casasPerto: 70,      // 27/10/2026: até essa distância (m) a casa de 1932 é a detalhada; depois, a caixa com fachada pintada (quarteirao.js)
    casasDissolve: 6,    // meia largura (m) da faixa em volta de casasPerto em que as duas se trocam por pontilhado preso ao mundo (render/dissolver.js); 0 = troca seca por bloco
    dissolveCelula: 0.05, // tamanho (m) da célula do mundo do pontilhado das trocas de nível de detalhe (casas e árvores)
    palhaPerto: 220,     // até essa distância (un) a palhoça das vilas é a de perto; depois, a caixa de taipa e palha (vilas.js)
    // os telhados ao longe (src/mundo/telhados-longe.js): faixa de silhueta que acompanha a câmera e só sobe onde a planta tem cidade
    telhadosLonge: {
      ligado: true,
      distancia: 900,    // un da câmera até a faixa
      alturaMin: 7,      // altura do telhado (un)
      alturaMax: 13,
      mistura: 0.38,     // quanto da névoa entra na cor (0 = barro, 1 = céu)
      refazer: 60,       // a câmera anda isso (un) e a faixa se refaz
    },
    // Os marcos do norte do centro em 1932 (Sé velha, Estação Central, Passeio Público): src/mundo/marcos-norte.js
    marcosNorte: {
      se: true,             // a velha Sé de 1854 (demolida em 1938)
      estacao: true,        // a Estação Central de 1880, de um pavimento
      passeio: true,        // o Passeio Público com os três planos
      detalheAte: 170,
      pincel: 0.1,          // pincelada da borda das faixas de luz nas paredes deles (o jogo usa 0,35; em parede grande virava camuflagem)      // metros: além disso gradil, balaústre, estátua e lampião somem (a silhueta fica)
      corSe: '#bccfc6',     // fachada verde-acinzentada da aquarela de 1859 e do conceito: a caiação #cddbd6 da paleta com 15% do verde de esquadria #5e8a6e
      corEstacao: '#ebdcba', // creme quente (a meia entre a cal #efe6d2 e o creme #e7d3a3 da paleta): a cor original não tem fonte
      corSombra: '#646fae', // sombra do reboco deles: azul-violeta fria (os conceitos), no lugar do cinza-azulado
      noiteReboco: 0.55,    // quanto do reboco fica à noite (a parede não recebe a sombra da lua e clareava mais que as casas)
      corFerro: '#2b2f2c',  // gradil, poste e grade: ferro escuro (verde quase preto, hipótese)
      corEsfinge: '#d9cbb0', // pedra artificial lisa, de uma cor só (nota do Joabe nos conceitos)
      // a cal caída do reboco deles (src/mundo/desgaste-marcos.js), em metros: poucas placas, embaixo e nas quinas
      // (conceito se-velha.png); a regra das casas espalhava tijolo pela fachada inteira e pelo alto das torres
      cascaTam: 1.1,        // m: o tamanho típico de uma placa
      cascaLim: 0.69,       // quanto cai embaixo (maior = menos placas)
      cascaBaixa: 2.2,      // m acima do chão do marco: até aqui a chance é cheia
      cascaAlta: 6,         // m: daqui para cima a parede não descasca
      cascaQuina: 0.7,      // m: a faixa junto da quina vertical de cada peça, onde cai um pouco mais
      cascaQuinaAlta: 10,   // m: a quina descasca até aqui (o alto das torres fica caiado)
      cascaFundo: 0.07,     // quanto a placa precisa crescer para mostrar a pedra (o resto é o reboco grosso)
    },
    urubu: {
      alturaCerca: 1.8,     // altura do arame que cerca as tarefas de terra
      gente: 48,            // gente nas filas da comida e da água, de dia (o resto do campo é `povo`)
      povo: 650,            // o resto da gente do campo de dia: cozinhando, lavando, remendando, na sombra, crianças
      // a planta (src/mundo/urubu-planta.js; tudo H, sem planta nem foto livre): galpão, ruas, largo, portão, trilho
      galpaoComprimento: 48, // m, ao longo da cerca do portão
      galpaoLargura: 12,    // m: três vãos de 4 m entre os esteios, com as redes atravessadas
      ruaEntreGalpoes: 8,   // m entre as cabeceiras de dois galpões da mesma fileira
      ruaEntreFileiras: 12, // m entre duas fileiras de galpões
      larguraAvenida: 10,   // m: o caminho do portão até o fundo
      colunasPorLado: 3,    // galpões de cada lado da avenida, por fileira
      fileirasAntes: 4,     // fileiras entre o portão e o largo da cozinha
      fileirasDepois: 3,    // fileiras depois do largo
      recuoPortao: 34,      // m do portão até a primeira fileira (a guarita e o registro ficam no meio)
      larguraLargo: 50,     // m: o largo da cozinha, da água, do posto e da capela
      larguraPortao: 4,     // m: o vão da porteira
      trilhoRecuo: 22,      // m da cerca até a linha do trem, por fora
      trilhoAlem: 120,      // m de linha além das pontas do lado do portão
      alturaBeiral: 3.0,    // m: o beiral do galpão (a rede fica a ~0,7 m do chão)
      alturaGalpao: 4.4,    // m: a cumeeira do telhado de zinco (a chave é a antiga altura do galpão)
      redePasso: 1.1,       // m entre duas redes no mesmo vão
      redesOcupadasDia: 0.18, // fração das redes com alguém deitado de dia (o resto saiu ou está enrolada)
      redesEnroladasDia: 0.35, // fração das redes enroladas de dia
      redesOcupadasNoite: 0.86, // fração das redes com alguém de noite
      genteNoite: 30,       // gente sentada em volta das fogueiras à noite
      ferrugem: 0.1,        // fração das folhas de zinco com ferrugem
      tarefas: true,        // as tarefas de terra cercadas de arame (as que não caem no núcleo construído)
      distanciaMiudos: 260, // m: além disso somem redes, trouxas, potes, latas e a gente (de longe o custo é de processador)
    },
    // as Oficinas da RVC no Urubu, ao lado do campo (src/mundo/oficinas1932.js; onde e quantos: a Planta de 1931-1932)
    oficinas: {
      ligadas: true,
      alturaGalpao: 8,      // m: a parede dos galpões de oficina (a cumeeira sobe mais um quinto da largura)
      alturaCasa: 4.5,      // m: a parede das casas da administração
      alturaArmazem: 5,     // m: a parede dos armazéns
    },
  },
  // Os marcos do centro de 1932 (src/mundo/marcos1932/; fontes no dossiê ~/Projetos/marcos-1932-pesquisa).
  // Montados uma vez, quando o mundo nasce: o que não é cor só muda ao recarregar. As cores mudam ao vivo.
  marcos: {
    ligados: true,          // os marcos procedurais do centro (praça reformada, cinemas, Excelsior, Leões, Mercado)
    pracaReforma: true,     // a Praça do Ferreira depois da reforma de Girão (Coluna da Hora, 1933, licença aceita pelo Joabe); false = a de 1932 com o coreto
    excelsior: true,        // o Hotel Excelsior (1931)
    cinemas: true,          // o Majestic Palace (1917) e o Cine Moderno (1921)
    leoes: true,            // a Praça dos Leões (General Tibúrcio), com o Rosário e o Palácio da Luz
    mercado: true,          // o Mercado de Ferro na Praça Carolina (1897-1937)
    colunaAltura: 13,       // m: "cerca de 13 m" (Raimundo Girão); o conceito saiu alto demais
    leoesMuro: 3.5,         // m: o muro de arrimo sobre a Sena Madureira (3 a 4 m, ~20 degraus na foto)
    mercadoAltura: 11,      // m: a metade remontada nos Pinhões tem ~11 m
    excelsiorAltura: 30,    // m até a platibanda ("aproximadamente 30 metros")
    ficusEscala: 1.7,       // a copa redonda do fícus (o oiti do jogo, maior)
    palmeiraEscala: 0.62,   // a palmeira da praça (o coqueiro do jogo, mais baixo)
    distDetalhe: 170,       // m: além disso some o detalhe miúdo (balaústres, flores, ferragens)
    esculturasModelo: true, // as esculturas da Praça dos Leões em modelo esculpido (GLB); sem ele, a forma procedural
    // cores (da paleta: src/paleta.js, MARCOS)
    corExcelsior: '#f2e2c0',   // creme pálido (a cor de 1932 não tem fonte; hoje é creme/branco gelo)
    rebote: 0.4,               // a luz quente que o chão devolve no lado de sombra (Excelsior, muro dos Leões; rebote.js)
    corRebote: '#ffc98a',      // a cor dessa luz (a pedra e a cal ao sol da tarde)
    corMajestic: '#a3563f',    // vermelho-tijolo do cartão colorizado de 1925 (indício, não prova)
    corModerno: '#e4d3b0',     // ocre muito claro (sem imagem livre da fachada)
    corMercado: '#8a2f28',     // vermelho-escuro sangue-de-boi (memória de Otacílio de Azevedo); #6b2b27 lia marrom-preto
    corChapa: '#7a4636',       // a chapa da cobertura do mercado, pintada de zarcão (HIPÓTESE pelo conceito aprovado)
    corFerro: '#2b2724',       // ferro fundido pintado de escuro (postes, grades, sacadas)
    corBronze: '#4a4236',      // jarros bronzeados da balaustrada dos Leões
    corFelinos: '#5f5a48',     // ferro fundido Val d'Osne dos felinos, pintado de bronze: oliva-bronze dos conceitos (o #5a6450 verde-cinza lia pedra)
    corGeneral: '#73603f',     // bronze patinado escuro do General Tibúrcio
    metalBrilho: 1.2,          // o realce do metal onde a forma vira para o sol, nas cristas (metal.js)
    metalDuro: 0.04,           // quanto o realce é recortado (menor = borda mais dura, de tinta)
    metalRim: 0.45,            // a borda fria do céu nas faces que olham para cima
    metalCeu: 0.7,            // a luz fria do céu no lado da sombra das esculturas, no que olha para cima (de contraluz viravam silhueta)
    corRimCeu: '#9cc0e0',      // a cor da borda do céu
    metalSuave: 0.05,          // m: raio das normais da forma nas esculturas esculpidas (normais-suaves.js); 0 = o relevo miúdo do modelo, que virava camuflagem
    metalBrilhoForma: 0.15,    // m: o tamanho da forma que decide onde cai o realce (o músculo, não o calombo): um brilho por volume
    metalPonta: 25,            // expoente do realce (era 120 sozinho; preso às cristas por metalCrista, o 25 desenha a crista sem virar placa)
    metalConcorda: 0.9,        // o realce só onde a normal miúda concorda com a da forma (cosseno; 0 = em toda parte)
    metalPincel: 0.06,         // pincelada da borda das faixas de luz no metal (o jogo usa 0,35: no bronze curvo virava manchas)
    metalFormaLuz: 0.6,        // quanto a luz do sol nas esculturas lê a forma grande (aNormalForma) e não o relevo: 0 = o relevo, 1 = só a forma
    metalNivelSombra: 0.81,    // a faixa de sombra só no metal, 0,21 acima da do jogo (no ferro escuro a sombra virava breu sem volume). Era 0,55 com o jogo em 0,34; 01/12/2026: o pacote de luz subiu o jogo para 0,6 e o metal subiu junto, com a mesma folga
    metalNivelMeio: 1.2,       // o meio-tom do metal (o jogo usa 0,8): a face ao sol da manhã fica nesta faixa. Nasceu para passar de ~0,33, onde a gradação final achatava tudo em 0,3; desde grade-final (22/10/2026) a curva não tem mais faixa plana, e o 1,2 fica porque é o volume aprovado das esculturas (conferido nas fotos de docs/capturas/grade-final)
    metalNivelLuz: 1.45,       // a luz do metal (o jogo usa 1,1)
    metalCavidade: 0.45,        // o fundo das dobras escurece (a pátina guardada na juba, entre a pata e o peito): curvatura côncava, aCurva
    metalGasto: 0.35,          // a crista clareia (o metal gasto no alto do músculo e da escama): curvatura convexa
    metalCavIni: 0.02,         // a curvatura (fração do raio metalSuave) onde a cavidade começa
    metalCavFim: 0.1,          // e onde ela satura
    metalCristaIni: 0.06,      // a convexidade onde a crista começa
    metalCristaFim: 0.14,      // e onde ela satura
    metalModela: 0.55,         // o volume dentro da faixa de luz do metal: o plano virado para o sol sobe, o que vira de lado desce
    metalChao: 0.5,            // a luz quente do chão nas faces de baixo das esculturas, no lado da sombra (cor: corRebote)
    metalCrista: 1.0,          // quanto o realce prefere as cristas (0 = a forma inteira virada para o sol: no dorso do tigre virava placa)
    corRealce: '#e8d2a6',      // a cor do realce do metal (a areia da paleta: luz quente no bronze, não branco)
    corPatina: '#5e8a6e',      // o matiz da pátina no fundo das dobras do metal (o verde da paleta: o verdete do bronze guardado onde a mão não passa)
    corBalaustrada: '#ede5d3', // balaústres de massa caiados
    corPedra: '#d8cfbd',       // cantaria e meio-fio
    corMuroLeoes: '#f0e3c8',   // a cal quente do muro e da escadaria dos Leões (o branco-cinza saía chapado)
    corColuna: '#d4bc92',      // a pedra quente da Coluna da Hora (a réplica é creme; o branco de caixa saía chapado)
    corMosaicoClaro: '#c9b38c', // pedra portuguesa clara: creme-ocre gasto (a branca estourava ao sol das 16h30)
    corMosaicoEscuro: '#45413b', // pedra portuguesa escura: cinza-carvão, não preto puro
  },
  fatia: {
    travar: false,         // prende o jogador na fatia vertical da Praia do Peixe (mundo/fatia.js); 27/10/2026: solto por padrão, ?fatia na URL prende
  },
  desempenho: {
    assinaturaUmaVez: true, // 01/12/2026 (E4, sombra-estatica.js): assinatura dos parados calculada uma vez por quadro
    paradosClassificados: true, // 02/12/2026 (render/cache-sombra-gpu.js classificarParados): a separação dos parados em normais e grandes guardada (o refazer de perto gastava 1,6 ms nela)
    copiasEmFatias: true, // 02/12/2026 (mundo/muito-longe.js atualizarCopias): a redistribuição das cópias de longe repartida em 6 quadros (picos de 6 a 14,6 ms andando)
    percursoMatrizes: true, // 01/12/2026 (render/percurso-topo.js): as matrizes do quadro sem entrar nas árvores todas congeladas (medido -0,8 ms)
    resolucao: 1.0,        // 24/10/2026: era 1,25; o perfil padrão é o "medio" (src/qualidade.js)
    mostrarFps: true,      // contagem de FPS no alto da tela
    renderizador: 'webgpu', // 01/12/2026: o padrão (decisão do Joabe); sem WebGPU no navegador o jogo cai sozinho no WebGL (render/renderizador.js, escolherRenderizador)
    tamBloco: 192,         // metros por bloco de cópias (árvores, plantas, objetos); maior = menos chamadas de desenho. A/B na L4 17/10: 96 -> 192 tira 22% das chamadas e dá +6 a +16 FPS parado; 384 oscilou
    copiasMinBloco: 12,    // KAN-70: bloco com menos cópias que isso se junta aos vizinhos num bloco 2x maior (árvores espalhadas davam 2 cópias por bloco)
    tamBlocoMax: 768,      // até este tamanho; 0 em copiasMinBloco desliga a junção
    motorPlaca: false,     // KAN-72: no WebGPU, árvores e plantas no desenho guiado pela placa (three-virtual-geometry): menos objetos por quadro. Desligado até passar na régua
    chaoSoltoPerto: true,
    muitoLonge: true,      // 22/10/2026: célula grande junta as malhas de longe dos blocos de LOD (terreno, casario, palhoça, árvores) quando estão todos longe
    blocosJuntos: true,    // 22/10/2026: os blocos sem LOD (postes, cadeiras, vasos, cercas...) também se juntam por célula quando estão longe
    sombraLeve: true,      // 27/10/2026 (render/simplificar.js): gente animada projeta sombra com a malha simplificada (o neto: ~230 mil triângulos de sombra por quadro); recarregar
    lodCopias: true,       // 27/10/2026 (muito-longe.js): nas células de muito longe, cópia a cópia: a pequena na tela vira a peça simplificada (render/simplificar.js), a menor que cortePx sai; recarregar
    muitoLongeTam: 768,    // lado da célula de muito longe (m); recarregar  // 22/10/2026: o chão solto só vira objeto perto da câmera (eram 5.854 blocos na cena); false = como era, para medir
    atoresVat: true,       // KAN-74 fase 2b: atores de fundo como cópias com a pose em textura de ossos; só vale no WebGPU; recarregar
    cortePequenos: true,   // fluido 22/10/2026 (render/corte-tela.js): a peça que fica menor que cortePx na tela sai do desenho (lampião, vaso, dormente de longe, o campo do Urubu a 2 km)
    cortePx: 3,            // tamanho (px numa tela de 900 de altura) abaixo do qual a peça sai
    resolucaoDinamica: true, // R1 (robustez no M1): a resolução segue o tempo de quadro (desce quando a maioria dos quadros estoura o orçamento, sobe devagar quando sobra); teto = resolucao. Ligada em 24/10/2026 (o perfil padrão é o "medio")
    tetoRetina: 1.0,       // 24/10/2026: em tela Retina (dpr > 1,5) o pixel ratio do desenho não passa disto (o M1 desenhava 1,25 x 2 vezes mais pixels que um monitor comum e travava); os perfis mudam (baixo 0,75, medio 1,0, alto 1,25)
    governador: true,      // 27/10/2026 (render/governador.js): escada de degraus (sombra de perto, distância, LOD; a resolução por último, piso 0,75) pelo p95 sustentado do CUSTO do quadro (render/custo-quadro.js), sobe pela mesma régua; com ele ligado a resolução dinâmica não roda; desligado com ?qualidade=alto|medio|baixo
    qualidadeEscolhida: 'medio', // o perfil de partida do governador (?qualidade= muda; não é ajuste do painel)
    qualidadeFixa: false,  // true quando a URL fixou um perfil
    casasPorQuadro: 1,     // 25/10/2026: blocos de casas detalhadas montados por quadro (era 2: dois blocos num quadro davam ~650 ms na T4 depois do teleporte); só vale com montagemOrcamentoMs 0
    montagemOrcamentoMs: 4, // 09/12/2026 (Fase 1 de outubro, docs/specs/2026-12-09-montagem-casas-orcamento.md): ms por quadro para montar os blocos de casas pela fila; 0 = o bloco inteiro num quadro, como antes (as travadas de 150 a 860 ms)
    montagemWorker: true,  // 09/12/2026: a geometria do bloco de casas é gerada num Web Worker (fora da thread do jogo); false = gerada aos passos na thread, dentro do orçamento
    montagemAnteciparM: 96, // 09/12/2026: o anel à frente: blocos até esta distância além do raio de perto já entram na fila (m); 0 = só quando entram no raio
    montagemUploadMB: 16,  // 09/12/2026: quanto de geometria de casas nova aparece por quadro (MB; a primeira malha do quadro sempre passa)
    ampliar: 'bilinear',   // 01/12/2026 (render/ampliar.js, pos/ampliar-gpu.js): 'fsr1' = com resolução abaixo de 1 no WebGPU, a cena desenha pequena e o FSR 1 amplia para a tela cheia; 'bilinear' = o navegador estica, como era. Padrão bilinear: o Joabe achou a nitidez "esquisita, pontuda" (realça folhas, areia e grão) e o quadro da praia não é limitado por pixels (0,6 e 0,75 deram 49 e 48 fps)
    resolucaoMin: 0.9,     // R1: menor escala que a resolução dinâmica aceita (0,9 = 72% da linha de 1,25; abaixo disso a retícula e o papel engrossam, docs/capturas/fluido/res-*.jpg)
    orcamentoQuadroMs: 16.7, // R1: orçamento de tempo de quadro da resolução dinâmica (60 Hz)
    cronometroGpu: true,   // 27/10/2026 (render/custo-quadro.js): no WebGL, o custo do quadro do governador usa também o cronômetro da placa (EXT_disjoint_timer_query_webgl2) quando existir; false: só a CPU
  },
  laboratorioFisica: {
    lado: 14, passoTerreno: .5, semente: 1932,
    bolas: 6, cocos: 10, alturaQueda: 2,
    gravidade: 25, subpassos: 2,
    raioRoteiro: 2.5, duracaoMedicao: 12,
    cameraDistancia: 6, cameraAltura: 3,
    resolucao: 1.25,
  },
  audio: {
    volume: 0.6,
  },
}

const CHAVE = 'maresia.config.v8'

function copiaProfunda(o) { return JSON.parse(JSON.stringify(o)) }

function mesclar(base, salvo) {
  for (const k of Object.keys(base)) {
    if (salvo && k in salvo) {
      if (typeof base[k] === 'object' && base[k] !== null) mesclar(base[k], salvo[k])
      else if (typeof salvo[k] === typeof base[k]) base[k] = salvo[k]
    }
  }
  return base
}

// Padrão que mudou: o painel salva a config inteira, então quem salvou qualquer ajuste guardou também o padrão
// antigo destas chaves e nunca veria o novo. Valor salvo igual ao padrão antigo vira o padrão novo.
export const PADRAO_MUDOU = [
  ['estilo.hachuraOclusao', 1.0, 0], // 02/12/2026: hachura dos cantos desligada
  ['estilo.arcOclusao', 0.55, 0], // 01/12/2026: sombra de contato desligada (penumbra em volta dos personagens)
  ['fatia.travar', true, false], // 27/10/2026: o jogo começa na Praça do Ferreira, sem a trava da fatia (?fatia prende)
  ['mundo.passoSombraMin', 4, 0], // 21/10/2026: a sombra dava um tranco a cada 4 s
  ['mundo.marcosNorte.corSe', '#cddbd6', '#bccfc6'], // 21/10/2026: reboco dos marcos, cores refeitas pelos conceitos
  ['mundo.marcosNorte.corSe', '#b7cbc1', '#bccfc6'],
  ['mundo.marcosNorte.corEstacao', '#efe6d2', '#ebdcba'],
  ['interacao.amorteceOnda', 0.985, 0.96], // 22/10/2026: anéis brancos enormes em volta de quem nada
  ['mundo.urubu.gente', 24, 48], // 22/10/2026: o campo montado; gente = as filas, o resto é povo
  ['mundo.urubu.alturaGalpao', 5.2, 4.4], // 22/10/2026: o galpão de 240 m virou o de 48 m; a chave é a cumeeira
  ['estilo.dofFocoSuave', 0.35, 0], // 22/10/2026: a profundidade de campo não acompanhava o zoom (docs/profundidade-camera.md)
  ['estilo.dofPertoMargem', 1.5, 1.0], // a faixa da frente passou a ser relativa ao foco; isto virou o mínimo
  ['estilo.dofLongeInicio', 8, 2], // idem para o fundo
  ['desempenho.resolucaoDinamica', false, true], // 23/10/2026 (fluido): ligada, com a guarda de eficácia
  ['desempenho.resolucaoMin', 0.6, 0.9], // o piso de 0,6 amolecia a retícula e o papel
  // 24/10/2026: o perfil padrão passou a ser o "medio" (src/qualidade.js): resolução 1,0, resolução dinâmica
  // ligada e sombra de perto em 1024. Quem salvou o painel com o padrão antigo passa ao novo.
  ['desempenho.resolucao', 1.25, 1.0],
  ['mundo.sombraPertoResolucao', 2048, 1024],
  ['tempo.velocidade', 1.0, 0.1],
  // 27/10/2026: a pincelada refeita (docs/relatorio-visual.md 2.3): 21 amostras, raio em px CSS, setor menos duro
  ['estilo.arcPinturaAmostras', 4, 5],
  ['estilo.arcPinturaRaio', 3.0, 2.5],
  ['estilo.arcPinturaNitidez', 10, 7],
  ['mundo.sombraPertoACada', 2, 1], // 27/10/2026: sombra de perto todo quadro (o governador volta a 2 se precisar) // 27/10/2026: o relógio corria 1 h por minuto e a cor da Praça mudava sozinha
  // 01/12/2026: pacote de luz da mistura, testado ao vivo pelo Joabe no jogo do lab e aprovado como padrão
  // (~/Projetos/maresia-pesquisa/biblia/04-pacote-luz.md). Sem a pincelada na tela o quadro caiu de 36 para 18 ms no Mac.
  ['estilo.arcPintura', 0.85, 0],
  ['estilo.arcTela', 0.05, 0],
  ['estilo.arcTextura', 1.0, 0],
  ['estilo.arcCeu', 1.0, 0],
  ['estilo.arcCeuPincel', 1.0, 0],
  ['estilo.arcCeuCumulos', 0.75, 0],
  ['estilo.dof', true, false],
  ['estilo.arcGradeCal', 1.0, 0],
  ['estilo.arcContraste', 1.18, 1.0],
  ['estilo.arcDouradaContraste', 0.15, 0.08],
  ['estilo.arcNivelSombra', 0.34, 0.6],
  ['estilo.arcSombraFria', 0.6, 1.0],
  ['estilo.arcCorSombra', '#6b7190', '#6e6aa6'],
  ['estilo.brilho', 0.7, 0],
  ['marcos.metalNivelSombra', 0.55, 0.81], // o metal acompanha a sombra do jogo (a dele tem de ficar acima)
  ['desempenho.renderizador', 'webgl', 'webgpu'], // 01/12/2026: WebGPU como padrão do jogo
  // 02/12/2026: PBR padrão com o tom contra o lavado; o neto do Tripo e a câmera na altura dele (Joabe: "sim")
  ['estilo.pbrExposicao', 1.0, 0.8],
  ['estilo.pbrTom', 'agx', 'aces'],
  ['estilo.pbrAmbiente', 1.0, 0.5],
  ['estilo.pbrCeu', 1.0, 0.6],
  ['personagem.modeloJogador', 'neto-v6', 'neto-tripo-u10'],
  ['camera.altura', 1.0, 1.12],
  ['camera.distancia', 5.0, 3.2],
]

export function migrarPadroes(salvo) {
  for (const [caminho, antigo] of PADRAO_MUDOU) {
    const chaves = caminho.split('.')
    const ultima = chaves.pop()
    const dono = chaves.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), salvo)
    if (dono && dono[ultima] === antigo) delete dono[ultima]
  }
  return salvo
}

// Modo leve (22/10/2026): ?leve na URL (ou ?leve=0.7 para escolher a resolução) deixa o jogo mais leve para
// jogar enquanto os agentes trabalham na mesma máquina: WebGPU (o caminho mais rápido) e resolução menor.
// Vale por cima do que está salvo, só nesta abertura; o padrão não muda.
export function aplicarModoLeve(cfg, busca) {
  const p = new URLSearchParams(busca || '')
  if (!p.has('leve')) return false
  const r = parseFloat(p.get('leve'))
  cfg.desempenho.renderizador = 'webgpu'
  cfg.desempenho.resolucao = Number.isFinite(r) ? Math.min(Math.max(r, 0.6), 1.25) : 0.85
  return true
}

// Hora de abrir (27/10/2026): a hora é estado do jogo, não ajuste; o salvo guardava a hora do momento em que o painel
// mudou e o jogo abria cada vez numa luz. Abre sempre na do PADRAO; ?hora=9.5 na URL escolhe (só nesta abertura).
export function aplicarHoraDeAbrir(cfg, busca) {
  const h = parseFloat(new URLSearchParams(busca || '').get('hora'))
  cfg.tempo.hora = Number.isFinite(h) ? ((h % 24) + 24) % 24 : PADRAO.tempo.hora
}

// Corpos do jogador que o jogo sabe carregar (corpo.js); o painel e a URL escolhem desta lista
export const MODELOS_JOGADOR = ['neto-v6', 'neto-tripo', 'neto-tripo-u10', 'neto-tripo-partes', 'neto-tripo-p2', 'neto-vestido', 'neto', 'boneco']

// Jogador pela URL (02/12/2026): ?jogador=neto-tripo-u10 troca o corpo só nesta abertura, sem gravar no salvo
// (o painel salva cfg inteiro; quem abriu sem ?jogador volta ao que estava).
export function aplicarJogadorDaUrl(cfg, busca) {
  const m = new URLSearchParams(busca || '').get('jogador')
  if (!m || !MODELOS_JOGADOR.includes(m)) return false
  if (!modeloAntesDaUrl.has(cfg)) modeloAntesDaUrl.set(cfg, cfg.personagem.modeloJogador)
  cfg.personagem.modeloJogador = m
  return true
}
const modeloAntesDaUrl = new WeakMap() // o que volta para o salvo quando o painel grava

export function carregarConfig() {
  const cfg = copiaProfunda(PADRAO)
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null')
    if (salvo) mesclar(cfg, migrarPadroes(salvo))
  } catch { /* navegador sem storage: segue com o padrão */ }
  aplicarModoLeve(cfg, globalThis.location?.search)
  aplicarHoraDeAbrir(cfg, globalThis.location?.search)
  aplicarJogadorDaUrl(cfg, globalThis.location?.search)
  // ?fatia: prende o jogador na fatia vertical da Praia do Peixe (ajuda de quem trabalha nela)
  if (new URLSearchParams(globalThis.location?.search || '').has('fatia')) cfg.fatia.travar = true
  // perfil de qualidade (24/10/2026): ?qualidade=alto|medio|baixo|auto na URL, por cima do salvo, só nesta abertura
  // o perfil escolhido não é ajuste do painel: o salvo não vale, a URL decide a cada abertura
  cfg.desempenho.qualidadeEscolhida = PADRAO.desempenho.qualidadeEscolhida
  cfg.desempenho.qualidadeFixa = false
  aplicarQualidadeDaUrl(cfg, globalThis.location?.search)
  return cfg
}

export function salvarConfig(cfg) {
  try { localStorage.setItem(CHAVE, JSON.stringify(paraSalvar(cfg))) } catch { /* ignora */ }
}

// o que a URL trocou só nesta abertura não vai para o salvo
export function paraSalvar(cfg) {
  if (!modeloAntesDaUrl.has(cfg)) return cfg
  return { ...cfg, personagem: { ...cfg.personagem, modeloJogador: modeloAntesDaUrl.get(cfg) } }
}

export function restaurarPadrao(cfg) {
  mesclar(cfg, copiaProfunda(PADRAO))
  try { localStorage.removeItem(CHAVE) } catch { /* ignora */ }
}
