# Épico: o Maresia leve de verdade no M1 de 8 GB

- **Aberto em:** 2026-11-30
- **Decisão de origem:** "vamos fazer esses pontos, menos o 1" (Joabe, 30/11). Entram: carregar por área, maresia como limite de vista, juntar peças, enxugar memória, consertar a r187. Fica de fora: gerar o mundo fora do jogo. O mundo continua gerado pelo código.
- **Metas** (D1 da fase 1, padrão aprovado em 30/11, valendo no WebGPU): abrir em menos de 10 s; heap de JS abaixo de 600 MB; menos de 1 M triângulos e 300 chamadas por quadro; andando, fps p50 de 60 e nenhum quadro acima de 50 ms fora a troca de área. O WebGL só não pode piorar.

## Onde estamos (30/11, `main`, WebGL, modo dev)

- Abertura de 23 s (121 s no WebGPU, primeiro quadro aos 81 s). Do primeiro quadro, 13 s são o jogo gerando o mapa inteiro: terreno 7,9 s, ocupação 1,6 s, cidade 1,6 s, chão solto 0,9 s.
- Heap de JS de 1,9 GB. 12.555 objetos, 8.033 blocos de cópias (308 mil cópias), 3.857 geometrias (545 MB no JS), 294 materiais.
- 43 M triângulos no mundo; 4,4 M e 693 chamadas na vista de saída.

## O que existe hoje (mapa de 30/11)

- **Tudo é gerado para o mapa inteiro na abertura** (`src/main.js:113-179`), e o LOD quase só esconde (`visible`). Só o chão solto cria e tira células enquanto o jogador anda (`chao-solto.js:190-245`, sem dispose).
- **Divisões já existentes:** blocos de cópias de 192 m que dobram até 768 m (`blocos.js:28-50`, `config.js:542-544`); LOD de casas de 96 m; pedaços de terreno de 144 m; células de muito longe de 768 m; balde de colisão de 16 m.
- **Grades do mapa inteiro** de 3 m de passo (altura, densidade, solos, piso, rota, areia, ocupação, chão): a altura do chão é lida dessas grades, e a física usa a grade de altura inteira como heightfield.
- **Névoa:** `cena.fog` de 403 a 2.593 m (`config.js:399-400`, `ceu.js:113`), mais névoa e maresia no pós. `camera.far` = 6.000 (`main.js:99`). Serras a 2,5-3,7 km sem névoa e uma silhueta de telhados a 900 m (`telhados-longe.js`).
- **Câmera:** raycast com BVH em malhas reais (telhado das fachadas, casas de palha, marcos); o resto da colisão já usa caixas e círculos.
- **Materiais:** `toon()` tem cache, mas `toonVertice()` (29 chamadas) e 19 usos de `semCache` não; uns 48 `new THREE.*Material` diretos. Nove texturas JPG e umas 26 procedurais, sem atlas.
- **Nenhum Web Worker.**

## Fases (cada uma com uma pergunta)

1. **Motor na r187 e régua** ([spec](2026-11-30-leve-f1-motor-r187.md)). *A r187 desenha certo no WebGPU, e quanto ela encurta a abertura?* Deixa a régua das metas de pé.
2. **Maresia como limite de vista** (ponto 3). *A que distância a névoa fecha a vista, e quanto isso tira do quadro?* Névoa e `camera.far` trazidos para essa distância; nada além dela desenhado, a não ser a silhueta (telhados de longe e serras). Decisão do Joabe: a distância e como fica a silhueta.
3. **Áreas** (ponto 2). *O jogo consegue gerar e soltar áreas enquanto o jogador anda, sem travada?* O raio vem da fase 2. A geração passa a ser por área, sob demanda, com o cálculo pesado fora da thread principal quando der. Começa medindo do que é feito o 1,9 GB de heap (foto do heap), porque as grades do mapa inteiro e as geometrias precisam de destinos diferentes.
4. **Juntar as peças** (ponto 4). *Quantos desenhos sobram por quadro com os blocos juntados por área e menos materiais?* Junta por área (já existe `juntarCopias`/`mergeGeometries` no muito longe), atlas para as texturas e cache para os materiais sem cache.
5. **Enxugar a memória** (ponto 5). *Quanto a memória cai sem as cópias de geometria no JS e com vértices compactos?* Solta os arrays depois de enviados à placa (as três malhas do BVH da câmera passam a caixas) e guarda os vértices em formato compacto.

A ordem segue a dependência: a versão do three decide como os blocos de cópias montam shader e como os atributos são soltos (fases 3 e 5); a distância de vista decide o raio das áreas (fase 3); as áreas decidem o que se junta (fase 4).

## Gancho para a próxima fase

A spec de cada fase é escrita quando a anterior termina, com o que ela deixou medido. A fase 2 precisa da régua de pé e da decisão do Joabe sobre a distância de vista. Se a r187 não puder ser consertada na fase 1, o épico segue na r186 e a abertura do WebGPU fica como problema em aberto da fase 3.
