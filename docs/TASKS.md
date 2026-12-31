# Plano de Tasks (pequenas e verificáveis)

Cada task tem escopo pequeno e um critério objetivo de pronto ("Done"). Use este arquivo para orientar futuras sessões com agentes.

## Fase 1 — Fundação (concluída)
- [x] **T01. Estrutura do projeto e tooling**
  - Escopo: `package.json`, `tsconfig.json` (`strict`), `vite.config.ts`, `index.html`, `.gitignore`.
  - Pronto quando: `npm install` e `npx tsc --noEmit` funcionam.
- [x] **T02. Contexto agêntico e decisões**
  - Escopo: `AGENTS.md` e `docs/DECISIONS.md`.
  - Pronto quando: arquitetura, comandos e invariantes estão documentados.

## Fase 2 — Modelo puro (concluída)
- [x] **T03. Tipos e baralho**
  - Escopo: `src/model/types.ts` e `src/model/deck.ts` (52 cartas, Fisher–Yates).
  - Pronto quando: baralho gerado sem duplicatas.
- [x] **T04. Regras de Klondike**
  - Escopo: `createGame`, `drawStock` (compra/reciclagem), `isValidMove` e `applyMove` (waste, tableau, foundation, revelar carta, vitória).
  - Pronto quando: testes unitários cobrem casos válidos/inválidos e imutabilidade.
- [x] **T05. Controller com Undo**
  - Escopo: `src/services/GameController.ts` com assinantes e histórico de estados.
  - Pronto quando: `undo()` restaura estado e contagem de jogadas anteriores.

## Fase 3 — Renderização e Input (concluída)
- [x] **T06. Texturas procedurais**
  - Escopo: `src/view/textures.ts` (fundo, verso, slots, naipes vetoriais e pintas).
  - Pronto quando: texturas são geradas uma única vez sem assets externos.
- [x] **T07. Layout e hit-test puros**
  - Escopo: `src/view/layout.ts` (posições, compressão de pilhas, leque do descarte, `hitTestBoard`).
  - Pronto quando: testes de posicionamento e clique passam.
- [x] **T08. Cena Phaser e interação**
  - Escopo: `GameScene` + `CardView` + botões (`ui.ts`) + `main.ts`.
  - Pronto quando: comprar, arrastar pilha, duplo clique, undo, dica, novo jogo e vitória funcionam sem erros no console.
- [x] **T09. Testes E2E manuais assistidos no navegador**
  - Escopo: eventos reais de mouse no canvas via browser tool.
  - Pronto quando: comprar, undo, duplo clique em Ás, drag inválido e drag válido confirmados no navegador.

## Fase 4 — Publicação (concluída / em validação na pipeline)
- [x] **T10. Workflows CI/CD**
  - Escopo: `.github/workflows/deploy.yml` (build + testes + publicação de `dist/` na branch `gh-pages`) e `.github/workflows/ci.yml` (PRs).
  - Pronto quando: push na `main` publica em `https://vicenterfreire.github.io/solitarie/`.
- [x] **T11. Versionamento e repositório remoto**
  - Escopo: `git init`, commits pequenos e semânticos, repositório público via `gh repo create`.
  - Pronto quando: `main` sincronizada e Pages ativo.

## Fase 5 — Melhorias solicitadas pós-publicação (concluída)
- [x] **T17. Frame ocupando 100% da tela (width e height)**
  - Escopo: `Phaser.Scale.RESIZE` em `main.ts`, `createBoardLayout(w, h)` puro e responsivo em `layout.ts`, reposicionamento de cartas/slots/header/overlays no evento `RESIZE` e header adaptativo para telas pequenas.
  - Pronto quando: canvas cobre exatamente `innerWidth × innerHeight`, nenhuma coluna sai da tela em 1920×1080 / 1366×768 / 390×844, cliques em estoque e botões continuam funcionando após resize (validado no navegador) e testes unitários passam.
- [x] **T18. Registro de tempo de partida (cronômetro)**
  - Escopo: `src/services/GameClock.ts` + `formatDuration` com testes (`tests/GameClock.test.ts`), texto `Tempo: MM:SS` no header e tempo final na tela de vitória.
  - Pronto quando: tempo avança durante a partida, zera no Novo jogo, não retrocede no Desfazer e congela ao vencer.
- [x] **T19. Botão e seletor de temas das cartas a partir de `assets/`**
  - Escopo: PNGs processados em `public/themes/<id>/` (53 por tema) via `scripts/prepare-theme-assets.py` (`assets/` no `.gitignore`), módulo puro `src/view/themes.ts` (chaves, URLs com `BASE_URL`, créditos, parse de preferência), `src/view/themeTextures.ts` (preload + filtro `NEAREST`/`LINEAR`), `src/view/headerLayout.ts` puro (4 botões sem sobreposição), modal `src/view/ThemeSelector.ts` (botão **Tema**, tecla `T`, `Esc`), persistência em `localStorage` e créditos/licenças documentados (excluídos Theme5 por licença e Theme3 por naipes monocromáticos/sem verso).
  - Pronto quando: `npm test` e `npm run build` passam; no navegador (dev e build com `base = "/solitarie/"`) os 7 temas aplicam face/verso corretos nas 52 cartas sem 404, preservam partida/undo/cronômetro, bloqueiam atalhos com o modal aberto, persistem após reload e não sobrepõem o header nem saem da tela entre 280 px e 1920 px.

