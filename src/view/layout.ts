import { TABLEAU_COLUMNS } from "../model/klondike";
import { Card, MoveSource, SUITS, Suit } from "../model/types";

export const BOARD_WIDTH = 1100;
export const BOARD_HEIGHT = 820;

export const CARD_WIDTH = 104;
export const CARD_HEIGHT = 146;
export const COLUMN_GAP = 24;
export const MARGIN_X = (BOARD_WIDTH - (TABLEAU_COLUMNS * CARD_WIDTH + (TABLEAU_COLUMNS - 1) * COLUMN_GAP)) / 2;

export const TOP_ROW_Y = 78;
export const TABLEAU_Y = 254;

const MAX_STACK_BOTTOM = BOARD_HEIGHT - 24;
const FACE_DOWN_OFFSET = 14;
const FACE_UP_OFFSET = 30;
const WASTE_FAN_OFFSET = 20;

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

/** Ordem visual clássica das fundações. */
export const FOUNDATION_ORDER: readonly Suit[] = ["spades", "hearts", "diamonds", "clubs"];

export function columnX(columnIndex: number): number {
  return MARGIN_X + columnIndex * (CARD_WIDTH + COLUMN_GAP);
}

export const STOCK_RECT: Rect = { x: columnX(0), y: TOP_ROW_Y, width: CARD_WIDTH, height: CARD_HEIGHT };
export const WASTE_RECT: Rect = { x: columnX(1), y: TOP_ROW_Y, width: CARD_WIDTH, height: CARD_HEIGHT };

export function foundationRect(suit: Suit): Rect {
  const index = FOUNDATION_ORDER.indexOf(suit);
  return { x: columnX(3 + index), y: TOP_ROW_Y, width: CARD_WIDTH, height: CARD_HEIGHT };
}

export function tableauSlotRect(columnIndex: number): Rect {
  return { x: columnX(columnIndex), y: TABLEAU_Y, width: CARD_WIDTH, height: CARD_HEIGHT };
}

export function containsPoint(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

/** Calcula posições das cartas de uma coluna comprimindo o espaçamento se necessário. */
export function tableauPositionsAt(columnIndex: number, column: readonly Card[]): Point[] {
  if (column.length === 0) return [];

  let rawOffset = 0;
  const steps: number[] = [0];
  for (let i = 1; i < column.length; i += 1) {
    rawOffset += column[i - 1].faceUp ? FACE_UP_OFFSET : FACE_DOWN_OFFSET;
    steps.push(rawOffset);
  }

  const available = MAX_STACK_BOTTOM - TABLEAU_Y - CARD_HEIGHT;
  const scale = rawOffset > available && rawOffset > 0 ? available / rawOffset : 1;

  return steps.map((step) => ({
    x: columnX(columnIndex),
    y: TABLEAU_Y + step * scale,
  }));
}

/** Exibe até as 3 últimas cartas do descarte em leque. */
export function wastePositions(waste: readonly Card[]): Point[] {
  const start = Math.max(0, waste.length - 3);
  return waste.map((_, index) => ({
    x: WASTE_RECT.x + Math.max(0, index - start) * WASTE_FAN_OFFSET,
    y: WASTE_RECT.y,
  }));
}

export type HitTarget = { type: "stock" } | { type: "source"; source: MoveSource; card: Card };

/** Hit-test determinístico a partir das posições renderizadas. */
export function hitTestBoard(
  stockCount: number,
  waste: readonly Card[],
  tableau: readonly (readonly Card[])[],
  foundations: Record<Suit, readonly Card[]>,
  positions: Map<string, Point>,
  x: number,
  y: number,
  idOf: (card: Card) => string,
): HitTarget | null {
  if (stockCount > 0 && containsPoint(STOCK_RECT, x, y)) {
    return { type: "stock" };
  }

  if (waste.length > 0) {
    const top = waste[waste.length - 1];
    const pos = positions.get(idOf(top));
    if (pos && containsPoint({ x: pos.x, y: pos.y, width: CARD_WIDTH, height: CARD_HEIGHT }, x, y)) {
      return { type: "source", source: { kind: "waste" }, card: top };
    }
  }

  for (const suit of SUITS) {
    const pile = foundations[suit];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    const pos = positions.get(idOf(top));
    if (pos && containsPoint({ x: pos.x, y: pos.y, width: CARD_WIDTH, height: CARD_HEIGHT }, x, y)) {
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
      const visibleBottom = next ? positions.get(idOf(next))?.y ?? pos.y + CARD_HEIGHT : pos.y + CARD_HEIGHT;
      const rect: Rect = { x: pos.x, y: pos.y, width: CARD_WIDTH, height: visibleBottom - pos.y };
      if (containsPoint(rect, x, y)) {
        return card.faceUp
          ? { type: "source", source: { kind: "tableau", column: columnIndex, index: i }, card }
          : null;
      }
    }
  }

  return null;
}
