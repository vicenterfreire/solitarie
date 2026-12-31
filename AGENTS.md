# AGENTS.md — Contexto para agentes de código

## Visão do projeto
Jogo de Paciência (Klondike, compra de 1 carta) em **TypeScript strict + Vite + Phaser 3**.
Publicado estaticamente no **GitHub Pages** (`https://vicenterfreire.github.io/solitarie/`).

## Princípios obrigatórios
- **SOLID** (principalmente SRP e DIP): regras do jogo não conhecem Phaser; Phaser só desenha e captura input.
- **Clean Code**: nomes explícitos, funções pequenas e puras no model, sem comentários redundantes.
- **KISS**: implemente a solução mais simples que resolve a task atual.
- **YAGNI**: não implemente itens do backlog de `docs/TASKS.md` a menos que o usuário peça.
- **Commits pequenos e semânticos** (ex.: `feat: adiciona modo draw-3`, `test: cobre reciclagem do estoque`).

## Arquitetura e fronteiras
```
src/
  main.ts                     -> bootstrap do Phaser (Scale.RESIZE, canvas = 100% do viewport)
  model/                      -> DOMÍNIO PURO (proibido importar Phaser aqui!)
    types.ts                  -> Suit, Card, MoveSource, MoveTarget, GameState, cardId, cardColor
    deck.ts                   -> createDeck, shuffle
    klondike.ts               -> createGame, drawStock, isValidMove, applyMove, findHint, isWon, foundationSlotIndexForSuit...
  services/
    GameController.ts         -> estado corrente, pilha de undo, subscribe/notify (sem Phaser)
    GameClock.ts              -> cronômetro de partida puro (now injetável) + formatDuration
  view/                       -> adaptadores visuais
    layout.ts                 -> createBoardLayout(w, h), foundationRect(slotIndex), hitTestBoard, containsPoint (puro!)
    headerLayout.ts           -> createHeaderLayout(w, metrics): posições/escala dos 4 botões e textos do header (puro!)
    themes.ts                 -> registro puro de temas: IDs, chaves namespaced, URLs com baseUrl, parse de preferência (sem Phaser)
    displayResolution.ts      -> adaptador de resolução física (DPR) para WebGL: buffer do canvas, projeção/scissor e resolução de Text (só `import type Phaser`, testável em Node)
    textures.ts               -> texturas procedurais em Canvas 2D do tema Clássico (TEXTURE_SCALE = 3 → 312×438) + slots/feltro (não usa para skins PNG)
    themeTextures.ts          -> adaptador Phaser: preload dos PNGs de public/themes/ + filtro NEAREST/LINEAR
    ThemeSelector.ts          -> modal seletor de temas (setInteractive no blocker/painel/linhas)
    CardView.ts               -> Image do Phaser sincronizado a partir de Card + Point + tamanho + themeId
    ui.ts                     -> botões reutilizáveis com setInteractive
  scenes/
    GameScene.ts              -> orquestra controller + CardViews, layout responsivo, temas, timer, input geométrico
public/themes/<id>/           -> 53 PNGs versionados por tema (<suit>-<rank>.png para rank 1..13 + back.png)
scripts/prepare-theme-assets.py -> script manual (Python + Pillow) que gera public/themes/ a partir de assets/ local
tests/                        -> Vitest (roda em Node, sem browser)
docs/DECISIONS.md             -> ADRs (leia antes de mudar arquitetura, input ou deploy!)
docs/TASKS.md                 -> plano de tasks pequenas e backlog
```

## Invariantes importantes (não quebre!)
1. **`Card.faceUp`** indica visibilidade; arrays de pilha têm o **topo no último índice**.
2. `applyMove` / `drawStock` retornam **o mesmo objeto `state`** quando a ação é inválida, e um **novo objeto** quando muda. `GameController.commit` depende dessa identidade de referência para não empilhar undos inválidos.
3. **Fundações por slot livre (ADR-011):** `MoveTarget` de fundação é `{ kind: "foundation"; slot: number }` (0..3) e `state.foundationSlots` (`(Suit | null)[]`) guarda qual naipe ocupa cada slot. Slot `null` aceita qualquer Ás e trava no naipe da 1ª carta; cada naipe ocupa **no máximo 1 slot** (`existingSlot !== -1 && existingSlot !== target.slot` invalida). A reserva **persiste mesmo com a pilha vazia** (slot reservado vazio rejeita outro naipe e mostra `slot-${suit}`; slot livre mostra `card-slot`). A validação de sequência da fundação usa `state.foundations[movingCards[0].suit]`, nunca `target.suit` (que não existe mais em `MoveTarget`). `MoveSource` de fundação continua `{ kind: "foundation"; suit: Suit }` (`hitTestBoard` acha a carta do topo em `foundations[suit]` via `positions`). Auto-move (`moveToFoundation`), duplo clique e dica (`findHint`) usam `foundationSlotIndexForSuit(state, suit)` (slot dono do naipe, senão 1º `null`, senão `-1`). `isWon` continua exigindo 13 cartas por naipe em `foundations[suit]`.
4. Cartas (`CardView`) **não usam `setInteractive()`**. Cliques e arrastes são resolvidos por geometria (`hitTestBoard` e `containsPoint` em `layout.ts`) nos handlers globais da cena. Botões e overlays usam `setInteractive()` e são ignorados pelo handler global via parâmetro `currentlyOver`. Além disso, quando `themeSelector.isOpen` é `true`, `onPointerDown` e o handler de teclado bloqueiam ações do jogo (`Z`/`N`/`H`/`Espaço`).
5. **Chaves de textura e skins (ADR-009):** slots/feltro usam sempre as chaves procedurais `card-slot`, `card-slot-recycle`, `slot-${suit}`, `felt-bg`. Faces/versos passam **sempre** por `cardTextureKeyFor(themeId, card)` e `cardBackTextureKeyFor(themeId)` de `src/view/themes.ts` (puro, sem Phaser): `classic` resolve para `card-${suit}-${rank}` e `card-back`; temas em PNG usam chaves namespaced `theme-${themeId}-card-${suit}-${rank}` e `theme-${themeId}-back`. Não use `ensureTextures` para skins (ele tem early-return se `card-back` existe) nem hardcode strings de chave na cena.
   - Em `CardView.sync` (e qualquer `Image` reutilizada entre texturas de tamanhos nativos diferentes), chame **`setTexture(...)` ANTES de `setDisplaySize(cardWidth, cardHeight)`** — inverter essa ordem aplica a escala da textura antiga e encolhe/estica a carta.
   - Proporção do tabuleiro continua `104:146` (definida em `layout.ts`).
   - **Nunca modifique nem commite `assets/`** (`/assets/` está no `.gitignore`; contém pacotes originais locais). Os PNGs servidos ficam em `public/themes/<id>/` e são carregados com URLs montadas a partir de `import.meta.env.BASE_URL` (`themeAssetDescriptors`). Theme5 (Dani Maccari, `dani-maccari.itch.io`) está incluído por pedido explícito, mas sua licença proíbe redistribuição/reempacotamento/resale (inclusive NFTs) — manter atribuição e avisar isso ao alterar/publicar. Theme3 usa faces `black/` monocromáticas (coral) com verso sintetizado pelo script (pacote local sem verso). Créditos de Theme6 (`magory.itch.io`, endesga-32, Pixuf/erytau) devem ser mantidos.
