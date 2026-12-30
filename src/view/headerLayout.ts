import type { Rect } from "./layout";

export type { Rect };

export const HEADER_BUTTON_SIZES = { theme: 68, newGame: 118, undo: 100, hint: 76 } as const;
export const HEADER_BUTTON_HEIGHT = 36;

const BUTTON_GAP = 8;
const BUTTON_BASE_TOTAL =
  HEADER_BUTTON_SIZES.theme +
  HEADER_BUTTON_SIZES.newGame +
  HEADER_BUTTON_SIZES.undo +
  HEADER_BUTTON_SIZES.hint +
  BUTTON_GAP * 3;

export interface HeaderButtonBox {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface HeaderTextMetrics {
  readonly titleWidth: number;
  readonly movesWidth: number;
  readonly timerWidth: number;
  readonly helpWidth: number;
}

export interface HeaderLayoutPlan {
  readonly showFullTitle: boolean;
  readonly newGameLabel: string;
  readonly titleX: number;
  readonly titleY: number;
  readonly titleFontSize: number;
  readonly titleRect: Rect;
  readonly movesX: number;
  readonly movesY: number;
  readonly timerX: number;
  readonly timerY: number;
  readonly statsFontSize: number;
  readonly statsRect: Rect;
  readonly showHelp: boolean;
  readonly helpX: number;
  readonly helpY: number;
  readonly helpRect: Rect;
  readonly theme: HeaderButtonBox;
  readonly newGame: HeaderButtonBox;
  readonly undo: HeaderButtonBox;
  readonly hint: HeaderButtonBox;
}

/**
 * Calcula posições, escala e textos do header garantindo que os 4 botões
 * (Tema, Novo jogo, Desfazer, Dica) nunca se sobreponham entre si, com o título,
 * com jogadas/tempo ou com a ajuda — de 280 px até monitores ultrawide.
 */
export function createHeaderLayout(viewportWidth: number, metrics: HeaderTextMetrics): HeaderLayoutPlan {
  const width = Math.max(1, viewportWidth);
  const isWide = width >= 980;
  const isSmall = width < 680;
  const margin = isSmall ? 10 : 20;
  const rightEdge = width - margin;

  let titleX = margin;
  let titleY = 8;
  let titleFontSize = isSmall ? 17 : 20;
  let statsY = isSmall ? 38 : 42;
  let statsFontSize = isSmall ? 12 : 14;
  let movesX = margin;
  let movesY = statsY;
  let timerX = margin + metrics.movesWidth + 14;
  let timerY = statsY;
  let titleRect: Rect;
  let statsRect: Rect;

  if (isWide) {
    titleY = 16;
    titleFontSize = 26;
    statsFontSize = 16;
    movesY = 25;
    timerY = 25;
    movesX = margin + metrics.titleWidth + 24;
    timerX = movesX + metrics.movesWidth + 20;
  }

  titleRect = { x: titleX, y: titleY, width: metrics.titleWidth, height: titleFontSize * 1.25 };
  const timerRight = timerX + metrics.timerWidth;
  const statsBottom = statsY + statsFontSize * 1.2;
  statsRect = {
    x: Math.min(movesX, titleX),
    y: Math.min(movesY, timerY),
    width: timerRight - Math.min(movesX, titleX),
    height: statsBottom - Math.min(movesY, timerY),
  };

  let buttonY: number;
  let scale: number;
  let minButtonLeft: number;

  if (isWide) {
    buttonY = 14;
    minButtonLeft = timerRight + 20;
    scale = Math.min(1, Math.max(0, (rightEdge - minButtonLeft) / BUTTON_BASE_TOTAL));
  } else {
    // Botões ficam acima da linha de stats (statsY), então basta não cobrir o título nem descer até statsY.
    buttonY = isSmall ? 8 : 10;
    const statsTopLimit = statsY - 4;
    const maxScaleByHeight = (statsTopLimit - buttonY) / HEADER_BUTTON_HEIGHT;
    minButtonLeft = titleRect.x + titleRect.width + (isSmall ? 8 : 12);
    const scaleByWidth = Math.max(0, (rightEdge - minButtonLeft) / BUTTON_BASE_TOTAL);
    scale = Math.max(0, Math.min(maxScaleByHeight, scaleByWidth));
  }

  const placeRight = (rightX: number, baseWidth: number): HeaderButtonBox => ({
    x: rightX - baseWidth * scale,
    y: buttonY,
    scale,
  });

  const hint = placeRight(rightEdge, HEADER_BUTTON_SIZES.hint);
  const undo = placeRight(hint.x - BUTTON_GAP * scale, HEADER_BUTTON_SIZES.undo);
  const newGame = placeRight(undo.x - BUTTON_GAP * scale, HEADER_BUTTON_SIZES.newGame);
  const theme = placeRight(newGame.x - BUTTON_GAP * scale, HEADER_BUTTON_SIZES.theme);

  const helpX = timerRight + 24;
  const helpY = isWide ? 26 : statsY;
  const helpRect: Rect = { x: helpX, y: helpY, width: metrics.helpWidth, height: 20 };
  const showHelp = isWide && helpRect.x + helpRect.width <= theme.x - 20;

  return {
    showFullTitle: !isSmall,
    newGameLabel: isSmall ? "Novo" : "Novo jogo",
    titleX,
    titleY,
    titleFontSize,
    titleRect,
    movesX,
    movesY,
    timerX,
    timerY,
    statsFontSize,
    statsRect,
    showHelp,
    helpX,
    helpY,
    helpRect,
    theme,
    newGame,
    undo,
    hint,
  };
}
