# Roadmap do Maresia (RASCUNHO de 09/12/2026, para o Joabe revisar)

Estado de 09/12. Cada item traz a fonte. Onde as fontes não dizem nada, está escrito "sem definição".
Palavras usadas aqui:
- **PBR**: o visual realista (luz física e texturas de verdade). É o padrão desde 02/12; `?pbr=0` abre o visual pintado antigo.
- **Tripo**: o gerador de modelos 3D que fez o neto que está no jogo (modelo `neto-tripo-u10`).
- **T4**: a máquina com placa de vídeo na AWS onde se mede o desempenho; com carga, imita o Mac em uso.
- **Bancada**: as páginas de teste do repositório (`bancada/`), fora do jogo.
- **p90 / p99**: 90% / 99% dos quadros saem abaixo desse tempo.

## 1. Meta: o que é "pronto para jogar"

As fontes definem a meta técnica, mas não a de conteúdo. **Técnica**, valendo no WebGPU (épico leve, aprovado em 30/11,
`docs/decisoes.md`): abrir em menos de 10 s, memória de JavaScript abaixo de 600 MB, menos de 1 milhão de triângulos e
de 300 chamadas de desenho por quadro, andando a 60 fps (metade dos quadros) e nenhum quadro acima de 50 ms fora a troca
de área. A máquina alvo é o MacBook Air M1 de 8 GB do Joabe. A meta dele de 01/12 é mais dura: com ele usando o Mac,
todos os quadros dentro de 16,7 ms (60 fps); na T4 com carga, p90 perto de 12 ms e p99 abaixo de 16,7 ms
(memória maresia-busca, 01/12). **Conteúdo: sem definição.** Proposta, **DECISÃO DO JOABE**: a primeira demo é o
começo do Ato 1 (chegar pela Estação Central, andar com o avô até o Campo do Urubu e ver a ficha ser escrita errada),
no visual PBR, com o neto retirante, sem tela de derrota (`docs/conceito.md`).

## 2. Onde estamos (09/12)

- No ar no GitHub Pages (publica a `main`): PBR padrão e etapa 2 (grama, árvores, fachadas, areia, céu, mar), o neto
  do Tripo jogável com a câmera na altura dele, o conserto do céu preto (15481cf) e o pacote de desempenho E1 a E9
  (f7764ae).
- Desempenho abaixo do jogável no Mac: 43 fps e 23 ms no último print (antes do pacote); agora ele vê 30 fps. O código
  não tem teto de fps; a suspeita é a economia de energia do Chrome ou da bateria (memória maresia-jogo, 09/12).
- Trancos de 150 a 860 ms ao entrar num quarteirão novo: o bloco de casas é montado inteiro num quadro só
  (`.workers/perf-balanco.md` §4). Em andamento: a montagem com orçamento por quadro (ramo `perf/montagem-casas`,
  teste em c2b400b, código ainda sem commit).
- Personagem escrito em código, só na bancada: rosto aprovado em 02/12 (`bancada/ref/rosto-aprovado-0212.png`, fora do
  git) e forma destilada do Tripo (dc2a88b). No jogo segue o neto do Tripo.
- História: o roteiro de 21/10 existe em texto (`docs/conceito.md`); nada dele está no jogo ainda (busca por
  "caderno" em `src/` não acha nada).

## 3. Trilhas

### Performance
Feito: pacote de luz sem pincelada na tela (quadro de 36 para 18 ms no Mac, 3a663a6); WebGPU padrão (8821f50);
E1 a E9, consertos de sombra, cópias de longe e percurso da cena (na T4 com carga: 23 a 25 para 43 fps, f7764ae).
Próximo marco: M1.
1. Descobrir os 30 fps no Mac (na tomada, sem economia de energia, ms do contador). Por quê: sem isso nenhuma medida do
   Mac vale. Fonte: memória maresia-jogo, 09/12.
2. Montagem das casas com orçamento por quadro. Por quê: em outubro tirou todos os quadros acima de 100 ms (pior de 271
   para 49 ms) e se perdeu no revert de 31/10. Fonte: 78bd4b6; `.workers/perf-balanco.md` §2.3 e §5.