6. Layout é **responsivo (`Scale.RESIZE`)**: posições e rects **nunca** são constantes globais; vêm de `this.layout` (`createBoardLayout(w, h)`), recriado em `handleResize` (evento `Phaser.Scale.Events.RESIZE`). Use sempre `this.layout.stockRect` (não existe `STOCK_RECT` global). O header usa `createHeaderLayout` (`src/view/headerLayout.ts`, puro) com as 4 faixas de botões e métricas reais de texto — não posicione botões do header com constantes soltas na cena.
   - **Resolução física / HiDPI (ADR-012):** `gameSize`/`baseSize`, câmeras, pointer e `this.layout` trabalham em **pixels CSS**; apenas o buffer físico do canvas (`canvas.width/height`), viewport/projeção WebGL, scissor e `resolution` dos `Text` são ajustados para DPR por `applyDisplayResolution(this)` (`src/view/displayResolution.ts`), chamado no fim de `create()` e de `handleResize()`, mais `watchDisplayResolution(() => this.handleResize())` para mudança de monitor/escala do Windows. Não chame `renderer.setSize`/`scale.setGameSize` por fora nem altere `Scale.RESIZE` para `FIT`/`ENVELOP`.
7. Cronômetro fica em `GameClock` (serviço puro), fora de `GameState` (para não quebrar undo determinístico): `newGame` zera, `won` congela, desfazer após vitória retoma. Janela de **duplo clique** usa `performance.now()` (relógio de parede), **não** `this.time.now` (que salta com rAF throttled/quedas de fps), e o início de um arraste (`distance >= DRAG_THRESHOLD_PX`) zera `this.lastTap` para não gerar falso duplo clique após arraste inválido.
8. `base` do Vite é `/${repo}/` **somente quando `GITHUB_REPOSITORY` existe** (GitHub Actions/Pages); na Vercel e no build/preview local ele deve ser `/`. Não volte a usar `NODE_ENV === "production"` para o `base` (quebra Vercel e preview local). Não hardcode caminhos absolutos de assets sem `import.meta.env.BASE_URL`.

## Comandos de verificação (rode antes de commitar)
```bash
npm test          # testes unitários do model e layout (Vitest)
npm run build     # roda tsc --noEmit (strict) + vite build
npm run dev       # servidor local em http://localhost:5173
```
- `npm test` deve passar com 0 falhas.
- `npm run build` deve passar sem erros de tipo.
- `npm audit` está limpo (0 vulnerabilidades) — evite introduzir dependências vulneráveis.

## Fluxo recomendado para desenvolvimento agêntico
1. Escolha **uma task pequena** de `docs/TASKS.md` (ou quebre o pedido do usuário em 2–5 tasks pequenas antes de codar).
2. Leia as ADRs relevantes em `docs/DECISIONS.md`.
3. Para mudança de regra: **escreva/ajuste o teste primeiro** em `tests/`, depois implemente em `src/model/`, por último conecte na cena.
4. Rode `npm test` e `npm run build`.
5. Se mexeu em input/render, valide no navegador (`npm run dev` + aba do browser; em `import.meta.env.DEV` o handle `window.__solitaireGame` está disponível para inspeção).
6. Atualize `docs/TASKS.md` marcando a task concluída e documente novas decisões relevantes em `docs/DECISIONS.md`.
7. Faça commit pequeno e descritivo.

## Como publicar
- Push na branch `main` dispara `.github/workflows/deploy.yml`: roda testes, gera `dist/` e publica apenas o conteúdo de `dist/` na branch `gh-pages` (commit órfão único via force push com `GITHUB_TOKEN`).
- O GitHub Pages está configurado como `build_type: legacy` com fonte na branch `gh-pages` (habilitado automaticamente ao criar essa branch). Não mude para artefato sem antes habilitar "GitHub Actions" em Settings → Pages.
- Pull requests disparam `.github/workflows/ci.yml` (testes + build, sem deploy).
