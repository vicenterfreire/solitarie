import { createDeck, shuffle } from "./deck";
import {
  Card,
  GameState,
  Move,
  MoveSource,
  MoveTarget,
  SUITS,
  Suit,
  cardColor,
} from "./types";

export const TABLEAU_COLUMNS = 7;
export const FOUNDATION_TARGET_SIZE = 13;

export function createGame(random: () => number = Math.random): GameState {
  const deck = shuffle(createDeck(), random);
  const tableau: Card[][] = [];

  for (let column = 0; column < TABLEAU_COLUMNS; column += 1) {
    const pile: Card[] = [];
    for (let row = 0; row <= column; row += 1) {
      const card = deck.pop();
      if (card) pile.push({ ...card, faceUp: row === column });
    }
    tableau.push(pile);
  }

  return {
    stock: deck,
    waste: [],
    tableau,
    foundations: { clubs: [], diamonds: [], hearts: [], spades: [] },
    foundationSlots: [null, null, null, null],
    status: "playing",
    moves: 0,
  };
}

export function foundationSlotIndexForSuit(state: GameState, suit: Suit): number {
  const existing = state.foundationSlots.findIndex((s) => s === suit);
  if (existing !== -1) return existing;
  return state.foundationSlots.findIndex((s) => s === null);
}

