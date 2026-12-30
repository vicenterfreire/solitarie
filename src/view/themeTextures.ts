import Phaser from "phaser";
import { CARD_THEMES, themeAssetDescriptors, themeTextureKeys } from "./themes";

/** Registra no loader do Phaser todos os PNGs dos temas em public/themes/. */
export function loadCardThemeTextures(scene: Phaser.Scene, baseUrl: string): void {
  for (const theme of CARD_THEMES) {
    if (theme.source !== "png") continue;
    for (const asset of themeAssetDescriptors(theme.id, baseUrl)) {
      if (!scene.textures.exists(asset.key)) {
        scene.load.image(asset.key, asset.url);
      }
    }
  }
}

/** Aplica NEAREST em pixel art (evita borrar) e LINEAR nas artes anti-aliased. */
export function applyCardThemeTextureFilters(scene: Phaser.Scene): void {
  for (const theme of CARD_THEMES) {
    if (theme.source !== "png") continue;
    const filter = theme.pixelArt
      ? Phaser.Textures.FilterMode.NEAREST
      : Phaser.Textures.FilterMode.LINEAR;
    for (const key of themeTextureKeys(theme.id)) {
      if (scene.textures.exists(key)) {
        scene.textures.get(key).setFilter(filter);
      }
    }
  }
}
