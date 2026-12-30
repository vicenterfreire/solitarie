import { describe, expect, it, vi } from "vitest";
import { GameController } from "../src/services/GameController";

describe("GameController", () => {
  it("notifica assinante ao inscrever e a cada mudança válida", () => {
    const controller = new GameController(() => 0.5);
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);

    expect(listener).toHaveBeenCalledTimes(1);
    controller.drawStock();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(controller.state.waste).toHaveLength(1);

    unsubscribe();
    controller.drawStock();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("desfaz última jogada restaurando estado anterior", () => {
    const controller = new GameController(() => 0.5);
    expect(controller.canUndo).toBe(false);

    controller.drawStock();
    expect(controller.state.waste).toHaveLength(1);
    expect(controller.canUndo).toBe(true);

    controller.undo();
    expect(controller.state.waste).toHaveLength(0);
    expect(controller.state.stock).toHaveLength(24);
    expect(controller.canUndo).toBe(false);
  });

  it("não empilha undo quando movimento é inválido", () => {
    const controller = new GameController(() => 0.5);
    const moved = controller.move({
      source: { kind: "waste" },
      target: { kind: "tableau", column: 0 },
    });
    expect(moved).toBe(false);
    expect(controller.canUndo).toBe(false);
  });

  it("newGame reinicia estado e limpa histórico", () => {
    const controller = new GameController();
    controller.drawStock();
    controller.newGame();
    expect(controller.canUndo).toBe(false);
    expect(controller.state.moves).toBe(0);
    expect(controller.state.stock).toHaveLength(24);
  });
});
