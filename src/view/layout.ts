import { TABLEAU_COLUMNS } from "../model/klondike";
import { Card, MoveSource, SUITS, Suit } from "../model/types";

/** Tamanho lógico das texturas base (Canvas 2D em 2x); o layout escala sem distorcer. */
export const CARD_WIDTH = 104;
export const CARD_HEIGHT = 146;

/** Dimensões de referência usadas na textura do fundo (feltro cobre qualquer viewport). */
export const BOARD_WIDTH = 1100;
export const BOARD_HEIGHT = 820;

const CARD_ASPECT = CARD_HEIGHT / CARD_WIDTH;
const MAX_CARD_WIDTH = 140;
const MIN_SIDE_MARGIN = 12;
const COLUMN_GAP_RATIO = 0.2;
const TOP_ROW_Y = 68;
const ROW_GAP_RATIO = 0.24;
const STACK_BOTTOM_MARGIN = 20;
const FACE_DOWN_RATIO = 14 / 146;
const FACE_UP_RATIO = 30 / 146;
const WASTE_FAN_RATIO = 0.2;

/** Ordem visual clássica das fundações. */
export const FOUNDATION_ORDER: readonly Suit[] = ["spades", "hearts", "diamonds", "clubs"];

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BoardLayout {
  readonly width: number;
  readonly height: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly columnGap: number;
  readonly columnStep: number;
  readonly firstColumnX: number;
  readonly topRowY: number;
  readonly tableauY: number;
  readonly maxStackBottom: number;
  readonly stockRect: Rect;
  readonly wasteRect: Rect;
  columnX(columnIndex: number): number;
  foundationRect(suit: Suit): Rect;
  tableauSlotRect(columnIndex: number): Rect;
  tableauPositionsAt(columnIndex: number, column: readonly Card[]): Point[];
  wastePositions(waste: readonly Card[]): Point[];
}

/** Calcula posições e dimensões para preencher 100% do viewport sem cortar nem distorcer. */
export function createBoardLayout(viewportWidth: number, viewportHeight: number): BoardLayout {
  const width = Math.max(1, Math.round(viewportWidth));
  const height = Math.max(1, Math.round(viewportHeight));

  const widthDenominator = TABLEAU_COLUMNS + (TABLEAU_COLUMNS - 1) * COLUMN_GAP_RATIO;
  const cardWidthByWidth = (width - 2 * MIN_SIDE_MARGIN) / widthDenominator;
  // 1 carta na fileira superior + 1ª carta do tableau + 2 cartas de espaço p/ empilhar + respiro.
  const cardHeightByHeight = (height - STACK_BOTTOM_MARGIN - TOP_ROW_Y) / (4 + ROW_GAP_RATIO);
  const cardWidthByHeight = cardHeightByHeight / CARD_ASPECT;

  const cardWidth = Math.max(1, Math.min(cardWidthByWidth, cardWidthByHeight, MAX_CARD_WIDTH));
  const cardHeight = cardWidth * CARD_ASPECT;
  const columnGap = cardWidth * COLUMN_GAP_RATIO;
  const columnStep = cardWidth + columnGap;

  const spanWidth = TABLEAU_COLUMNS * cardWidth + (TABLEAU_COLUMNS - 1) * columnGap;
  const firstColumnX = Math.max(0, (width - spanWidth) / 2);
  const topRowY = TOP_ROW_Y;
  const tableauY = topRowY + cardHeight + cardHeight * ROW_GAP_RATIO;
  const maxStackBottom = Math.max(tableauY + cardHeight, height - STACK_BOTTOM_MARGIN);

  const columnX = (columnIndex: number): number => firstColumnX + columnIndex * columnStep;

  const stockRect: Rect = { x: columnX(0), y: topRowY, width: cardWidth, height: cardHeight };
  const wasteRect: Rect = { x: columnX(1), y: topRowY, width: cardWidth, height: cardHeight };

  const maxStackOffset = Math.max(cardHeight * 0.5, maxStackBottom - tableauY - cardHeight);
  const wasteFanOffset = Math.min(cardWidth * WASTE_FAN_RATIO, columnGap + cardWidth * 0.25);

  return {
    width,
    height,
    cardWidth,
    cardHeight,
    columnGap,
    columnStep,
    firstColumnX,
    topRowY,
    tableauY,
    maxStackBottom,
    stockRect,
    wasteRect,

    columnX,

    foundationRect(suit: Suit): Rect {
      const index = FOUNDATION_ORDER.indexOf(suit);
      return { x: columnX(3 + index), y: topRowY, width: cardWidth, height: cardHeight };
    },

    tableauSlotRect(columnIndex: number): Rect {
      return { x: columnX(columnIndex), y: tableauY, width: cardWidth, height: cardHeight };
    },

    tableauPositionsAt(columnIndex: number, column: readonly Card[]): Point[] {
      if (column.length === 0) return [];

      let rawOffset = 0;
      const steps: number[] = [0];
      for (let i = 1; i < column.length; i += 1) {
        rawOffset += column[i - 1].faceUp ? cardHeight * FACE_UP_RATIO : cardHeight * FACE_DOWN_RATIO;
        steps.push(rawOffset);
      }

      const scale = rawOffset > maxStackOffset && rawOffset > 0 ? maxStackOffset / rawOffset : 1;
      const x = columnX(columnIndex);
      return steps.map((step) => ({ x, y: tableauY + step * scale }));
    },

    wastePositions(waste: readonly Card[]): Point[] {
      const start = Math.max(0, waste.length - 3);
      return waste.map((_, index) => ({
        x: wasteRect.x + Math.max(0, index - start) * wasteFanOffset,
        y: wasteRect.y,
      }));
    },
  };
}

