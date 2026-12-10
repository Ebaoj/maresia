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

**R5.** QUANDO o intervalo mediano fica em ~33 ms (30 a 37) e o custo mediano abaixo de 60% dele, O SISTEMA DEVE
avisar "o navegador está segurando a taxa em ~30 fps", com a dica de ligar na tomada e desligar a economia de energia
em chrome://settings/performance. **Aceite:** intervalos de 33,3 ms com custo 8 ms dão o aviso; 16,7 ms não; 33,3
com custo 30 não.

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

## Evidências
(preenchido no fim)
