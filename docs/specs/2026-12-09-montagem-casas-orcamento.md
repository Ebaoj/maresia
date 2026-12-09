# Montagem dos blocos de casas com orçamento por quadro (Fase 1 de outubro, no motor atual)

- **Status:** RASCUNHO, aprovado pelo Joabe via "aplica todas as otimizações que já descobrimos" (09/12/2026)
- **Nível:** mini
- **Aberto em:** 2026-12-09
- **Projeto:** maresia (worktree `maresia-wt/montagem`, ramo `perf/montagem-casas`, base `perf/otimizacoes` f7764ae)

## Problema
As travadas de 150 a 860 ms andando pela cidade e depois do teletransporte vêm de `montarBloco` em
`src/mundo/quarteirao.js:611-626`: quando um bloco de casas de 96 m entra no raio de perto, ele é montado inteiro
dentro de um quadro (dezenas de casas, cada peça vira uma geometria nova e o bloco junta tudo com `mergeGeometries`).
`cfg.desempenho.casasPorQuadro` (1) só limita quantos blocos por quadro, não o tamanho de cada um.
Prova: o perfil do maresia-busca (RESUMO.md, E10) e a Fase 1 de outubro (`git show 78bd4b6:docs/PLANO-PERFORMANCE.md`):
na T4/WebGL, com a fila, quadros acima de 100 ms de 9 para 0 e pior quadro de 271 para 49 ms (média +1,5 ms).

## Premissas
- **[SUPOSIÇÃO]** O `quarteirao.js` atual é igual ao de 70fc264 (conferido: `git diff 70fc264 HEAD -- src/mundo/quarteirao.js`
  vazio). O que mudou desde outubro é o resto do motor (LOD por pontilhado, muito longe, PBR, E1 a E9), não a casa.
- **[SUPOSIÇÃO]** Os ganchos do PBR nas casas passam pelos materiais (`userData.tsl`, `pintar`, `texturizar`,
  `marcarDissolver`); eles não mudam. Só muda quem monta a geometria e quando.
- **[SUPOSIÇÃO]** O E10 (preparar aos pedaços, 2 ms, 02/12) piorou porque manteve a pilha velha e a montagem síncrona
  no teletransporte. Aqui as duas coisas mudam: a pilha escreve direto nos arrays (o bloco cai de 150 a 300 ms para
  20 a 30 ms, medido em outubro) e a geração sai da thread do jogo (worker). Mesmo assim, a antecipação tem chave
  própria (`montagemAnteciparM`, 0 desliga) para o A/B no Mac.

## Requisitos
**R1.** QUANDO `cfg.desempenho.montagemOrcamentoMs > 0`, O SISTEMA DEVE montar o bloco em unidades pela fila com
orçamento de tempo (`src/mundo/fila-montagem.js`), sem montar um bloco inteiro num quadro. **Aceite:** com orçamento
mínimo, o bloco de várias casas precisa de mais de uma chamada de `atualizar` para ficar pronto; cada chamada faz uma
unidade só.

**R2.** QUANDO a fila termina o bloco, O SISTEMA DEVE produzir a mesma geometria do caminho de hoje (posição, normal,
cor e `aChao`, vértice a vértice, na mesma ordem) e a mesma esfera de limites. **Aceite:** teste contra a pilha antiga
(`mergeGeometries` + `translate`) e contra o caminho síncrono (orçamento 0).

**R3.** QUANDO `montagemOrcamentoMs` é 0 (ou `atualizar` é chamado sem cfg, como na bancada do kit), O SISTEMA DEVE se
comportar como hoje: o bloco inteiro num quadro, no máximo `casasPorQuadro` blocos por quadro.

**R4.** QUANDO o bloco ainda não ficou pronto, O SISTEMA DEVE manter a caixa de fachada pintada à vista, sem recorte
(a regra de hoje para bloco não montado), e ao ficar pronto seguir a troca por pontilhado de sempre.

**R5.** QUANDO o navegador tem `Worker` e `montagemWorker` não é false, O SISTEMA DEVE gerar os arrays do bloco num Web
Worker (`src/mundo/gerador-bloco.worker.js`) e a thread do jogo só cria as malhas (uma unidade da fila). Sem worker ou
com erro nele, a geração volta para a fila na thread do jogo.

