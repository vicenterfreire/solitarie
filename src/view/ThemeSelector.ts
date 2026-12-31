import Phaser from "phaser";
import {
  CARD_THEMES,
  CardThemeId,
  cardBackTextureKeyFor,
  cardTextureKeyFor,
  getCardThemeInfo,
} from "./themes";
import { ButtonHandle, createButton } from "./ui";

const PANEL_WIDTH = 440;
const PANEL_PADDING = 24;
const ROW_WIDTH = PANEL_WIDTH - PANEL_PADDING * 2;
const ROW_HEIGHT = 48;
const ROW_GAP = 8;
const OPTIONS_TOP = 64;
const CREDIT_TOP = OPTIONS_TOP + CARD_THEMES.length * (ROW_HEIGHT + ROW_GAP) + 2;
const PANEL_HEIGHT = CREDIT_TOP + 46;
const OVERLAY_DEPTH = 8500;

interface OptionRow {
  readonly id: CardThemeId;
  readonly container: Phaser.GameObjects.Container;
  readonly paint: (selected: boolean, hovered: boolean) => void;
  readonly check: Phaser.GameObjects.Text;
  readonly reset: () => void;
}

export interface ThemeSelectorOptions {
  readonly initialTheme: CardThemeId;
  readonly onSelect: (themeId: CardThemeId) => void;
}