export function canPlaceOnFoundation(card: Card, foundation: readonly Card[]): boolean {
  if (foundation.length === 0) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(card: Card, column: readonly Card[]): boolean {
  if (column.length === 0) return card.rank === 13;
  const top = column[column.length - 1];
  return top.faceUp && cardColor(top) !== cardColor(card) && card.rank === top.rank - 1;
}

export function getSourceCards(state: GameState, source: MoveSource): Card[] | null {
  if (source.kind === "waste") {
    const top = state.waste[state.waste.length - 1];
    return top ? [top] : null;
  }

  if (source.kind === "foundation") {
    const pile = state.foundations[source.suit];
    const top = pile[pile.length - 1];
    return top ? [top] : null;
  }

  const column = state.tableau[source.column];
  if (!column || source.index < 0 || source.index >= column.length) return null;
  const cards = column.slice(source.index);
  return cards.every((card) => card.faceUp) ? cards : null;
}

export function isValidMove(state: GameState, source: MoveSource, target: MoveTarget): boolean {
  if (state.status !== "playing") return false;
  if (source.kind === "tableau" && target.kind === "tableau" && source.column === target.column) {
    return false;
  }

  const movingCards = getSourceCards(state, source);
  if (!movingCards || movingCards.length === 0) return false;

  if (target.kind === "foundation") {
    if (movingCards.length !== 1 || source.kind === "foundation") return false;
    const slotCount = state.foundationSlots.length;
    if (!Number.isInteger(target.slot) || target.slot < 0 || target.slot >= slotCount) {
      return false;
    }
    const card = movingCards[0];
    const slotSuit = state.foundationSlots[target.slot];
    if (slotSuit !== null && slotSuit !== card.suit) return false;
    const existingSlot = state.foundationSlots.findIndex((s) => s === card.suit);
    if (existingSlot !== -1 && existingSlot !== target.slot) return false;
    return canPlaceOnFoundation(card, state.foundations[card.suit]);
  }

  return canPlaceOnTableau(movingCards[0], state.tableau[target.column]);
}

export function applyMove(state: GameState, move: Move): GameState {
  if (!isValidMove(state, move.source, move.target)) return state;

  const cards = (getSourceCards(state, move.source) ?? []).map((card) => ({
    ...card,
    faceUp: true,
  }));

  const next: GameState = {
    ...state,
    stock: [...state.stock],
    waste: [...state.waste],
    tableau: state.tableau.map((column) => [...column]),
    foundations: {
      clubs: [...state.foundations.clubs],
      diamonds: [...state.foundations.diamonds],
      hearts: [...state.foundations.hearts],
      spades: [...state.foundations.spades],
    },
    foundationSlots: [...state.foundationSlots],
    moves: state.moves + 1,
  };

  removeFromSource(next, move.source);
  addToTarget(next, cards, move.target);
  revealTopOfTableau(next, move.source);

  next.status = isWon(next) ? "won" : "playing";
  return next;
}

export function drawStock(state: GameState): GameState {
  if (state.status !== "playing") return state;
  if (state.stock.length === 0 && state.waste.length === 0) return state;

  const next: GameState = {
    ...state,
    stock: [...state.stock],
    waste: [...state.waste],
    moves: state.moves + 1,
  };

  if (next.stock.length > 0) {
    const card = next.stock.pop();
    if (card) next.waste.push({ ...card, faceUp: true });
  } else {
    next.stock = next.waste.reverse().map((card) => ({ ...card, faceUp: false }));
    next.waste = [];
  }

  return next;
}

export function canMoveToFoundation(state: GameState, source: MoveSource): boolean {
  const cards = getSourceCards(state, source);
  if (!cards || cards.length !== 1) return false;
  const slot = foundationSlotIndexForSuit(state, cards[0].suit);
  if (slot === -1) return false;
  return isValidMove(state, source, { kind: "foundation", slot });
}

export function moveToFoundation(state: GameState, source: MoveSource): GameState {
  const cards = getSourceCards(state, source);
  if (!cards || cards.length !== 1) return state;
  const slot = foundationSlotIndexForSuit(state, cards[0].suit);
  if (slot === -1) return state;
  const move: Move = { source, target: { kind: "foundation", slot } };
  if (!isValidMove(state, move.source, move.target)) return state;
  return applyMove(state, move);
}

export function isWon(state: GameState): boolean {
  return SUITS.every((suit) => state.foundations[suit].length === FOUNDATION_TARGET_SIZE);
}

export function findHint(state: GameState): Move | "draw" | null {
  if (state.status !== "playing") return null;

  const sources: MoveSource[] = [{ kind: "waste" }];
  state.tableau.forEach((column, columnIndex) => {
    const firstFaceUp = column.findIndex((card) => card.faceUp);
    if (firstFaceUp !== -1) {
      sources.push({ kind: "tableau", column: columnIndex, index: firstFaceUp });
    }
  });

  for (const source of sources) {
    const cards = getSourceCards(state, source);
    if (!cards || cards.length !== 1) continue;
    const slot = foundationSlotIndexForSuit(state, cards[0].suit);
    if (slot === -1) continue;
    const target: MoveTarget = { kind: "foundation", slot };
    if (isValidMove(state, source, target)) return { source, target };
  }

  for (const source of sources) {
    // Mover uma coluna inteira para outra coluna não revela novas cartas e pode
    // sugerir loops infinitos entre colunas vazias.
    if (source.kind === "tableau" && source.index === 0) continue;
    for (let column = 0; column < TABLEAU_COLUMNS; column += 1) {
      const target: MoveTarget = { kind: "tableau", column };
      if (isValidMove(state, source, target)) return { source, target };
    }
  }

  if (state.stock.length > 0 || state.waste.length > 0) return "draw";
  return null;
}

function removeFromSource(state: GameState, source: MoveSource): void {
  if (source.kind === "waste") {
    state.waste.pop();
  } else if (source.kind === "foundation") {
    state.foundations[source.suit].pop();
  } else {
    state.tableau[source.column].splice(source.index);
  }
}

function addToTarget(state: GameState, cards: Card[], target: MoveTarget): void {
  if (target.kind === "foundation") {
    const card = cards[0];
    if (state.foundationSlots[target.slot] === null) {
      state.foundationSlots[target.slot] = card.suit;
    }
    state.foundations[card.suit].push(card);
  } else {
    state.tableau[target.column].push(...cards);
  }
}

function revealTopOfTableau(state: GameState, source: MoveSource): void {
  if (source.kind !== "tableau") return;
  const column = state.tableau[source.column];
  const top = column[column.length - 1];
  if (top && !top.faceUp) top.faceUp = true;
}
