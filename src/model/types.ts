export const SUITS = ["clubs", "diamonds", "hearts", "spades"] as const;

export type Suit = (typeof SUITS)[number];

export interface Card {
  suit: Suit;
  /** 1 = Ás, 11 = Valete, 12 = Dama, 13 = Rei */
  rank: number;
  faceUp: boolean;
}

export type MoveSource =
  | { kind: "waste" }
  | { kind: "tableau"; column: number; index: number }
  | { kind: "foundation"; suit: Suit };

export type MoveTarget =
  | { kind: "tableau"; column: number }
  | { kind: "foundation"; slot: number };

export interface Move {
  source: MoveSource;
  target: MoveTarget;
}

export type GameStatus = "playing" | "won";

export interface GameState {
  /** Último elemento do array = topo do monte. */
  stock: Card[];
  waste: Card[];
  tableau: Card[][];
  foundations: Record<Suit, Card[]>;
  /** Qual naipe está atribuído a cada slot de fundação (0..3). null = livre. */
  foundationSlots: (Suit | null)[];
  status: GameStatus;
  moves: number;
}

export function cardId(card: Pick<Card, "suit" | "rank">): string {
  return `${card.suit}-${card.rank}`;
}

export function cardColor(card: Pick<Card, "suit">): "red" | "black" {
  return card.suit === "hearts" || card.suit === "diamonds" ? "red" : "black";
}

export function isValidSuit(value: string): value is Suit {
  return (SUITS as readonly string[]).includes(value);
}