3. Gravador de engasgos (`?engasgos`) rodando no Mac. Por quê: o p99 de 31 ms não tem causa conhecida; na T4 sem carga o
   jogo anda a 60 fps. Fonte: perf-balanco §5.5.
4. Governador de resolução preso em 0,75. Por quê: a cena não é limitada por pixel (0,6 contra 0,75 deu 49 contra 48
   fps); baixar só borra. Fonte: perf-balanco §5.6; 4e9ca61.
5. Medir o custo do que entrou sem medida: etapa 2 do PBR (mar com ruído 11 vezes por pixel, nota N1), neto do Tripo,
   câmera baixa. Fonte: `docs/specs/2026-12-02-pbr-etapa2.md` (notas N1 a N5); perf-balanco §6.
6. Sombras (9 ms juntas, a maior fatia). Fonte: perf-balanco §5.3.
7. Juntar peças paradas por material (467 objetos a ~15 µs na cena principal). Fonte: perf-balanco §5.4.
8. Épico leve, fases 2 a 5: névoa como limite de vista, mundo por área, juntar peças, enxugar memória. Por quê: abrir
   leva 121 s no WebGPU e a memória chega a 1,9 GB (metas: 10 s e 600 MB). Fonte: `docs/specs/2026-11-30-leve-epico.md`.

### Visual e direção de arte
Feito: pacote de luz (3a663a6); oclusão e hachura dos cantos desligadas (decisão do Joabe, 01 e 02/12); PBR padrão
(0560f9e) e etapa 2 (8da62cd a 87a4ec2); céu preto corrigido (15481cf). Próximo marco: M3.
1. Eval de uso da etapa 2 no Mac (os 6 itens e as notas N1 a N5: custo do mar, reflexo do céu escuro, partículas
   azuladas à noite, rastro do TAA). Fonte: spec PBR etapa 2.
2. Direção de arte dos objetos para o PBR: foram desenhados para o pintado ("trabalho pra jaja", Joabe em 02/12).
   Fonte: memória maresia-jogo, 02/12.
3. Atualizar a bíblia de estilo: `maresia-pesquisa/biblia/03-estilo.md` (30/11) diz "não é fotorrealismo" e o PBR virou
   padrão depois. Ver decisão D3.
4. Etapa 3 do PBR: chão de grama com textura, céu físico e nuvens com volume, reflexo de verdade no mar, sombra na
   translucidez das folhas, telhados e árvores de longe. Fonte: spec PBR etapa 2, seção "Etapa 3".
5. Mar com ondas calculadas na placa (ideia do Tidewater, KAN-69). Fonte: `docs/ideias-e-pendencias.md`.
6. Retícula e hachura presas ao mundo (fases B a F da pesquisa): só valem no pintado; rever se ainda fazem sentido.
   Fonte: `docs/ideias-e-pendencias.md`.

### Personagens e animação
Feito: neto do Tripo `u10` com esqueleto do Mixamo, padrão do jogo (07dff37, bac20fc); plano do corpo, fases 1 a 9
(pegadas, motion matching, rosto 2D, olhar, gestos parado, molas na roupa, multidão leve), `docs/corpo-plano.md`;
personagem em código e destilação na bancada (b1fbf4d, dc2a88b); skills `personagem-em-codigo` e `destilar-forma`.
Próximo marco: M4.
1. Corrigir `docs/figurino.md` §9: o neto é retirante da seca de 1932, não neto de jangadeiro (Joabe, 02/12). Roupa de
   criança retirante pela §3: camisolão curto ou camisa e calção, roupa de saco de gêneros, cabeça descoberta, descalço.
2. Conferir se a roupa do `u10` bate com a §3 e separar a roupa do corpo, com esqueleto próprio. Fonte: memória
   maresia-jogo, 02/12.
3. Avô, Luzia (3 anos), Zé, o fiscal, a freira: sem definição de modelo nem de caminho (Tripo ou código). Fonte:
   `docs/conceito.md` (lista de personagens).
4. Andar do neto por rotoscopia, no lugar do Mixamo. Por quê: decisão de 18/10, tudo que é vivo se move por rotoscopia.
   Fonte: `docs/direcao-de-arte.md` §4; `docs/animacoes.md`.
