# Arquitetura do código (mapa curto, 10/12/2026)

Para ler antes de mexer em `src/`. Feito a partir do código em 671a60c. Se o código mudar e este mapa não, vale o código.
Fonte da ideia: pesquisa de boas práticas de 09/12, item 14 ("bom programador, mau arquiteto": conserto numa cópia só).

## O laço principal (`src/main.js`)

1. **Começo** (topo do arquivo): `carregarConfig()` (`config.js`) lê o padrão e o que o painel salvou no navegador;
   cria a cena (congelada) e a câmera.
2. **`iniciar()`**, na ordem:
   - `criarRenderizador()` (`render/renderizador.js`): WebGPU ou WebGL. Liga o PBR (`render/pbr.js`) e o motor guiado
     pela placa (`render/motor-placa.js`).
   - Monta o mundo, cada peça com `criarX(cena, cfg)` de `mundo/`: planta de 1932, chão, terreno, céu, mar, cidade
     (casas, marcos, Estação, Campo do Urubu, ferrovia, oficinas), fachadas, praia, vilas, praça, rua, bondes, árvores,
     coqueiros, gente, horizonte, telhados de longe, grama, areia, chão solto e física (Rapier).
   - Jogador (`jogador/controle.js`), corpo e modelos em segundo plano (`jogador/corpo.js`, `jogador/avo.js`,
     `jogador/neto-tripo.js`), câmera (`jogador/camera.js`), ações da tecla E (`jogador/interacoes.js`).
   - Pós-processo (`pos/aranhaverso.js` ou `pos/aranhaverso-gpu.js`), sombras (`render/cache-sombra*.js`,
     `render/sombra-perto.js`), percurso da cena (`render/percurso-topo.js`), interface (`ui/`), som (`audio.js`).
   - Resolução dinâmica e governador (`render/resolucao-dinamica.js`, `render/governador.js`), custo do quadro
     (`render/custo-quadro.js`), telemetria (`telemetria/gravador.js`).
3. **`quadro()`** (a cada `requestAnimationFrame`): contador de fps, telemetria, governador escolhe o degrau, ajusta a
   resolução se mudou, chama `passo(dt)`.
4. **`passo(dt, desenhar)`**: jogador e câmera, céu (devolve a paleta da hora), sombras, depois o `atualizar()` de cada
   peça do mundo (casas, terreno, árvores, gente, mar, grama, marcos), eventos do jogador (pegadas, água, poeira),
   partículas, vento, LOD das árvores, blocos de longe, corte por tamanho na tela, física, HUD, mapa, som. Por fim, se
   `desenhar`: matrizes, preparo do WebGPU e `pos.render()`.
5. **`window.maresia`**: tudo que os testes e scripts de medição usam (`irPara`, `passo`, `controle`, `cfg`...). No modo
   de desenvolvimento ele instala `debug/gravador.js`, `debug/medidor.js`, `debug/foto-justa.js`, `debug/roupa-pele.js`.

O gravador e a foto justa pausam o laço (`controle.pausado`) e chamam `passo()` com tempo fixo.

## As pastas de `src/`

