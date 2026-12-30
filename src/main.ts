import Phaser from "phaser";
import { GameScene } from "./scenes/GameScene";
import { BOARD_HEIGHT, BOARD_WIDTH } from "./view/layout";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "app",
  backgroundColor: "#0a4d31",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
  },
  scene: [GameScene],
};

const game = new Phaser.Game(config);

if (import.meta.env.DEV) {
  (window as unknown as { __solitaireGame?: Phaser.Game }).__solitaireGame = game;
}
