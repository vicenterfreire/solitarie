import { describe, expect, it } from "vitest";
import { TABLEAU_COLUMNS } from "../src/model/klondike";
import { Card, Suit, cardId } from "../src/model/types";
import { createBoardLayout, hitTestBoard } from "../src/view/layout";

function c(suit: Suit, rank: number, faceUp = true): Card {
  return { suit, rank, faceUp };
}

function emptyFoundations(): Record<Suit, Card[]> {
  return { clubs: [], diamonds: [], hearts: [], spades: [] };
}

const VIEWPORTS: ReadonlyArray<readonly [number, number]> = [
  [1920, 1080],
  [1366, 768],
  [1100, 820],
  [820, 1180],
  [390, 844],
  [900, 420],
];

describe("createBoardLayout — responsividade", () => {
  it.each(VIEWPORTS)("mantém todas as colunas e fileiras dentro da tela %ix%i", (w, h) => {
    const layout = createBoardLayout(w, h);

    expect(layout.width).toBe(w);
    expect(layout.height).toBe(h);
    expect(layout.stockRect.x).toBeGreaterThanOrEqual(0);
    expect(layout.stockRect.y).toBeGreaterThan(0);

    for (let i = 0; i < TABLEAU_COLUMNS; i += 1) {
      const slot = layout.tableauSlotRect(i);
      expect(slot.x).toBeGreaterThanOrEqual(0);
      expect(slot.x + slot.width).toBeLessThanOrEqual(w);
      expect(slot.y + slot.height).toBeLessThan(layout.height);
    }

    for (let slot = 0; slot < 4; slot += 1) {
      const rect = layout.foundationRect(slot);
      expect(rect.x + rect.width).toBeLessThanOrEqual(w);
      expect(rect.x).toBeGreaterThanOrEqual(layout.wasteRect.x);
    }

    expect(layout.tableauY).toBeGreaterThan(layout.topRowY + layout.cardHeight);
    expect(layout.maxStackBottom).toBeLessThanOrEqual(h);
  });

  it("preserva a proporção original das cartas (sem distorcer a arte)", () => {
    for (const [w, h] of VIEWPORTS) {
      const layout = createBoardLayout(w, h);
      expect(layout.cardHeight / layout.cardWidth).toBeCloseTo(146 / 104, 5);
    }
  });

  it("preenche proporcionalmente mais espaço em telas maiores", () => {
    const small = createBoardLayout(1100, 820);
    const large = createBoardLayout(1920, 1080);
    expect(large.cardWidth).toBeGreaterThan(small.cardWidth);
  });

  it("leque do descarte não invade a primeira fundação", () => {
    const layout = createBoardLayout(390, 844);
    const waste = Array.from({ length: 8 }, (_, i) => c("hearts", i + 1));
    const positions = layout.wastePositions(waste);
    const rightmost = Math.max(...positions.map((p) => p.x)) + layout.cardWidth;
    expect(rightmost).toBeLessThan(layout.foundationRect(0).x);
  });
});

describe("tableauPositionsAt", () => {
  it("posiciona cartas viradas para cima com mais espaço que as viradas para baixo", () => {
    const layout = createBoardLayout(1100, 820);
    const column = [c("clubs", 10, false), c("hearts", 9, false), c("spades", 8, true), c("hearts", 7, true)];
    const pos = layout.tableauPositionsAt(0, column);
    expect(pos[0].y).toBe(layout.tableauY);
    expect(pos[1].y - pos[0].y).toBeLessThan(pos[3].y - pos[2].y);
  });

  it.each(VIEWPORTS)("comprime pilhas muito longas para não sair da tela %ix%i", (w, h) => {
    const layout = createBoardLayout(w, h);
    const huge = Array.from({ length: 25 }, (_, i) => c(i % 2 === 0 ? "hearts" : "clubs", 13, true));
    const pos = layout.tableauPositionsAt(0, huge);
    const last = pos[pos.length - 1];
    expect(last.x).toBe(layout.columnX(0));
    expect(last.y + layout.cardHeight).toBeLessThanOrEqual(layout.maxStackBottom);
    expect(last.y + layout.cardHeight).toBeLessThanOrEqual(h);
  });
});

describe("wastePositions", () => {
  it("exibe no máximo três cartas em leque no descarte", () => {
    const layout = createBoardLayout(1100, 820);
    const waste = [c("clubs", 1), c("clubs", 2), c("clubs", 3), c("clubs", 4), c("clubs", 5)];
    const pos = layout.wastePositions(waste);
    expect(pos).toHaveLength(5);
    expect(pos[2].x).toBe(pos[0].x);
    expect(pos[3].x).toBeGreaterThan(pos[2].x);
    expect(pos[4].x).toBeGreaterThan(pos[3].x);
  });
});

describe("hitTestBoard", () => {
  it("usa as posições do layout informado (clique no estoque funciona em qualquer viewport)", () => {
    for (const [w, h] of VIEWPORTS) {
      const layout = createBoardLayout(w, h);
      const hit = hitTestBoard(
        layout,
        5,
        [],
        Array.from({ length: 7 }, () => []),
        emptyFoundations(),
        new Map(),
        layout.stockRect.x + 10,
        layout.stockRect.y + 10,
        cardId,
      );
      expect(hit).toEqual({ type: "stock" });
    }
  });

  it("seleciona carta superior virada para cima do tableau e ignora virada para baixo", () => {
    const layout = createBoardLayout(1366, 768);
    const col = [c("spades", 9, false), c("hearts", 8)];
    const positions = new Map<string, { x: number; y: number }>();
    layout.tableauPositionsAt(0, col).forEach((p, i) => positions.set(cardId(col[i]), p));
    const tableau = [col, [], [], [], [], [], []];

    const topPos = positions.get(cardId(col[1]))!;
    const topHit = hitTestBoard(
      layout,
      0,
      [],
      tableau,
      emptyFoundations(),
      positions,
      topPos.x + 20,
      topPos.y + 20,
      cardId,
    );
    expect(topHit).toEqual({ type: "source", source: { kind: "tableau", column: 0, index: 1 }, card: col[1] });

    const firstPos = positions.get(cardId(col[0]))!;
    const faceDownHit = hitTestBoard(
      layout,
      0,
      [],
      tableau,
      emptyFoundations(),
      positions,
      firstPos.x + 20,
      firstPos.y + 4,
      cardId,
    );
    expect(faceDownHit).toBeNull();
  });
});