| Pasta | O que faz | Arquivos para começar |
|---|---|---|
| raiz | config, paleta, materiais toon, globais dos shaders, som, perfis de qualidade, utilidades | `config.js`, `materiais.js`, `paleta.js`, `globais.js`, `qualidade.js`, `audio.js`, `utils.js` |
| `render/` | renderizador (WebGL ou WebGPU), PBR, visual Arcane em TSL, sombras, governador, resolução, custo do quadro, corte e LOD por pontilhado | `renderizador.js`, `pbr.js`, `pbr-tsl.js`, `arcane-tsl.js`, `governador.js` |
| `render/gpu/` | peças comuns do modo WebGPU (ligar uniform ao TSL, gravação de buffer) | `comum.js` |
| `mundo/` | tudo que existe no mapa: geografia de 1932, terreno, céu, mar, casas, marcos, Campo do Urubu, árvores, gente, física, colisão | `mapa.js`, `fortaleza1932.js`, `cidade.js`, `quarteirao.js`, `blocos.js`, `ceu.js` |
| `mundo/marcos1932/` | os marcos do centro (Coluna da Hora, cinemas, Excelsior, Leões, Mercado), um arquivo por marco | `index.js`, `vistas.js` |
| `jogador/` | movimento, câmera, corpo e esqueleto, animação (Mixamo, motion matching, retarget), rosto, roupa e pano, avô e neto do Tripo | `controle.js`, `corpo.js`, `animador.js`, `camera.js` |
| `pos/` | pós-processo: filtro de quadrinho, pincelada, profundidade de campo, estabilização, SMAA, ampliar (FSR 1); quase todo arquivo tem a versão GLSL e a `-gpu.js` em TSL | `aranhaverso.js`, `aranhaverso-gpu.js` |
| `ui/` | contador de fps, HUD (narração e onomatopeia), mapa (tecla M), painel de ajustes (tecla H) | `painel.js`, `painel/secoes.js` |
| `ui/painel/` | uma seção do painel por arquivo (jogo, visual, mundo, personagem, desempenho, laboratório) | `secoes.js` |
| `debug/` | só desenvolvimento e bancadas: medidor, rastreador de picos, marcas, gravador, foto justa, roupa contra pele, bancadas do motor e do PBR | `medidor.js`, `marcas.js`, `rastreador.js` |
| `telemetria/` | telemetria anônima de desempenho (a cada 30 s); `?semTelemetria` desliga | `gravador.js` |

Fora de `src/`: `laboratorio.js` (raiz de `src/`, página `laboratorio.html`, o corpo no esqueleto padrão), as páginas
`bancada*.html` na raiz, `scripts/` (medição, fotos, régua), `testes/unidade` (vitest, sem GPU) e `testes/jogo`.

## Quem chama quem

- `main.js` chama todo mundo; nenhum módulo importa `main.js`. O resto fala com o laço por `window.maresia`.
- `mundo/` importa `materiais.js`, `paleta.js`, `globais.js`, `utils.js` e partes de `render/` (mais usadas:
  `gpu/comum.js`, `sombra-estatica.js`, `dissolver.js`, `pbr.js`, `corte-tela.js`). Algumas peças de gente (`atores.js`, `gente-corpo.js`, `gente-ator.js`,
  `ossos-textura.js`) importam de `jogador/` para usar o mesmo esqueleto.
- `jogador/` importa de `mundo/` só a colisão, o mapa e os sólidos da câmera (`controle.js`, `camera.js`).
- `render/` não importa `mundo/`. `debug/marcas.js` (marcar eventos para o rastreador de picos) é importado por
  `render/cache-sombra*.js`, `mundo/quarteirao.js` e `mundo/fisica.js`.
- `pos/` não importa `mundo/` nem `jogador/`.
- `ui/painel/` só lê e escreve o `cfg`; `ui/mapa.js` e `ui/hud.js` leem os dados do mapa em `mundo/`. Controle novo vai no arquivo da seção certa (`ui/painel/secoes.js`).
- `debug/` só entra pelo `import()` dinâmico do modo de desenvolvimento ou pelas bancadas; o jogo publicado não carrega.
- A lógica pura (sem three, sem relógio) fica em arquivos próprios para testar em segundos: `render/governador.js`,
  `render/politica-sombra.js`, `render/resolucao-dinamica.js`, `render/sombra-luz.js`, `pos/gradacao-final.js`.

## Onde mora o que mais se mexe

