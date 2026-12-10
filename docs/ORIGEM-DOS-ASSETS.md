# Origem dos assets (10/12/2026)

Registro de todo asset de terceiros ou gerado por ferramenta que está no repositório ou que o jogo carrega. Fonte da
prática: pesquisa de boas práticas de 09/12, item 16. Datas pelo `git log` (o commit que trouxe o arquivo). Licença:
só o que está escrito no próprio repositório ou na memória do projeto; o resto está marcado **a confirmar**. Nenhum
termo de uso foi relido na fonte para este registro.

**Vai para o Pages?** O build copia para `dist/arte/finais` só os arquivos de `arte/finais` que o `src/` cita
(plugin `arteFinal` em `vite.config.js`), mais tudo de `public/`. O que vai para o Pages fica baixável por qualquer um.
Se o repositório do GitHub for público (a confirmar), tudo o que está no git também fica.

## 1. Modelos 3D (`arte/finais`, no git)

| Arquivo | Ferramenta | Data (commit) | No Pages? | Licença / termos conhecidos | A confirmar |
|---|---|---|---|---|---|
| `neto-tripo-u10.glb` (o neto do jogo, padrão desde 02/12) | Tripo (site, gerado pelo Joabe em 02/12); esqueleto Mixamo posto no Blender pelo agente | 02/12 (07dff37) | sim | Tripo: pelo que se sabe, o plano grátis gera modelo público com licença CC BY; plano pago dá modelo privado (memória `maresia-personagem-tripo.md`) | **em que plano a conta do Joabe estava em 02/12**; se grátis, o crédito CC BY exigido e onde pôr; termos do Tripo na fonte |
| `neto-tripo.glb`, `neto-tripo-p2.glb`, `neto-tripo-partes.glb`, `avo-tripo.glb` | API do Tripo (`arte/tripo_partes.py`, `arte/tripo_rigar.py`; modelo P2-20260801, auto-rig `v3.0-20260909`) | 17/10 (c282153, c1dd255, 0644830, 94b7540) | sim | crédito da API é separado do site (1000 iniciais, memória `maresia-personagem-tripo.md`) | termos da API para uso comercial e publicação |
| `neto-tripo-v3.glb`, `neto-base.glb` | Tripo P2 a partir de imagem editada pelo Codex; auto-rig | 17/10 (7568bc9, a80bfd6) | não | igual à linha de cima | idem |
| `neto-vestido.glb`, `neto-vestido-folha.jpg` | Tripo multivista P2 (camisa e calça) com imagem do Codex; vestido no Blender (`arte/blender/vestir.py`) | 17/10 (1f04115) | sim (`.glb`) | igual à linha de cima; imagens do Codex: termos da OpenAI | idem |
| `neto-v5-jolt.glb`, `neto-v6-corpo.glb` | montagem própria no Blender sobre peças geradas (`arte/blender`, 68 scripts) | 20/10 (8985526, 660a45b) | `neto-v6-corpo` sim | depende das peças de origem (Tripo e imagens geradas) | quais peças de terceiros entraram em cada um |
| `neto-mpfb.glb`, `neto-mpfb-sem-rosto.glb` e âncoras | MakeHuman pelo MPFB 2 no Blender (`arte/blender/neto_mpfb.py`) | 16/10 (73ccaa5) | sim | assets de sistema do MakeHuman: CC0 (a confirmar na fonte); o MPFB é código GPL, o que ele gera não herda | se algum asset da comunidade entrou |
| `avo-mpfb.glb`, `avo-mpfb-sem-rosto.glb`, receita e âncoras | MPFB 2; barba e bigode fio a fio por script; sobrancelha `eyebrow010`, cabelo `short04` | 16 e 17/10 (c75a365, b951cbb) | sim | como o neto MPFB | o pack de barbas da comunidade em `arte/entradas/3d/barbas-mh/cc-by/` é **CC BY**: confirmar que nada dele entrou no avô (a receita sugere que não: os fios são gerados) |
| `marcos1932/*.glb` (General Tibúrcio, leão de pé, leão e serpente, tigre) | **a confirmar** (esculturas modeladas para a Praça dos Leões) | 21/10 (7c9d025, só o código) | citados, mas fora do git: dão 404 no Pages | **a confirmar** | ferramenta, autor e licença; sem isso, não pôr no git |

## 2. Movimentos