5. Multidão de 1932: faltam sentados, mulheres de vestido e atores com rosto. Fonte: `docs/corpo-plano.md` fase 8.

### Mundo e mapa de 1932
Feito: cidade pela planta oficial de 1932 (10.643 fachadas, 4.813 prédios); Campo do Urubu com galpões, 20 tarefas de
terra, cozinha, posto médico, capela e cerca; Praça do Ferreira em tamanho real; bondes, ferrovia, Estação Central.
Fontes: `docs/plano-20-10-2026.md` Fase 2c; `docs/mapa-1932.md` v3 a v8; `src/mundo/estacao.js`.
Próximo marco: o que o Ato 1 pede (M5).
1. Vila operária, oficina da ferrovia e estação do Urubu: ficaram de fora. Fonte: plano 20/10, Fase 2c.
2. Santa Casa como lugar jogável: hoje é só nome no mapa e nos bondes. Fonte: `docs/conceito.md` (atos 2 e 3).
3. Pesquisa pendente: data do fechamento do Urubu, por onde as famílias embarcaram, turmas de trabalho, Santa Casa.
   Fonte: `docs/conceito.md`, "Pesquisa pendente".
4. Distância da névoa como limite de vista (fase 2 do épico leve). Ver decisão D6.

### Jogabilidade e história
Feito: tecla E para sentar, pegar, arremessar e pedir água de coco; bolas e cocos com física; nadar e boiar
(`docs/ideias-e-pendencias.md`, Feito; `docs/corpo-plano.md`). Roteiro em 3 atos e 6 mecânicas em texto
(`docs/conceito.md`). Próximo marco: M5.
1. Fechar as decisões em aberto do conceito (caderno central, final sem derrota, ficha errada diante do jogador, nomes).
   Fonte: `docs/conceito.md`.
2. Protótipo do caderno: enquadrar uma pessoa, ficar perto, a página se desenha. Por quê: é a mecânica central.
3. Papéis legíveis no mundo (fichas, listas) e balão de fala com rabisco.
4. O dia e a cerca: contagem, fila da água e da comida, calendário que muda o mundo.
5. Eventos sem cena (os turistas, o silêncio, a notícia). Itens 2 a 5: mesma fonte, "Mecânicas".

### Som
Feito: mar e vento gerados na hora, sem arquivo; começa mudo e liga pela tecla N (`src/audio.js`). Próximo marco:
sem definição.
1. Som que sai do mundo (lugares, gente, cidade), mudando suave entre ambientes. Fonte: `docs/ideias-e-pendencias.md`.
2. Rever o repertório: a ideia de 16/10 fala em MPB, samba e rock nacional, pensada antes de o jogo ir para 1932.
   Atenção à licença. Mesma fonte.

### Infra, publicação e testes
Feito: Pages publica a `main` (`.github/workflows/pages.yml`); CI roda testes de unidade e build e exige teste em todo
commit `fix:` (`ci.yml`); medição na T4 com roteiros em `~/Projetos/maresia-teste-visual/aws/`.
1. Push só pelo Mac: o lab não tem credencial do GitHub (pacote e `scp`). Fonte: memória maresia-jogo, 09/12.
2. `docs/estado.md` parou em 31/10: atualizar ou aposentar. Fonte: o próprio arquivo.
3. Rodar a régua das metas (`scripts/regua.mjs`) no Mac: desde 30/11 só saíram fotos. Fonte: perf-balanco §6.
4. Suíte de regressão com placa de vídeo: roda no Mac, não no lab (o lab não monta o jogo). Fonte: plano 20/10, Fase 2c.
5. As 4 esculturas dos marcos dão 404 no Pages (fora do git de propósito). Fonte: memória maresia-jogo, 09/12.
6. Telemetria anônima existe (ba70cbe), mas ninguém lê os dados. Fonte: perf-balanco §6.

## 4. Marcos (em ordem, sem datas)

- **M1. Sem trancos.** Andando 2 min pelo centro (Praça do Ferreira às 15h, PBR), 0 quadros acima de 100 ms no Mac e
  na T4, fora o primeiro teleporte. Medido pelo gravador de engasgos.
