import Phaser from "phaser";
import { Card, SUITS, Suit, cardColor } from "../model/types";
import { BOARD_HEIGHT, BOARD_WIDTH, CARD_HEIGHT, CARD_WIDTH, FOUNDATION_ORDER } from "./layout";

export const CARD_BACK_KEY = "card-back";
export const SLOT_KEY = "card-slot";
export const RECYCLE_SLOT_KEY = "card-slot-recycle";
export const FELT_BG_KEY = "felt-bg";

const TEXTURE_SCALE = 2;
const RED = "#c62828";
const BLACK = "#1f2933";
const FACE_BG = "#fdfdf8";

export function cardTextureKey(card: Pick<Card, "suit" | "rank">): string {
  return `card-${card.suit}-${card.rank}`;
}

export function foundationSlotTextureKey(suit: Suit): string {
  return `slot-${suit}`;
}

export function ensureTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(CARD_BACK_KEY)) return;

  addCanvasTexture(scene, FELT_BG_KEY, BOARD_WIDTH, BOARD_HEIGHT, drawFeltBackground);
  addCanvasTexture(scene, CARD_BACK_KEY, CARD_WIDTH, CARD_HEIGHT, drawCardBack);
  addCanvasTexture(scene, SLOT_KEY, CARD_WIDTH, CARD_HEIGHT, drawEmptySlot);
  addCanvasTexture(scene, RECYCLE_SLOT_KEY, CARD_WIDTH, CARD_HEIGHT, drawRecycleSlot);

  for (const suit of FOUNDATION_ORDER) {
    addCanvasTexture(scene, foundationSlotTextureKey(suit), CARD_WIDTH, CARD_HEIGHT, (ctx) => {
      drawEmptySlot(ctx);
      ctx.save();
      ctx.globalAlpha = 0.28;
      drawSuit(ctx, suit, CARD_WIDTH / 2, CARD_HEIGHT / 2, 46, "#083b26");
      ctx.restore();
    });
  }

  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank += 1) {
      addCanvasTexture(scene, cardTextureKey({ suit, rank }), CARD_WIDTH, CARD_HEIGHT, (ctx) =>
        drawCardFace(ctx, { suit, rank }),
      );
    }
  }
}

function addCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  const canvas = document.createElement("canvas");
  canvas.width = width * TEXTURE_SCALE;
  canvas.height = height * TEXTURE_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(TEXTURE_SCALE, TEXTURE_SCALE);
  draw(ctx);
  scene.textures.addCanvas(key, canvas);
}

