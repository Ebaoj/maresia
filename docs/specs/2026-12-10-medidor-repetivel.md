# MAR-MED01: medir o jogo publicado sempre do mesmo jeito (?medir)

- **Status:** RASCUNHO aprovado pelo Joabe em 10/12/2026 ("vamos fazer os 4 em loop")
- **Nível:** mini
- **Aberto em:** 2026-12-10
- **Projeto:** maresia (ramo `w/medidor`, de `origin/main` 671a60c)

## Problema
Hoje não há como comparar o desempenho do jogo publicado entre duas versões no MacBook Air: o Joabe anda à mão, cada
vez por um caminho, numa hora do jogo diferente, e lê o contador de FPS no olho. O medidor de `src/debug/medidor.js`
só existe no modo de desenvolvimento (`import.meta.env.DEV`) e mede fora da tela, sem o `requestAnimationFrame` de
verdade. Falta um percurso fixo, que rode sozinho no jogo publicado, e um quadro de resultado que se possa colar.

## Premissas
- **[SUPOSIÇÃO]** Repetível = o mesmo trabalho em cada quadro: passo fixo de 1/60 s por quadro desenhado durante a
  medição. Numa máquina a 30 fps o percurso dura o dobro do tempo real; o resultado diz a duração real.
- **[SUPOSIÇÃO]** Os primeiros 1,5 s de cada trecho (logo depois do teleporte, com o streaming assentando) não entram
  nas estatísticas: teleporte não acontece no jogo normal. Eles aparecem à parte ("descartados", com o pior quadro).
- **[SUPOSIÇÃO]** O governador continua ligado (é o que o jogador sente); o resultado diz o degrau no começo, no fim e
  as trocas.
- O mundo já usa geradores com semente; o único `Math.random` em `src` é o ruído do som (`src/audio.js`). Mesmo
  assim, durante a medição `Math.random` vira um gerador com semente fixa (`?semente=`, padrão 1932) e volta no fim.
- A montagem das casas tem orçamento por tempo (spec de 09/12): numa máquina mais lenta os blocos chegam em quadros
  diferentes. Isso é parte do que se mede, não falha do percurso.

## Requisitos
**R1.** QUANDO a página abre com `?medir` (ou `?medir=60`), O SISTEMA DEVE esperar o jogo carregar e fazer sozinho o
percurso fixo por 120 s (ou o número dado, entre 10 e 1800), com o relógio do jogo parado às 16,5 h.
**Aceite:** `lerOpcoesMedir('?medir=60')` dá `{ segundos: 60, ... }`; `lerOpcoesMedir('')` dá `null`.

**R2.** O percurso DEVE ser fixo: 3 trechos (praça do Ferreira na vista da Coluna da Hora, uma rua com casas a oeste
da praça, a beira-mar da Praia de Iracema), cada um com teleporte, 1,5 s parado e depois andar/correr/girar por
teclas simuladas, em passo de 1/60 s. **Aceite:** duas execuções com as mesmas opções dão a mesma sequência de
teleportes e teclas, quadro a quadro.

**R3.** No fim, O SISTEMA DEVE mostrar um quadro com p50, p90, p99 e máximo do intervalo entre quadros
(`requestAnimationFrame`) e do custo do quadro (`criarCustoQuadro`), quantos intervalos passaram de 33, 50 e 100 ms,
os 5 piores quadros (instante, trecho, posição, pistas do rastreador), o fps médio, e por trecho o p50, o p99 e
quantos metros o jogador andou. **Aceite:** teste com tempos conhecidos dá os números esperados.

**R4.** O quadro DEVE trazer a condição: renderizador (webgpu/webgl), pixel ratio e resolução do painel, degrau do
governador, tamanho da janela e `devicePixelRatio`, user agent, bateria (se `navigator.getBattery` existir), e o
commit e a data do build. **Aceite:** o resultado tem os campos `condicao` e `versao`.

**R5.** QUANDO o intervalo mediano fica em ~33 ms (30 a 37) e o custo mediano abaixo de 14 ms e de 45% do intervalo
(revisão S1: custo de 17 a 20 ms também dá 33 ms pelo vsync, e aí é a máquina), O SISTEMA DEVE avisar "o navegador
está segurando a taxa em ~30 fps", com a dica de ligar na tomada e desligar a economia de energia em
chrome://settings/performance. Sem cronômetro da placa (WebGL sem a extensão), o aviso sai como "provável".
**Aceite:** 33,3 ms com custo 8 dá o aviso ("forte"; "provável" sem cronômetro); 33,3 com 14, 18 ou 30 não; 16,7 não.

