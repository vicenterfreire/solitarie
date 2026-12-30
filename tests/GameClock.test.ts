import { describe, expect, it } from "vitest";
import { GameClock, formatDuration } from "../src/services/GameClock";

describe("GameClock", () => {
  it("conta o tempo decorrido a partir do relógio injetado e para ao concluir", () => {
    let current = 10_000;
    const clock = new GameClock(() => current);

    current += 65_000;
    expect(clock.elapsedSeconds).toBe(65);

    clock.stop();
    current += 30_000;
    expect(clock.elapsedSeconds).toBe(65);

    clock.stop();
    expect(clock.elapsedSeconds).toBe(65);
  });

  it("retoma a contagem se o jogador desfizer após vencer", () => {
    let current = 0;
    const clock = new GameClock(() => current);
    current = 50_000;
    clock.stop();

    current = 80_000;
    expect(clock.elapsedSeconds).toBe(50);

    clock.resume();
    current = 85_000;
    expect(clock.elapsedSeconds).toBe(85);
  });

  it("reinicia a contagem em startNewGame", () => {
    let current = 0;
    const clock = new GameClock(() => current);
    current = 120_000;
    expect(clock.elapsedSeconds).toBe(120);

    clock.startNewGame();
    expect(clock.elapsedSeconds).toBe(0);

    current += 5_400;
    expect(clock.elapsedSeconds).toBe(5);
  });
});

describe("formatDuration", () => {
  it("formata segundos como MM:SS e HH:MM:SS acima de uma hora", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(65)).toBe("01:05");
    expect(formatDuration(599)).toBe("09:59");
    expect(formatDuration(3600)).toBe("01:00:00");
    expect(formatDuration(-10)).toBe("00:00");
  });
});
