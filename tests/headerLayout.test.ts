import { describe, expect, it } from "vitest";
import {
  HEADER_BUTTON_HEIGHT,
  HEADER_BUTTON_SIZES,
  Rect,
  createHeaderLayout,
} from "../src/view/headerLayout";

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function buttonRects(plan: ReturnType<typeof createHeaderLayout>): Record<string, Rect> {
  const box = (p: { x: number; y: number; scale: number }, w: number): Rect => ({
    x: p.x,
    y: p.y,
    width: w * p.scale,
    height: HEADER_BUTTON_HEIGHT * p.scale,
  });
  return {
    theme: box(plan.theme, HEADER_BUTTON_SIZES.theme),
    newGame: box(plan.newGame, HEADER_BUTTON_SIZES.newGame),
    undo: box(plan.undo, HEADER_BUTTON_SIZES.undo),
    hint: box(plan.hint, HEADER_BUTTON_SIZES.hint),
  };
}

const VIEWPORT_WIDTHS = [280, 320, 360, 390, 430, 540, 679, 680, 768, 979, 980, 1100, 1280, 1366, 1920, 2560];

describe("createHeaderLayout", () => {
  it.each(VIEWPORT_WIDTHS)("mantém os 4 botões dentro da tela e sem sobreposição em w=%i", (w) => {
    const plan = createHeaderLayout(w, {
      titleWidth: planTitleWidth(w),
      movesWidth: 96,
      timerWidth: 130,
      helpWidth: 280,
    });
    const rects = buttonRects(plan);
    const list = Object.values(rects);

    for (const r of list) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(w + 0.001);
      expect(r.y).toBeGreaterThanOrEqual(0);
      // Não invade a primeira fileira de cartas (TOP_ROW_Y = 68)
      expect(r.y + r.height).toBeLessThanOrEqual(64);
    }

    const keys = Object.keys(rects);
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        expect(overlaps(rects[keys[i]], rects[keys[j]])).toBe(false);
      }
    }

    // Nunca sobrepõe o título nem os indicadores (jogadas/tempo) nem a ajuda quando visível
    expect(overlaps(rects.theme, plan.titleRect)).toBe(false);
    expect(overlaps(rects.newGame, plan.titleRect)).toBe(false);
    for (const r of list) {
      expect(overlaps(r, plan.statsRect)).toBe(false);
    }
    if (plan.showHelp) {
      for (const r of list) {
        expect(overlaps(r, plan.helpRect)).toBe(false);
      }
    }
  });

  it("usa textos compactos apenas em telas pequenas e tamanho cheio em telas largas", () => {
    const small = createHeaderLayout(390, { titleWidth: 82, movesWidth: 90, timerWidth: 110, helpWidth: 280 });
    expect(small.showFullTitle).toBe(false);
    expect(small.newGameLabel).toBe("Novo");
    expect(small.showHelp).toBe(false);

    const wide = createHeaderLayout(1440, { titleWidth: 240, movesWidth: 96, timerWidth: 130, helpWidth: 280 });
    expect(wide.showFullTitle).toBe(true);
    expect(wide.newGameLabel).toBe("Novo jogo");
    expect(wide.showHelp).toBe(true);
  });
});

function planTitleWidth(w: number): number {
  return w < 680 ? 86 : w < 980 ? 190 : 245;
}
