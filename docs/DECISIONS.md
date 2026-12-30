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
- **Fora de escopo (YAGNI):** sons externos, múltiplos temas, multiplayer, ranking online, modo Draw-3/Vegas (podem entrar no backlog sem alterar a arquitetura).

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
