# Camada de narrativa: estado, gatilhos, storylets, diretor de cena, câmera de cinema, falas e testador de fluxo

- **Status:** RASCUNHO, aprovado pelo Joabe em 10/12/2026 ("vamos fazer os 4 em loop")
- **Nível:** completo
- **Aberto em:** 2026-12-10
- **Projeto:** maresia (worktree `maresia-wt/narrativa`, ramo `w/narrativa`, base `origin/main` 671a60c)
- **Tipo:** feature (comportamento visível só com `?cena=` ou com cena que tenha gatilho; dado do jogador no localStorage)

## 1. Resumo para decisão
- Falta ao jogo uma máquina que rode história: hoje não há estado de história, nem cena com câmera, fala e atores.
- Muda: existe uma camada que roda qualquer roteiro escrito em arquivo (JSON), provada com uma cena de teste
  (`?cena=teste-dois-bonecos`). A história do Joabe entra depois, só como dado.
- Não muda: sem `?cena` e sem cena com gatilho, o jogo abre e joga exatamente como hoje (teste disso).
- Risco de fazer: pouco; o código novo só carrega quando há cena. Risco de não fazer: cada cena da história vira
  código solto, sem teste de fim nem save versionado.
- Decidir: D1 (instalar o inkjs) e D2 (tecla de pular cena). Os padrões propostos já estão no código.

## 2. Lacunas e premissas
- **[SUPOSIÇÃO]** A história não está escrita (historia/2026-12-09-recomeco.md): a camada não pode depender de nenhum
  nome, lugar ou personagem dela. A cena de teste usa "Boneco A" e "Boneco B".
- **[SUPOSIÇÃO]** O caso principal de ator é a família andando junto do jogador: o modo `seguir` aceita um `lado`
  (posição no grupo) para vários seguirem sem se amontoar.
- **[SUPOSIÇÃO]** O jogador fica parado durante a cena (o controle é tomado). Mover o próprio jogador por roteiro fica
  fora deste ticket.
- **[SUPOSIÇÃO]** O inkjs não pode ser instalado nesta worktree (`node_modules` é link para outra). O ink entra como
  adaptador que recebe a classe `Story` de fora; sem ela, o passo `conversa` com `ink` é pulado com aviso, sem travar.
- **[SUPOSIÇÃO]** O lab não tem GPU: tudo o que é lógica roda no vitest; o visual (balão, câmera, bonecos) vai para o
  roteiro de verificação no Mac (seção 14).

## 3. Contexto
- `src/main.js`: liga as peças; laço `passo(dt)` chama `jogador.update(dt, teclas, cam.yaw)` e `cam.update(...)`;
  teclas em `keydown` (E = `interacoes.acao()`, T = hora); relógio em `cfg.tempo.hora` e `cfg.tempo.pausado`.
- `src/jogador/camera.js`: `CameraTerceiraPessoa`, só o modo de seguir o jogador, com colisão por raios.
- `src/ui/hud.js` e `src/estilo.css`: caixa de narração de gibi (`.legenda`), balão da tecla E (`.balao-acao`).
- `src/mundo/atores.js`: atores de multidão que ocupam pessoas perto do jogador (não obedecem ordem).
  `src/jogador/esqueleto.js` `criarBoneco(cores)`: o boneco simples no esqueleto padrão.
- `src/config.js` salva os ajustes do painel em `maresia.config.v8`; não há save de história.

## 4. Problema
| # | Fato | Onde | Consequência | Evidência |
|---|---|---|---|---|
| 1 | Não há estado de história nem save dele | `grep -rn historia src` vazio | história não lembra nada entre aberturas | comando |
| 2 | A câmera só segue o jogador | `src/jogador/camera.js` | não há como enquadrar uma conversa | leitura |
| 3 | Atores não recebem ordem | `src/mundo/atores.js` `atualizar(dt, jogador)` | a família não anda junto | leitura |
| 4 | Não há balão de fala com nome nem papel em tela cheia | `src/ui/hud.js` | fala e ficha não têm onde aparecer | leitura |