function drawFeltBackground(ctx: CanvasRenderingContext2D): void {
  const gradient = ctx.createRadialGradient(
    BOARD_WIDTH / 2,
    BOARD_HEIGHT / 2,
    80,
    BOARD_WIDTH / 2,
    BOARD_HEIGHT / 2,
    BOARD_WIDTH * 0.7,
  );
  gradient.addColorStop(0, "#167a4e");
  gradient.addColorStop(1, "#0a4d31");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCardBack(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "#ffffff";
  roundedRectPath(ctx, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, 10);
  ctx.fill();
  ctx.strokeStyle = "#d1d5db";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const inset = 8;
  const innerW = CARD_WIDTH - inset * 2;
  const innerH = CARD_HEIGHT - inset * 2;
  const gradient = ctx.createLinearGradient(0, inset, 0, CARD_HEIGHT - inset);
  gradient.addColorStop(0, "#dc2626");
  gradient.addColorStop(1, "#991b1b");

  roundedRectPath(ctx, inset, inset, innerW, innerH, 6);
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.clip();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.2;
  const step = 14;
  for (let x = -innerH; x < innerW + innerH; x += step) {
    ctx.beginPath();
    ctx.moveTo(inset + x, inset);
    ctx.lineTo(inset + x + innerH, inset + innerH);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(inset + x + innerH, inset);
    ctx.lineTo(inset + x, inset + innerH);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(CARD_WIDTH / 2, CARD_HEIGHT / 2, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#fef2f2";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#b91c1c";
  ctx.stroke();
  drawSuit(ctx, "hearts", CARD_WIDTH / 2, CARD_HEIGHT / 2, 26, "#b91c1c");
  ctx.restore();
}

function drawEmptySlot(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
  roundedRectPath(ctx, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawRecycleSlot(ctx: CanvasRenderingContext2D): void {
  drawEmptySlot(ctx);
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";

  const cx = CARD_WIDTH / 2;
  const cy = CARD_HEIGHT / 2;
  const r = 24;

  ctx.beginPath();
  ctx.arc(cx, cy, r, -0.9, Math.PI * 1.45);
  ctx.stroke();

  const tipAngle = Math.PI * 1.45;
  const tipX = cx + Math.cos(tipAngle) * r;
  const tipY = cy + Math.sin(tipAngle) * r;
  ctx.beginPath();
  ctx.moveTo(tipX + 9, tipY - 6);
  ctx.lineTo(tipX - 8, tipY - 8);
  ctx.lineTo(tipX - 3, tipY + 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCardFace(ctx: CanvasRenderingContext2D, card: Pick<Card, "suit" | "rank">): void {
  ctx.fillStyle = FACE_BG;
  roundedRectPath(ctx, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, 10);
  ctx.fill();
  ctx.strokeStyle = "#c7c5bd";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const color = cardColor(card) === "red" ? RED : BLACK;

  drawCorner(ctx, card, color);

  ctx.save();
  ctx.translate(CARD_WIDTH, CARD_HEIGHT);
  ctx.rotate(Math.PI);
  drawCorner(ctx, card, color);
  ctx.restore();

  if (card.rank === 1) {
    drawSuit(ctx, card.suit, CARD_WIDTH / 2, CARD_HEIGHT / 2, 56, color);
  } else if (card.rank <= 10) {
    drawPips(ctx, card.suit, card.rank, color);
  } else {
    drawCourt(ctx, card.suit, card.rank, color);
  }
}

function drawCorner(
  ctx: CanvasRenderingContext2D,
  card: Pick<Card, "suit" | "rank">,
  color: string,
): void {
  const label = rankLabel(card.rank);
  const centerX = 19;

  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = label === "10" ? "bold 22px Arial, sans-serif" : "bold 26px Arial, sans-serif";
  ctx.fillText(label, centerX, 22);
  drawSuit(ctx, card.suit, centerX, 47, 19, color);
  ctx.restore();
}

function drawPips(ctx: CanvasRenderingContext2D, suit: Suit, rank: number, color: string): void {
  const layouts: Record<number, Array<[number, number]>> = {
    2: [[0.5, 0.08], [0.5, 0.92]],
    3: [[0.5, 0.08], [0.5, 0.5], [0.5, 0.92]],
    4: [[0.26, 0.08], [0.74, 0.08], [0.26, 0.92], [0.74, 0.92]],
    5: [[0.26, 0.08], [0.74, 0.08], [0.5, 0.5], [0.26, 0.92], [0.74, 0.92]],
    6: [[0.26, 0.08], [0.74, 0.08], [0.26, 0.5], [0.74, 0.5], [0.26, 0.92], [0.74, 0.92]],
    7: [
      [0.26, 0.08], [0.74, 0.08], [0.5, 0.29],
      [0.26, 0.5], [0.74, 0.5], [0.26, 0.92], [0.74, 0.92],
    ],
    8: [
      [0.26, 0.08], [0.74, 0.08], [0.5, 0.29],
      [0.5, 0.71], [0.26, 0.5], [0.74, 0.5], [0.26, 0.92], [0.74, 0.92],
    ],
    9: [
      [0.26, 0.08], [0.74, 0.08], [0.26, 0.36], [0.74, 0.36],
      [0.5, 0.5],
      [0.26, 0.64], [0.74, 0.64], [0.26, 0.92], [0.74, 0.92],
    ],
    10: [
      [0.26, 0.08], [0.74, 0.08], [0.5, 0.24],
      [0.26, 0.36], [0.74, 0.36], [0.26, 0.64], [0.74, 0.64],
      [0.5, 0.76], [0.26, 0.92], [0.74, 0.92],
    ],
  };

  const points = layouts[rank] ?? [];
  const left = 31;
  const spanX = CARD_WIDTH - left * 2;
  const top = 30;
  const spanY = CARD_HEIGHT - top * 2;

  for (const [px, py] of points) {
    const x = left + px * spanX;
    const y = top + py * spanY;
    ctx.save();
    if (py > 0.52) {
      ctx.translate(x, y);
      ctx.rotate(Math.PI);
      drawSuit(ctx, suit, 0, 0, 23, color);
    } else {
      drawSuit(ctx, suit, x, y, 23, color);
    }
    ctx.restore();
  }
}

function drawCourt(ctx: CanvasRenderingContext2D, suit: Suit, rank: number, color: string): void {
  const w = 54;
  const h = 76;
  const x = (CARD_WIDTH - w) / 2;
  const y = (CARD_HEIGHT - h) / 2;

  ctx.save();
  roundedRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = color === RED ? "rgba(198, 40, 40, 0.08)" : "rgba(31, 41, 51, 0.08)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(rankLabel(rank), CARD_WIDTH / 2, CARD_HEIGHT / 2 - 8);
  drawSuit(ctx, suit, CARD_WIDTH / 2, CARD_HEIGHT / 2 + 22, 22, color);
  ctx.restore();
}

export function rankLabel(rank: number): string {
  if (rank === 1) return "A";
  if (rank === 11) return "J";
  if (rank === 12) return "Q";
  if (rank === 13) return "K";
  return String(rank);
}

/** Desenha naipe vetorial centrado em (cx, cy) com altura aproximada `size`. */
export function drawSuit(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(cx, cy);
  const s = size / 2;

  if (suit === "hearts") {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.85);
    ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 1.05, -s * 0.85, -s * 0.48, -s * 0.85);
    ctx.bezierCurveTo(-s * 0.2, -s * 0.85, 0, -s * 0.62, 0, -s * 0.45);
    ctx.bezierCurveTo(0, -s * 0.62, s * 0.2, -s * 0.85, s * 0.48, -s * 0.85);
    ctx.bezierCurveTo(s * 1.05, -s * 0.85, s * 1.15, s * 0.1, 0, s * 0.85);
    ctx.closePath();
    ctx.fill();
  } else if (suit === "diamonds") {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.78, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.78, 0);
    ctx.closePath();
    ctx.fill();
  } else if (suit === "spades") {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.95);
    ctx.bezierCurveTo(s * 1.05, -s * 0.1, s * 1.05, s * 0.7, s * 0.48, s * 0.7);
    ctx.bezierCurveTo(s * 0.2, s * 0.7, s * 0.05, s * 0.5, 0, s * 0.32);
    ctx.bezierCurveTo(-s * 0.05, s * 0.5, -s * 0.2, s * 0.7, -s * 0.48, s * 0.7);
    ctx.bezierCurveTo(-s * 1.05, s * 0.7, -s * 1.05, -s * 0.1, 0, -s * 0.95);
    ctx.closePath();
    ctx.fill();
    drawStem(ctx, s);
  } else {
    ctx.beginPath();
    ctx.arc(0, -s * 0.42, s * 0.46, 0, Math.PI * 2);
    ctx.arc(-s * 0.5, s * 0.22, s * 0.46, 0, Math.PI * 2);
    ctx.arc(s * 0.5, s * 0.22, s * 0.46, 0, Math.PI * 2);
    ctx.fill();
    drawStem(ctx, s);
  }

  ctx.restore();
}

function drawStem(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.1);
  ctx.quadraticCurveTo(-s * 0.12, s * 0.75, -s * 0.36, s * 0.98);
  ctx.lineTo(s * 0.36, s * 0.98);
  ctx.quadraticCurveTo(s * 0.12, s * 0.75, 0, s * 0.1);
  ctx.closePath();
  ctx.fill();
}
