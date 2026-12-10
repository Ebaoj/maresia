# Roadmap do Maresia (10/12/2026)

Estado de 10/12, depois do recomeço da história (09/12). Cada item traz a fonte. Onde as fontes não dizem nada, está
escrito "sem definição". Marcação de cada parte:
- **DECIDIDO**: o Joabe já disse, com a fonte ao lado.
- **PROPOSTA**: ideia do agente, esperando o Joabe. Nada marcado assim é decisão.

Palavras usadas aqui:
- **PBR**: o visual realista (luz física e texturas de verdade). É o padrão desde 02/12; `?pbr=0` abre o visual pintado antigo.
- **Tripo**: o gerador de modelos 3D que fez o neto que está no jogo (modelo `neto-tripo-u10`).
- **T4**: a máquina com placa de vídeo na AWS onde se mede o desempenho; com carga, imita o Mac em uso.
- **Bancada**: as páginas de teste do repositório (`bancada/`), fora do jogo.
- **p90 / p99**: 90% / 99% dos quadros saem abaixo desse tempo.
- **Recomeço**: as notas do Joabe de 09/12 em `~/Projetos/agentes/maresia-jogo/historia/2026-12-09-recomeco.md`
  (fora deste repositório). O `docs/conceito.md` de 21/10 virou arquivo.

## 1. O jogo agora (DECIDIDO, recomeço de 09/12)

- **Jogo de jornada.** Uma família de retirantes (pai, mãe, avô, irmã e talvez um gato) atravessa o sertão do Ceará em
  1932 até Fortaleza. A maior parte do jogo é sertão e caminho; a Fortaleza construída aparece pouco. Fonte: recomeço,
  "Ideia de estrutura" e "Decisões do Joabe".
- **O chão que brilha.** "Um terreno tão seco, tão seco, que o chão brilha iluminado pelo sol quente, branco. Que
  ferve. É absurdamente lindo, bonito, deslumbrante, mas inóspito." Fonte: recomeço, item 6.
- **Fortaleza dos sonhos.** À noite, o menino sonha com Fortaleza: licença poética que usa a cidade já construída.
  Fonte: recomeço, "Decisões do Joabe".
- **O fim.** Eles veem a Fortaleza real de longe, à noite, iluminada e com barulhos. De manhã cedo são encurralados e
  levados ao campo. O campo é só o final. Fonte: recomeço, "Fim (Joabe)".
- **Tom.** "É o forró. É Asa Branca. Melodia dançante em uma letra trágica." Fonte: recomeço, item 5.
- **Em aberto (o Joabe vai pensar):** o que o jogador faz com as mãos no caminho; o que fica entre o menino e o querer;
  "neto" de quem. Fonte: recomeço, "Pendentes". A história ele faz no ritmo dele; o foco agora é o técnico (memória
  maresia-jogo, 10/12).

## 2. Meta: o que é "pronto para jogar"

**Técnica (DECIDIDO).** Valendo no WebGPU (épico leve, aprovado em 30/11, `docs/decisoes.md`): abrir em menos de 10 s,
memória de JavaScript abaixo de 600 MB, menos de 1 milhão de triângulos e de 300 chamadas de desenho por quadro, andando
a 60 fps (metade dos quadros) e nenhum quadro acima de 50 ms fora a troca de área. A máquina alvo é o MacBook Air M1 de
8 GB do Joabe. A meta dele de 01/12 é mais dura: com ele usando o Mac, todos os quadros dentro de 16,7 ms (60 fps); na
T4 com carga, p90 perto de 12 ms e p99 abaixo de 16,7 ms (memória maresia-busca, 01/12).

**Conteúdo (PROPOSTA).** A primeira demo é um trecho da jornada no sertão, de dia, mais um sonho com Fortaleza à noite,
no visual PBR. Ver M5 e D1.

## 3. Onde estamos (10/12)

- No ar no GitHub Pages (publica a `main`, 671a60c): PBR padrão e etapa 2 (grama, árvores, fachadas, areia, céu, mar),
  o neto do Tripo jogável com a câmera na altura dele, o conserto do céu preto (15481cf), o pacote de desempenho E1 a E9
  (f7764ae) e a montagem das casas com orçamento por quadro (69695ce, 16aef6c). Fonte: `git log`; memória maresia-jogo,
  10/12.