## 5. Objetivo
Uma camada que roda qualquer roteiro em arquivo, termina sempre e devolve o controle, sem mudar o jogo de hoje.

## 6. Requisitos
**R1.** O SISTEMA DEVE guardar a história num estado único de marcas (`EstadoHistoria`), salvo no localStorage na
chave `maresia.historia`, separada de `maresia.config.v8`, com campo `versao`. **Aceite:** marcar `a`=true e somar `n`
duas vezes, salvar, abrir outro estado com o mesmo armazenamento: `a` é true e `n` é 2; a chave do painel não muda.

**R2.** QUANDO o save lido tem versão menor que a atual (ou não tem `versao`, que vale como 0), O SISTEMA DEVE aplicar
as migrações em cadeia (0 para 1, 1 para 2, ...). SE a versão for maior que a do jogo, ENTÃO O SISTEMA DEVE recusar
com motivo claro e não sobrescrever o save. SE o save não for JSON, ENTÃO O SISTEMA DEVE começar do zero e guardar o
texto estragado em `maresia.historia.estragado`. SE uma migração lançar erro, ou se `versao` for inválida (negativa,
não inteira, texto), ENTÃO O SISTEMA DEVE tratar o save como estragado do mesmo jeito: guardar o texto em
`maresia.historia.estragado`, avisar no console, começar do zero e voltar a gravar normalmente (não fica "recusado").
**Aceite:** testes por migração e pela cadeia v0, v1, v2, v3; `narrativa-save-ruim.test.js` (revisão, S5).

**R3.** O SISTEMA DEVE avaliar gatilhos genéricos: entrou numa área (círculo ou retângulo), chegou perto de um ator,
apertou uma tecla (com área ou proximidade opcional), deu tal hora (inclusive passando da meia-noite) e condição sobre
o estado. A cena dispara quando PASSA a estar disponível (gatilho verdadeiro E condição `se` verdadeira E não vista,
se `umaVez`), não em todo quadro: isso inclui a condição `se` virar verdadeira com o jogador já dentro da área. Os
gatilhos são avaliados em todo quadro, também durante uma cena. Gatilho `hora` fora de 0 a menos de 24 nunca dispara.
**Aceite:** jogador fora, dentro, dentro: dispara uma vez; hora 23,9 para 0,1 dispara o gatilho de 0 h; dentro da
área com `se` falso, a marca vira verdadeira: dispara (`narrativa-borda.test.js`).
*Decisão do orquestrador (maresia-jogo), 10/12/2026, depois da revisão (S4): a borda é a de "passou a estar
disponível", e não a do gatilho sozinho.*

**R4.** O SISTEMA DEVE tocar, entre as cenas que dispararam, a de maior `prioridade` (empate: a primeira da lista), e
não repetir cena `umaVez` já vista. As outras que dispararam juntas (ou durante uma cena) entram numa fila, por
prioridade, e tocam em seguida, uma por vez, se continuarem disponíveis quando chegar a vez. **Aceite:** duas cenas
`umaVez` no mesmo gatilho com prioridades 1 e 5: toca a 5 e depois a 1, com o jogador parado na área; cena que deixou
de estar disponível sai da fila sem tocar (`narrativa-borda.test.js`).
*Decisão do orquestrador (maresia-jogo), 10/12/2026 (S4).*

**R5.** O SISTEMA DEVE tocar uma cena descrita como dado (lista de passos): `camera` (enquadrar, mover, cortar, olhar,
voltar), `ator` (ir, seguir, olhar, parar), `fala`, `legenda`, `papel`, `conversa`, `esperar` (segundos ou sinal com
limite), `sinal`, `hora` (definir e parar o relógio) e `marcar`; cada passo espera terminar, salvo `paralelo: true`.
**Aceite:** a cena de teste em tempo simulado gera os sinais na ordem do arquivo e o último passo executa.
SE uma porta lançar erro (ao começar o passo ou a cada quadro de um passo em andamento, ou no fim da cena), ENTÃO O
SISTEMA DEVE pegar o erro, avisar no console (`console.warn`), encerrar aquele passo na hora e seguir a cena (ou
terminá-la), sem que o erro chegue ao quadro do jogo, e o controle SEMPRE volta ao jogador. **Aceite:** porta que lança
em todo quadro: nenhum quadro lança e a cena termina em menos de 1 s (`narrativa-erro-passo.test.js`, revisão S1).

