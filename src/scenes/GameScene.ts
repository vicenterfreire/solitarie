import Phaser from "phaser";
import { TABLEAU_COLUMNS, findHint, getSourceCards, isValidMove } from "../model/klondike";
import { Card, GameState, MoveSource, MoveTarget, SUITS, cardId } from "../model/types";
import { GameClock, formatDuration } from "../services/GameClock";
import { GameController } from "../services/GameController";
import { CardView } from "../view/CardView";
import { applyDisplayResolution, watchDisplayResolution } from "../view/displayResolution";
import {
  BoardLayout,
  FOUNDATION_SLOT_COUNT,
  Point,
  Rect,
  containsPoint,
  createBoardLayout,
  hitTestBoard,
} from "../view/layout";
import {
  FELT_BG_KEY,
  RECYCLE_SLOT_KEY,
  SLOT_KEY,
  ensureTextures,
  foundationSlotTextureKey,
} from "../view/textures";
import {
  HEADER_BUTTON_HEIGHT,
  HEADER_BUTTON_SIZES,
  createHeaderLayout,
} from "../view/headerLayout";
import { ThemeSelector } from "../view/ThemeSelector";
import {
  CARD_THEME_STORAGE_KEY,
  CardThemeId,
  DEFAULT_CARD_THEME,
  cardBackTextureKeyFor,
  parseStoredCardTheme,
} from "../view/themes";
import { applyCardThemeTextureFilters, loadCardThemeTextures } from "../view/themeTextures";
import { ButtonHandle, createButton } from "../view/ui";

const DRAG_THRESHOLD_PX = 8;
const DOUBLE_CLICK_MS = 350;
const DRAG_BASE_DEPTH = 3000;
const HEADER_DEPTH = 1500;

interface DragItem {
  view: CardView;
  offsetX: number;
  offsetY: number;
}

interface DragSession {
  source: MoveSource;
  items: DragItem[];
  startX: number;
  startY: number;
  dragging: boolean;
}

export class GameScene extends Phaser.Scene {
  private readonly controller = new GameController();
  private readonly clock = new GameClock();
  private readonly cardViews = new Map<string, CardView>();
  private readonly positions = new Map<string, Point>();
  private layout!: BoardLayout;

  private feltBg!: Phaser.GameObjects.Image;
  private stockSlotImage!: Phaser.GameObjects.Image;
  private wasteSlotImage!: Phaser.GameObjects.Image;
  private readonly foundationSlotImages: Phaser.GameObjects.Image[] = [];
  private readonly tableauSlotImages: Phaser.GameObjects.Image[] = [];
  private stockInfoText!: Phaser.GameObjects.Text;

  private titleText!: Phaser.GameObjects.Text;
  private movesText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private helpText!: Phaser.GameObjects.Text;
  private newGameButton!: ButtonHandle;
  private undoButton!: ButtonHandle;
  private hintButton!: ButtonHandle;
  private themeButton!: ButtonHandle;
  private themeSelector!: ThemeSelector;

  private highlightGraphics!: Phaser.GameObjects.Graphics;
  private hintGraphics!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private toastBg!: Phaser.GameObjects.Graphics;
  private toastContainer!: Phaser.GameObjects.Container;
  private winContainer!: Phaser.GameObjects.Container;
  private winBlocker!: Phaser.GameObjects.Graphics;
  private winPanelGroup!: Phaser.GameObjects.Container;
  private winMovesText!: Phaser.GameObjects.Text;
  private winTimeText!: Phaser.GameObjects.Text;

  private cardTheme: CardThemeId = DEFAULT_CARD_THEME;
  private press: DragSession | null = null;
  private stockPressed = false;
  private lastTap: { id: string; time: number } | null = null;
  private unsubscribe: (() => void) | null = null;

  constructor() {
    super("GameScene");
  }

  preload(): void {
    loadCardThemeTextures(this, import.meta.env.BASE_URL);
  }