- Desempenho no Mac: ele vê 30 fps. O código não tem teto de fps; a suspeita é a economia de energia do Chrome ou da
  bateria. Falta saber se a montagem tirou os trancos lá. Fonte: memória maresia-jogo, 09/12 e 10/12.
- O que já existe e serve ao sertão: ciclo de dia e noite com sol e lua (`src/mundo/ceu.js`), serras de horizonte em
  três camadas (`src/mundo/horizonte.js`), árvores por cópias com detalhe por distância (`src/mundo/lod-arvores.js`),
  a camada de muito longe (`src/mundo/muito-longe.js`), a paleta "sertão" com sombra violeta e poeira quente no
  horizonte (`src/config.js`, chaves `arcSertao`, `arcArPoeira`) e a cor da terra rachada (`src/paleta.js`).
- O que não existe: terreno de sertão aberto, caatinga, chão que brilha, trechos de jornada, modo sonho, a família
  andando junto.
- Personagem escrito em código, só na bancada: rosto aprovado em 02/12 e forma destilada do Tripo (dc2a88b). No jogo
  segue o neto do Tripo.

## 4. Trilhas

### 4.1 Sertão e caminho (nova, PROPOSTA de como fazer; o lugar é DECIDIDO)
O lugar onde se passa quase todo o jogo. Próximo marco: M5.
1. Terreno aberto do sertão: chão de terra clara e rachada, pedra, leito de rio seco, relevo baixo até o horizonte.
   Por quê: é o palco da jornada. Fonte: recomeço, item 6 e "Ideia de estrutura".
2. Caatinga: poucas espécies secas (galho sem folha, cacto, xique-xique, juazeiro verde) em cópias, com detalhe por
   distância, no mesmo molde de `src/mundo/lod-arvores.js`. Espécies e nomes a conferir em pesquisa antes do código.
3. O chão que brilha e ferve: chão quase branco ao meio-dia, ar tremendo perto do chão (distorção de calor), luz dura.
   Por quê: é a cena que o Joabe já vê. Fonte: recomeço, item 6. Começar como ajuste de luz e de pós-processo, medido
   contra o M2.
4. Horizonte longe: serras e planície até perder de vista, com a poeira quente da paleta sertão. Ver D6.
5. Dia e noite na jornada: o ciclo já existe; falta a noite do sertão (lua, estrelas, fogueira da família).
6. Trechos da jornada: o caminho dividido em trechos que carregam um de cada vez (sem mapa único gigante). Por quê:
   cabe na meta de memória do épico leve. Fonte: `docs/specs/2026-11-30-leve-epico.md` (mundo por área).
7. A família andando junto: pai, mãe, avô, irmã e talvez um gato seguindo o menino. Fonte: recomeço, "Decisões do
   Joabe". Modelos: ver trilha 4.6.

### 4.2 Fortaleza dos sonhos (nova, DECIDIDO que existe; forma é PROPOSTA)
1. Modo sonho sobre a cidade que já existe (mapa de 1932, Praça do Ferreira, bondes, Estação): mudar luz, cor, névoa
   e som para ficar claro que é sonho, sem refazer a cidade. Fonte: recomeço, "Decisões do Joabe" (licença poética).
2. Entrar e sair do sonho: o menino dorme na noite do sertão e acorda no mesmo lugar. Depende da camada de narrativa
   (4.5).
3. O que o sonho tem de diferente da cidade real fica para o Joabe (sem definição).

### 4.3 Fortaleza de longe à noite (nova, DECIDIDO que existe; forma é PROPOSTA)
1. A cidade vista de longe: silhueta, luzes e sons, sem as casas de perto. Por quê: é barato, porque de longe basta a
   camada de muito longe, telhados de longe e pontos de luz. Fonte: recomeço, "Fim (Joabe)"; `src/mundo/muito-longe.js`;
   `src/mundo/telhados-longe.js`.
2. A manhã do curral: a família encurralada e levada ao campo. Cena curta, na luz do começo do dia.

