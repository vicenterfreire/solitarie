import { describe, expect, it } from "vitest";
import { Card, Suit, cardId } from "../src/model/types";
import {
  BOARD_HEIGHT,
  CARD_HEIGHT,
  STOCK_RECT,
  TABLEAU_Y,
  columnX,
  hitTestBoard,
  tableauPositionsAt,
  wastePositions,
} from "../src/view/layout";

function c(suit: Suit, rank: number, faceUp = true): Card {
  return { suit, rank, faceUp };
}

describe("tableauPositionsAt", () => {
  it("posiciona cartas viradas para cima com mais espaço que as viradas para baixo", () => {
    const column = [c("clubs", 10, false), c("hearts", 9, false), c("spades", 8, true), c("hearts", 7, true)];
    const pos = tableauPositionsAt(0, column);
    expect(pos[0].y).toBe(TABLEAU_Y);
    expect(pos[1].y - pos[0].y).toBeLessThan(pos[3].y - pos[2].y);
  });

  it("comprime pilhas muito longas para não sair da tela", () => {
    const huge = Array.from({ length: 22 }, (_, i) => c(i % 2 === 0 ? "hearts" : "clubs", 13, true));
    const pos = tableauPositionsAt(0, huge);
    const last = pos[pos.length - 1];
    expect(last.y + CARD_HEIGHT).toBeLessThanOrEqual(BOARD_HEIGHT);
  });
});

describe("wastePositions", () => {
  it("exibe no máximo três cartas em leque no descarte", () => {
    const waste = [c("clubs", 1), c("clubs", 2), c("clubs", 3), c("clubs", 4), c("clubs", 5)];
    const pos = wastePositions(waste);
    expect(pos).toHaveLength(5);
    expect(pos[2].x).toBe(pos[0].x);
    expect(pos[3].x).toBeGreaterThan(pos[2].x);
    expect(pos[4].x).toBeGreaterThan(pos[3].x);
  });
});

describe("hitTestBoard", () => {
  const positions = new Map<string, { x: number; y: number }>();

  it("clique no estoque retorna ação de compra", () => {
    const hit = hitTestBoard(5, [], [[], [], [], [], [], [], []], emptyFoundations(), positions, STOCK_RECT.x + 10, STOCK_RECT.y + 10, cardId);
    expect(hit).toEqual({ type: "stock" });
  });

  it("seleciona carta superior virada para cima do tableau", () => {
    const col = [c("spades", 9, false), c("hearts", 8)];
    positions.clear();
    tableauPositionsAt(0, col).forEach((p, i) => positions.set(cardId(col[i]), p));
    const topPos = positions.get(cardId(col[1]))!;

    const hit = hitTestBoard(0, [], [col, [], [], [], [], [], []], emptyFoundations(), positions, topPos.x + 20, topPos.y + 20, cardId);
    expect(hit).toEqual({ type: "source", source: { kind: "tableau", column: 0, index: 1 }, card: col[1] });
  });

  it("não permite arrastar carta virada para baixo", () => {
    const col = [c("spades", 9, false), c("hearts", 8)];
    positions.clear();
    tableauPositionsAt(0, col).forEach((p, i) => positions.set(cardId(col[i]), p));

    const hit = hitTestBoard(0, [], [col, [], [], [], [], [], []], emptyFoundations(), positions, columnX(0) + 20, TABLEAU_Y + 4, cardId);
    expect(hit).toBeNull();
  });
});

function emptyFoundations(): Record<Suit, Card[]> {
  return { clubs: [], diamonds: [], hearts: [], spades: [] };
}
