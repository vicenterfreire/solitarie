# Paciência Klondike ♠♥♣♦

Jogo clássico de **Paciência (Klondike — compra de 1 carta)** feito com **TypeScript + Vite + Phaser 3**, publicado no GitHub Pages.

**Jogar online:** https://vicenterfreire.github.io/solitarie/

O tema padrão (**Clássico**) desenha as cartas proceduralmente via Canvas 2D em alta resolução, e há **6 temas extras em sprites** (extraídos de pacotes de cartas) selecionáveis no botão **Tema** — veja [ADR-009](docs/DECISIONS.md#adr-009--temas-de-cartas-com-skins-em-png-e-tema-clássico-procedural) e os [créditos](#créditos-dos-temas-de-cartas).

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
- **Temas de cartas:** botão **Tema** (ou tecla `T`) abre um seletor com preview e crédito de cada opção: **Clássico** (procedural), **Tema 1** (pixel minimalista), **Tema 2** (contorno clássico), **Tema 3** (coral escuro), **Tema 4 Claro**, **Tema 4 Escuro**, **Tema 5** (Cute Cards), **Tema 6 (verso azul)** e **Tema 6 (verso vermelho)**. Trocar de tema mantém a partida, o histórico de Desfazer e o cronômetro intactos, e a escolha fica salva no navegador (`localStorage`).

### Controles
| Ação | Mouse / Toque | Teclado |
|---|---|---|
| Comprar carta / reciclar estoque | Clique no estoque | `Espaço` |
| Mover carta ou pilha | Arrastar e soltar (destinos válidos acendem em amarelo) | — |
| Enviar carta direto para a fundação | Duplo clique na carta | — |
| Desfazer | Botão **Desfazer** | `Z` ou `Ctrl+Z` |
| Dica de movimento | Botão **Dica** | `H` |
| Novo jogo | Botão **Novo jogo** | `N` |
| Trocar tema das cartas | Botão **Tema** e clique na opção | `T` (e `Esc` para fechar o seletor) |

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
- `src/view/` — posicionamento responsivo (`layout.ts` e `headerLayout.ts`, puros e testados), texturas Canvas do tema Clássico (`textures.ts`), registro puro de temas (`themes.ts`), carregamento/filtros de skins (`themeTextures.ts`), modal seletor (`ThemeSelector.ts`), `CardView` e botões (`ui.ts`).
- `src/scenes/GameScene.ts` — ponte entre input/Phaser e o `GameController`.

Leia também:
- **[AGENTS.md](AGENTS.md)** — contexto de código e invariantes para agentes de IA e contribuidores.
- **[docs/DECISIONS.md](docs/DECISIONS.md)** — registro de decisões de arquitetura (ADRs).
- **[docs/TASKS.md](docs/TASKS.md)** — divisão do projeto em tasks pequenas e backlog opcional.

---

## Créditos dos temas de cartas

Os sprites dos temas em PNG ficam versionados em `public/themes/<id>/` (52 faces `<suit>-<rank>.png` + `back.png` por tema) e são copiados automaticamente para `dist/` no build. A pasta bruta `assets/` não é versionada (está no `.gitignore`).

- **Clássico:** desenho procedural em Canvas 2D feito no próprio projeto (`src/view/textures.ts`) — sem assets externos.
- **Tema 6 (verso azul e verso vermelho):** arte de **magory** — [magory.itch.io](https://magory.itch.io) (Tomasz Kucza); paleta **[endesga-32](https://lospec.com/palette-list/endesga-32)**; fonte **Pixuf** de **erytau** (conforme `readme.txt` original do pacote).
- **Tema 1, Tema 2, Tema 4 (Claro e Escuro):** extraídos de pacotes de imagens fornecidos localmente na pasta `assets/` (`Theme1.png`, `Theme2/`, `Theme4/`). Esses pacotes **não incluem arquivo de licença nem nome de autor** nos arquivos originais — se você for redistribuir este repositório comercialmente, confirme os termos dos autores originais desses três pacotes.
- **Pacotes não incluídos:**
  - *Theme5* foi excluído porque sua licença (`assets/Theme5/README.txt`) proíbe redistribuir os arquivos.
  - *Theme3* foi excluído por usar a mesma cor coral nos 4 naipes (preto/vermelho indistinguíveis) e não ter verso próprio.

### Regenerar os PNGs a partir de `assets/` (opcional)

Os PNGs já estão prontos e versionados em `public/themes/` — **não é preciso rodar script nenhum para buildar ou jogar**. Caso tenha os pacotes originais em `assets/` e queira regenerá-los:

```bash
# Requer Python 3 + Pillow (pip install Pillow)
python scripts/prepare-theme-assets.py
```

O script apenas lê `assets/` (nunca modifica nada lá) e grava `public/themes/` com nomes padronizados.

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