### 4.4 O campo como cena final (DECIDIDO: o campo é só o final)
1. O Campo do Urubu já existe no código (galpões, tarefas de terra, cozinha, posto médico, capela, cerca;
   `src/mundo/urubu*.js`). Vira o lugar da última cena, não do jogo inteiro. Fonte: recomeço, "Ideia de estrutura".
2. Conferir dados históricos com fonte antes de pôr em cena: os campos do interior ficavam junto de estação de trem
   "para segurar a gente antes da capital" (Rios 2008); a data do fechamento do Urubu não tem fonte; o número
   "mar/1933, 2.600 pessoas" de `docs/historia-urubu.md` também não. Fonte: pesquisa campos 1932 (`.workers/pesquisa-campos-1932/relatorio.md` do agente maresia-jogo), §1 e §3 "Fechamento e saída".

### 4.5 Camada de narrativa, independente da história (em andamento, PROPOSTA)
As peças que qualquer história vai pedir, feitas antes de a história estar escrita: estado do jogo e save com versão,
gatilhos, diretor de cena em arquivo, câmera de cena, personagens que obedecem ao diretor, balão de fala, papéis
legíveis. Worktree `maresia-wt/narrativa` (ramo `w/narrativa`), sem commit em 10/12. Fonte: proposta do agente em 09/12
(memória maresia-jogo); pesquisa de boas práticas, Parte C itens 7 a 11 (`.workers/pesquisa-boas-praticas/relatorio.md`
do agente maresia-jogo).
1. Estado único com storylets ("quando pode acontecer" e "o que muda"); diálogo em ink pelo inkjs. Item 8 da pesquisa.
2. Save com campo `versao` e migrações desde o primeiro dia. Item 10.
3. Diretor de cena em arquivo, com sinais nomeados e teste do fim da cena em tempo simulado. Item 11.
4. Testador automático do fluxo (beco sem saída, cena inalcançável), no vitest, sem GPU. Item 9.
5. Esqueleto da história em texto jogável quando o Joabe tiver o primeiro trecho. Item 7.

### 4.6 Personagens e animação
Feito: neto do Tripo `u10` com esqueleto do Mixamo, padrão do jogo (07dff37, bac20fc); plano do corpo, fases 1 a 9,
`docs/corpo-plano.md`; personagem em código e destilação na bancada (b1fbf4d, dc2a88b).
1. **DECIDIDO:** o neto é retirante, não neto de jangadeiro (Joabe, 02/12; recomeço de 09/12). `docs/figurino.md` §9 já
   tem a nota; roupa de criança retirante pela §3.
2. A família: pai, mãe, avô, irmã e talvez um gato (DECIDIDO, recomeço). Modelos e caminho (Tripo ou código): ver D5.
3. Conferir se a roupa do `u10` bate com a §3 e separar a roupa do corpo. Fonte: memória maresia-jogo, 02/12.
4. Andar por rotoscopia, no lugar do Mixamo. Fonte: `docs/direcao-de-arte.md` §4; `docs/animacoes.md`. Ver também a
   licença do Mixamo em `docs/ORIGEM-DOS-ASSETS.md`.
5. Andar em grupo no caminho (cansaço, carregar a irmã, parar na sombra): sem definição; depende do que o jogador faz.

### 4.7 Performance
Feito: pacote de luz (3a663a6); WebGPU padrão (8821f50); E1 a E9 (f7764ae); montagem das casas com orçamento por
quadro (69695ce). Próximo marco: M1 e M2.
**Mudança de foco (PROPOSTA, segue do recomeço):** o jogo passa a ser paisagem aberta. O peso sai dos quarteirões e vai
para vegetação em cópias, horizonte longe e sombras de longe. A cidade fica para o sonho e para a vista de longe.
1. Medidor repetível `?medir` (em andamento, worktree `maresia-wt/medidor`, ramo `w/medidor`, sem commit em 10/12):
   percurso fixo, p50/p90/p99, quadros acima de 33, 50 e 100 ms, condição de energia. Por quê: sem ele nenhuma medida
   do Mac vale. Fonte: memória maresia-jogo, 10/12; pesquisa de boas práticas, item 4.