**R6.** QUANDO `irPara` teletransporta, O SISTEMA DEVE pôr os blocos do destino na frente da fila (`casas.prefetch`).
**Aceite:** com a câmera longe, o bloco do destino fica pronto antes do bloco de perto da câmera.

**R7.** QUANDO o bloco está a menos de `casasPerto + casasDissolve + montagemAnteciparM` metros, O SISTEMA DEVE pedir a
montagem antes de ele entrar no raio de perto (o anel à frente; 0 desliga).

**R8.** QUANDO a malha nova vai aparecer, O SISTEMA DEVE respeitar `montagemUploadMB` por quadro (a primeira malha do
quadro sempre passa) para a subida à placa não somar vários blocos num quadro.

**R9.** O SISTEMA DEVE pôr no grupo das casas uma malha invisível por material das casas (`userData.aquecimento`), para
o `preaquecerWebgpu` compilar os programas das casas no primeiro desenho; sem isso, com a montagem adiada, o shader das
casas compilaria no quadro em que o primeiro bloco aparece.

## Fora do escopo
- Fase 2 (casas em BatchedMesh): piorou os picos (410 ms) em outubro. Não entra.
- `preaquecer-webgl.js` (aquecimento do WebGL com `compileAsync`): o padrão é WebGPU e ele já tem o `preaquecerWebgpu`.
  O WebGL fica como hoje.
- Desmontar blocos longe (memória): hoje também não desmonta.
- Medir fps: o lab não tem GPU. O roteiro de medição para o Mac está abaixo.
- Sem `git push`, sem merge, sem deploy.

## Testes que cobrem a mudança
- `testes/unidade/fila-montagem.test.js` (de 6f41a34): a fila pura (prioridade, orçamento, custo aprendido).
- `testes/unidade/quarteirao-geometria.test.js` (de 6f41a34, adaptado): a casa da pilha nova contra a pilha antiga;
  o bloco gerado (`gerarBlocoInteiro`) contra o caminho antigo inteiro (merge, translate, esfera).
- `testes/unidade/montagem-casas.test.js` (novo): R1, R3, R4, R6, R7, R8, R9 com `criarCasas` de verdade.
- Existentes que tocam o mesmo código: `kit1932.test.js` (planejarCasa), `pisca-zfighting.test.js`,
  `lod-pontilhado.test.js`, `casca-marcos.test.js`.

Só eles: `npx vitest run testes/unidade/fila-montagem.test.js testes/unidade/quarteirao-geometria.test.js testes/unidade/montagem-casas.test.js testes/unidade/kit1932.test.js`

**Eval de uso (roteiro para o Mac, com GPU).** O lab não abre o jogo inteiro. No Mac, `npm run dev`, WebGPU:
1. Painel > Desempenho > montagem: orçamento 0 (como hoje). Recarregar.
2. `await maresia.rastrear({ segundos: 45, limite: 50 })` enquanto: anda reto 10 s a partir da partida;
   `maresia.irPara` para a Coluna da Hora; anda 10 s; `irPara` para a Praça do Ferreira; anda 10 s.
3. Anotar média, p95, p99, quadros acima de 33, 50 e 100 ms e o pior quadro.
4. Repetir com orçamento 4 ms (worker ligado), depois com 4 ms sem worker, depois 4 ms com antecipação 0.
   Alternar as variantes (0, 4, 0, 4) na mesma sessão; a GPU do Mac muda de frequência.
5. Esperado: quadros acima de 100 ms perto de 0 com orçamento 4; o casario aparece em menos de 1 s depois do
   teletransporte; média no máximo +1,5 ms (o custo de outubro, sem worker).
6. Pixel igual com a fila terminada: foto justa no mesmo lugar com orçamento 0 e 4, depois de esperar 3 s parado.

## Como verificar
Ver Evidências.

## Evidências

**Vermelho** (commit c2b400b, testes com esqueletos de `fila-montagem.js` e `casa1932.js`):
```
 Test Files  3 failed (3)
      Tests  17 failed | 5 passed (22)
```
Os 17 falharam por asserção (ex.: `expected [] to deeply equal [ 'perto', 'meio', 'longe' ]`, `expected 5 to be +0`,
`expected 0 to be greater than 0`), por `casas.prefetch is not a function` ou pelo esqueleto `não implementado`.
Os 5 que já passavam: R2 e R3 (o caminho de antes) e os que só olham o esqueleto.

