import { describe, expect, it } from "vitest";
import {
  applyMove,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  createGame,
  drawStock,
  findHint,
  isValidMove,
  isWon,
  moveToFoundation,
} from "../src/model/klondike";
import { Card, GameState, Suit } from "../src/model/types";

function card(suit: Suit, rank: number, faceUp = true): Card {
  return { suit, rank, faceUp };
}

function emptyFoundations(): Record<Suit, Card[]> {
  return { clubs: [], diamonds: [], hearts: [], spades: [] };
}

function makeState(partial: Partial<GameState>): GameState {
  return {
    stock: [],
    waste: [],
    tableau: [[], [], [], [], [], [], []],
    foundations: emptyFoundations(),
    foundationSlots: [null, null, null, null],
    status: "playing",
    moves: 0,
    ...partial,
  };
}

describe("createGame", () => {
  it("distribui 52 cartas com regras iniciais do Klondike", () => {
    const game = createGame(() => 0.42);
    const totalCards =
      game.stock.length +
      game.waste.length +
      game.tableau.reduce((sum, col) => sum + col.length, 0);

    expect(totalCards).toBe(52);
    expect(game.stock).toHaveLength(24);
    expect(game.stock.every((c) => !c.faceUp)).toBe(true);
    expect(game.waste).toHaveLength(0);
    expect(game.status).toBe("playing");
    expect(game.moves).toBe(0);

    game.tableau.forEach((col, index) => {
      expect(col).toHaveLength(index + 1);
      expect(col[index].faceUp).toBe(true);
      for (let i = 0; i < index; i += 1) {
        expect(col[i].faceUp).toBe(false);
      }
    });
  });

  it("não gera cartas duplicadas", () => {
    const game = createGame();
    const ids = new Set<string>();
    const all = [
      ...game.stock,
      ...game.tableau.flat(),
      ...Object.values(game.foundations).flat(),
    ];
    for (const c of all) ids.add(`${c.suit}-${c.rank}`);
    expect(ids.size).toBe(52);
  });
});

describe("regras de fundação", () => {
  it("aceita apenas Ás em fundação vazia", () => {
    expect(canPlaceOnFoundation(card("hearts", 1), [])).toBe(true);
    expect(canPlaceOnFoundation(card("hearts", 2), [])).toBe(false);
  });

  it("exige sequência crescente do mesmo naipe", () => {
    const foundation = [card("spades", 1)];
    expect(canPlaceOnFoundation(card("spades", 2), foundation)).toBe(true);
    expect(canPlaceOnFoundation(card("hearts", 2), foundation)).toBe(false);
    expect(canPlaceOnFoundation(card("spades", 3), foundation)).toBe(false);
  });
});

describe("regras do tableau", () => {
  it("aceita apenas Rei em coluna vazia", () => {
    expect(canPlaceOnTableau(card("clubs", 13), [])).toBe(true);
    expect(canPlaceOnTableau(card("clubs", 12), [])).toBe(false);
  });

  it("exige cor alternada e valor imediatamente menor", () => {
    const column = [card("spades", 9)];
    expect(canPlaceOnTableau(card("hearts", 8), column)).toBe(true);
    expect(canPlaceOnTableau(card("diamonds", 8), column)).toBe(true);
    expect(canPlaceOnTableau(card("clubs", 8), column)).toBe(false);
    expect(canPlaceOnTableau(card("hearts", 7), column)).toBe(false);
    expect(canPlaceOnTableau(card("hearts", 10), column)).toBe(false);
  });

  it("não permite colocar sobre carta virada para baixo", () => {
    const column = [card("spades", 9, false)];
    expect(canPlaceOnTableau(card("hearts", 8), column)).toBe(false);
  });
});

describe("estoque e descarte", () => {
  it("compra carta do estoque virando-a para cima no descarte", () => {
    const state = makeState({ stock: [card("clubs", 2, false), card("hearts", 1, false)] });
    const next = drawStock(state);
    expect(next.stock).toHaveLength(1);
    expect(next.waste).toHaveLength(1);
    expect(next.waste[0]).toEqual(card("hearts", 1, true));
    expect(state.waste).toHaveLength(0);
  });

  it("recicla descarte mantendo a ordem de compra", () => {
    let state = makeState({
      stock: [card("clubs", 3, false), card("diamonds", 2, false), card("hearts", 1, false)],
    });
    state = drawStock(state);
    state = drawStock(state);
    state = drawStock(state);
    expect(state.stock).toHaveLength(0);
    expect(state.waste.map((c) => c.rank)).toEqual([1, 2, 3]);

    state = drawStock(state); // recicla
    expect(state.waste).toHaveLength(0);
    expect(state.stock.every((c) => !c.faceUp)).toBe(true);

    const afterRecycle = drawStock(state);
    expect(afterRecycle.waste[0].rank).toBe(1);
  });

  it("não faz nada quando estoque e descarte estão vazios", () => {
    const state = makeState({});
    expect(drawStock(state)).toBe(state);
  });
});