| Assunto | Onde | Observação |
|---|---|---|
| Todos os números ajustáveis | `src/config.js` (`PADRAO`, `carregarConfig`, `migrarPadroes`) | o painel salva no navegador; padrão novo que deve vencer o salvo passa por `migrarPadroes` |
| Perfis de qualidade e `?leve` | `src/qualidade.js` | presets para o jogo inteiro |
| Governador de qualidade | `render/governador.js` (lógica pura) e o uso em `main.js` (`quadro()`) | degrau pelo p95 do custo do quadro, não do intervalo do rAF |
| Custo do quadro | `render/custo-quadro.js` | o que o governador lê |
| Sombra dos parados (cache) | `render/cache-sombra.js` (WebGL), `render/cache-sombra-gpu.js` (WebGPU), quando refazer em `render/politica-sombra.js`, quem é parado em `render/sombra-estatica.js` | duas camadas: mapa dos parados em cache, mapa vivo por quadro |
| Sombra de perto | `render/sombra-perto.js`, `render/sombra-perto-recorte.js`, contas em `render/sombra-luz.js` | mapa pequeno em volta do jogador; o de longe é o do sol, em `mundo/ceu.js` |
| PBR | `render/pbr.js` (chave e texturas), `render/pbr-tsl.js` (material), `render/ambiente-pbr.js` (luz de céu) | padrão desde 02/12; `?pbr=0` volta ao pintado |
| Visual pintado (Arcane) | `materiais.js` (WebGL) e `render/arcane-tsl.js` (WebGPU); filtro em `pos/aranhaverso*.js` | mudar um lado pede mudar o outro |
| Montagem das casas | `mundo/fila-montagem.js` (fila com orçamento), `mundo/quarteirao.js` (casas), `mundo/gerador-bloco.worker.js` (geometria no worker); números em `config.js` (`montagemOrcamentoMs`, `montagemWorker`, `montagemAnteciparM`, `montagemUploadMB`) | spec `docs/specs/2026-12-09-montagem-casas-orcamento.md` |
| Cópias em blocos e LOD | `mundo/blocos.js` (`instanciarEmBlocos`), `mundo/lod-arvores.js`, `render/dissolver.js` | o three pula o bloco fora da câmera |
| Muito longe | `mundo/muito-longe.js` (células grandes juntam as malhas de longe), `atualizarBlocosLonge` em `mundo/blocos.js`, tamanho em `cfg.desempenho.muitoLongeTam` | spec antiga `docs/desempenho-22-10.md` |
| Horizonte e silhueta | `mundo/horizonte.js` (serras), `mundo/telhados-longe.js` (telhados até o horizonte) | |
| Céu, sol, hora do dia | `mundo/ceu.js` (paleta por hora, sombra do sol) | `cfg.tempo.hora`; tecla T pula uma hora |
| Mapa de 1932 | dados em `mundo/fortaleza1932.js`, `mundo/mapa1932.js` e JSON ao lado; perguntas comuns em `mundo/mapa.js` | os JSON saem dos scripts `docs/mapa-1932-*.py` |
| Campo do Urubu | `mundo/urubu1932.js` (monta) e `mundo/urubu-*.js` (planta, galpão, gente, noite) | fato e hipótese no cabeçalho de `urubu-planta.js` |
| Corpo e animação do jogador | `jogador/corpo.js`, `jogador/animador.js`, `jogador/motion-matching.js`, `jogador/retarget.js` | movimentos do Mixamo convertidos para o esqueleto padrão |
| Medir desempenho | `debug/medidor.js`, `debug/rastreador.js`, `debug/marcas.js`; scripts `scripts/regua.mjs`, `scripts/bench-*.mjs` | só no modo de desenvolvimento |

## Caça a duplicação (à mão, fora do CI)

Antes de mexer num assunto, ver se ele tem cópia em outro arquivo (conserto numa cópia só é o defeito a evitar):

```
node scripts/duplicacao.mjs                 # src/, janela de 10 linhas úteis, lista os 30 maiores
node scripts/duplicacao.mjs --janela 6 --mostrar 100
```

Em 10/12 (671a60c), com janela 10: 3 blocos entre arquivos, 35 linhas úteis. `mundo/casa1932.js` e `mundo/kit1932.js`
repetem `contornoVao` e o cálculo da altura do lote; `pos/profundidade.js` e `pos/profundidade-gpu.js` repetem a
ordem das passadas do desfoque (longe, perto, junta). Não entra no CI até o Joabe decidir (teste: `testes/unidade/duplicacao.test.js`).