- **M2. 60 fps no Mac.** Na Praça do Ferreira às 15h, na tomada, 2 min andando: metade dos quadros a 60 fps e nenhum
  acima de 50 ms. Na T4 com carga: p90 até 12 ms e p99 abaixo de 16,7 ms.
- **M3. Visual PBR fechado.** Eval de uso da etapa 2 aprovado pelo Joabe no Mac, notas N1 a N5 resolvidas ou aceitas,
  bíblia de estilo atualizada e sem perder fps contra o M2.
- **M4. O neto certo.** Neto retirante com a roupa da §3 do figurino, roupa separada, andar por rotoscopia, aprovado
  pelo Joabe em vídeo andando, sem roupa atravessando a pele.
- **M5. Primeira demo (proposta).** O começo do Ato 1 jogável do trem até o registro no Urubu, com o caderno em versão
  mínima, mantendo o M2.
- **M6. Abrir leve.** Abrir em menos de 10 s, memória de JavaScript abaixo de 600 MB, menos de 1 milhão de triângulos e
  300 chamadas por quadro (fases 2 a 5 do épico leve).

## 5. Decisões em aberto (só o Joabe)

- **D1. Conteúdo da primeira demo.** (a) Começo do Ato 1 com o caderno mínimo; (b) passeio livre por Fortaleza 1932,
  sem história. Recomendo (a): é o que dá sentido ao mapa que já existe.
- **D2. Cosy ou denúncia.** O conceito de 21/10 diz que o jogo deixou de ser cosy; a intenção de 30/11 junta encanto e
  tragédia o tempo todo. (a) Seguir o conceito e a intenção; (b) voltar ao cosy. Recomendo (a).
- **D3. PBR e a bíblia de estilo.** (a) PBR com direção de arte própria (paleta quente, poeira, cor onde o menino olha)
  e bíblia reescrita; (b) voltar ao pintado. Recomendo (a): "infinitamente mais bonito" (Joabe, 02/12).
- **D4. Idade do neto.** O conceito diz uns 12 anos; a bíblia de 30/11 pede 9 a 10. (a) 9 a 10; (b) 12.
  Recomendo (a), a mais recente, e corrigir o conceito.
- **D5. De onde vêm os personagens.** (a) Tripo no jogo, código como régua; (b) tudo escrito em código. Recomendo (a)
  até o M2; o código segue na bancada para a multidão.
- **D6. Até onde se vê.** Hoje a névoa vai de 403 a 2.593 m. Sem número decidido. (a) Fechar a vista perto, com a
  silhueta de telhados e serras; (b) manter longe. Recomendo medir as duas na T4 antes de escolher.

## 6. Fora do escopo por agora

- Gerar o mundo fora do jogo, em arquivo: o mundo segue gerado pelo código (Joabe, 30/11, `docs/decisoes.md`).
- Roupa simulada no Jolt: desligada desde 20/10; a roupa segue o esqueleto (plano 20/10, D3).
- Nitidez e FSR 1 como padrão: "pontuda" e a cena não é limitada por pixel (4e9ca61).
- Preparar casas aos pedaços antes de chegar (E10): piorou os trancos, desfeito (memória maresia-busca, 02/12).
- Casas em lote único (BatchedMesh): os picos voltaram (perf-balanco §3).
- Sombra de perto a cada 2 quadros: dá tranco a 30 Hz (perf-balanco §3).
- Sombra de contato e hachura dos cantos: desligadas, o Joabe não viu diferença (01 e 02/12).
- Recife e Rio no mapa: só Fortaleza (16/10, `docs/conceito.md`).
- A memória de 1881 e o ofício de jangadeiro: o conceito de 16/10 foi substituído em 21/10.
- Vento em catástrofe, fauna e flora da Mata Atlântica: ideias de 16/10, adiadas (`docs/ideias-e-pendencias.md`).
- Comprar personagens prontos: o Joabe pediu calma em 30/11 (memória maresia-busca).
- Multiplayer, contas e dinheiro: fora (plano 20/10, §8).