**R6.** QUANDO uma cena começa, O SISTEMA DEVE tomar o controle do jogador; QUANDO termina, pula ou estoura o limite,
O SISTEMA DEVE devolver o controle, fechar fala e papel, voltar a câmera ao jogador, devolver o relógio ao estado de
antes (parado ou andando) e registrar a cena como vista. **Aceite:** "teste do fim" sobre cada cena do catálogo.

**R7.** QUANDO o jogador pede para pular (Esc), O SISTEMA DEVE aplicar na hora os efeitos que ficam (marcas, hora,
posição final dos atores, sinais) e terminar a cena como em R6. **Aceite:** pular no primeiro passo deixa as mesmas
marcas que tocar até o fim.

**R8.** O SISTEMA DEVE ter um modo de cinema na câmera que, ligado, mistura suavemente a pose do modo de seguir com a
pose da cena e, desligado, deixa a câmera idêntica à de hoje. Depois que a câmera volta ao jogador, o cinema não
calcula mais nada (custo zero sem cena). **Aceite:** 300 quadros com e sem o cinema desligado dão a mesma posição e
rotação, número a número; com `voltar`, o peso chega a 0; depois disso os pontos da cena não são mais lidos
(`narrativa-teclas-cinema.test.js`).

**R9.** O SISTEMA DEVE mandar atores ir até um ponto (e avisar que chegou), seguir alguém num lugar do grupo, olhar
para alguém e parar. **Aceite:** ator a 10 m anda até o ponto e para a menos de 0,15 m; três seguidores com lados
diferentes ficam atrás do jogador, a mais de 0,6 m um do outro.

**R10.** O SISTEMA DEVE mostrar a fala num balão de quadrinho com o nome de quem fala (sobre a cabeça, ou como legenda
embaixo quando quem fala está fora da tela), avançar com E, Espaço ou Enter, mostrar escolhas (teclas 1 a 9) e um
papel legível em tela cheia (título e linhas). Tecla de escolha sem opção na tela (9 com 2 opções) é ignorada. Durante
a cena, nenhuma outra tecla do jogo age (Z e C não giram a câmera, WASD não anda, T não muda a hora); só H, N e M
(painel, som e mapa) seguem com o jogo. **Aceite:** `narrativa-escolha-fora.test.js` e `narrativa-teclas-cinema.test.js`
(revisão S2 e notas).

**R11.** QUANDO a URL tem `?cena=<nome>` de uma cena do catálogo, O SISTEMA DEVE abrir o jogo e tocar essa cena; nome
desconhecido avisa no console e o jogo segue normal.

**R12.** O SISTEMA DEVE ter um testador de fluxo que percorre todas as cenas e condições e acusa: cena fora do
formato, cena com gatilho inalcançável, cena que não termina (estoura o limite com falas avançadas sozinhas, em todos
os caminhos de escolha), marca lida e nunca escrita; e avisa marca escrita e nunca lida. Acusa também como
inalcançável: gatilho `perto` (ou `tecla` com `perto`) de ator que não existe no mundo nem no elenco de cena nenhuma,
e área vazia (raio menor ou igual a 0, ou `min` maior que `max`); e recusa gatilho `hora` fora de 0 a menos de 24.
**Aceite:** catálogo real sem erro; catálogos feitos para falhar acusam cada caso (`narrativa-fluxo-gatilhos.test.js`,
revisão S3).

**R13.** ENQUANTO não houver `?cena` nem cena do catálogo com gatilho, O SISTEMA DEVE deixar o jogo como hoje: a
máquina da narrativa (`narrativa/jogo.js`) nem é carregada; o `main.js` importa direto só `narrativa/url.js` e o
catálogo (JSON pequeno). **Aceite:** teste de `precisaNarrativa`, do catálogo do jogo e do import dinâmico no `main.js`;
no build, o diretor fica num pedaço separado (`jogo-*.js`).

