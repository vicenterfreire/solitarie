import { describe, expect, it } from "vitest";
import { SUITS } from "../src/model/types";
import {
  CARD_THEMES,
  CARD_THEME_IDS,
  CARD_THEME_STORAGE_KEY,
  DEFAULT_CARD_THEME,
  cardBackTextureKeyFor,
  cardTextureKeyFor,
  getCardThemeInfo,
  isCardThemeId,
  parseStoredCardTheme,
  themeAssetDescriptors,
} from "../src/view/themes";

describe("registro de temas das cartas", () => {
  it("inclui Clássico, T1-T4, T5 e T6 (azul/vermelho), com T3 e T5 habilitados", () => {
    expect(CARD_THEME_IDS).toEqual([
      "classic",
      "theme1",
      "theme2",
      "theme3",
      "theme4-light",
      "theme4-dark",
      "theme5",
      "theme6-blue",
      "theme6-red",
    ]);
    expect(CARD_THEMES.map((t) => t.id)).toEqual([...CARD_THEME_IDS]);
    expect(DEFAULT_CARD_THEME).toBe("classic");
    expect(CARD_THEME_STORAGE_KEY).toBe("solitarie:cardTheme");
  });

  it("não possui ids duplicados nem chaves de textura compartilhadas entre temas", () => {
    expect(new Set(CARD_THEME_IDS).size).toBe(CARD_THEME_IDS.length);

    const allKeys: string[] = [];
    for (const id of CARD_THEME_IDS) {
      allKeys.push(cardBackTextureKeyFor(id));
      for (const suit of SUITS) {
        for (let rank = 1; rank <= 13; rank += 1) {
          allKeys.push(cardTextureKeyFor(id, { suit, rank }));
        }
      }
    }
    expect(new Set(allKeys).size).toBe(9 * 53);
  });

  it("mantém o Clássico nas chaves procedurais históricas", () => {
    expect(cardTextureKeyFor("classic", { suit: "hearts", rank: 1 })).toBe("card-hearts-1");
    expect(cardTextureKeyFor("classic", { suit: "spades", rank: 13 })).toBe("card-spades-13");
    expect(cardBackTextureKeyFor("classic")).toBe("card-back");
  });

  it("namespaceia chaves dos temas em PNG para não colidir com o procedural", () => {
    expect(cardTextureKeyFor("theme1", { suit: "clubs", rank: 10 })).toBe("theme-theme1-card-clubs-10");
    expect(cardBackTextureKeyFor("theme6-red")).toBe("theme-theme6-red-back");
    expect(cardTextureKeyFor("theme6-blue", { suit: "clubs", rank: 10 })).not.toBe(
      cardTextureKeyFor("theme6-red", { suit: "clubs", rank: 10 }),
    );
  });

  it("marca pixelArt e créditos conforme a origem do tema", () => {
    expect(getCardThemeInfo("theme1").pixelArt).toBe(true);
    expect(getCardThemeInfo("theme4-light").pixelArt).toBe(true);
    expect(getCardThemeInfo("theme4-dark").pixelArt).toBe(true);
    expect(getCardThemeInfo("theme6-blue").pixelArt).toBe(true);
    expect(getCardThemeInfo("theme6-red").pixelArt).toBe(true);
    expect(getCardThemeInfo("classic").pixelArt).toBe(false);
    expect(getCardThemeInfo("theme2").pixelArt).toBe(false);
    expect(getCardThemeInfo("theme3").pixelArt).toBe(false);
    expect(getCardThemeInfo("theme5").pixelArt).toBe(false);
    expect(getCardThemeInfo("theme6-blue").credit).toContain("magory");
    expect(getCardThemeInfo("theme5").credit).toContain("Dani Maccari");
  });
});

describe("parseStoredCardTheme / isCardThemeId", () => {
  it("aceita ids válidos e faz fallback para classic em valores inválidos ou nulos", () => {
    for (const id of CARD_THEME_IDS) {
      expect(isCardThemeId(id)).toBe(true);
      expect(parseStoredCardTheme(id)).toBe(id);
    }
    for (const bad of ["", "theme99", "CLASSIC", "constructor", "__proto__", null]) {
      expect(isCardThemeId(bad ?? "")).toBe(false);
      expect(parseStoredCardTheme(bad)).toBe("classic");
    }
  });
});

describe("themeAssetDescriptors", () => {
  it("retorna lista vazia para o tema procedural Clássico", () => {
    expect(themeAssetDescriptors("classic", "/")).toEqual([]);
    expect(themeAssetDescriptors("classic", "/solitarie/")).toEqual([]);
  });

  it("gera 53 assets (52 faces + verso) com nomes uniformes por tema", () => {
    for (const id of CARD_THEME_IDS.filter((t) => t !== "classic")) {
      const assets = themeAssetDescriptors(id, "/");
      expect(assets).toHaveLength(53);
      expect(assets.at(-1)).toEqual({
        key: cardBackTextureKeyFor(id),
        url: `/themes/${id}/back.png`,
      });
      expect(assets).toContainEqual({
        key: cardTextureKeyFor(id, { suit: "spades", rank: 1 }),
        url: `/themes/${id}/spades-1.png`,
      });
      expect(assets).toContainEqual({
        key: cardTextureKeyFor(id, { suit: "clubs", rank: 13 }),
        url: `/themes/${id}/clubs-13.png`,
      });
    }
  });

  it("respeita BASE_URL do Vite com ou sem barra final (Pages vs Vercel)", () => {
    for (const base of ["/solitarie/", "/solitarie"]) {
      const assets = themeAssetDescriptors("theme2", base);
      for (const asset of assets) {
        expect(asset.url.startsWith("/solitarie/themes/theme2/")).toBe(true);
        expect(asset.url).not.toContain("assets/");
      }
    }
  });
});