2. Descobrir os 30 fps no Mac (na tomada, sem economia de energia, ms do contador). Fonte: memória maresia-jogo, 09/12.
3. Paisagem aberta: orçamento por sistema para caatinga em cópias, sombras de longe (cascata e distância) e horizonte.
   Fonte: pesquisa de boas práticas, item 5 (orçamento por sistema). Medir antes de construir o sertão inteiro.
4. Sombras (9 ms juntas, a maior fatia hoje). Em campo aberto a sombra de longe pesa mais. Fonte: perf-balanco §5.3
   (`.workers/perf-balanco.md` do agente maresia-jogo).
5. Trechos da jornada carregando um por vez, com pré-compilação dos materiais antes de chegar. Fonte: épico leve, fase
   3; pesquisa de boas práticas, item 6.
6. Épico leve, fases 2 a 5 (névoa como limite de vista, mundo por área, juntar peças, enxugar memória). Fonte:
   `docs/specs/2026-11-30-leve-epico.md`.
7. Rebaixado: a cidade de perto (juntar peças paradas por material, 467 objetos; governador de resolução). Só pesa no
   sonho. Fonte: perf-balanco §5.4 e §5.6.

### 4.8 Visual e direção de arte
Feito: pacote de luz (3a663a6); PBR padrão (0560f9e) e etapa 2 (8da62cd a 87a4ec2); céu preto corrigido (15481cf).
1. Eval de uso da etapa 2 no Mac (itens e notas N1 a N5). Fonte: `docs/specs/2026-12-02-pbr-etapa2.md`.
2. Luz do sertão no PBR: meio-dia branco e duro, poeira quente no horizonte, noite azul. Fonte: recomeço, item 6;
   paleta sertão em `src/config.js`.
3. Atualizar a bíblia de estilo (`maresia-pesquisa/biblia/03-estilo.md` diz "não é fotorrealismo"). Ver D3.
4. Mar com ondas na placa (KAN-69): rebaixado, o mar quase não aparece na jornada. Fonte: `docs/ideias-e-pendencias.md`.

### 4.9 Som
Feito: mar e vento gerados na hora, sem arquivo (`src/audio.js`).
1. Som do sertão (vento seco, cigarra, passos na terra) e da cidade de longe à noite. Fonte: recomeço, "Fim (Joabe)"
   ("com barulhos").
2. Música no tom de Asa Branca (PROPOSTA): licença de qualquer gravação ou composição a conferir antes. Fonte: recomeço,
   item 5.

### 4.10 Infra, publicação e testes
Feito: Pages publica a `main`; CI roda unidade e build e exige teste em todo `fix:` (`ci.yml`); medição na T4.
1. Push só pelo Mac: o lab não tem credencial do GitHub. Fonte: memória maresia-jogo, 09/12.
2. Mapa da arquitetura (`docs/ARQUITETURA.md`) e caça a duplicação (`scripts/duplicacao.mjs`, fora do CI por ora).
   Fonte: pesquisa de boas práticas, item 14.
3. Registro de origem dos assets (`docs/ORIGEM-DOS-ASSETS.md`). Fonte: pesquisa de boas práticas, item 16.
4. `docs/estado.md` parou em 31/10: candidato a sair pela regra "processo que se paga". Fonte: `docs/PADRAO.md`, §6.
5. Fotos de referência (golden images) quando houver rota de GPU (Mac pelo executor ou T4). Fonte: item 2 da pesquisa.
6. As 4 esculturas dos marcos dão 404 no Pages (fora do git de propósito). Fonte: memória maresia-jogo, 09/12.

## 5. Marcos (em ordem, sem datas; PROPOSTA)

- **M1. Medida que vale.** `?medir` rodando no Mac e na T4 com o relatório padrão (`docs/PADRAO.md` §6), condição de
  energia anotada, e a causa dos 30 fps conhecida.
- **M2. 60 fps no Mac numa paisagem de sertão.** Um trecho de sertão de teste (caatinga em cópias, horizonte longe,
  sombras) a 60 fps na metade dos quadros e nenhum acima de 50 ms no Mac na tomada; na T4 com carga, p90 até 12 ms e
  p99 abaixo de 16,7 ms. Antes era medido na Praça do Ferreira; a praça segue como segundo percurso, para o sonho.
