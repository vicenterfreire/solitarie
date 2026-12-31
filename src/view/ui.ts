import Phaser from "phaser";

export interface ButtonHandle {
  container: Phaser.GameObjects.Container;
  setLabel(text: string): void;
  setEnabled(enabled: boolean): void;
  resetInteraction(): void;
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
  container.setInteractive(
    new Phaser.Geom.Rectangle(width / 2, height / 2, width, height),
    Phaser.Geom.Rectangle.Contains,
  );
  container.input!.cursor = "pointer";

  let enabled = true;
  let pressed = false;
  let hovered = false;

  const paint = (fillColor: number, borderColor: number, alpha: number) => {
    background.clear();
    background.fillStyle(fillColor, alpha);
    background.fillRoundedRect(0, 0, width, height, 8);
    background.lineStyle(1.5, borderColor, alpha);
    background.strokeRoundedRect(0, 0, width, height, 8);
  };

  const paintForState = () => {
    if (!enabled) {
      paint(0x1f3b2d, 0x3f5c4d, 0.7);
      text.setAlpha(0.45);
      return;
    }
    text.setAlpha(1);
    if (pressed) paint(0x052e16, 0xbbf7d0, 1);
    else if (hovered) paint(0x166534, 0x86efac, 1);
    else paint(0x14532d, 0x4ade80, 1);
  };

  paintForState();

  container.on("pointerover", () => {
    hovered = true;
    paintForState();
  });
  container.on("pointerout", () => {
    hovered = false;
    pressed = false;
    paintForState();
  });
  container.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (!enabled || !pointer.leftButtonDown()) return;
    pressed = true;
    paintForState();
  });
  container.on("pointerup", (pointer: Phaser.Input.Pointer) => {
    if (!enabled || !pressed || pointer.button !== 0) {
      pressed = false;
      paintForState();
      return;
    }
    pressed = false;
    paintForState();
    onClick();
  });

  return {
    container,
    setLabel(newLabel: string) {
      text.setText(newLabel);
    },
    setEnabled(value: boolean) {
      enabled = value;
      if (!enabled) pressed = false;
      if (container.input) container.input.cursor = enabled ? "pointer" : "default";
      paintForState();
    },
    resetInteraction() {
      hovered = false;
      pressed = false;
      paintForState();
    },
  };
}