**R14.** O SISTEMA DEVE aceitar o ink como fonte de conversa por um adaptador com a mesma interface do roteiro em JSON
do jogo (fala, escolhas, fim, marcas). **Aceite:** o mesmo teste roda no roteiro JSON e num `Story` falso com a API do
inkjs (`canContinue`, `Continue`, `currentTags`, `currentChoices`, `ChooseChoiceIndex`, `variablesState`).

### Formato do arquivo de cena (contrato)
```json
{
  "nome": "teste-dois-bonecos",
  "titulo": "Cena de teste",
  "prioridade": 0,
  "umaVez": true,
  "limite": 120,
  "quando": { "gatilho": { "tipo": "area", "centro": [0, 0], "raio": 5 }, "se": { "marca": "x", "igual": true } },
  "elenco": { "a": { "nome": "Boneco A", "em": { "relativo": [-1.5, -4] }, "cores": { "camisa": "#b8553b" } } },
  "passos": [
    { "tipo": "camera", "acao": "enquadrar", "alvos": ["a", "b"], "duracao": 1.2 },
    { "tipo": "ator", "ator": "a", "acao": "ir", "para": { "relativo": [0, -2] }, "paralelo": true },
    { "tipo": "fala", "quem": "a", "texto": "..." },
    { "tipo": "marcar", "marca": "teste.viu", "valor": true }
  ]
}
```
- Sem `quando`: a cena só toca por `?cena=` ou por chamada (é "manual").
- Ponto: `[x, z]` no mundo, `{ "relativo": [dx, dz] }` a partir do jogador no começo da cena, ou o nome de um ator
  (`"jogador"` também vale).
- Gatilhos: `area` (`centro`+`raio` ou `min`+`max`), `perto` (`ator`, `raio`), `tecla` (`tecla`, com `area` ou `perto`
  opcionais), `hora` (`hora`), `condicao` (`se`).
- Condições: `{ "marca": m }` (verdadeira), com `igual`, `diferente`, `maiorOuIgual`, `menorQue`; `{ "todas": [...] }`,
  `{ "alguma": [...] }`, `{ "nao": c }`, `{ "hora": { "de": 18, "ate": 5 } }`.
- `conversa`: `{ "inicio": "no", "nos": { "no": { "falas": [["a", "texto"]], "escolhas": [{ "texto": "...",
  "vai": "outro", "marcar": { "m": 1 } }], "vai": null } } }` ou `{ "ink": "arquivo", "variaveis": ["m"] }`.

## 7. Requisitos não funcionais
- Custo no jogo normal: zero (import dinâmico só quando há cena). Com cena: o diretor e o elenco não alocam por quadro
  nos laços quentes além do que o three faz; o modo de seguir da câmera continua rodando por baixo (custo de hoje).
- Disco: nada novo além de código e um JSON; sem dependência nova.
- Acessibilidade: avançar fala por três teclas; papel em fonte grande e contraste de tinta sobre papel.

## 8. Ameaças e segurança
- O save vem do localStorage (pode estar estragado ou ser de versão futura): R2 recusa e não apaga.
- Texto de cena vai para o DOM por `textContent`, nunca `innerHTML` (roteiro futuro pode ter `<`).
- `?cena=` só aceita nome do catálogo (não carrega arquivo arbitrário).

## 9. Fora do escopo
- Sem `git push`, sem merge, sem deploy.
- Escrever história; mover o jogador por roteiro; animação de rosto e de boca; som de fala; editor visual de cena.
- Instalar o inkjs (D1); compilar `.ink` para JSON (o inky ou o `inklecate` fazem isso fora do jogo).
- Revisão de contexto limpo (o maresia-jogo faz depois).

