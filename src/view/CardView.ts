import Phaser from "phaser";
import { Card, cardId } from "../model/types";
import { CARD_HEIGHT, CARD_WIDTH, Point } from "./layout";
import {
  DEFAULT_CARD_THEME,
  CardThemeId,
  cardBackTextureKeyFor,
  cardTextureKeyFor,
} from "./themes";

export class CardView extends Phaser.GameObjects.Image {
  readonly id: string;

  constructor(scene: Phaser.Scene, card: Card) {
    super(scene, 0, 0, cardBackTextureKeyFor(DEFAULT_CARD_THEME));
    this.id = cardId(card);
    this.setOrigin(0, 0);
    this.setDisplaySize(CARD_WIDTH, CARD_HEIGHT);
    scene.add.existing(this);
  }

  sync(
    card: Card,
    position: Point,
    depth: number,
    width: number,
    height: number,
    themeId: CardThemeId = DEFAULT_CARD_THEME,
  ): void {
    this.setPosition(position.x, position.y);
    this.setTexture(card.faceUp ? cardTextureKeyFor(themeId, card) : cardBackTextureKeyFor(themeId));
    this.setDisplaySize(width, height);
    this.setDepth(depth);
  }
}