**Verde** (commit 6654ec3), suíte inteira sozinha:
```
npx vitest run --hookTimeout=60000 --testTimeout=60000
 Test Files  115 passed | 1 skipped (116)
      Tests  663 passed | 4 skipped (667)
   Duration  354.03s
```
663 = 641 de antes + 22 novos. (Uma rodada anterior, ao mesmo tempo que o build, deu 2 tempos esgotados em
`urubu1932` e `roupa-encaixe`; sozinhos passaram, 7 de 7, e a rodada limpa acima passou inteira.)

**Build:**
```
npx vite build --base=/maresia/ --outDir /tmp/claude-1001/montagem-dist
✓ 304 modules transformed.
assets/gerador-bloco.worker-rPsdLnFx.js    124.16 kB
assets/index-QGPJTbFt.js                 9,343.86 kB │ gzip: 2,974.15 kB
✓ built in 6m 23s
```
O worker saiu num pedaço próprio (IIFE, three sem DOM; `window` só atrás de `typeof window`).

**Geometria:** `quarteirao-geometria.test.js` confere 24 casas (casario e morro) e dois blocos de 7 casas contra a
pilha antiga (`mergeGeometries`, `computeBoundingSphere`, `translate`): zero números diferentes em posição, normal,
cor e `aChao`, esfera igual. `montagem-casas.test.js` R2 e R5 conferem o mesmo entre fila, worker e orçamento 0.

**Não verificado aqui (sem GPU):** fps, quadros acima de 100 ms, compilação dos shaders das casas no
`preaquecerWebgpu` com as malhas de aquecimento, worker rodando no navegador. Fica para o roteiro do Mac acima.

**Achados da revisão de contexto limpo** (`agentes/maresia-jogo/.workers/montagem/revisao.md`):
- **S2, ACHADO e corrigido.** `publicar` registrava as malhas no registro dos parados (`registrarEstatico`) mesmo com o
  bloco escondido (anel e destino do teletransporte). A assinatura dos estáticos muda com o tamanho do registro, e o
  `cache-sombra-gpu.js` redesenhava o mapa dos parados de perto e o do sol: dois redesenhos por bloco antecipado.
  Agora a malha entra no registro na primeira vez que o bloco aparece (laço de `atualizar`). Sem orçamento o bloco
  nasce visível e registra na montagem, como antes.
  Teste `testes/unidade/montagem-sombra-escondido.test.js` (commit 20433cc), vermelho por asserção:
  ```
  × o bloco do anel, pronto e escondido, não muda a assinatura dos parados
  × quando o bloco aparece, as malhas com sombra entram no registro (uma vez)
  AssertionError: expected 89373 to be +0 // Object.is equality
  AssertionError: expected 3 to be +0 // Object.is equality
        Tests  2 failed | 1 passed (3)
  ```
  Correção no commit 69695ce. Suíte inteira depois da correção:
  ```
   Test Files  116 passed | 1 skipped (117)
        Tests  666 passed | 4 skipped (670)
     Duration  447.40s
  ```
  Build depois da correção: `✓ built in 1m 28s`, `gerador-bloco.worker-rPsdLnFx.js 124.16 kB`.
- S1 (worker em IIFE), S3 (chave 4, 0, 4 com o worker em voo) e S4 (destino na frente com worker): refutadas com
  teste pela revisão.
- S5 (as malhas de aquecimento compilam o mesmo programa dos blocos): nota. Só se verifica com GPU, no Mac.

**Riscos e notas:**
- A esfera de limites pronta é a mesma do caminho de antes (testada), então o corte de tela não muda.
- O orçamento de subida (`montagemUploadMB`) vale na hora em que o bloco é publicado. Bloco do anel é publicado
  escondido; a subida à placa de verdade acontece no primeiro quadro em que ele aparece. Se o Mac mostrar pico nessa
  hora, a correção é publicar o anel só quando entra em perto (como em outubro) ou subir a geometria antes.
- O E10 (02/12) piorou os quadros acima de 33 ms com uma antecipação parecida. Aqui a geração vai para o worker,
  mas a antecipação tem chave (`montagemAnteciparM` 0) para o A/B.
- O WebGL (cai nele sem WebGPU) não tem aquecimento: o shader das casas compila quando o primeiro bloco aparece,
  alguns quadros depois de hoje.
- Bloco montado nunca é desmontado (igual a hoje); a antecipação monta mais blocos mais cedo, então a memória sobe
  mais cedo, não mais alto.
