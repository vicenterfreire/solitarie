import Phaser from "phaser";
import { Card, cardId } from "../model/types";
import { CARD_HEIGHT, CARD_WIDTH, Point } from "./layout";
import { CARD_BACK_KEY, cardTextureKey } from "./textures";

export class CardView extends Phaser.GameObjects.Image {
  readonly id: string;

  constructor(scene: Phaser.Scene, card: Card) {
    super(scene, 0, 0, CARD_BACK_KEY);
    this.id = cardId(card);
    this.setOrigin(0, 0);
    this.setDisplaySize(CARD_WIDTH, CARD_HEIGHT);
    scene.add.existing(this);
  }

  sync(card: Card, position: Point, depth: number, width: number, height: number): void {
    this.setPosition(position.x, position.y);
    this.setDisplaySize(width, height);
    this.setTexture(card.faceUp ? cardTextureKey(card) : CARD_BACK_KEY);
    this.setDepth(depth);
  }
}
