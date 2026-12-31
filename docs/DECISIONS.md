# Decisões de Arquitetura (ADRs)

Registro leve das decisões importantes e seus trade-offs. Formato inspirado em ADR: contexto, decisão e consequências.

---

## ADR-001 — Stack: TypeScript + Vite + Phaser 3

- **Contexto:** O usuário pediu uma lib que facilite manutenção e criação de jogos, publicação estática no GitHub Pages e código fácil de manter.
- **Decisão:** Usar **Phaser 3** para renderização, ciclo de jogo, input e escala; **TypeScript strict** para segurança de tipos; **Vite** para bundling/dev server.
- **Alternativas consideradas:**
  - DOM/CSS puro com uma lib de drag (ex.: interact.js): mais leve, mas mistura regras visuais de UI de formulário com jogo e exige mais código manual de z-index/canvas/fps.
  - React + libs de estado: overhead e boilerplate desnecessário para uma única tela de jogo (viola KISS).
- **Consequências:** Phaser cuida de canvas, escala responsiva (inicialmente `Phaser.Scale.FIT`; **atualizado para `Phaser.Scale.RESIZE` no ADR-008**), coordenadas de pointer e assets visuais; bundle final tem ~340 KB gzip (Phaser ~332 KB + código do jogo).

## ADR-002 — Regras puras separadas do Phaser (SOLID + Clean Architecture simplificada)

- **Contexto:** Lógica de jogo acoplada à engine fica difícil de testar e manter (viola SRP).
- **Decisão:**
  - `src/model/` contém **apenas TypeScript puro**, sem imports de Phaser: tipos (`types.ts`), baralho (`deck.ts`) e regras (`klondike.ts`).
  - Funções do model retornam **novo `GameState`** quando um movimento é válido ou o **mesmo objeto** quando inválido (imutabilidade estrutural simples + comparação por referência para detectar no-op).
  - `GameController` (`src/services/`) é o dono do estado corrente, histórico de undo e notificação de assinantes.
  - A cena Phaser apenas desenha o estado e traduz input para chamadas ao controller.
- **Consequências:** Regras são testadas em milissegundos com Vitest (sem browser/WebGL). Undo é trivial (pilha de snapshots). `model` não conhece `view` (DIP); cada módulo tem uma responsabilidade (SRP).

## ADR-003 — Texturas procedurais em Canvas em vez de sprites externos