  create(): void {
    this.layout = createBoardLayout(this.scale.gameSize.width, this.scale.gameSize.height);
    this.clock.startNewGame();
    this.cardTheme = this.loadStoredTheme();
    ensureTextures(this);
    applyCardThemeTextureFilters(this);

    this.feltBg = this.add.image(0, 0, FELT_BG_KEY).setOrigin(0, 0).setDepth(-10).setDisplaySize(this.layout.width, this.layout.height);

    this.createSlots();
    this.createHeader();
    this.createCardViews();

    this.highlightGraphics = this.add.graphics().setDepth(2000);
    this.hintGraphics = this.add.graphics().setDepth(1900);
    this.createToast();
    this.createWinOverlay();
    this.themeSelector = new ThemeSelector(this, {
      initialTheme: this.cardTheme,
      onSelect: (themeId) => this.setCardTheme(themeId),
    });
    this.themeSelector.layout(this.layout.width, this.layout.height);
    applyDisplayResolution(this);
    const unwatchDisplayResolution = watchDisplayResolution(() => this.handleResize());
    this.bindInput();

    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshTimerText() });
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.unsubscribe = this.controller.subscribe((state) => this.syncFromState(state));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      unwatchDisplayResolution();
      this.unsubscribe?.();
      this.unsubscribe = null;
    });
  }

  private createSlots(): void {
    const makeSlot = (key: string): Phaser.GameObjects.Image =>
      this.add.image(0, 0, key).setOrigin(0, 0).setDepth(0);

    this.stockSlotImage = makeSlot(SLOT_KEY);
    this.wasteSlotImage = makeSlot(SLOT_KEY);

    for (let i = 0; i < FOUNDATION_SLOT_COUNT; i += 1) {
      this.foundationSlotImages.push(makeSlot(SLOT_KEY));
    }

    for (let col = 0; col < TABLEAU_COLUMNS; col += 1) {
      this.tableauSlotImages.push(makeSlot(SLOT_KEY));
    }

    this.stockInfoText = this.add
      .text(0, 0, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "14px",
        color: "#d1fae5",
      })
      .setOrigin(0.5)
      .setDepth(HEADER_DEPTH);

    this.positionSlots();
  }

  private positionSlots(): void {
    const { cardWidth, cardHeight } = this.layout;
    const place = (image: Phaser.GameObjects.Image, rect: Rect) => {
      image.setPosition(rect.x, rect.y).setDisplaySize(cardWidth, cardHeight);
    };

    place(this.stockSlotImage, this.layout.stockRect);
    place(this.wasteSlotImage, this.layout.wasteRect);
    this.foundationSlotImages.forEach((image, i) => place(image, this.layout.foundationRect(i)));
    this.tableauSlotImages.forEach((image, col) => place(image, this.layout.tableauSlotRect(col)));

    this.stockInfoText
      .setFontSize(Math.round(Math.min(15, Math.max(10, cardWidth * 0.13))))
      .setPosition(this.layout.stockRect.x + cardWidth / 2, this.layout.stockRect.y + cardHeight + Math.max(12, cardHeight * 0.1));
  }

  private createHeader(): void {
    const baseStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
      color: "#ecfdf5",
    };

    this.titleText = this.add
      .text(0, 0, "Paciência Klondike", { ...baseStyle, fontSize: "26px", fontStyle: "bold" })
      .setDepth(HEADER_DEPTH);

    this.movesText = this.add
      .text(0, 0, "Jogadas: 0", { ...baseStyle, fontSize: "16px", color: "#a7f3d0" })
      .setDepth(HEADER_DEPTH);

    this.timerText = this.add
      .text(0, 0, "Tempo: 00:00", { ...baseStyle, fontSize: "16px", color: "#fde047", fontStyle: "bold" })
      .setDepth(HEADER_DEPTH);

    this.helpText = this.add
      .text(0, 0, "Arraste cartas  •  Duplo clique → fundação", { ...baseStyle, fontSize: "13px", color: "#d1fae5" })
      .setAlpha(0.85)
      .setDepth(HEADER_DEPTH);

    this.newGameButton = createButton(
      this,
      0,
      0,
      HEADER_BUTTON_SIZES.newGame,
      HEADER_BUTTON_HEIGHT,
      "Novo jogo",
      () => this.startNewGame(),
    );
    this.undoButton = createButton(
      this,
      0,
      0,
      HEADER_BUTTON_SIZES.undo,
      HEADER_BUTTON_HEIGHT,
      "Desfazer",
      () => this.controller.undo(),
    );
    this.hintButton = createButton(
      this,
      0,
      0,
      HEADER_BUTTON_SIZES.hint,
      HEADER_BUTTON_HEIGHT,
      "Dica",
      () => this.showHint(),
    );
    this.themeButton = createButton(
      this,
      0,
      0,
      HEADER_BUTTON_SIZES.theme,
      HEADER_BUTTON_HEIGHT,
      "Tema",
      () => this.openThemeSelector(),
    );

    for (const button of [this.themeButton, this.newGameButton, this.undoButton, this.hintButton]) {
      button.container.setDepth(HEADER_DEPTH);
    }

    this.positionHeader();
  }

  private positionHeader(): void {
    const w = this.layout.width;
    const isSmall = w < 680;
    const titleFontSize = w >= 980 ? 26 : isSmall ? 17 : 20;
    const statsFontSize = w >= 980 ? 16 : isSmall ? 12 : 14;

    this.titleText.setText(isSmall ? "Paciência" : "Paciência Klondike").setFontSize(titleFontSize);
    this.movesText.setFontSize(statsFontSize);
    this.timerText.setFontSize(statsFontSize);
    this.newGameButton.setLabel(isSmall ? "Novo" : "Novo jogo");

    const plan = createHeaderLayout(w, {
      titleWidth: this.titleText.width,
      movesWidth: this.movesText.width,
      timerWidth: this.timerText.width,
      helpWidth: this.helpText.width,
    });

    this.titleText.setFontSize(plan.titleFontSize).setPosition(plan.titleX, plan.titleY);
    this.movesText.setFontSize(plan.statsFontSize).setPosition(plan.movesX, plan.movesY);
    this.timerText.setFontSize(plan.statsFontSize).setPosition(plan.timerX, plan.timerY);
    this.helpText.setPosition(plan.helpX, plan.helpY).setVisible(plan.showHelp);

    this.themeButton.container.setPosition(plan.theme.x, plan.theme.y).setScale(plan.theme.scale);
    this.newGameButton.container.setPosition(plan.newGame.x, plan.newGame.y).setScale(plan.newGame.scale);
    this.undoButton.container.setPosition(plan.undo.x, plan.undo.y).setScale(plan.undo.scale);
    this.hintButton.container.setPosition(plan.hint.x, plan.hint.y).setScale(plan.hint.scale);
  }

  private createCardViews(): void {
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank += 1) {
        const card: Card = { suit, rank, faceUp: false };
        this.cardViews.set(cardId(card), new CardView(this, card));
      }
    }
  }

  private createToast(): void {
    this.toastBg = this.add.graphics();
    this.toastText = this.add
      .text(0, 0, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#fef9c3",
      })
      .setOrigin(0.5);

    this.toastContainer = this.add
      .container(this.layout.width / 2, this.layout.height - 20, [this.toastBg, this.toastText])
      .setDepth(8000)
      .setVisible(false);
  }

  private createWinOverlay(): void {
    this.winBlocker = this.add.graphics();
    this.winBlocker.fillStyle(0x000000, 0.58).fillRect(0, 0, this.layout.width, this.layout.height);
    this.winBlocker.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, this.layout.width, this.layout.height),
      Phaser.Geom.Rectangle.Contains,
    );

    const panel = this.add.graphics();
    panel.fillStyle(0x064e3b, 0.98);
    panel.fillRoundedRect(-240, -150, 480, 300, 18);
    panel.lineStyle(3, 0xfde047, 0.9);
    panel.strokeRoundedRect(-240, -150, 480, 300, 18);

    const title = this.add
      .text(0, -92, "Você venceu!", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "40px",
        fontStyle: "bold",
        color: "#fde047",
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(0, -44, "Todas as cartas estão nas fundações.", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "17px",
        color: "#d1fae5",
      })
      .setOrigin(0.5);

    this.winMovesText = this.add
      .text(0, -8, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "18px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.winTimeText = this.add
      .text(0, 22, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
        color: "#fde047",
      })
      .setOrigin(0.5);

    const playAgain = createButton(this, -80, 54, 160, 48, "Jogar novamente", () => this.startNewGame());

    this.winPanelGroup = this.add.container(0, 0, [
      panel,
      title,
      subtitle,
      this.winMovesText,
      this.winTimeText,
      playAgain.container,
    ]);

    this.winContainer = this.add
      .container(0, 0, [this.winBlocker, this.winPanelGroup])
      .setDepth(9000)
      .setVisible(false);

    this.positionWinOverlay();
  }

  private positionWinOverlay(): void {
    const { width, height } = this.layout;
    this.winBlocker.clear().fillStyle(0x000000, 0.58).fillRect(0, 0, width, height);
    const hitArea = this.winBlocker.input?.hitArea;
    if (hitArea instanceof Phaser.Geom.Rectangle) {
      hitArea.setTo(0, 0, width, height);
    }
    this.winPanelGroup.setPosition(width / 2, height / 2);
  }

  private handleResize(): void {
    this.layout = createBoardLayout(this.scale.gameSize.width, this.scale.gameSize.height);
    this.feltBg.setPosition(0, 0).setDisplaySize(this.layout.width, this.layout.height);
    this.hintGraphics.clear();
    this.positionSlots();
    this.positionHeader();
    this.toastContainer.setPosition(this.layout.width / 2, this.layout.height - 20);
    this.positionWinOverlay();
    this.themeSelector.layout(this.layout.width, this.layout.height);
    this.syncFromState(this.controller.state);
    applyDisplayResolution(this);
  }

  private startNewGame(): void {
    this.clock.startNewGame();
    this.controller.newGame();
  }

  private refreshTimerText(): void {
    const label = `Tempo: ${formatDuration(this.clock.elapsedSeconds)}`;
    if (this.timerText.text !== label) {
      this.timerText.setText(label);
      this.positionHeader();
    }
  }

  private bindInput(): void {
    this.input.on("pointerdown", this.onPointerDown, this);
    this.input.on("pointermove", this.onPointerMove, this);
    this.input.on("pointerup", this.onPointerUp, this);
    this.input.on("pointerupoutside", this.cancelDrag, this);
    this.input.on("gameout", this.cancelDrag, this);

    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (this.themeSelector?.isOpen) {
        if (key === "escape") this.themeSelector.close();
        return;
      }
      if (key === "z") {
        event.preventDefault();
        this.controller.undo();
      } else if (key === "n") {
        this.startNewGame();
      } else if (key === "h") {
        this.showHint();
      } else if (key === "t") {
        this.openThemeSelector();
      } else if (event.code === "Space") {
        event.preventDefault();
        this.controller.drawStock();
      }
    });
  }

  private syncFromState(state: GameState): void {
    this.press = null;
    this.stockPressed = false;
    this.highlightGraphics.clear();
    this.positions.clear();

    const { stockRect } = this.layout;

    state.stock.forEach((card, index) => {
      this.placeCard(card, { x: stockRect.x, y: stockRect.y }, 10 + index);
    });

    this.layout.wastePositions(state.waste).forEach((pos, index) => {
      this.placeCard(state.waste[index], pos, 100 + index);
    });

    state.foundationSlots.forEach((suit, slot) => {
      const rect = this.layout.foundationRect(slot);
      if (!suit) return;
      state.foundations[suit].forEach((card, index) => {
        this.placeCard(card, { x: rect.x, y: rect.y }, 200 + slot * 20 + index);
      });
    });

    state.tableau.forEach((column, colIndex) => {
      this.layout.tableauPositionsAt(colIndex, column).forEach((pos, index) => {
        this.placeCard(column[index], pos, 300 + colIndex * 30 + index);
      });
    });

    const stockTexture =
      state.stock.length > 0
        ? cardBackTextureKeyFor(this.cardTheme)
        : state.waste.length > 0
          ? RECYCLE_SLOT_KEY
          : SLOT_KEY;
    this.stockSlotImage.setTexture(stockTexture);
    state.foundationSlots.forEach((suit, slot) => {
      const image = this.foundationSlotImages[slot];
      if (!image) return;
      image
        .setTexture(suit ? foundationSlotTextureKey(suit) : SLOT_KEY)
        .setDisplaySize(this.layout.cardWidth, this.layout.cardHeight);
    });
    this.stockInfoText.setText(
      state.stock.length > 0 ? `${state.stock.length} cartas` : state.waste.length > 0 ? "Reciclar" : "",
    );

    const movesLabel = `Jogadas: ${state.moves}`;
    const movesChanged = this.movesText.text !== movesLabel;
    this.movesText.setText(movesLabel);
    this.undoButton.setEnabled(this.controller.canUndo);

    if (state.status === "won") {
      this.clock.stop();
    } else {
      this.clock.resume();
    }
    this.refreshTimerText();
    if (movesChanged) this.positionHeader();

    this.winContainer.setVisible(state.status === "won");
    if (state.status === "won") {
      this.winMovesText.setText(`Concluído em ${state.moves} jogadas`);
      this.winTimeText.setText(`Tempo: ${formatDuration(this.clock.elapsedSeconds)}`);
    }
  }

  private placeCard(card: Card, position: Point, depth: number): void {
    const id = cardId(card);
    this.positions.set(id, position);
    this.cardViews
      .get(id)
      ?.sync(card, position, depth, this.layout.cardWidth, this.layout.cardHeight, this.cardTheme);
  }

  private setCardTheme(themeId: CardThemeId): void {
    this.cardTheme = themeId;
    this.themeSelector.setSelected(themeId);
    this.persistTheme(themeId);
    this.syncFromState(this.controller.state);
  }

  private openThemeSelector(): void {
    this.cancelDrag();
    this.resetHeaderButtonInteractions();
    this.themeSelector.layout(this.layout.width, this.layout.height);
    this.themeSelector.open();
  }

  private resetHeaderButtonInteractions(): void {
    this.newGameButton.resetInteraction();
    this.undoButton.resetInteraction();
    this.hintButton.resetInteraction();
    this.themeButton.resetInteraction();
  }

  private loadStoredTheme(): CardThemeId {
    try {
      return parseStoredCardTheme(window.localStorage.getItem(CARD_THEME_STORAGE_KEY));
    } catch {
      return DEFAULT_CARD_THEME;
    }
  }

  private persistTheme(themeId: CardThemeId): void {
    try {
      window.localStorage.setItem(CARD_THEME_STORAGE_KEY, themeId);
    } catch {
      // Preferência visual é opcional: ignora storage bloqueado/indisponível.
    }
  }

  private onPointerDown(pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]): void {
    if (this.themeSelector?.isOpen) return;
    if (currentlyOver.length > 0) return;
    const state = this.controller.state;
    if (state.status !== "playing") return;

    const x = pointer.worldX;
    const y = pointer.worldY;

    const hit = hitTestBoard(
      this.layout,
      state.stock.length,
      state.waste,
      state.tableau,
      state.foundations,
      this.positions,
      x,
      y,
      cardId,
    );

    if ((hit && hit.type === "stock") || (!hit && containsPoint(this.layout.stockRect, x, y))) {
      this.stockPressed = true;
      return;
    }

    if (!hit || hit.type !== "source") return;

    const cards = getSourceCards(state, hit.source);
    if (!cards || cards.length === 0) return;

    const topId = cardId(cards[0]);
    const now = performance.now();
    if (
      hit.source.kind !== "foundation" &&
      this.lastTap &&
      this.lastTap.id === topId &&
      now - this.lastTap.time <= DOUBLE_CLICK_MS
    ) {
      this.lastTap = null;
      this.controller.autoMoveToFoundation(hit.source);
      return;
    }
    this.lastTap = { id: topId, time: now };

    const items: DragItem[] = [];
    for (const card of cards) {
      const id = cardId(card);
      const view = this.cardViews.get(id);
      const pos = this.positions.get(id);
      if (view && pos) items.push({ view, offsetX: pos.x - x, offsetY: pos.y - y });
    }

    this.press = { source: hit.source, items, startX: x, startY: y, dragging: false };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.press) return;
    const x = pointer.worldX;
    const y = pointer.worldY;

    if (!this.press.dragging) {
      const distance = Math.hypot(x - this.press.startX, y - this.press.startY);
      if (distance < DRAG_THRESHOLD_PX) return;
      this.press.dragging = true;
      this.lastTap = null;
      this.drawValidTargets(this.press.source);
    }

    this.press.items.forEach((item, index) => {
      item.view.setPosition(x + item.offsetX, y + item.offsetY).setDepth(DRAG_BASE_DEPTH + index);
    });
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (this.stockPressed) {
      this.stockPressed = false;
      if (containsPoint(this.layout.stockRect, pointer.worldX, pointer.worldY)) {
        this.controller.drawStock();
      }
      return;
    }

    if (!this.press) return;
    const session = this.press;
    this.press = null;
    this.highlightGraphics.clear();

    if (!session.dragging) return;

    const target = this.getValidTargets(session.source).find((candidate) =>
      containsPoint(this.dropRect(candidate), pointer.worldX, pointer.worldY),
    );

    if (!target || !this.controller.move({ source: session.source, target })) {
      this.syncFromState(this.controller.state);
    }
  }

  private cancelDrag(): void {
    if (!this.press && !this.stockPressed) return;
    this.press = null;
    this.stockPressed = false;
    this.highlightGraphics.clear();
    this.syncFromState(this.controller.state);
  }

  private getValidTargets(source: MoveSource): MoveTarget[] {
    const state = this.controller.state;
    const targets: MoveTarget[] = [];

    for (let column = 0; column < TABLEAU_COLUMNS; column += 1) {
      const target: MoveTarget = { kind: "tableau", column };
      if (isValidMove(state, source, target)) targets.push(target);
    }

    for (let slot = 0; slot < state.foundationSlots.length; slot += 1) {
      const target: MoveTarget = { kind: "foundation", slot };
      if (isValidMove(state, source, target)) targets.push(target);
    }

    return targets;
  }

  private dropRect(target: MoveTarget): Rect {
    const rect = this.targetRect(target);
    return { x: rect.x - 12, y: rect.y - 12, width: rect.width + 24, height: rect.height + 24 };
  }

  private targetRect(target: MoveTarget): Rect {
    const state = this.controller.state;
    const { cardWidth, cardHeight, tableauY } = this.layout;
    if (target.kind === "foundation") return this.layout.foundationRect(target.slot);

    const column = state.tableau[target.column];
    const topY = column.length > 0
      ? this.positions.get(cardId(column[0]))?.y ?? tableauY
      : this.layout.tableauSlotRect(target.column).y;
    const lastCard = column[column.length - 1];
    const bottomY = lastCard
      ? (this.positions.get(cardId(lastCard))?.y ?? topY) + cardHeight
      : topY + cardHeight;

    return { x: this.layout.columnX(target.column), y: topY, width: cardWidth, height: bottomY - topY };
  }

  private drawValidTargets(source: MoveSource): void {
    this.highlightGraphics.clear();
    for (const target of this.getValidTargets(source)) {
      const r = this.targetRect(target);
      this.highlightGraphics.fillStyle(0xfde047, 0.16);
      this.highlightGraphics.fillRoundedRect(r.x, r.y, r.width, r.height, 10);
      this.highlightGraphics.lineStyle(3, 0xfde047, 0.85);
      this.highlightGraphics.strokeRoundedRect(r.x, r.y, r.width, r.height, 10);
    }
  }

  private showHint(): void {
    this.hintGraphics.clear();
    const hint = findHint(this.controller.state);
    const { cardWidth, cardHeight } = this.layout;

    if (hint === "draw") {
      this.paintHintRect(this.layout.stockRect);
      this.showToast("Compre uma carta no estoque");
    } else if (hint) {
      const cards = getSourceCards(this.controller.state, hint.source);
      const first = cards?.[0];
      if (first) {
        const pos = this.positions.get(cardId(first));
        if (pos) this.paintHintRect({ x: pos.x, y: pos.y, width: cardWidth, height: cardHeight });
      }
      this.paintHintRect(this.targetRect(hint.target));
      this.showToast("Movimento sugerido destacado");
    } else {
      this.showToast("Sem movimentos óbvios — tente desfazer (Z)");
    }

    this.time.delayedCall(2400, () => this.hintGraphics.clear());
  }

  private paintHintRect(rect: Rect): void {
    this.hintGraphics.fillStyle(0xfde047, 0.18);
    this.hintGraphics.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 10);
    this.hintGraphics.lineStyle(4, 0xfde047, 1);
    this.hintGraphics.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 10);
  }

  private showToast(message: string): void {
    this.toastText.setText(message);
    const w = this.toastText.width + 36;
    const h = 34;
    this.toastBg.clear();
    this.toastBg.fillStyle(0x022c22, 0.92);
    this.toastBg.fillRoundedRect(-w / 2, -h / 2, w, h, 17);
    this.toastBg.lineStyle(1, 0xfde047, 0.6);
    this.toastBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 17);

    this.toastContainer.setVisible(true);
    this.tweens.killTweensOf(this.toastContainer);
    this.toastContainer.setAlpha(1);
    this.tweens.add({
      targets: this.toastContainer,
      alpha: 0,
      delay: 1900,
      duration: 400,
      onComplete: () => this.toastContainer.setVisible(false),
    });
  }
}
