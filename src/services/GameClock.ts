/** Cronômetro de partida puro (sem Phaser), com relógio injetável para testes. */
export class GameClock {
  private startedAtMs: number;
  private finishedAtMs: number | null = null;

  constructor(private readonly now: () => number = Date.now) {
    this.startedAtMs = this.now();
  }

  startNewGame(): void {
    this.startedAtMs = this.now();
    this.finishedAtMs = null;
  }

  stop(): void {
    if (this.finishedAtMs === null) {
      this.finishedAtMs = this.now();
    }
  }

  resume(): void {
    this.finishedAtMs = null;
  }

  get elapsedSeconds(): number {
    const end = this.finishedAtMs ?? this.now();
    return Math.max(0, Math.floor((end - this.startedAtMs) / 1000));
  }
}

export function formatDuration(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${String(hours).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}