/** Modal responsivo de escolha do tema das cartas (não altera estado do jogo). */
export class ThemeSelector {
  private readonly scene: Phaser.Scene;
  private readonly onSelect: (themeId: CardThemeId) => void;
  private selectedId: CardThemeId;
  private readonly root: Phaser.GameObjects.Container;
  private readonly blocker: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly creditText: Phaser.GameObjects.Text;
  private readonly rows: OptionRow[] = [];
  private readonly closeButton: ButtonHandle;
  private readonly panelScreenRect = new Phaser.Geom.Rectangle(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  private blockerPressedOutsidePanel = false;

  constructor(scene: Phaser.Scene, options: ThemeSelectorOptions) {
    this.scene = scene;
    this.onSelect = options.onSelect;
    this.selectedId = options.initialTheme;

    this.blocker = scene.add.graphics();
    this.blocker.fillStyle(0x000000, 0.6).fillRect(0, 0, 10, 10);
    this.blocker.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 10, 10),
      Phaser.Geom.Rectangle.Contains,
    );
    this.blocker.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.blockerPressedOutsidePanel = pointer.leftButtonDown() && !this.pointerInsidePanel(pointer);
    });
    this.blocker.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      const shouldClose =
        pointer.button === 0 && this.blockerPressedOutsidePanel && !this.pointerInsidePanel(pointer);
      this.blockerPressedOutsidePanel = false;
      if (shouldClose) this.close();
    });
    this.blocker.on("pointerout", () => {
      this.blockerPressedOutsidePanel = false;
    });

    const panelBg = scene.add.graphics();
    panelBg.fillStyle(0x064e3b, 0.98).fillRoundedRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT, 18);
    panelBg.lineStyle(2, 0x4ade80, 0.85).strokeRoundedRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT, 18);
    panelBg.setInteractive(
      new Phaser.Geom.Rectangle(PANEL_WIDTH / 2, PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT),
      Phaser.Geom.Rectangle.Contains,
    );

    const title = scene.add
      .text(PANEL_PADDING, 20, "Tema das cartas", {
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        fontSize: "22px",
        fontStyle: "bold",
        color: "#ecfdf5",
      })
      .setOrigin(0, 0);

    this.closeButton = createButton(
      scene,
      PANEL_WIDTH - PANEL_PADDING - 92,
      16,
      92,
      34,
      "Fechar",
      () => this.close(),
    );

    this.creditText = scene.add
      .text(PANEL_PADDING, CREDIT_TOP, "", {
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        fontSize: "12px",
        color: "#a7f3d0",
        wordWrap: { width: ROW_WIDTH },
      })
      .setOrigin(0, 0);

    const children: Phaser.GameObjects.GameObject[] = [
      panelBg,
      title,
      this.closeButton.container,
      this.creditText,
    ];

    CARD_THEMES.forEach((theme, index) => {
      const row = this.createOptionRow(theme.id, theme.label, OPTIONS_TOP + index * (ROW_HEIGHT + ROW_GAP));
      this.rows.push(row);
      children.push(row.container);
    });

    this.panel = scene.add.container(0, 0, children);
    this.root = scene.add
      .container(0, 0, [this.blocker, this.panel])
      .setDepth(OVERLAY_DEPTH)
      .setVisible(false);

    this.refreshSelectionStyles();
  }

  get isOpen(): boolean {
    return this.root.visible;
  }

  open(): void {
    this.refreshSelectionStyles();
    this.blockerPressedOutsidePanel = false;
    this.root.setVisible(true);
    this.scene.children.bringToTop(this.root);
  }

  close(): void {
    this.blockerPressedOutsidePanel = false;
    this.resetRowInteractions();
    this.closeButton.resetInteraction();
    this.root.setVisible(false);
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  setSelected(themeId: CardThemeId): void {
    this.selectedId = themeId;
    this.refreshSelectionStyles();
  }

  layout(viewportWidth: number, viewportHeight: number): void {
    this.blocker.clear().fillStyle(0x000000, 0.6).fillRect(0, 0, viewportWidth, viewportHeight);
    const hitArea = this.blocker.input?.hitArea;
    if (hitArea instanceof Phaser.Geom.Rectangle) {
      hitArea.setTo(0, 0, viewportWidth, viewportHeight);
    }

    const scale = Math.min(1, (viewportWidth - 24) / PANEL_WIDTH, (viewportHeight - 24) / PANEL_HEIGHT);
    const safeScale = Math.max(0.4, scale);
    const scaledW = PANEL_WIDTH * safeScale;
    const scaledH = PANEL_HEIGHT * safeScale;
    const panelX = (viewportWidth - scaledW) / 2;
    const panelY = (viewportHeight - scaledH) / 2;
    this.panel.setPosition(panelX, panelY).setScale(safeScale);
    this.panelScreenRect.setTo(panelX, panelY, scaledW, scaledH);
  }

  private createOptionRow(id: CardThemeId, label: string, top: number): OptionRow {
    const bg = this.scene.add.graphics();
    const face = this.scene.add
      .image(12, 5, cardTextureKeyFor(id, { suit: "hearts", rank: 1 }))
      .setOrigin(0, 0)
      .setDisplaySize(27, 38);
    const back = this.scene.add
      .image(43, 5, cardBackTextureKeyFor(id))
      .setOrigin(0, 0)
      .setDisplaySize(27, 38);

    const text = this.scene.add
      .text(82, ROW_HEIGHT / 2, label, {
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#ffffff",
      })
      .setOrigin(0, 0.5);

    const check = this.scene.add
      .text(ROW_WIDTH - 20, ROW_HEIGHT / 2, "✓", {
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
        color: "#fde047",
      })
      .setOrigin(0.5);

    let hovered = false;
    let pressed = false;
    const paint = (selected: boolean, hover: boolean) => {
      bg.clear();
      const fill = selected ? 0x166534 : hover ? 0x115e46 : 0x0b3f30;
      bg.fillStyle(fill, 1);
      bg.fillRoundedRect(0, 0, ROW_WIDTH, ROW_HEIGHT, 10);
      bg.lineStyle(selected ? 2 : 1, selected ? 0x86efac : 0x2f6f5e, 1);
      bg.strokeRoundedRect(0, 0, ROW_WIDTH, ROW_HEIGHT, 10);
      check.setVisible(selected);
    };

    const container = this.scene.add.container(PANEL_PADDING, top, [bg, face, back, text, check]);
    container.setSize(ROW_WIDTH, ROW_HEIGHT);
    container.setInteractive(
      new Phaser.Geom.Rectangle(ROW_WIDTH / 2, ROW_HEIGHT / 2, ROW_WIDTH, ROW_HEIGHT),
      Phaser.Geom.Rectangle.Contains,
    );
    container.input!.cursor = "pointer";
    const reset = () => {
      hovered = false;
      pressed = false;
      paint(this.selectedId === id, false);
    };
    container.on("pointerover", () => {
      hovered = true;
      paint(this.selectedId === id, hovered || pressed);
    });
    container.on("pointerout", () => {
      reset();
    });
    container.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown()) return;
      pressed = true;
      paint(this.selectedId === id, true);
    });
    container.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      const shouldSelect = pointer.button === 0 && pressed;
      pressed = false;
      paint(this.selectedId === id, hovered);
      if (shouldSelect) this.choose(id);
    });

    return { id, container, paint, check, reset };
  }

  private choose(id: CardThemeId): void {
    this.selectedId = id;
    this.refreshSelectionStyles();
    this.close();
    this.onSelect(id);
  }

  private refreshSelectionStyles(): void {
    for (const row of this.rows) {
      row.reset();
      row.paint(row.id === this.selectedId, false);
    }
    this.creditText.setText(getCardThemeInfo(this.selectedId).credit ?? "");
  }

  private resetRowInteractions(): void {
    for (const row of this.rows) {
      row.reset();
    }
  }

  private pointerInsidePanel(pointer: Phaser.Input.Pointer): boolean {
    return this.panelScreenRect.contains(pointer.worldX, pointer.worldY);
  }
}