export function containsPoint(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

export type HitTarget = { type: "stock" } | { type: "source"; source: MoveSource; card: Card };

/** Hit-test determinístico a partir das posições renderizadas e do layout atual. */
export function hitTestBoard(
  layout: BoardLayout,
  stockCount: number,
  waste: readonly Card[],
  tableau: readonly (readonly Card[])[],
  foundations: Record<Suit, readonly Card[]>,
  positions: Map<string, Point>,
  x: number,
  y: number,
  idOf: (card: Card) => string,
): HitTarget | null {
  if (stockCount > 0 && containsPoint(layout.stockRect, x, y)) {
    return { type: "stock" };
  }

  const { cardWidth, cardHeight } = layout;

  if (waste.length > 0) {
    const top = waste[waste.length - 1];
    const pos = positions.get(idOf(top));
    if (pos && containsPoint({ x: pos.x, y: pos.y, width: cardWidth, height: cardHeight }, x, y)) {
      return { type: "source", source: { kind: "waste" }, card: top };
    }
  }

  for (const suit of SUITS) {
    const pile = foundations[suit];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const pos = positions.get(idOf(top));
    if (pos && containsPoint({ x: pos.x, y: pos.y, width: cardWidth, height: cardHeight }, x, y)) {
      return { type: "source", source: { kind: "foundation", suit }, card: top };
    }
  }

  for (let columnIndex = 0; columnIndex < tableau.length; columnIndex += 1) {
    const column = tableau[columnIndex];
    for (let i = column.length - 1; i >= 0; i -= 1) {
      const card = column[i];
      const pos = positions.get(idOf(card));
      if (!pos) continue;
      const next = column[i + 1];
      const visibleBottom = next ? positions.get(idOf(next))?.y ?? pos.y + cardHeight : pos.y + cardHeight;
      const rect: Rect = { x: pos.x, y: pos.y, width: cardWidth, height: visibleBottom - pos.y };
      if (containsPoint(rect, x, y)) {
        return card.faceUp
          ? { type: "source", source: { kind: "tableau", column: columnIndex, index: i }, card }
          : null;
      }
    }
  }

  return null;
}