**R6.** O SISTEMA DEVE ter o botão "Copiar resultado" (texto curto legível + JSON) e pôr o resultado em
`window.__medicao`.

**R7.** SEM `?medir`, o jogo NÃO DEVE mudar: o módulo da medição só é carregado por `import()` dentro do teste de
`?medir`, e o laço usa o mesmo `dt` de antes. **Aceite:** teste de fonte em `src/main.js` e `lerOpcoesMedir` nulo.

## Fora do escopo
Sem `git push`, sem merge, sem deploy (o orquestrador pede ao Joabe). Não mede fps no lab (sem placa). Não muda o
medidor de desenvolvimento (`maresia.medir`), só passa a usar o percentil comum.

## Testes que cobrem a mudança
`testes/unidade/medidor-repetivel.test.js`: percentis e contagens, piores quadros, teto de 30, percurso
determinístico (plano e execução com um jogo falso), formato do resultado, `?medir` desligado.
Rodar só eles: `npx vitest run testes/unidade/medidor-repetivel.test.js`.

**Evals.**
- **Eval de uso** (o roteiro do Joabe no Mac, contra o jogo publicado):
  1. MacBook Air na tomada; em chrome://settings/performance, "Economia de energia" desligada.
  2. Abrir `https://ebaoj.github.io/maresia/?medir` e não mexer no mouse nem no teclado.
  3. Esperado: aparece "medindo" no canto com o trecho e o tempo; o jogador vai à praça, anda, gira; vai à rua com
     casas e corre; vai à beira-mar e corre; em ~2 min (mais, se o fps for baixo) abre o quadro do resultado.
  4. O quadro tem os números do R3, a condição do R4 e o commit do build; "Copiar resultado" copia texto + JSON.
  5. Repetir a mesma URL: os números ficam próximos (mesma ordem de grandeza do p50 e p99) e "andou" igual.
  6. `?medir=30` termina em ~30 s de jogo. Abrir sem `?medir`: o jogo normal, sem "medindo".

## Como verificar
`npx vitest run --hookTimeout=60000 --testTimeout=60000` e
`npx vite build --base=/maresia/ --outDir /tmp/claude-1001/medidor-dist`, saída na seção Evidências.

## O que foi feito
- `src/debug/medicao-conta.js` (puro): `percentil` (agora o mesmo do `debug/medidor.js`), `resumir`, `contarAcima`,
  `piores`, `detectarTetoTrinta`, `lerOpcoesMedir`, `criarColeta`, `textoResultado`.
- `src/debug/percurso-medir.js` (puro): os 3 trechos fixos, `planejarPercurso(segundos)` e `comandosDoQuadro(plano, n)`.
  Praça: vista da Coluna da Hora (4240,8; 2164,1), anda 60% para a coluna (para antes dela) e gira a câmera. Rua: cadeia 414 do casario, de
  (3792; 2346) para leste-nordeste, correndo. Beira-mar: o começo antigo da Praia de Iracema (5263,7; 1119,7), corre
  para o oeste e gira no fim.
- `src/debug/medir-ao-vivo.js`: espera `maresia.pronto`, para o relógio, troca `Math.random` pelo gerador com
  semente, liga o contador de FPS do jogo (`ui/contador-fps.js`), usa o rastreador (`debug/rastreador.js`) para as
  pistas dos quadros acima de 50 ms, guarda as trocas do governador, lê a bateria, e no fim restaura tudo e mostra o
  quadro (aviso do teto de 30 em destaque, "Copiar resultado" com texto + JSON, "Fechar").
- `src/main.js`: `lerOpcoesMedir(location.search)`; `import()` do medidor só dentro de `if (opcoesMedir)`; no laço,
  `passo(dtMedir ?? Math.min(real, 1 / 20))` e `medicao.depois(real * 1000, custoQuadroMs)` só com medição.
- `vite.config.js`: `define` de `__COMMIT__` (git, ou `GITHUB_SHA`) e `__DATA_BUILD__`.

## Notas
- O teste "conta os intervalos acima de 33, 50 e 100 ms" foi escrito com a conta errada (esperava 5 e 3); a conta
  certa da lista é 6 e 4. Corrigido no commit `feat:` (o teste continua pedindo "estritamente acima").
- Não verificável no lab (sem placa, o jogo não monta): se os pontos da rua e da beira-mar deixam o jogador andar
  livre. Como verificar: no quadro do resultado, "andou" por trecho (esperado ~40 m na praça, ~170 m na rua, ~140 m
  na beira-mar com 120 s); se der perto de 0, o ponto bateu em parede e precisa mudar.