## 10. Abordagem proposta
Pasta nova `src/narrativa/` (procurei: não há nada de narrativa em `src/`; `atores.js` é multidão e não serve para
ordem, por isso o elenco usa `criarBoneco`):
- `estado.js`: `EstadoHistoria`, `VERSAO`, `MIGRACOES`, `migrar()`.
- `condicoes.js`: `avaliar(cond, ctx)` e `marcasLidas(cond)`.
- `gatilhos.js`: `Gatilhos` (memória de borda por cena) e `avaliarGatilho`.
- `storylets.js`: `escolherCena(cenas, disparadas, estado, hora)`.
- `roteiro.js`: `RoteiroJson`, `AdaptadorInk`, `caminhosDaConversa`.
- `diretor.js`: `Diretor` (passos, paralelos, sinais, pular, limite, fim garantido).
- `camera-cinema.js`: `CameraCinema` (lógica pura, sem DOM); `camera.js` ganha só `this.cinema` e duas linhas no fim
  do `update` (só agem com peso maior que 0).
- `elenco.js`: `Ator` e `Elenco` (lógica pura de ir, seguir, olhar, parar); `elenco-visual.js`: bonecos.
- `validar.js` e `testador-fluxo.js`; `scripts/testar-fluxo.mjs` para rodar fora do vitest.
- `catalogo.js` e `cenas/teste-dois-bonecos.json`; `url.js` (`cenaDaUrl`, `precisaNarrativa`).
- `jogo.js`: liga tudo ao jogo (portas reais: câmera, elenco visual, falas, relógio, controle).
- `src/ui/fala.js` + estilos em `estilo.css`: balão, legenda de fala, escolhas e papel.
- `main.js`: import dinâmico de `narrativa/jogo.js` só se `precisaNarrativa()`; teclas passam antes pela narrativa;
  com o controle tomado o jogador recebe teclas vazias.

Alternativas descartadas: Theatre.js (parado desde 08/2024, editor pesado); Yarn Spinner (sem motor JS mantido);
ink como motor único (não cobre câmera e atores e é dependência que não pode ser instalada agora); não fazer nada
(cada cena viraria código solto).

## 11. Tarefas
1. T1 (todos): testes vitest em `testes/unidade/narrativa-*.test.js`, vistos falhando por asserção, commit `test:`.
2. T2 (R1, R2): estado e migrações. 3. T3 (R3, R4): condições, gatilhos, storylets. 4. T4 (R14): roteiro e ink.
5. T5 (R5, R6, R7): diretor. 6. T6 (R8): câmera de cinema. 7. T7 (R9): elenco. 8. T8 (R12): validar e testador.
9. T9 (R10, R11, R13): catálogo, cena de teste, url, falas, ligação no jogo. Cada uma com commit `feat:`.

## 12. Rollout e reversão
Sem flag: o código só carrega com `?cena=` ou com cena de gatilho no catálogo (hoje nenhuma). Reverter = tirar o
import dinâmico do `main.js`. O save novo não toca o do painel; apagar `maresia.historia` zera a história.

## 13. Decisões em aberto
- **D1.** Instalar `inkjs` (2.4.0) como dependência. Opções: instalar agora num `npm install` com ok / esperar a
  história pedir. Padrão proposto: esperar; o adaptador já está pronto e testado com um `Story` falso.
- **D2.** Tecla de pular cena. Opções: Esc / segurar E. Padrão proposto: Esc (não briga com avançar fala).

## 14. Testes e rastreio
- **Eval de uso (roteiro para o Mac, com GPU):**
  1. `npm run dev`, abrir `http://localhost:5195/?cena=teste-dois-bonecos`. Esperado: dois bonecos aparecem à frente
     do neto, a câmera enquadra os dois em cerca de 1 s, um anda até o outro, balão "Boneco A" com fala; E avança;
     balão "Boneco B"; papel em tela cheia com a ficha de teste; E fecha; a câmera volta ao neto e WASD anda.
  2. Abrir de novo com `?cena=teste-dois-bonecos` e apertar Esc na primeira fala: a cena some, a câmera volta, WASD anda.
  3. No console: `maresia.narrativa.estado.marcas` mostra `teste.viu: true` e `vista:teste-dois-bonecos`.
  4. Abrir sem `?cena`: o jogo igual ao de hoje (nenhum boneco a mais, nenhuma requisição de `narrativa`).
  5. `?cena=nao-existe`: aviso no console, jogo normal.