> **Atualizado pelo [ADR-009](#adr-009--temas-de-cartas-com-skins-em-png-e-tema-clássico-procedural):** as texturas procedurais continuam existindo como o tema padrão **Clássico** (e geram slots/feltro para todos os temas), mas o jogo passou a oferecer também skins em PNG em `public/themes/` selecionáveis em runtime.

- **Contexto:** Usuário não tinha sprites e autorizou buscar na internet ("se precisar").
- **Decisão:** **Não buscar sprites externos.** Gerar texturas em runtime via `<canvas>` 2D (escala 2x) uma única vez no `create()` da cena.
- **Motivos:**
  1. **Licenciamento zero:** nenhum risco de copyright/atribuição, mesmo com pacotes CC0 (evita obrigações futuras de checagem).
  2. **Zero falha de rede/offline:** nenhum asset externo pode dar 404 no GitHub Pages.
  3. **Qualidade visual garantida:** naipes desenhados vetorialmente (sem depender de glifos Unicode de fonte), layout clássico de pintas para 2–10, verso padronizado e fundo feltro em gradiente.
  4. **Repositório pequeno e build rápido.**
- **Consequências:** O custo é ~180 linhas de desenho procedural em `src/view/textures.ts`, isoladas do resto do jogo. Caso se queira skins reais no futuro, basta substituir `ensureTextures` por `this.load.image(...)` mantendo as chaves de textura (`cardTextureKey`, `CARD_BACK_KEY`, etc.).

## ADR-004 — Klondike compra-1 como escopo do MVP (KISS / YAGNI)

- **Contexto:** "Paciência" em pt-BR normalmente se refere ao Klondike. Existem variantes (Vegas, Draw-3, FreeCell, Spider).
- **Decisão:** Implementar **Klondike clássico com compra de 1 carta**, reciclagem ilimitada do descarte, apenas Reis em colunas vazias, fundações por naipe de Ás a Rei.
- **Facilidades de UX incluídas (baixo custo, alto valor):**
  - Arrastar carta ou pilha de cartas viradas para cima.
  - Duplo clique envia carta elegível para sua fundação.
  - Virar automaticamente a carta do topo quando descoberta.
  - Desfazer (botão ou tecla `Z`/`Ctrl+Z`), Dica (`H` ou botão), Novo jogo (`N`), Comprar (`Espaço`).
  - Realce amarelo mostra destinos válidos durante o arraste.
  - Compressão automática de pilhas longas do tableau para nunca saírem da tela.
- **Fora de escopo (YAGNI):** sons externos, multiplayer, ranking online, modo Draw-3/Vegas (podem entrar no backlog sem alterar a arquitetura). *(Múltiplos temas de cartas, inicialmente listados aqui, foram incorporados posteriormente a pedido do usuário — ver ADR-009.)*

## ADR-005 — Input por geometria na cena em vez de `draggable` do Phaser

- **Contexto:** Em Klondike as cartas se sobrepõem em pilhas (cada carta cobre parte da anterior). Usar `setDraggable` individual em cada sprite costuma causar bugs de ordem de eventos e exige reconfigurar hitArea a cada render.
- **Decisão:** Cartas (`CardView`) não recebem `setInteractive()`. Apenas botões e overlays têm `setInteractive()`. O input global da cena:
  1. Ignora cliques cujo `currentlyOver` não está vazio (ou seja, caiu num botão/overlay).
  2. Usa `hitTestBoard` (`src/view/layout.ts`) para descobrir qual carta/pilha visível está sob o ponteiro.
  3. Diferencia clique de arraste por limiar de 8 px e duplo clique por janela de 350 ms.
- **Consequências:** Hit-test é uma função pura testável em Node (`tests/layout.test.ts`), arraste de pilha inteira funciona naturalmente e não há conflito de eventos com botões.

## ADR-006 — Deploy no GitHub Pages publicando `dist/` na branch `gh-pages`

- **Contexto:** Publicar página estática usando GitHub Pages de forma 100% automatizada pelo agente, com versionamento limpo no perfil do usuário.
- **Restrição encontrada na prática:** O token `GH_TOKEN` da sessão é um **fine-grained PAT** sem permissão de criação de site no Pages (`POST /repos/{owner}/{repo}/pages` retorna `403 Resource not accessible by personal access token`). A ação oficial `actions/deploy-pages` exige que o Pages já esteja habilitado com fonte "GitHub Actions", o que exigiria intervenção manual do usuário nas Settings ou um PAT com escopo extra.
- **Decisão:**
  - Usar **branch `gh-pages`** (`build_type: "legacy"`, fonte branch `gh-pages` raiz). Em repositórios públicos, **criar/push na branch `gh-pages` habilita o GitHub Pages automaticamente** — validado na prática neste repositório.
  - O workflow `.github/workflows/deploy.yml` roda `npm test` e `npm run build` e publica **apenas o conteúdo de `dist/`** na branch `gh-pages` como um commit órfão único (force push via `GITHUB_TOKEN` com `permissions: contents: write`), usando apenas `git` puro — **zero actions de terceiros**.
  - `base` do Vite em produção é derivado automaticamente de `GITHUB_REPOSITORY` (`/${repo}/`), o que faz forks funcionarem sem editar código.
- **Alternativas consideradas:**
  - Artefato oficial (`upload-pages-artifact` + `deploy-pages`): arquitetura moderna, mas bloqueada pelo escopo do PAT para habilitar Pages sem clique manual.
  - `peaceiris/actions-gh-pages`: funciona bem, mas adiciona dependência externa desnecessária quando um script bash de ~8 linhas resolve (KISS e segurança da cadeia de suprimentos).
- **Nota de compatibilidade multiplataforma (bug corrigido após deploy na Vercel):** inicialmente o `base` usava `NODE_ENV === "production"`, o que fazia builds de produção fora do GitHub Actions (Vercel e `npm run preview` local) gerarem links `/solitarie/assets/...` e retornarem **404**. Corrigido para aplicar `/${repo}/` **apenas quando `process.env.GITHUB_REPOSITORY` está definido** (GitHub Actions). Adicionado `vercel.json` (`framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`) para deploy direto na Vercel sem configuração manual.
- **Consequências:**
  - Branch `main` contém **somente código-fonte**; `gh-pages` contém apenas o build mais recente (sem inchar histórico com bundles).
  - Se `npm test` ou `npm run build` falhar, nada é publicado.
  - `ci.yml` continua validando `pull_request` (sem permissão de escrita nem deploy).
  - Usamos `concurrency: { group: deploy-gh-pages, cancel-in-progress: true }`: caso um run fique preso em estado inconsistente `queued`/`pending` no GitHub Actions (bug observado na plataforma em dez/2026), pushes subsequentes cancelam o run preso em vez de esperar indefinidamente por um lock de concorrência.

## ADR-007 — Boas práticas de desenvolvimento agêntico

- **Contexto:** Pedido explícito de usar arquivo de contexto de código, dividir em tasks pequenas e aplicar boas práticas para desenvolvimento agêntico.
- **Decisão:**
  - `AGENTS.md` na raiz com visão, arquitetura, invariantes e comandos de verificação.
  - `docs/TASKS.md` com backlog quebrado em tasks pequenas e verificáveis (critério de pronto).
  - `docs/DECISIONS.md` registrando o porquê das escolhas (evita agentes futuros reverterem decisões sem contexto).
  - Loop obrigatório: alteração pequena → testes unitários → `tsc --noEmit` + `npm run build` → validação no navegador quando mexe em input/render.

---

## ADR-008 — Tela cheia responsiva (`Scale.RESIZE` + layout puro) e cronômetro em serviço puro

- **Contexto:** Usuário pediu que o frame ocupasse **100% do width e 100% do height** independentemente da tela e sugeriu ter **registro de tempo**.
- **Alternativas consideradas para tela cheia:**
  - `Scale.FIT` + forçar `canvas { width: 100vw; height: 100vh }` via CSS: preencheria a janela, mas **distorceria/esticaria as cartas**.
  - `Scale.ENVELOP`: preenche a janela cortando o excesso — **cortaria colunas ou fileiras** do baralho (inaceitável).
  - `Scale.RESIZE` apenas com posições fixas: o fundo cobriria tudo, mas as 7 colunas ficariam espremidas num canto fixo de 1100×820, sem aproveitar telas grandes nem caber em telas estreitas.
- **Decisão (layout):**
  - Usar `Phaser.Scale.RESIZE` (`window.innerWidth × window.innerHeight`) para o canvas ocupar exatamente a janela, sem letterbox.
  - `createBoardLayout(viewportWidth, viewportHeight)` (`src/view/layout.ts`, **puro e sem Phaser**) calcula `cardWidth`/`cardHeight` preservando a proporção original (`104:146`), limitado pela largura disponível para as 7 colunas e pela altura necessária para fileira superior + tableau com empilhamento (`4 + ROW_GAP_RATIO` cartas de altura), com teto `MAX_CARD_WIDTH = 140` e **centralização horizontal** do conjunto quando a tela é ultrawide.
  - `hitTestBoard` passa a receber `layout: BoardLayout` como primeiro argumento (não usa mais `STOCK_RECT` global).
  - `GameScene` escuta `Phaser.Scale.Events.RESIZE` e reposiciona **todos** os objetos: feltro, slots, `stockInfoText`, header (3 faixas de largura: `>=980`, `680–979` e `<680`, com botões em `setScale` e textos posicionados sequencialmente pela largura real medida para nunca sobrepor), toast e overlay de vitória (bloco centralizado no viewport + blocker redesenhado e `hitArea` atualizado).
- **Decisão (cronômetro):**
  - `GameClock` em `src/services/GameClock.ts` é uma classe pura com relógio injetável (`now: () => number = Date.now`), 100% testada em Node.
  - Fica **fora de `GameState`** (que é snapshot de undo): desfazer jogadas **não** rebobina o tempo, como no Solitaire tradicional.
  - Regras: inicia/zerar em `startNewGame()` (botões Novo jogo / Jogar novamente e tecla `N`); ao vencer (`status === "won"`) chama `stop()` e exibe o tempo final no overlay; se o jogador desfizer após vencer, `resume()` retoma a contagem sem reiniciar.
- **Consequências:** Arte nunca deforma, nenhuma coluna fica fora da tela em celulares ou monitores grandes, e a regra do relógio é isolada e determinística nos testes.

## ADR-009 — Temas de cartas com skins em PNG e tema Clássico procedural

- **Contexto:** O usuário forneceu pacotes de cartas na pasta local `assets/` (Theme1 a Theme6) e pediu um botão de tema para trocar a aparência das cartas com base nesse conteúdo. Isso substitui a restrição "sem sprites externos" do ADR-003 e o item "múltiplos temas" fora de escopo do ADR-004, sem remover o tema procedural original.
- **Decisão (escopo de temas e licenças):**
  - 7 opções no seletor, cada variante como item próprio:
    | `CardThemeId` | Origem | Rótulo no modal | Filtro (`pixelArt`) |
    |---|---|---|---|
    | `classic` | Procedural (`src/view/textures.ts`) | Clássico | — (padrão do Phaser) |
    | `theme1` | `assets/Theme1.png` (folha fatiada) | Tema 1 · Pixel minimalista | `NEAREST` |
    | `theme2` | `assets/Theme2/<naipe>/` + `card back/card_back.png` | Tema 2 · Contorno clássico | `LINEAR` |
    | `theme4-light` | `assets/Theme4/light/` | Tema 4 · Claro | `NEAREST` |
    | `theme4-dark` | `assets/Theme4/dark/` | Tema 4 · Escuro | `NEAREST` |
    | `theme6-blue` | `assets/Theme6/` com verso `back1.png` | Tema 6 · Verso azul | `NEAREST` |
    | `theme6-red` | `assets/Theme6/` com verso `back2.png` | Tema 6 · Verso vermelho | `NEAREST` |
  - **Theme5/Theme3 (estado original deste ADR):** inicialmente excluídos (Theme5 por licença de não redistribuição; Theme3 por monocromia coral/sem verso). **A ADR-010 registra a decisão posterior explícita do usuário de incluí-los**, com atribuição e avisos de licença/origem.
  - **Créditos e origem:** Theme6 exige atribuição conforme `readme.txt` — arte de **magory** (`magory.itch.io`, Tomasz Kucza), paleta **endesga-32** e fonte **Pixuf** de **erytau**; exibida no modal quando um tema Theme6 está selecionado e registrada no `README.md`. Theme1, Theme2 e Theme4 não trazem arquivo de licença/autor nos arquivos originais (foram fornecidos localmente em `assets/`), fato também registrado no `README.md`.
- **Decisão (assets e URLs):**
  - Os PNGs finais são **versionados em `public/themes/<id>/`** (o Vite copia `public/` para `dist/` sem passar pelo bundler), com **nomes uniformes** `<suit>-<rank>.png` (`suit` ∈ `clubs|diamonds|hearts|spades`, `rank` ∈ `1..13`) e `back.png` — 53 arquivos por tema, **6 × 53 = 318 PNGs (~310 KiB no total)**.
  - A pasta bruta `assets/` entra no `.gitignore` (`/assets/`) e **nunca é modificada nem commitada**. O script manual `scripts/prepare-theme-assets.py` (Python 3 + Pillow, fora do build/CI) regenera `public/themes/` a partir de `assets/` de forma reproduzível.
  - URLs são montadas com `import.meta.env.BASE_URL` em `themeAssetDescriptors(themeId, baseUrl)` (puro, testado com `/` e `/solitarie/`): funciona tanto na Vercel/dev (`base = "/"`) quanto no GitHub Pages (`base = "/solitarie/"`) sem caminhos absolutos hardcoded (invariante 8).
  - **Pré-carregamento no `preload()`** da `GameScene` (`loadCardThemeTextures` em `src/view/themeTextures.ts`): como o total é ~310 KiB, carregar tudo no boot elimina corrida assíncrona de lazy-load e torna a troca de tema instantânea. Não usamos `ensureTextures` para skins porque ele tem *early-return* quando `card-back` já existe.
- **Decisão (chaves, proporção e separação pura/Phaser):**
  - `src/view/themes.ts` é **puro (sem Phaser)** e testado em Node (`tests/themes.test.ts`): guarda `CARD_THEMES`, IDs, labels, `pixelArt`, crédito, chave de storage (`solitarie:cardTheme`), resolução de chaves, descritores de assets `{ key, url }` e `parseStoredCardTheme` (fallback `"classic"` para valores inválidos/nulos).
  - Chaves de textura: `classic` mantém as chaves históricas `card-${suit}-${rank}` e `card-back`; temas PNG usam namespace próprio `theme-${themeId}-card-${suit}-${rank}` e `theme-${themeId}-back` (sem colisão com o procedural nem entre variantes que compartilham faces, como `theme6-blue` e `theme6-red`). Slots e feltro continuam usando as texturas procedurais (`card-slot`, `card-slot-recycle`, `slot-${suit}`, `felt-bg`); o slot do estoque com cartas usa `cardBackTextureKeyFor(this.cardTheme)`.
  - **Proporção `104:146` preservada:** `layout.ts` e `setDisplaySize(cardWidth, cardHeight)` não mudam. Pacotes com proporção nativa ligeiramente diferente (ex.: Theme1 `33×50`, Theme6 `32×42`) sofrem leve ajuste de proporção, trade-off aceito para não alterar o layout responsivo testado.
  - **Ordem obrigatória em `CardView.sync`:** chamar `setTexture(...)` **antes** de `setDisplaySize(width, height)`. `setDisplaySize` calcula `scaleX = width / texture.width` com base na textura corrente; inverter a ordem fazia cartas de skins menores (33×50 ou 32×42) herdarem a escala da textura procedural (208×292) e encolherem na tela (bug capturado na validação no navegador).
  - Filtros de textura são aplicados após o load em `applyCardThemeTextureFilters` (`Texture.setFilter` → `TextureSource.scaleMode` e `gl.TEXTURE_MAG_FILTER`/`MIN_FILTER`): `NEAREST` para pixel art (Theme1, Theme4, Theme6 — evita borrado) e `LINEAR` para Theme2 (anti-aliased).
- **Decisão (UI, persistência e isolamento de input):**
  - Botão **Tema** no header (`T` também abre) com posicionamento calculado por função pura `createHeaderLayout(w, metrics)` em `src/view/headerLayout.ts` (testada em `tests/headerLayout.test.ts` de 280 px a 2560 px): calcula escala/posição dos 4 botões e dos textos (`título`, `jogadas/tempo`, `ajuda`) garantindo zero sobreposição em qualquer largura (em telas `< 680` o rótulo de Novo jogo encurta para `"Novo"`).
  - Modal `ThemeSelector` (`src/view/ThemeSelector.ts`, SRP) em container próprio com `setInteractive()` no backdrop e no painel: preview de Ás de copas + verso de cada tema, marca `✓` na opção ativa, crédito do pacote e botão **Fechar**. Fecha ao escolher uma opção, clicar fora do painel (backdrop), clicar em Fechar ou pressionar `Esc`.
  - Enquanto o modal está aberto (`themeSelector.isOpen`), `onPointerDown` e o handler global de teclado ignoram ações de jogo (`Z`, `N`, `H`, `Espaço` não disparam jogadas atrás do modal); `Escape` fecha o modal. Ao abrir, qualquer arraste em andamento é cancelado (`cancelDrag()`).
  - Escolher um tema apenas atualiza `this.cardTheme`, re-sincroniza as `CardView`s existentes via `syncFromState(this.controller.state)` e salva a preferência em `localStorage` (`"solitarie:cardTheme"`, leitura/escrita com `try/catch` para ambientes com storage bloqueado). **Não** reinicia a partida, **não** limpa o undo e **não** altera o cronômetro (`GameClock`).
- **Consequências:** O visual padrão continua idêntico ao procedural original para quem não trocar de tema; o bundle JS cresce pouco (imagens ficam estáticas em `public/`), o deploy continua 100% estático funcionando em qualquer subcaminho e a lógica de temas/posicionamento de header permanece testável em Node sem browser.


## ADR-010 - Inclusão dos temas 3 e 5 e correção de hitArea dos botões

- **Contexto:** Pedido explícito do usuário para incluir Theme3 e Theme5 no seletor e corrigir botões "bugados" (hit area deslocada, principalmente em 1600x900/fullscreen).
- **Decisão (temas):**
  - **Theme3 (`theme3`, "Tema 3 · Coral escuro", `pixelArt: false`)**: faces vindas de `assets/Theme3/black/` (`<Suit>_<Rank>_black.png`, 655x930, monocromático coral `(255,85,85)` sobre fundo escuro `(77,77,77)`), redimensionadas para `104x146` (LANCZOS). O pacote local não traz verso nem metadados de licença/autor identificáveis; o `back.png` é sintetizado pelo `scripts/prepare-theme-assets.py` no mesmo estilo (fundo escuro + moldura/padrão geométrico coral). O trade-off de legibilidade preto/vermelho permanece (naipes monocromáticos), aceito por pedido explícito do usuário.
  - **Theme5 (`theme5`, "Tema 5 · Cute Cards", `pixelArt: false`)**: faces/verso recortados de `assets/Theme5/CuteCards.png` (100x144 por célula; linhas 0..3 = clubs/diamonds/spades/hearts; colunas 0..12 = A,2..10,J,Q,K). Verso oficial usado: `row=2, col=14` (padrão geométrico). Redimensionado para `104x146` (LANCZOS).
  - **Licença/atribuição Theme5:** `assets/Theme5/README.txt` (Dani Maccari, https://dani-maccari.itch.io/) permite uso pessoal/comercial com atribuição e edição, mas **proíbe redistribuir/reempacotar/revender os assets, mesmo modificados (inclui NFTs)**. A inclusão foi feita por pedido explícito do usuário; o crédito é exibido no modal e registrado no README. Antes de redistribuir/publicar comercialmente, revisar essa condição.
  - **Assets:** `public/themes/theme3/` e `public/themes/theme5/` (53 PNGs cada), gerados por `scripts/prepare-theme-assets.py`. `assets/` continua gitignored/não commitado.
- **Decisão (bugs de input/UI):**
  - Causa raiz: `Phaser.GameObjects.Container` usa `displayOrigin = size/2` no hit-test de área geométrica; com filhos desenhados em `(0,0)-(w,h)` a hitArea correta é `new Phaser.Geom.Rectangle(w/2, h/2, w, h)`. Usar `(0,0,w,h)` deslocava o clique.
  - Botões (`ui.ts`) e linhas do seletor (`ThemeSelector.ts`) agora usam hitArea centralizada, disparam ação em `pointerup` apenas após press válido no mesmo alvo (botão esquerdo), e limpam estado hover/pressed em `pointerout`/disable/close.
  - O backdrop do modal só fecha em `pointerup` quando press e release ocorreram fora de `panelScreenRect` (evita fechar ao clicar área vazia dentro do painel).
  - `GameScene` reposiciona o header quando `moves`/`timer` mudam e reseta interações dos botões ao abrir o seletor.
- **Consequências:** Cliques voltam a corresponder ao visual dos botões; temas 3/5 ficam disponíveis com fallback/preload igual aos demais; risco de licenciamento do Theme5 fica explicitamente documentado.

## ADR-011 — Posições de fundação com naipes livres por slot

- **Contexto:** Até aqui as 4 posições de fundação do topo eram fixas por naipe (`FOUNDATION_ORDER = ["spades", "hearts", "diamonds", "clubs"]`, `MoveTarget` com `suit` e `layout.foundationRect(suit)`), e o usuário pediu poder colocar **qualquer naipe em qualquer posição** de fundação.
- **Decisão (modelo puro):**
  - `GameState` ganha `foundationSlots: (Suit | null)[]` inicializado em `[null, null, null, null]` (incluído em `applyMove` como cópia rasa, participando normalmente do snapshot de undo — sem lógica extra em `GameController`).
  - `MoveTarget` de fundação passa a ser `{ kind: "foundation"; slot: number }`. `MoveSource` de fundação **permanece** `{ kind: "foundation"; suit: Suit }`, pois identifica a pilha de origem (e `hitTestBoard` localiza a carta do topo em `foundations[suit]` pela posição renderizada em `positions`, sem depender de qual slot ela ocupa).
  - Regras em `isValidMove` (quando `target.kind === "foundation"`):
    - exatamente 1 carta e `source.kind !== "foundation"` (como antes);
    - `target.slot` inteiro em `0..state.foundationSlots.length - 1`;
    - slot livre (`foundationSlots[target.slot] === null`) aceita qualquer carta (que, pela regra de sequência seguinte, só entra se for **Ás**); slot ocupado (`!== null`) só aceita o próprio naipe;
    - cada naipe ocupa **no máximo um slot**: `existingSlot = foundationSlots.indexOf(card.suit)`; se `existingSlot !== -1 && existingSlot !== target.slot`, o movimento é inválido (evita mover a pilha de copas para outro slot ou duplicar a reserva);
    - sequência validada contra `state.foundations[card.suit]` (`canPlaceOnFoundation`), nunca contra o índice do slot.
  - `addToTarget` grava `state.foundationSlots[target.slot] = card.suit` quando o slot ainda era `null`. A reserva **não** é limpa quando a pilha esvazia (cartas movidas de volta ao tableau): o slot continua pertencendo àquele naipe, como no Windows Solitaire.
  - `foundationSlotIndexForSuit(state, suit)` centraliza a escolha automática de destino (slot que já contém `suit`, senão primeiro `null`, senão `-1`) e é usada por `canMoveToFoundation`/`moveToFoundation` (duplo clique e auto-move) e por `findHint` (`H`/botão Dica).
  - `isWon` não muda: continua verificando 13 cartas em cada `foundations[suit]` (independente da ordem/posição dos slots).
  - Identidade de referência preservada (invariante 2): ação inválida retorna o **mesmo** `state` e não registra undo.
- **Decisão (layout, texturas e cena):**
  - `FOUNDATION_ORDER` sai de `src/view/layout.ts` e dá lugar a `FOUNDATION_SLOT_COUNT = 4`; `foundationRect(slotIndex: number)` posiciona o slot nas colunas `3 + slotIndex` (colunas 3..6 do topo). Os 4 retângulos continuam exatamente nas mesmas posições físicas de antes — só o naipe que ocupa cada retângulo é livre.
  - Slots de fundação (`foundationSlotImages[0..3]`) usam `card-slot` (`SLOT_KEY`) quando livres e `foundationSlotTextureKey(suit)` (`slot-${suit}`, marca d'água do naipe) quando reservados — inclusive quando a pilha está temporariamente vazia. Assim o jogador sempre enxerga qual naipe pertence a cada posição.
  - `textures.ts` passa a gerar `slot-${suit}` iterando `SUITS` (chaves inalteradas, continuam procedurais — invariante 5).
  - `hitTestBoard` não muda para origem em fundação: itera `SUITS` e testa o rect de `positions.get(idOf(topCard))`, que já reflete o slot onde aquela pilha está desenhada (`placeCard` em `syncFromState` posiciona `foundations[suit]` em `foundationRect(slot)`).
  - No drop (`GameScene.getValidTargets`), os alvos candidatos são `0..foundationSlots.length - 1` filtrados por `isValidMove`; arrastar para um slot que não aceita a carta simplesmente retorna a carta à origem sem criar undo. Duplo clique continua enviando ao slot automático (`foundationSlotIndexForSuit`).
- **Consequências:** O jogador pode montar os naipes na ordem que preferir no topo sem alterar a geometria do tabuleiro nem quebrar hit-test, arraste, dica, auto-move, vitória ou undo. Model permanece puro e coberto por testes unitários em `tests/klondike.test.ts` e `tests/layout.test.ts` (81 testes passando), além de E2E validado no navegador.

## ADR-012 — Renderização na resolução física (HiDPI) e texturas em maior densidade

- **Contexto:** Em monitor com escala do Windows em **125%** (`window.devicePixelRatio = 1.25`, ex. resolução física 2000×1125 / lógica 1600×900), o jogo parecia "meio borrado, como se estivesse em 480p". Auditoria revelou três causas somadas:
  1. **Canvas em pixels CSS esticado pelo compositor:** no Phaser 3.90, `Scale.RESIZE` (`ScaleManager.refresh` / `updateScale`) faz `canvas.width = gameSize.width` (pixels CSS) e `canvas.style.width = "${gameSize.width}px"`. Com DPR 1.25, o navegador desenha o framebuffer 1600×900 numa superfície física 2000×1125 (e em 1920×1080 a 125% desenha 1536×864 esticado para 1920×1080) — upscale bilinear de toda a cena.
  2. **Texturas pequenas demais para o tamanho renderizado:** numa tela 1600×900 CSS as cartas têm ~136×192 CSS px (~171×240 físicos a 1.25 DPR, ou ~273×383 a DPR 2). O Clássico procedural usava `TEXTURE_SCALE = 2` (208×292) e `felt-bg` também 2×; Theme2 e Theme5 vinham de células **100×144** exportadas em 104×146 (upscale de arte já pequena); Theme3 (fonte 655×930) era reduzido a **104×146**; Theme4 (pixel art de blocos 5×5 de 38×54 exportada como 190×270) sofria dupla quantização ao ser amostrado com `NEAREST` em tamanho não múltiplo inteiro de 38×54.
  3. **Textos com `resolution` 1:** `Phaser.GameObjects.Text` cria o canvas da fonte em `fontSize * resolution` (padrão `resolution = 1`), ficando borrado ao ser escalado para pixels físicos e reduzido de volta.
- **Alternativas consideradas:**
  - Config `scale: { zoom: dpr }` ou `resolution` no game config do Phaser: não resolve no `Scale.RESIZE` — o `ScaleManager` continua sobrescrevendo `canvas.width` com `gameSize.width` a cada refresh.
  - Trocar `Scale.RESIZE` por `Scale.FIT` com dimensões físicas fixas: viola o requisito de ocupar 100% da janela sem letterbox e de layout responsivo puro (ADR-008).
  - `renderer.setSize(cssW * dpr, cssH * dpr)` ou `scale.setGameSize(cssW * dpr, cssH * dpr)`: `renderer.setSize` redimensiona também `style.width/height` (quebrando o CSS em 100% do viewport) e `scale.setGameSize` muda a unidade de câmera/layout para pixels físicos (exigiria multiplicar todo o layout, input e hit-test por DPR). **Rejeitado.**
- **Decisão (adaptador `src/view/displayResolution.ts`):**
  - Separar **unidades de cena (CSS px)** de **unidades de framebuffer (device px)**:
    - `scale.gameSize`, `scale.baseSize`, câmeras (`main.width/height` em CSS px), `pointer.worldX/Y` e todo o `createBoardLayout` continuam em **pixels CSS**.
    - `canvas.style.width/height` recebem `"${cssWidth}px"`/`"${cssHeight}px"` (exato, sem `Math.round` em CSS); `canvas.width/height` recebem `bufferSizeForDpr(cssWidth, cssHeight, dpr)` (`Math.round(css * dpr)`).
    - Recalcula `scale.updateBounds()` e `scale.displayScale.set(baseSize.width / canvasBounds.width, baseSize.height / canvasBounds.height)` → `displayScale` fica `[1, 1]` e `ScaleManager.transformX/Y` mapeia corretamente `clientX` → CSS px.
    - Chama `renderer.resize(bufferWidth, bufferHeight)` quando o backing store ou `renderer.width/height` mudam (`renderer.resize` atualiza `gl.viewport`, `defaultScissor` e `drawingBufferWidth/Height` em pixels físicos **sem** tocar em `style`).
    - Reafirma `renderer.setProjectionMatrix(cssWidth, cssHeight)` (matriz ortográfica em CSS px, igual ao tamanho da câmera).
  - **Scissor em pixels físicos consistentes:** `preRenderCamera` chama `renderer.pushScissor(x, y, w, h)` com o viewport da câmera em **CSS px**, enquanto `defaultScissor` e `currentScissor` agora vivem em **pixels físicos**. O adaptador envolve apenas:
    - `renderer.pushScissor`: multiplica/arredonda `(x, y, width, height)` pelo `dpr` corrente quando `ratio !== 1` e `!bindingFramebuffer`, repassando `drawingBufferHeight` original (5º arg, usado para converter origem top-left em bottom-left do WebGL). Como `currentScissor` e a pilha `scissorStack` ficam integralmente em pixels físicos, `setScissor`/`popScissor`/`resetScissor` originais do Phaser continuam consistentes (não misturam unidades).
    - `renderer.setFramebuffer`: envolve o original com flag `bindingFramebuffer = true` (`try/finally`) porque dentro de render targets/FBOs os rects de scissor já chegam em pixels físicos daquele FBO (e não devem ser multiplicados).
    - A guarda de instalação usa `WeakMap` (idempotente, sem acumular wrappers a cada resize) e atualiza `state.ratio = dpr` a cada `applyDisplayResolution`.
  - **Textos nítidos:** `textResolutionForDpr(dpr)` retorna inteiro `Math.max(1, Math.ceil(dpr - 1e-6))` (1 em DPR 1; 2 em DPR 1.25, 1.5 ou 2 — supersampling com filtro LINEAR, evitando texturas de canvas com dimensões fracionárias). `syncTextResolution` percorre recursivamente `displayList.list` de todas as `game.scene.scenes` (incluindo containers como botões, toast e `ThemeSelector`) chamando `text.setResolution(resolution)` apenas quando muda. Como `applyDisplayResolution` roda no fim de `create()` e após `themeSelector.layout(...)`, textos recriados/re-layoutados são atualizados.
  - **Integração e ciclo de vida:** módulo usa apenas `import type Phaser from "phaser"` e duck-typing (`node.type === "Text"`, `renderer.type === 2`), então roda em WebGL e é **100% testável em Node/Vitest** (`tests/displayResolution.test.ts`). `GameScene` chama `applyDisplayResolution(this)` no fim de `create()` (após `themeSelector.layout`) e no fim de `handleResize()`. Ordem do evento `RESIZE` no Phaser: `WebGLRenderer.onResize` → `CameraManager.onResize` → `GameScene.handleResize` — ou seja, o `handleResize` da cena roda **depois** do renderer e do ScaleManager e restaura o buffer físico.
  - **Mudança de DPR sem resize de CSS px** (arrastar a janela entre monitores 100% e 125%, ou mudar zoom/escala): `watchDisplayResolution(onChange)` usa `matchMedia(\`(resolution: ${currentDevicePixelRatio()}dppx)\`)` com `{ once: true }` re-assinado após cada disparo e retorna função de cleanup registrada no `SHUTDOWN` da cena.
  - Escopo consciente (KISS/YAGNI): o jogo não usa `RenderTexture`/`DynamicTexture`, máscaras, `flash`/`fade` de câmera nem `DynamicBitmapText` em `src/`. Se algum dia forem adicionados e exibirem scissor/captura com unidade diferente, revisitar o adaptador.
- **Decisão (densidade das texturas — mantendo proporção `104:146` e filtro do tema):**
  - **Clássico (`textures.ts`):** `TEXTURE_SCALE = 3` → faces e versos em **312×438** (3×). Slots `card-slot` e `card-slot-recycle` também em 3×. `felt-bg` passa a ser gerado com `scale = 1` (novo parâmetro opcional `scale = TEXTURE_SCALE` de `addCanvasTexture`) porque é gradiente liso esticado para o fundo inteiro — gerá-lo em 3× desperdiçaria VRAM sem ganho visual.
  - **Theme2 (arte suave, fonte 100×144, `LINEAR`):** exportado em **208×292** (Lanczos + `UnsharpMask(radius=1.0, percent=80, threshold=2)`), evitando upscale bilinear do GPU sobre arte pequena.
  - **Theme3 (fonte 655×930, `LINEAR`):** exportado em **312×438** (Lanczos) e verso sintético redesenhado proporcionalmente em 312×438 (`s = w / 104`), em vez de reduzir tudo para 104×146 e depois ampliar.
  - **Theme4 light/dark (pixel art, `NEAREST`):** os PNGs locais 190×270 são blocos 5×5 exatos da pixel art nativa **38×54**; passam a ser exportados em **38×54 nativo** com `pixelArt: true` (`NEAREST` em `themes.ts` inalterado). Cada texel do pixel art vira um bloco nítido e uniforme na tela, sem dupla amostragem de bordas de blocos.
  - **Theme5 (fonte 100×144, `LINEAR`, Dani Maccari):** exportado em **208×292** (Lanczos + `UnsharpMask(radius=1.0, percent=70, threshold=2)`). Crédito/atribuição mantidos e aviso de licença inalterado (proíbe redistribuição/reempacotamento/revenda — presente em `public/themes/theme5/` exclusivamente por pedido explícito do usuário).
  - **Theme1 (33×50) e Theme6 (32×42):** mantidos em tamanho nativo com `NEAREST` (são pixel art propositalmente de baixa resolução; aumentá-los com Lanczos só criaria borrado intermediário). Não há mudança de chaves de textura nem de `themes.ts`.
  - Tudo é regenerado de forma reproduzível por `scripts/prepare-theme-assets.py` (Pillow), lendo apenas `assets/` (nunca modificado nem commitado).
- **Consequências:** Em DPR 1.25 (1600×900 CSS) o canvas passa a ter backing store **2000×1125** 1:1 com a tela física, projeção e input continuam em 1600×900, textos usam resolução 2 e as cartas usam texturas de maior densidade. Na validação com screenshots determinísticos em DPR 1.25, a variância do Laplaciano (medida objetiva de nitidez) subiu de **~2,7× a ~5×** (ex.: tableau do Clássico 568 → 1801; header 1251 → 3186; Theme3 tableau 410 → 2010), sem alterar regras, layout, proporção das cartas nem hit-test (input continua em CSS px e `displayScale` fica `[1, 1]`). Custo: maior uso de VRAM para texturas 3× e maior fill-rate proporcional a DPR² (irrelevante para 52 sprites 2D em qualquer GPU moderna).

## ADR-013 — Duplo clique com relógio de parede e limpeza de `lastTap` ao arrastar

- **Contexto:** Durante a validação E2E das fundações livres apareceram dois comportamentos de input:
  1. Um arraste inválido (soltar carta em slot de fundação que não a aceita) logo após clicar numa carta era interpretado como o 1º toque de um duplo clique; o arraste seguinte enviava a carta para o **slot automático** (1º livre) em vez do slot onde o usuário soltou. Causa: `lastTap` só era gravado no `onPointerDown` e nunca limpo quando o gesto virava arraste.
  2. Em ambientes com frame rate baixo ou `requestAnimationFrame` throttled (aba em background, headless), `this.time.now` do Phaser salta ~1000 ms entre frames e fazia duplos cliques reais (< 350 ms de tempo real) parecerem separados por mais de `DOUBLE_CLICK_MS` (ou, na direção oposta, janelas inconsistentes).
- **Decisão:**
  - `onPointerMove`: no instante em que o gesto cruza `DRAG_THRESHOLD_PX` (`this.press.dragging = true`), zera `this.lastTap = null` — arrastar cancela explicitamente a sequência de duplo clique.
  - `onPointerDown`: usa `performance.now()` (relógio monotônico de parede em ms) para comparar `now - this.lastTap.time <= DOUBLE_CLICK_MS`, em vez do relógio interno do loop de jogo (`this.time.now`).
  - Mantido o comportamento de disparar no **2º `pointerdown`** (resposta imediata, sem esperar timeout de `pointerup`) e a exclusão de `hit.source.kind === "foundation"` (não faz sentido auto-mover carta que já está na fundação).
- **Consequências:** Arrastar nunca dispara falso duplo clique nem desvia a carta para o slot automático, e o duplo clique respeita o tempo real percebido pelo usuário independentemente de quedas de FPS ou throttling de rAF.
