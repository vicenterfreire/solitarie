# Paciência Klondike ♠♥♣♦

Jogo clássico de **Paciência (Klondike — compra de 1 carta)** feito com **TypeScript + Vite + Phaser 3**, publicado no GitHub Pages.

**Jogar online:** https://vicenterfreire.github.io/solitarie/

Sem sprites externos: as cartas e o tabuleiro são desenhados proceduralmente via Canvas 2D em alta resolução (veja [decisões](docs/DECISIONS.md#adr-003--texturas-procedurais-em-canvas-em-vez-de-sprites-externos)).

---

## Como jogar

### Regras
- Objetivo: mover as 52 cartas para as **4 fundações** (canto superior direito), formando sequências do **Ás ao Rei** de cada naipe.
- **Tableau (7 colunas):** empilhe cartas em ordem decrescente alternando cores (ex.: 7 vermelho sobre 8 preto).
- **Coluna vazia:** aceita apenas um **Rei** (ou pilha iniciada por um Rei).
- **Estoque (canto superior esquerdo):** clique para comprar 1 carta para o descarte. Quando acabar, clique no espaço vazio do estoque para reciclar o descarte.
- Cartas viradas para baixo são **reveladas automaticamente** quando ficam expostas no topo da coluna.

### Recursos da interface
- **Tela cheia responsiva:** o tabuleiro ocupa **100% da largura e da altura** da janela (sem barras laterais), redistribuindo colunas e ajustando o tamanho das cartas automaticamente ao tamanho da tela ou ao redimensionar.
- **Cronômetro de partida:** exibe o tempo decorrido (`Tempo: MM:SS`) no topo e o tempo final na tela de vitória. Zera em **Novo jogo**, não é afetado por **Desfazer** e **pausa ao vencer**.

### Controles
| Ação | Mouse / Toque | Teclado |
|---|---|---|
| Comprar carta / reciclar estoque | Clique no estoque | `Espaço` |
| Mover carta ou pilha | Arrastar e soltar (destinos válidos acendem em amarelo) | — |
| Enviar carta direto para a fundação | Duplo clique na carta | — |
| Desfazer | Botão **Desfazer** | `Z` ou `Ctrl+Z` |
| Dica de movimento | Botão **Dica** | `H` |
| Novo jogo | Botão **Novo jogo** | `N` |

---

## Stack e por quê
- **Phaser 3**: engine madura e amplamente adotada para jogos web 2D, responsável por renderização WebGL/Canvas, ciclo de vida, input e escala responsiva (`Phaser.Scale.RESIZE`).
- **TypeScript (`strict`) + Vite**: tipagem forte para refatoração segura e build rápido gerando arquivos estáticos ideais para GitHub Pages.
- **Vitest**: testes unitários rápidos da lógica pura do jogo em Node, sem precisar abrir navegador.

## Arquitetura (SOLID, Clean Code, KISS)
A lógica do jogo é **100% pura** e não importa Phaser:
- `src/model/` — baralho, tipos e regras de Klondike (funções imutáveis simples).
- `src/services/GameController.ts` — estado atual, histórico de **Desfazer** e notificação de mudanças.
- `src/services/GameClock.ts` — cronômetro puro da partida e formatação de duração.
- `src/view/` — posicionamento responsivo (`layout.ts` puro e testado), texturas Canvas (`textures.ts`), `CardView` e botões (`ui.ts`).
- `src/scenes/GameScene.ts` — ponte entre input/Phaser e o `GameController`.

Leia também:
- **[AGENTS.md](AGENTS.md)** — contexto de código e invariantes para agentes de IA e contribuidores.
- **[docs/DECISIONS.md](docs/DECISIONS.md)** — registro de decisões de arquitetura (ADRs).
- **[docs/TASKS.md](docs/TASKS.md)** — divisão do projeto em tasks pequenas e backlog opcional.

---

## Desenvolvimento local

Requisito: **Node.js 22+**.

```bash
npm install       # instala dependências
npm run dev       # sobe ambiente local em http://localhost:5173
npm test          # executa testes unitários (Vitest)
npm run build     # valida tipos (tsc --noEmit) e gera dist/
npm run preview   # testa localmente o build de produção
```

## Publicação no GitHub Pages

O deploy é **automático** a cada push na branch `main` via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):
1. Instala dependências (`npm ci`), roda testes (`npm test`) e build (`npm run build`).
2. Publica **apenas o conteúdo de `dist/`** na branch `gh-pages` (um único commit limpo por deploy, via `git` puro com `GITHUB_TOKEN`) — a `main` nunca recebe código compilado.
3. O `base` do Vite usa `/<nome-do-repo>/` **apenas quando `GITHUB_REPOSITORY` está presente** (GitHub Actions), portanto forks publicam sem editar código e builds fora do GitHub continuam na raiz `/`.

### Publicar na Vercel (alternativa)

O repositório inclui `vercel.json` pronto (`framework: vite`, saída `dist`):
- **Pelo painel da Vercel:** *Add New → Project* → importe `vicenterfreire/solitarie` → clique em **Deploy** (não precisa mudar nenhuma configuração).
- **Pela CLI (na pasta do projeto):** `npx vercel --prod` (se optar por subir uma pasta `dist` pronta em vez de conectar o Git, rode `npm run build` local antes e envie o `dist/` recém-gerado — nunca suba um `dist/` antigo que tenha sido buildado no GitHub Actions).
4. Motivo dessa escolha (branch `gh-pages` em vez de artefato oficial): documentado em [ADR-006](docs/DECISIONS.md#adr-006--deploy-no-github-pages-publicando-dist-na-branch-gh-pages).

Para ativar em um fork em **Settings → Pages**: escolha *Deploy from a branch*, branch `gh-pages` / `/ (root)` (no GitHub.com público, criar a branch `gh-pages` já ativa isso automaticamente).