- O tempo das animações (`uTempo`) começa de onde o jogo estava ao carregar; com passo fixo o resto é igual. A
  montagem das casas tem orçamento por tempo: numa máquina mais lenta os blocos chegam em quadros diferentes.
- Mexer no mouse durante a medição muda a câmera (o teclado é sobrescrito a cada quadro).

## Evidências
Vermelho (commit `f681e99`, só os testes e os esqueletos), `npx vitest run testes/unidade/medidor-repetivel.test.js`:
```
 Test Files  1 failed (1)
      Tests  15 failed (15)
(15 AssertionError, nenhum TypeError/ReferenceError/SyntaxError)
```
Verde, só o arquivo novo:
```
 Test Files  1 passed (1)
      Tests  15 passed (15)
```
Suíte inteira, `npx vitest run --hookTimeout=60000 --testTimeout=60000` (antes: 666 ok):
```
 Test Files  117 passed | 1 skipped (118)
      Tests  681 passed | 4 skipped (685)
```
Build, `npx vite build --base=/maresia/ --outDir /tmp/claude-1001/medidor-dist` (saída 0):
```
assets/medir-ao-vivo-CrMgeDgF.js             7.96 kB │ gzip:     3.75 kB
✓ built in 1m 19s
```
No bundle: `commit:"f681e99"` e `dataBuild:"2026-12-10T13:12:31.755Z"` (o build rodou antes do commit `feat:`; no
Pages sai o commit publicado). O medidor fica num pedaço à parte (`medir-ao-vivo-*.js`), carregado só com `?medir`.

Depois da suíte e do build, o commit `672fc53` mudou só um número do percurso (praça: anda 60% em vez de 75%);
rodado de novo: `npx vitest run testes/unidade/medidor-repetivel.test.js testes/unidade/custo-quadro.test.js`:
```
 Test Files  2 passed (2)
      Tests  17 passed (17)
```

## Achados da revisão (10/12, contexto limpo, `.workers/medidor/revisao.md`)
Os 5 viraram teste em `testes/unidade/medidor-revisao.test.js` (8 testes; o S5 olha a fonte, não um build em /tmp).
- **S1** teto de 30 com falso positivo (33,3 ms e custo 18 ms disparava): corte em 14 ms e 45% do intervalo; sem
  cronômetro da placa sai "provável" (`condicao.cronometroPlaca` vem de `custo.temCronometroGpu`). R5 atualizado.
- **S2** sem prazo: espera o `maresia.pronto` por até 60 s (depois começa e marca `prontoAtrasou`); passou de 6 vezes
  o tempo pedido em tempo real, termina e marca `parcial`. O selo "esperando o jogo carregar" aparece desde o começo.
- **S3** a hora do jogo (e o pitch da câmera) voltam no fim.
- **S4** aba escondida: o quadro em que houve `visibilitychange` para escondida, ou qualquer intervalo acima de 5 s,
  sai das contas e vai para `abaEscondida: { quadros, piorMs }`, com linha no texto.
- **S5** `lerOpcoesMedir` mudou para `src/debug/opcoes-medir.js` (sem imports); `medicao-conta.js` reexporta.
Notas da revisão que ficam como nota (não provadas): pistas do rastreador podem vir do quadro vizinho (ver no Mac
se as pistas dos 5 piores batem com teleporte/arquivo); mexer no painel durante a medição salva `pausado` e
`mostrarFps` ligados; tela de 120 Hz anda o percurso em dobro (o MacBook Air é 60 Hz).

Vermelho (commit `b5ffb52`), `npx vitest run testes/unidade/medidor-revisao.test.js`:
```
      Tests  8 failed (8)
(8 AssertionError, nenhum TypeError/ReferenceError)
```
Verde (commit `d06b787`), os dois arquivos do medidor: `Tests  23 passed (23)`.
Suíte inteira: 
```
 Test Files  118 passed | 1 skipped (119)
      Tests  689 passed | 4 skipped (693)
```
Build `--base=/maresia/ --outDir /tmp/claude-1001/medidor-dist` (saída 0, 34 s):
```
assets/medir-ao-vivo-Dz4MtCaN.js            12.31 kB │ gzip:     5.53 kB
assets/index-CNTPgD6U.js                 9,344.77 kB │ gzip: 2,974.38 kB
```
No pedaço principal (`index-CNTPgD6U.js`): "segurando a taxa" 0, "Copiar resultado" 0, o nome do pedaço do medidor
1 (o `import()`); `index.html` não cita o medidor e carrega `/maresia/assets/index-CNTPgD6U.js`; `commit:"d06b787"`.

Eval de uso: não roda no lab (sem placa). Fica para o Joabe no Mac, depois de publicado, pelo roteiro acima.
