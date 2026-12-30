import {
  applyMove,
  createGame,
  drawStock,
  moveToFoundation,
} from "../model/klondike";
import { GameState, Move, MoveSource } from "../model/types";

export type GameListener = (state: GameState) => void;

export class GameController {
  private current: GameState;
  private history: GameState[] = [];
  private readonly listeners = new Set<GameListener>();

  constructor(random: () => number = Math.random) {
    this.current = createGame(random);
  }

  get state(): GameState {
    return this.current;
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  subscribe(listener: GameListener): () => void {
    this.listeners.add(listener);
    listener(this.current);
    return () => this.listeners.delete(listener);
  }

  newGame(): void {
    this.current = createGame();
    this.history = [];
    this.notify();
  }

  drawStock(): void {
    this.commit(drawStock(this.current));
  }

  move(move: Move): boolean {
    const next = applyMove(this.current, move);
    if (next === this.current) return false;
    this.commit(next);
    return true;
  }

  autoMoveToFoundation(source: MoveSource): boolean {
    const next = moveToFoundation(this.current, source);
    if (next === this.current) return false;
    this.commit(next);
    return true;
  }

  undo(): void {
    const previous = this.history.pop();
    if (!previous) return;
    this.current = previous;
    this.notify();
  }

  private commit(next: GameState): void {
    if (next === this.current) return;
    this.history.push(this.current);
    this.current = next;
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this.current);
  }
}