- **Eval de IA:** não se aplica (sem prompt nem modelo).

| Requisito | Teste (arquivo e nome) | Evidência |
|---|---|---|
| R1, R2 | `narrativa-estado.test.js` | seção Evidências |
| R3, R4 | `narrativa-gatilhos.test.js` | seção Evidências |
| R5, R6, R7 | `narrativa-diretor.test.js` | seção Evidências |
| R8 | `narrativa-camera.test.js` | seção Evidências |
| R9 | `narrativa-elenco.test.js` | seção Evidências |
| R12, R13, R11 | `narrativa-fluxo.test.js` | seção Evidências |
| R14 | `narrativa-roteiro.test.js` | seção Evidências |
| R5 a R11 (portas reais) | `narrativa-jogo.test.js` (integração com DOM falso; escrito depois da ligação) | seção Evidências |
| R10 (visual) | eval de uso 1 e 2 (Mac) | pendente no Mac |

## 15. Como verificar
- `npx vitest run --hookTimeout=60000 --testTimeout=60000` (suíte inteira) e `npx vitest run testes/unidade/narrativa-*`.
- `node scripts/testar-fluxo.mjs` (testador de fluxo sobre `src/narrativa/cenas/*.json`).
- `npx vite build --base=/maresia/ --outDir /tmp/claude-1001/narrativa-dist`.

## 16. Definição de pronto
- [x] Lacunas respondidas e decisões registradas (D1, D2 com padrão).
- [x] Testes vistos falhando antes do código (commit d899f12; o de integração `narrativa-jogo` veio depois, anotado).
- [x] Requisitos com evidência na tabela de rastreio (R10 visual fica para o eval no Mac).
- [x] Suíte e build verdes, saída colada.
- [ ] Revisão por subagente de contexto limpo (o maresia-jogo faz depois).
- [ ] Eval de uso no Mac.
- [x] Commit no ramo `w/narrativa`; sem push.

## Evidências