| Asset | Ferramenta | Data | No Pages? | Licença / termos conhecidos | A confirmar |
|---|---|---|---|---|---|
| `arte/finais/movimentos-mixamo.glb` (esqueleto do Y Bot sem malha e 33 clipes a 30 qps, assados por `scripts/assar-movimentos.mjs`) | Adobe Mixamo | 27/10 (ad6e395) | **sim** (`jogador/retarget.js` carrega) | o `.gitignore` diz que a licença "permite usar no jogo, não redistribuir os arquivos crus" e por isso deixa `public/animacoes` fora do git | **ponto mais sensível deste registro:** o GLB assado tem os mesmos movimentos, está no git e fica baixável no Pages. Conferir nos termos da Adobe se isso conta como redistribuir arquivo cru; caminhos possíveis: trocar por movimentos próprios (rotoscopia, decisão de 18/10) ou embutir de um jeito que não seja um arquivo solto |
| `public/animacoes/mixamo/*.fbx` | Adobe Mixamo | fora do git | não | ver acima | nada |
| Animações do leopardo (`arte/entradas/3d/leopard-animated3d/`) para o gato | Fab, vendedor Animated3D | 17/10 | não (o gato não está no jogo) | Fab Standard License, nível Individual: uso em projeto, inclusive comercial; não redistribuir arquivo cru; EULA aceito pelo Joabe em 17/10 (`CREDITO.md`) | se o gato entrar no jogo, o mesmo cuidado do Mixamo |
| Vídeos de referência da rotoscopia (`arte/rotoscopia/capturar_youtube.py`) | YouTube | outubro | não | só referência de movimento, nenhum quadro vai para o jogo | quando o andar por rotoscopia entrar, registrar a fonte de cada vídeo |

## 3. Texturas

| Asset | Ferramenta | Data | No Pages? | Licença / termos conhecidos | A confirmar |
|---|---|---|---|---|---|
| `public/texturas-pbr/*` (9 materiais: cor, aspereza, normal) | ambientCG e Poly Haven | 02/12 (b7e447a) | sim | CC0 1.0, cada uma com autor e link em `public/texturas-pbr/FONTES.md` | nada |
| `public/texturas/*.jpg` (palha, cal, madeira, areia, telha, pedra; folha, tronco, vela) | geradas no ComfyUI no Modal com o Z-Image Turbo (`arte/gerador.py`, prompts em `arte/texturas/rodada-*.json`), costuradas por `arte/texturas/costurar.py` | 17/10 (0e358cd, 6c634d5) | sim | licença do modelo Z-Image Turbo **a confirmar** (pesos baixados do Hugging Face) | licença do modelo e da saída |

## 4. Imagens de referência e folhas (no git, não vão para o Pages)

| Asset | Origem | Licença / termos | A confirmar |
|---|---|---|---|
| `docs/referencias/jinx-eric3dee.png` | Sketchfab, eric3dee | CC BY (crédito a eric3dee), só referência de estilo (`jinx-eric3dee.md`) | se o repositório for público, o crédito já está no `.md` ao lado |
| `docs/referencias/forte-1932-joabe.webp` | imagem gerada que o Joabe mandou em 21/10 | ferramenta não registrada | a ferramenta |
| `docs/referencias/conceito-sertao/*.png` | conceitos gerados (21/10, 04cd764) | ferramenta não registrada no README | a ferramenta |
| `arte/finais/neto-folha-final.png`, `bancada/ref/folha-*` | folhas de personagem geradas (Codex e pipeline de imagem, `arte/codex-imagem`) | termos da OpenAI para imagem gerada | nada de terceiros conhecido |
| `arte/entradas/**` (pedidos e respostas do Tripo e do Meshy, só texto e json no git) | Tripo, Meshy | registro de como cada peça foi pedida | se algum GLB do Meshy chegou a entrar no jogo (hoje nenhum arquivo citado em `src/` é do Meshy) |
| `docs/capturas/**` | prints do próprio jogo | nossos | nada |

## 5. Som e fontes

- **Som:** não há arquivo de áudio no repositório. Mar e vento são gerados na hora em `src/audio.js`.
- **Fontes:** Bangers e Patrick Hand, carregadas do Google Fonts por `index.html`. Licença SIL Open Font License
  (a confirmar na página de cada uma).

## 6. O que falta confirmar, em ordem

1. Mixamo: o `movimentos-mixamo.glb` no git e no Pages contra os termos da Adobe.
2. Tripo: em que plano o `neto-tripo-u10` foi gerado e o que os termos pedem (crédito CC BY ou nada).
3. Esculturas da Praça dos Leões: ferramenta e licença antes de entrarem no git.
4. Z-Image Turbo: licença do modelo usado nas texturas pintadas.
5. Se o repositório no GitHub é público (muda o peso de tudo o que está só no git).
