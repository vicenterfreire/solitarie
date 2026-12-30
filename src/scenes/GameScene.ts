import Phaser from "phaser";
import { findHint, getSourceCards, isValidMove } from "../model/klondike";
import { Card, GameState, MoveSource, MoveTarget, SUITS, cardId } from "../model/types";
import { GameController } from "../services/GameController";
import { CardView } from "../view/CardView";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  CARD_HEIGHT,
  CARD_WIDTH,
  FOUNDATION_ORDER,
  Point,
  Rect,
  STOCK_RECT,
  TABLEAU_Y,
  WASTE_RECT,
  columnX,
  containsPoint,
  foundationRect,
  hitTestBoard,
  tableauPositionsAt,
  tableauSlotRect,
  wastePositions,
} from "../view/layout";
import {
  CARD_BACK_KEY,
  FELT_BG_KEY,
  RECYCLE_SLOT_KEY,
  SLOT_KEY,
  ensureTextures,
  foundationSlotTextureKey,
} from "../view/textures";
import { ButtonHandle, createButton } from "../view/ui";

const DRAG_THRESHOLD_PX = 8;
const DOUBLE_CLICK_MS = 350;
const DRAG_BASE_DEPTH = 3000;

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
  private readonly cardViews = new Map<string, CardView>();
  private readonly positions = new Map<string, Point>();

  private stockSlotImage!: Phaser.GameObjects.Image;
  private stockInfoText!: Phaser.GameObjects.Text;
  private movesText!: Phaser.GameObjects.Text;
  private undoButton!: ButtonHandle;
  private highlightGraphics!: Phaser.GameObjects.Graphics;
  private hintGraphics!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private toastBg!: Phaser.GameObjects.Graphics;
  private toastContainer!: Phaser.GameObjects.Container;
  private winContainer!: Phaser.GameObjects.Container;
  private winMovesText!: Phaser.GameObjects.Text;

  private press: DragSession | null = null;
  private stockPressed = false;
  private lastTap: { id: string; time: number } | null = null;
  private unsubscribe: (() => void) | null = null;

  constructor() {
    super("GameScene");
  }

  create(): void {
    ensureTextures(this);
    this.add.image(0, 0, FELT_BG_KEY).setOrigin(0, 0).setDepth(-10);

    this.createSlots();
    this.createHeader();
    this.createCardViews();

    this.highlightGraphics = this.add.graphics().setDepth(2000);
    this.hintGraphics = this.add.graphics().setDepth(1900);
    this.createToast();
    this.createWinOverlay();
    this.bindInput();

    this.unsubscribe = this.controller.subscribe((state) => this.syncFromState(state));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe?.();
      this.unsubscribe = null;
    });
  }

  private createSlots(): void {
    const placeSlot = (key: string, rect: Rect): Phaser.GameObjects.Image =>
      this.add.image(rect.x, rect.y, key).setOrigin(0, 0).setDisplaySize(CARD_WIDTH, CARD_HEIGHT).setDepth(0);

    this.stockSlotImage = placeSlot(SLOT_KEY, STOCK_RECT);
    placeSlot(SLOT_KEY, WASTE_RECT);

    for (const suit of FOUNDATION_ORDER) {
      placeSlot(foundationSlotTextureKey(suit), foundationRect(suit));
    }

    for (let col = 0; col < 7; col += 1) {
      placeSlot(SLOT_KEY, tableauSlotRect(col));
    }

    this.stockInfoText = this.add
      .text(STOCK_RECT.x + CARD_WIDTH / 2, STOCK_RECT.y + CARD_HEIGHT + 20, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "14px",
        color: "#d1fae5",
      })
      .setOrigin(0.5)
      .setDepth(1500);
  }

  private createHeader(): void {
    this.add
      .text(32, 24, "Paciência Klondike", {
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        fontSize: "26px",
        fontStyle: "bold",
        color: "#ecfdf5",
      })
      .setDepth(1500);

    this.movesText = this.add
      .text(322, 30, "Jogadas: 0", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "16px",
        color: "#a7f3d0",
      })
      .setDepth(1500);

    this.add
      .text(452, 32, "Arraste cartas  •  Duplo clique → fundação", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        color: "#d1fae5",
      })
      .setAlpha(0.85)
      .setDepth(1500);

    createButton(this, 716, 14, 122, 38, "Novo jogo", () => this.controller.newGame()).container.setDepth(1500);
    this.undoButton = createButton(this, 848, 14, 106, 38, "Desfazer", () => this.controller.undo());
    this.undoButton.container.setDepth(1500);
    createButton(this, 964, 14, 104, 38, "Dica", () => this.showHint()).container.setDepth(1500);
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
      .container(BOARD_WIDTH / 2, BOARD_HEIGHT - 16, [this.toastBg, this.toastText])
      .setDepth(8000)
      .setVisible(false);
  }

  private createWinOverlay(): void {
    const blocker = this.add
      .rectangle(0, 0, BOARD_WIDTH, BOARD_HEIGHT, 0x000000, 0.58)
      .setOrigin(0, 0)
      .setInteractive();

    const panel = this.add.graphics();
    panel.fillStyle(0x064e3b, 0.98);
    panel.fillRoundedRect(BOARD_WIDTH / 2 - 240, BOARD_HEIGHT / 2 - 150, 480, 300, 18);
    panel.lineStyle(3, 0xfde047, 0.9);
    panel.strokeRoundedRect(BOARD_WIDTH / 2 - 240, BOARD_HEIGHT / 2 - 150, 480, 300, 18);

    const title = this.add
      .text(BOARD_WIDTH / 2, BOARD_HEIGHT / 2 - 78, "Você venceu!", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "40px",
        fontStyle: "bold",
        color: "#fde047",
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(BOARD_WIDTH / 2, BOARD_HEIGHT / 2 - 24, "Todas as cartas estão nas fundações.", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "17px",
        color: "#d1fae5",
      })
      .setOrigin(0.5);

    this.winMovesText = this.add
      .text(BOARD_WIDTH / 2, BOARD_HEIGHT / 2 + 12, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "18px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    const playAgain = createButton(
      this,
      BOARD_WIDTH / 2 - 80,
      BOARD_HEIGHT / 2 + 52,
      160,
      48,
      "Jogar novamente",
      () => this.controller.newGame(),
    );

    this.winContainer = this.add
      .container(0, 0, [blocker, panel, title, subtitle, this.winMovesText, playAgain.container])
      .setDepth(9000)
      .setVisible(false);
  }

  private bindInput(): void {
    this.input.on("pointerdown", this.onPointerDown, this);
    this.input.on("pointermove", this.onPointerMove, this);
    this.input.on("pointerup", this.onPointerUp, this);
    this.input.on("pointerupoutside", this.cancelDrag, this);
    this.input.on("gameout", this.cancelDrag, this);

    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.ctrlKey && key === "z") || (!event.ctrlKey && key === "z")) {
        event.preventDefault();
        this.controller.undo();
      } else if (key === "n") {
        this.controller.newGame();
      } else if (key === "h") {
        this.showHint();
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

    state.stock.forEach((card, index) => {
      this.placeCard(card, { x: STOCK_RECT.x, y: STOCK_RECT.y }, 10 + index);
    });

    wastePositions(state.waste).forEach((pos, index) => {
      this.placeCard(state.waste[index], pos, 100 + index);
    });

    for (const suit of SUITS) {
      const rect = foundationRect(suit);
      state.foundations[suit].forEach((card, index) => {
        this.placeCard(card, { x: rect.x, y: rect.y }, 200 + index);
      });
    }

    state.tableau.forEach((column, colIndex) => {
      tableauPositionsAt(colIndex, column).forEach((pos, index) => {
        this.placeCard(column[index], pos, 300 + colIndex * 30 + index);
      });
    });

    const stockTexture =
      state.stock.length > 0 ? CARD_BACK_KEY : state.waste.length > 0 ? RECYCLE_SLOT_KEY : SLOT_KEY;
    this.stockSlotImage.setTexture(stockTexture);
    this.stockInfoText.setText(
      state.stock.length > 0 ? `${state.stock.length} cartas` : state.waste.length > 0 ? "Reciclar" : "",
    );

    this.movesText.setText(`Jogadas: ${state.moves}`);
    this.undoButton.setEnabled(this.controller.canUndo);

    this.winContainer.setVisible(state.status === "won");
    if (state.status === "won") {
      this.winMovesText.setText(`Concluído em ${state.moves} jogadas`);
    }
  }

  private placeCard(card: Card, position: Point, depth: number): void {
    const id = cardId(card);
    this.positions.set(id, position);
    this.cardViews.get(id)?.sync(card, position, depth);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]): void {
    if (currentlyOver.length > 0) return;
    const state = this.controller.state;
    if (state.status !== "playing") return;

    const x = pointer.worldX;
    const y = pointer.worldY;

    const hit = hitTestBoard(
      state.stock.length,
      state.waste,
      state.tableau,
      state.foundations,
      this.positions,
      x,
      y,
      cardId,
    );

    if ((hit && hit.type === "stock") || (!hit && containsPoint(STOCK_RECT, x, y))) {
      this.stockPressed = true;
      return;
    }

    if (!hit || hit.type !== "source") return;

    const cards = getSourceCards(state, hit.source);
    if (!cards || cards.length === 0) return;

    const topId = cardId(cards[0]);
    const now = this.time.now;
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
      this.drawValidTargets(this.press.source);
    }

    this.press.items.forEach((item, index) => {
      item.view.setPosition(x + item.offsetX, y + item.offsetY).setDepth(DRAG_BASE_DEPTH + index);
    });
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (this.stockPressed) {
      this.stockPressed = false;
      if (containsPoint(STOCK_RECT, pointer.worldX, pointer.worldY)) {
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
    if (!this.press) return;
    this.press = null;
    this.stockPressed = false;
    this.highlightGraphics.clear();
    this.syncFromState(this.controller.state);
  }

  private getValidTargets(source: MoveSource): MoveTarget[] {
    const state = this.controller.state;
    const targets: MoveTarget[] = [];

    for (let column = 0; column < 7; column += 1) {
      const target: MoveTarget = { kind: "tableau", column };
      if (isValidMove(state, source, target)) targets.push(target);
    }

    for (const suit of SUITS) {
      const target: MoveTarget = { kind: "foundation", suit };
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
    if (target.kind === "foundation") return foundationRect(target.suit);

    const column = state.tableau[target.column];
    const topY = column.length > 0
      ? this.positions.get(cardId(column[0]))?.y ?? TABLEAU_Y
      : tableauSlotRect(target.column).y;
    const lastCard = column[column.length - 1];
    const bottomY = lastCard
      ? (this.positions.get(cardId(lastCard))?.y ?? topY) + CARD_HEIGHT
      : topY + CARD_HEIGHT;

    return { x: columnX(target.column), y: topY, width: CARD_WIDTH, height: bottomY - topY };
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

    if (hint === "draw") {
      this.paintHintRect(STOCK_RECT);
      this.showToast("Compre uma carta no estoque");
    } else if (hint) {
      const cards = getSourceCards(this.controller.state, hint.source);
      const first = cards?.[0];
      if (first) {
        const pos = this.positions.get(cardId(first));
        if (pos) this.paintHintRect({ x: pos.x, y: pos.y, width: CARD_WIDTH, height: CARD_HEIGHT });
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
