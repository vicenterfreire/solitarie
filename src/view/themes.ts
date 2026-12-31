import { Card, SUITS, Suit } from "../model/types";

export const CARD_THEME_IDS = [
  "classic",
  "theme1",
  "theme2",
  "theme3",
  "theme4-light",
  "theme4-dark",
  "theme5",
  "theme6-blue",
  "theme6-red",
] as const;

export type CardThemeId = (typeof CARD_THEME_IDS)[number];

export const DEFAULT_CARD_THEME: CardThemeId = "classic";
export const CARD_THEME_STORAGE_KEY = "solitarie:cardTheme";

export interface CardThemeInfo {
  readonly id: CardThemeId;
  readonly label: string;
  readonly source: "procedural" | "png";
  readonly pixelArt: boolean;
  readonly credit: string | null;
}

export const CARD_THEMES: readonly CardThemeInfo[] = [
  { id: "classic", label: "Clássico", source: "procedural", pixelArt: false, credit: null },
  { id: "theme1", label: "Tema 1 · Pixel minimalista", source: "png", pixelArt: true, credit: null },
  { id: "theme2", label: "Tema 2 · Contorno clássico", source: "png", pixelArt: false, credit: null },
  { id: "theme3", label: "Tema 3 · Coral escuro", source: "png", pixelArt: false, credit: null },
  { id: "theme4-light", label: "Tema 4 · Claro", source: "png", pixelArt: true, credit: null },
  { id: "theme4-dark", label: "Tema 4 · Escuro", source: "png", pixelArt: true, credit: null },
  {
    id: "theme5",
    label: "Tema 5 · Cute Cards",
    source: "png",
    pixelArt: false,
    credit: "Arte: Dani Maccari (dani-maccari.itch.io)",
  },
  {
    id: "theme6-blue",
    label: "Tema 6 · Verso azul",
    source: "png",
    pixelArt: true,
    credit: "Arte: magory (magory.itch.io) • Paleta: endesga-32 • Fonte: Pixuf (erytau)",
  },
  {
    id: "theme6-red",
    label: "Tema 6 · Verso vermelho",
    source: "png",
    pixelArt: true,
    credit: "Arte: magory (magory.itch.io) • Paleta: endesga-32 • Fonte: Pixuf (erytau)",
  },
];

const THEME_BY_ID = new Map<CardThemeId, CardThemeInfo>(CARD_THEMES.map((theme) => [theme.id, theme]));

export function isCardThemeId(value: string): value is CardThemeId {
  return (CARD_THEME_IDS as readonly string[]).includes(value);
}

export function parseStoredCardTheme(raw: string | null): CardThemeId {
  return raw !== null && isCardThemeId(raw) ? raw : DEFAULT_CARD_THEME;
}

export function getCardThemeInfo(id: CardThemeId): CardThemeInfo {
  const info = THEME_BY_ID.get(id);
  if (!info) throw new Error(`Tema desconhecido: ${id}`);
  return info;
}

export function cardTextureKeyFor(
  themeId: CardThemeId,
  card: Pick<Card, "suit" | "rank">,
): string {
  if (themeId === "classic") return `card-${card.suit}-${card.rank}`;
  return `theme-${themeId}-card-${card.suit}-${card.rank}`;
}

export function cardBackTextureKeyFor(themeId: CardThemeId): string {
  if (themeId === "classic") return "card-back";
  return `theme-${themeId}-back`;
}

export interface ThemeAssetDescriptor {
  readonly key: string;
  readonly url: string;
}

/**
 * Descreve os PNGs de um tema em caminhos relativos ao `base` do Vite
 * (ex.: `/` na Vercel/dev ou `/solitarie/` no GitHub Pages).
 */
export function themeAssetDescriptors(themeId: CardThemeId, baseUrl: string): ThemeAssetDescriptor[] {
  if (themeId === "classic") return [];
  const prefix = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const folder = `${prefix}themes/${themeId}`;
  const descriptors: ThemeAssetDescriptor[] = [];

  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank += 1) {
      descriptors.push({
        key: cardTextureKeyFor(themeId, { suit, rank }),
        url: `${folder}/${suit}-${rank}.png`,
      });
    }
  }
  descriptors.push({ key: cardBackTextureKeyFor(themeId), url: `${folder}/back.png` });
  return descriptors;
}

/** Todas as chaves de face/verso de um tema (usado para aplicar filtros de textura). */
export function themeTextureKeys(themeId: CardThemeId): string[] {
  const keys: string[] = [cardBackTextureKeyFor(themeId)];
  for (const suit of SUITS as readonly Suit[]) {
    for (let rank = 1; rank <= 13; rank += 1) {
      keys.push(cardTextureKeyFor(themeId, { suit, rank }));
    }
  }
  return keys;
}