describe("movimentos", () => {
  it("move do descarte para o tableau sem mutar estado original", () => {
    const state = makeState({
      waste: [card("hearts", 7)],
      tableau: [[card("spades", 8)], [], [], [], [], [], []],
    });
    const next = applyMove(state, {
      source: { kind: "waste" },
      target: { kind: "tableau", column: 0 },
    });
    expect(next.waste).toHaveLength(0);
    expect(next.tableau[0].map((c) => c.rank)).toEqual([8, 7]);
    expect(state.waste).toHaveLength(1);
    expect(state.tableau[0]).toHaveLength(1);
  });

  it("move pilha de cartas viradas para cima e revela carta superior do tableau", () => {
    const state = makeState({
      tableau: [
        [card("clubs", 12, false), card("hearts", 9), card("clubs", 8)],
        [card("spades", 10)],
        [],
        [],
        [],
        [],
        [],
      ],
    });
    const next = applyMove(state, {
      source: { kind: "tableau", column: 0, index: 1 },
      target: { kind: "tableau", column: 1 },
    });
    expect(next.tableau[0]).toHaveLength(1);
    expect(next.tableau[0][0].faceUp).toBe(true);
    expect(next.tableau[1].map((c) => `${c.suit}-${c.rank}`)).toEqual([
      "spades-10",
      "hearts-9",
      "clubs-8",
    ]);
  });

  it("rejeita mover subpilha com carta virada para baixo", () => {
    const state = makeState({
      tableau: [[card("clubs", 12, false), card("hearts", 11)], [], [], [], [], [], []],
    });
    expect(isValidMove(state, { kind: "tableau", column: 0, index: 0 }, { kind: "tableau", column: 1 })).toBe(false);
  });

  it("não move para a mesma coluna de origem", () => {
    const state = makeState({
      tableau: [[card("hearts", 13), card("clubs", 12)], [card("hearts", 13)], [], [], [], [], []],
    });
    expect(isValidMove(state, { kind: "tableau", column: 0, index: 1 }, { kind: "tableau", column: 0 })).toBe(false);
    expect(isValidMove(state, { kind: "tableau", column: 0, index: 1 }, { kind: "tableau", column: 1 })).toBe(true);
  });

  it("permite mover apenas a carta do topo para fundação", () => {
    const state = makeState({
      tableau: [[card("hearts", 1), card("hearts", 2)], [], [], [], [], [], []],
      foundations: { ...emptyFoundations(), hearts: [card("hearts", 1)] },
      foundationSlots: ["hearts", null, null, null],
    });
    expect(isValidMove(state, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 0 })).toBe(false);
    expect(isValidMove(state, { kind: "tableau", column: 0, index: 1 }, { kind: "foundation", slot: 0 })).toBe(true);
  });

  it("autoMoveToFoundation move carta elegível para seu naipe", () => {
    const state = makeState({
      foundations: { ...emptyFoundations(), hearts: [card("hearts", 1)] },
      foundationSlots: [null, null, "hearts", null],
      waste: [card("hearts", 2)],
    });
    const next = moveToFoundation(state, { kind: "waste" });
    expect(next.foundations.hearts.map((c) => c.rank)).toEqual([1, 2]);
    expect(next.waste).toHaveLength(0);
  });

  it("permite devolver carta da fundação para o tableau", () => {
    const state = makeState({
      foundations: { ...emptyFoundations(), clubs: [card("clubs", 1)] },
      foundationSlots: [null, "clubs", null, null],
      tableau: [[card("hearts", 2)], [], [], [], [], [], []],
    });
    const next = applyMove(state, {
      source: { kind: "foundation", suit: "clubs" },
      target: { kind: "tableau", column: 0 },
    });
    expect(next.foundations.clubs).toHaveLength(0);
    expect(next.tableau[0].map((c) => c.rank)).toEqual([2, 1]);
  });

  it("detecta vitória quando todas as fundações chegam a 13", () => {
    const full = (suit: Suit) => Array.from({ length: 12 }, (_, i) => card(suit, i + 1));
    const state = makeState({
      waste: [card("spades", 13)],
      foundations: {
        clubs: [...full("clubs"), card("clubs", 13)],
        diamonds: [...full("diamonds"), card("diamonds", 13)],
        hearts: [...full("hearts"), card("hearts", 13)],
        spades: full("spades"),
      },
      foundationSlots: ["clubs", "diamonds", "hearts", "spades"],
    });
    const next = applyMove(state, {
      source: { kind: "waste" },
      target: { kind: "foundation", slot: 3 },
    });
    expect(isWon(next)).toBe(true);
    expect(next.status).toBe("won");
  });

  it("permite colocar Ás em qualquer slot livre e reserva esse slot para o naipe", () => {
    const state = makeState({
      waste: [card("spades", 1)],
      tableau: [[card("hearts", 1)], [], [], [], [], [], []],
    });
    const afterSpades = applyMove(state, {
      source: { kind: "waste" },
      target: { kind: "foundation", slot: 2 },
    });
    expect(afterSpades.foundations.spades.map((c) => c.rank)).toEqual([1]);
    expect(afterSpades.foundationSlots).toEqual([null, null, "spades", null]);

    // Slot 2 agora só aceita espadas; Ás de copas pode ir para outro slot livre (ex.: 3).
    expect(isValidMove(afterSpades, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 2 })).toBe(false);
    expect(isValidMove(afterSpades, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 3 })).toBe(true);

    const afterHearts = applyMove(afterSpades, {
      source: { kind: "tableau", column: 0, index: 0 },
      target: { kind: "foundation", slot: 3 },
    });
    expect(afterHearts.foundationSlots).toEqual([null, null, "spades", "hearts"]);
    // Estado anterior não foi mutado (imutabilidade p/ undo).
    expect(state.foundationSlots).toEqual([null, null, null, null]);
    expect(afterSpades.tableau[0]).toHaveLength(1);
  });

  it("impede que o mesmo naipe seja movido para dois slots diferentes", () => {
    const state = makeState({
      waste: [card("clubs", 1)],
      foundations: { ...emptyFoundations(), clubs: [card("clubs", 2)] },
      foundationSlots: ["clubs", null, null, null],
    });
    const clubsTwoInTableau = makeState({
      tableau: [[card("clubs", 3)], [], [], [], [], [], []],
      foundations: { ...emptyFoundations(), clubs: [card("clubs", 1), card("clubs", 2)] },
      foundationSlots: ["clubs", null, null, null],
    });
    expect(isValidMove(clubsTwoInTableau, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 1 })).toBe(false);
    expect(isValidMove(clubsTwoInTableau, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 0 })).toBe(true);
    expect(isValidMove(state, { kind: "waste" }, { kind: "foundation", slot: 99 })).toBe(false);
  });

  it("mantém a reserva do slot mesmo se a pilha voltar a ficar vazia no tableau", () => {
    const state = makeState({
      foundations: { ...emptyFoundations(), diamonds: [card("diamonds", 2)] },
      foundationSlots: [null, "diamonds", null, null],
      tableau: [[card("clubs", 3)], [], [], [], [], [], []],
    });
    const back = applyMove(state, {
      source: { kind: "foundation", suit: "diamonds" },
      target: { kind: "tableau", column: 0 },
    });
    expect(back.foundations.diamonds).toHaveLength(0);
    expect(back.foundationSlots).toEqual([null, "diamonds", null, null]);
    expect(state.foundations.diamonds).toHaveLength(1);

    const otherAce = makeState({
      ...back,
      tableau: [[card("hearts", 1)], [], [], [], [], [], []],
    });
    expect(isValidMove(otherAce, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 1 })).toBe(false);
    expect(isValidMove(otherAce, { kind: "tableau", column: 0, index: 0 }, { kind: "foundation", slot: 2 })).toBe(true);
  });
});

describe("findHint", () => {
  it("prioriza mover Ás para fundação", () => {
    const state = makeState({
      waste: [card("hearts", 1)],
      tableau: [[card("spades", 2)], [], [], [], [], [], []],
    });
    expect(findHint(state)).toEqual({
      source: { kind: "waste" },
      target: { kind: "foundation", slot: 0 },
    });
  });

  it("sugere o slot livre seguinte para Ás quando slots anteriores já têm outros naipes", () => {
    const state = makeState({
      waste: [card("clubs", 1)],
      foundationSlots: ["hearts", null, null, null],
    });
    expect(findHint(state)).toEqual({
      source: { kind: "waste" },
      target: { kind: "foundation", slot: 1 },
    });
  });

  it("sugere comprar do estoque quando não há outro movimento útil", () => {
    const state = makeState({
      stock: [card("clubs", 5, false)],
      tableau: [[card("hearts", 7)], [], [], [], [], [], []],
    });
    expect(findHint(state)).toBe("draw");
  });
});