- [x] **T20. Inclusão dos Temas 3 e 5 + correção de botões bugados**
  - Escopo: adicionados `theme3` (coral escuro, faces `black/`, verso sintetizado pelo script por ausência no pacote) e `theme5` (Cute Cards de Dani Maccari, com atribuição; licença do pacote proíbe redistribuição/reempacotamento/resale — aviso documentado). Correção de hitArea de `Container` (`Rectangle(w/2,h/2,w,h)`), ação em `pointerup` com press válido, reset de interação, blocker do modal fechando só quando press/release ocorrem fora do painel, e reposicionamento do header quando `moves/timer` mudam.
  - Pronto quando: `npm test` e `npm run build` passam; seletor mostra 9 temas; Theme3/Theme5 carregam faces/verso corretos; botões/linhas respondem no local visual correto (1600x900) sem clique vazando para o tabuleiro.

## Fase 6 — Fundações livres e nitidez em telas de alta densidade (concluída)
- [x] **T21. Naipes livres nas 4 posições de fundação**
  - Escopo: `GameState.foundationSlots: (Suit | null)[]`, `MoveTarget` de fundação com `slot` (0..3), `foundationSlotIndexForSuit` para auto-move/dica/duplo clique, reserva persistente do slot (mesmo vazio) e textura `slot-${suit}` quando reservado / `card-slot` quando livre, `FOUNDATION_SLOT_COUNT` e `foundationRect(slotIndex)` em `layout.ts`, ajuste de `GameScene` e testes unitários. Inclui correção de input (ADR-013): duplo clique com `performance.now()` e `lastTap = null` ao iniciar arraste. Ver ADR-011 e ADR-013.
  - Pronto quando: `npm test` (81 testes) e `npm run build` passam; Ás de qualquer naipe entra em qualquer slot livre e trava aquele slot naquele naipe (1 slot por naipe); demais cartas do mesmo naipe só entram no slot dono; slot reservado vazio rejeita outro naipe; arraste após arraste inválido vai ao slot escolhido; duplo clique, dica (`H`), mover para o tableau e `Z` (desfazer) funcionam (validado em E2E no navegador).
- [x] **T22. Nitidez nativa HiDPI (DPR) e texturas em maior densidade**
  - Escopo: `src/view/displayResolution.ts` (buffer físico do canvas em `css * devicePixelRatio`, `displayScale` `[1,1]`, projeção em CSS px, `pushScissor` convertido para pixels físicos com guarda `setFramebuffer`, `resolution` inteira ≥ DPR nos `Text` e `watchDisplayResolution` via `matchMedia`) + testes `tests/displayResolution.test.ts`; integração em `GameScene.create`/`handleResize`/`SHUTDOWN`; Clássico procedural em 3× (`312×438`) e `felt-bg` em 1×; `scripts/prepare-theme-assets.py` e PNGs regerados (`theme2`/`theme5` 208×292 Lanczos + unsharp leve, `theme3` 312×438 + verso proporcional, `theme4-*` 38×54 nativo com `NEAREST`). Ver ADR-012.
  - Pronto quando: `npm test` (0 falhas) e `npm run build` passam; em DPR 1.25 (1600×900 CSS) o canvas tem backing store 2000×1125, `style` 1600×900, `displayScale` `[1,1]`, projeção 1600×900 e `gl.SCISSOR_BOX`/`VIEWPORT` físicos; cliques, arraste, botões e modal de temas continuam corretos; nitidez medida (variância do Laplaciano) sobe ~2,7–5× sem distorção. **Aviso mantido:** Theme5 (Dani Maccari, `dani-maccari.itch.io`) continua em `public/themes/theme5/` por pedido explícito do usuário, com atribuição — sua licença proíbe redistribuição/reempacotamento/revenda (inclusive NFTs).

## Backlog opcional (futuras iterações — não fazer sem demanda / YAGNI)
- [ ] **T12. Modo Draw-3 opcional** (configuração no `GameController`, sem alterar UI principal de forma complexa).
- [ ] **T13. Persistência de partida em `localStorage`** (salvar snapshot serializável de `GameState` + restaurar no boot).
- [ ] **T14. Recorde de tempo e contador de sequência de vitórias** (persistidos em `localStorage`; o cronômetro da partida atual já foi entregue em T18).
- [ ] **T15. Auto-complete no final** (botão "Finalizar automaticamente" quando todas as cartas estão viradas para cima e restam apenas movimentos óbvios para fundação).
- [ ] **T16. Teste E2E automatizado em CI com Playwright** (rodar headless Chromium contra `vite preview`).