### Vermelho (antes do código, commit d899f12, esqueletos vazios em `src/narrativa/`)
```
$ npx vitest run testes/unidade/narrativa-
 Test Files  7 failed (7)
      Tests  58 failed | 7 passed (65)
AssertionError: expected [] to deeply equal [ 'sinal:s1', 'sinal:s2', 'sinal:s3' ]
AssertionError: expected null to be 'estourou' // Object.is equality
AssertionError: expected +0 to be close to -1, received difference is 1, but expected 0.05
...
```
Os 7 que já passavam são guardas de regressão que valem com o esqueleto vazio (ex.: "sem cinema e com o cinema
desligado: a câmera é a de hoje, número a número"; "o outro caminho termina sem a marca").

### Verde da narrativa
```
$ npx vitest run testes/unidade/narrativa-
 Test Files  8 passed (8)
      Tests  68 passed (68)
```

### Suíte inteira (antes: 666 ok)
```
$ npx vitest run --hookTimeout=60000 --testTimeout=60000
 Test Files  124 passed | 1 skipped (125)
      Tests  734 passed | 4 skipped (738)
   Duration  279.26s
```

### Build
```
$ npx vite build --base=/maresia/ --outDir /tmp/claude-1001/narrativa-dist
/tmp/claude-1001/narrativa-dist/assets/jogo-CLTCp-5V.js     22.93 kB │ gzip: 8.45 kB
/tmp/claude-1001/narrativa-dist/assets/index-BPNzbVk6.js 9,346.04 kB │ gzip: 2,974.99 kB
✓ built in 2m 21s
```
O diretor, a câmera de cinema, o elenco e as falas ficam só no pedaço `jogo-*.js` (o texto "passo desconhecido" só
aparece nele); o pedaço principal leva só o catálogo (`teste-dois-bonecos`) e o `url.js`.

### Testador de fluxo
```
$ node scripts/testar-fluxo.mjs
1 cena(s) em /home/joabe/Projetos/maresia-wt/narrativa/src/narrativa/cenas
alcançáveis: (nenhuma com gatilho)
manuais (só por ?cena=): teste-dois-bonecos
aviso: marca "teste.viu": é escrita e nunca é lida
fluxo sem erro
```

### Depois da revisão de contexto limpo (10/12/2026, .workers/narrativa/revisao.md)
Cada achado com teste próprio em `testes/unidade/`, visto falhando antes da correção:

| Achado | Teste (vermelho) | Correção |
|---|---|---|
| S1 erro em porta congelava o jogo (3600 quadros lançando) | `narrativa-erro-passo.test.js`, 18572ca: `expected 300 to be +0` | 2add184 |
| S2 tecla 9 com 2 opções escolhia a 2 | `narrativa-escolha-fora.test.js`, 44b96ed: `expected null to be 'escolha'` | 0cd6243 |
| S3 testador dava como alcançável perto de ninguém e área vazia; hora 25 disparava | `narrativa-fluxo-gatilhos.test.js`, 0d01e96: 5 falhas | 117cdb9 |
| S4 borda gasta por cena que não tocou (decisão do orquestrador, R3 e R4) | `narrativa-borda.test.js`, d43f6bf: `expected [ 'alta' ] to deeply equal [ 'alta', 'baixa' ]` | f3bce50 |
| S5 migração que lança derrubava carregar(); versao -1 travava o save | `narrativa-save-ruim.test.js`, ce3f7b2: 7 falhas | e6a4114 |
| Notas: Z e C na cena; cinema calculando depois da cena | `narrativa-teclas-cinema.test.js`, 849b43d: 4 falhas | ebb61b4 |

Suíte inteira e build depois das correções:
```
$ npx vitest run --hookTimeout=60000 --testTimeout=60000
 Test Files  130 passed | 1 skipped (131)
      Tests  763 passed | 4 skipped (767)
   Duration  170.76s
$ npx vite build --base=/maresia/ --outDir /tmp/claude-1001/narrativa-dist --emptyOutDir
/tmp/claude-1001/narrativa-dist/assets/jogo-Dw6c3RPD.js   24.95 kB │ gzip: 9.16 kB
✓ built in 1m 1s
$ node scripts/testar-fluxo.mjs
aviso: marca "teste.viu": é escrita e nunca é lida
fluxo sem erro
```

Notas da revisão que ficam como nota (não testadas aqui; como verificar):
- Relógio parado depois de recarregar no meio da cena: o painel (H) grava `cfg.tempo.pausado` que a cena pôs. No Mac:
  `?cena=teste-dois-bonecos`, H, mudar um ajuste, F5, conferir `maresia.cfg.tempo.pausado`.
- Ator sem `sai` fica no mundo com a última ordem (o `seguir` continua): é o caso da família; decidir ao escrever cenas.
- Recarregar no meio da cena perde as marcas dela (o save é no fim) e a cena `umaVez` volta a tocar.
- `AnimationMixer` dos bonecos sem `uncacheRoot` ao sair: vazamento pequeno em sessão longa.

### O que não foi feito e pode dar errado
- Nada foi visto numa tela: balão, papel, bonecos e câmera de cinema só foram testados por lógica (sem GPU no lab).
  O eval de uso 1 a 5 (seção 14) precisa rodar no Mac antes de publicar.
- O percurso de matrizes (`src/render/percurso-topo.js`) diz tratar "filho novo na hora", e os atores da multidão já
  entram na cena depois do carregamento; mesmo assim, bonecos que entram e saem no meio do jogo não foram vistos numa
  tela. Se no Mac o boneco aparecer parado no lugar errado ou sem sombra, é aqui.
- O inkjs não está instalado (D1): o adaptador foi testado com um `Story` falso com a API pública do inkjs, não com o
  inkjs de verdade.
- O balão sobre a cabeça usa a altura fixa de 2,05 m acima do pé do boneco.
- O jogador não se move por roteiro e não vira para quem fala (fora do escopo).
