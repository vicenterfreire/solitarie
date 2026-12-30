import Phaser from "phaser";

export interface ButtonHandle {
  container: Phaser.GameObjects.Container;
  setLabel(text: string): void;
  setEnabled(enabled: boolean): void;
}

export function createButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onClick: () => void,
): ButtonHandle {
  const background = scene.add.graphics();
  const text = scene.add
    .text(width / 2, height / 2, label, {
      fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
      fontSize: "16px",
      color: "#ffffff",
      fontStyle: "bold",
    })
    .setOrigin(0.5);

  const container = scene.add.container(x, y, [background, text]);
  container.setSize(width, height);
  container.setInteractive(new Phaser.Geom.Rectangle(0, 0, width, height), Phaser.Geom.Rectangle.Contains);
  container.input!.cursor = "pointer";

  let enabled = true;

  const paint = (fillColor: number, borderColor: number, alpha: number) => {
    background.clear();
    background.fillStyle(fillColor, alpha);
    background.fillRoundedRect(0, 0, width, height, 8);
    background.lineStyle(1.5, borderColor, alpha);
    background.strokeRoundedRect(0, 0, width, height, 8);
  };

  paint(0x14532d, 0x4ade80, 1);
  text.setAlpha(1);

  container.on("pointerover", () => {
    if (enabled) paint(0x166534, 0x86efac, 1);
  });
  container.on("pointerout", () => {
    paint(enabled ? 0x14532d : 0x1f3b2d, enabled ? 0x4ade80 : 0x3f5c4d, enabled ? 1 : 0.7);
  });
  container.on("pointerdown", () => {
    if (enabled) onClick();
  });

  return {
    container,
    setLabel(newLabel: string) {
      text.setText(newLabel);
    },
    setEnabled(value: boolean) {
      enabled = value;
      text.setAlpha(value ? 1 : 0.45);
      paint(value ? 0x14532d : 0x1f3b2d, value ? 0x4ade80 : 0x3f5c4d, value ? 1 : 0.7);
      if (container.input) container.input.cursor = value ? "pointer" : "default";
    },
  };
}