- **M3. A luz do sertão.** O chão que brilha e o meio-dia branco aprovados pelo Joabe no Mac, mais a noite do sertão,
  sem perder o M2. Bíblia de estilo atualizada.
- **M4. O neto e a família.** Neto retirante com a roupa da §3, mais a família andando junto (modelos em versão
  mínima), aprovados pelo Joabe em vídeo, sem roupa atravessando a pele (conferido por teste geométrico, item 3 da
  pesquisa).
- **M5. Primeira demo.** Um trecho da jornada de dia, a noite com a família, um sonho com Fortaleza e o acordar, com a
  camada de narrativa em versão mínima, mantendo o M2. O que o jogador faz no trecho depende do Joabe.
- **M6. Abrir leve.** Abrir em menos de 10 s, memória de JavaScript abaixo de 600 MB, menos de 1 milhão de triângulos e
  300 chamadas por quadro (fases 2 a 5 do épico leve).
- Depois da M5, sem ordem: a vista de Fortaleza à noite e a manhã do curral (o fim).

## 6. Decisões em aberto (só o Joabe)

- **D1. Conteúdo da primeira demo.** Mudou: o Ato 1 de 21/10 (trem até o Urubu) saiu com o recomeço. Proposta: (a) um
  trecho do sertão mais um sonho (M5); (b) só o trecho do sertão, sem sonho. Recomendo (a): mostra as duas metades do
  jogo. Falta a ação do jogador (pendente no recomeço).
- **D2. Cosy ou denúncia.** Perdeu o sentido: o recomeço fixou o tom ("beleza no meio da miséria", Asa Branca).
  Fica registrada como resolvida.
- **D3. PBR e a bíblia de estilo.** (a) PBR com direção de arte própria e bíblia reescrita; (b) voltar ao pintado.
  Recomendo (a): "infinitamente mais bonito" (Joabe, 02/12). Segue em aberto.
- **D4. Idade do neto.** O conceito de 21/10 dizia uns 12 anos; a bíblia de 30/11 pede 9 a 10. Segue em aberto.
  Recomendo 9 a 10, a mais recente, e conferir com o "não entende direito o mundo" do recomeço.
- **D5. De onde vêm os personagens.** (a) Tripo no jogo, código como régua; (b) tudo em código. Segue em aberto, agora
  para seis personagens (a família e o gato). Recomendo (a) até o M2. Antes de gerar mais no Tripo, conferir o plano e
  os termos (`docs/ORIGEM-DOS-ASSETS.md`).
- **D6. Até onde se vê.** Ficou mais importante: o sertão pede horizonte longe. Hoje a névoa vai de 403 a 2.593 m.
  Recomendo medir 3 distâncias no trecho de teste do M2 antes de escolher.
- **D7. O que o jogador faz no caminho** (nova). Pendente no recomeço; o Joabe vai pensar. Trava o M5.

## 7. Fora do escopo por agora

- O roteiro de 21/10 (`docs/conceito.md`: três atos, caderno, ficha escrita errada no Urubu): substituído pelo recomeço
  de 09/12. Fica como arquivo para comparar.
- Gerar o mundo fora do jogo, em arquivo: o mundo segue gerado pelo código (Joabe, 30/11, `docs/decisoes.md`).
- Roupa simulada no Jolt: desligada desde 20/10 (plano 20/10, D3).
- Nitidez e FSR 1 como padrão (4e9ca61); preparar casas aos pedaços antes de chegar (E10, memória maresia-busca, 02/12);
  casas em lote único (perf-balanco §3); sombra de perto a cada 2 quadros (perf-balanco §3).
- Vila operária, oficina da ferrovia e Santa Casa jogáveis: eram do Ato 1 a 3 antigos; sem lugar na jornada por ora.
- Recife e Rio no mapa; a memória de 1881 e o ofício de jangadeiro (substituídos em 21/10 e de novo em 09/12).
- NPC conversando por LLM, vozes por IA e "estúdio" de muitos agentes. Fonte: pesquisa de boas práticas, "Não vale para
  nós".
- Comprar personagens prontos (o Joabe pediu calma em 30/11); multiplayer, contas e dinheiro (plano 20/10, §8).
