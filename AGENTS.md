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
    klondike.ts               -> createGame, drawStock, isValidMove, applyMove, findHint, isWon...
  services/
    GameController.ts         -> estado corrente, pilha de undo, subscribe/notify (sem Phaser)
    GameClock.ts              -> cronômetro de partida puro (now injetável) + formatDuration
  view/                       -> adaptadores visuais
    layout.ts                 -> createBoardLayout(w, h), hitTestBoard, containsPoint (puro!)
    textures.ts               -> texturas procedurais em Canvas 2D (chaves estáveis, sem PNGs externos)
    CardView.ts               -> Image do Phaser sincronizado a partir de Card + Point + tamanho
    ui.ts                     -> botões reutilizáveis com setInteractive
  scenes/
    GameScene.ts              -> orquestra controller + CardViews, layout responsivo, timer, input geométrico
tests/                        -> Vitest (roda em Node, sem browser)
docs/DECISIONS.md             -> ADRs (leia antes de mudar arquitetura, input ou deploy!)
docs/TASKS.md                 -> plano de tasks pequenas e backlog
```

## Invariantes importantes (não quebre!)
1. **`Card.faceUp`** indica visibilidade; arrays de pilha têm o **topo no último índice**.
2. `applyMove` / `drawStock` retornam **o mesmo objeto `state`** quando a ação é inválida, e um **novo objeto** quando muda. `GameController.commit` depende dessa identidade de referência para não empilhar undos inválidos.
3. Na validação de fundação, verifique **o naipe da carta (`movingCards[0].suit`)** contra `target.suit`, não `source.suit` (que só existe em `MoveSource` do tipo `foundation`).
4. Cartas (`CardView`) **não usam `setInteractive()`**. Cliques e arrastes são resolvidos por geometria (`hitTestBoard` e `containsPoint` em `layout.ts`) nos handlers globais da cena. Botões e overlays usam `setInteractive()` e são ignorados pelo handler global via parâmetro `currentlyOver`.
5. Texturas usam chaves `card-${suit}-${rank}`, `card-back`, `card-slot`, `card-slot-recycle`, `slot-${suit}`, `felt-bg`. Se trocar por PNGs no futuro, mantenha essas chaves. Elas têm proporção base `104:146` — ao redimensionar, sempre chame `setDisplaySize(cardWidth, cardHeight)` com essa proporção.
6. Layout é **responsivo (`Scale.RESIZE`)**: posições e rects **nunca** são constantes globais; vêm de `this.layout` (`createBoardLayout(w, h)`), recriado em `handleResize` (evento `Phaser.Scale.Events.RESIZE`). Use sempre `this.layout.stockRect` (não existe `STOCK_RECT` global).
7. Cronômetro fica em `GameClock` (serviço puro), fora de `GameState` (para não quebrar undo determinístico): `newGame` zera, `won` congela, desfazer após vitória retoma.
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
