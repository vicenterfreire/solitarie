import { describe, expect, it, vi } from "vitest";
import {
  bufferSizeForDpr,
  scissorToBufferPixels,
  syncTextResolution,
  textResolutionForDpr,
} from "../src/view/displayResolution";

describe("displayResolution (HiDPI sem depender do runtime do Phaser)", () => {
  it("calcula resolução inteira de textos para DPRs comuns e valores inválidos", () => {
    expect(textResolutionForDpr(1)).toBe(1);
    expect(textResolutionForDpr(1.25)).toBe(2);
    expect(textResolutionForDpr(1.5)).toBe(2);
    expect(textResolutionForDpr(2)).toBe(2);
    expect(textResolutionForDpr(3)).toBe(3);
    expect(textResolutionForDpr(0.75)).toBe(1);
    expect(textResolutionForDpr(0)).toBe(1);
    expect(textResolutionForDpr(Number.NaN)).toBe(1);
  });

  it("calcula buffer físico arredondado para inteiros positivos", () => {
    expect(bufferSizeForDpr(1600, 900, 1.25)).toEqual({ width: 2000, height: 1125 });
    expect(bufferSizeForDpr(1000, 700, 2)).toEqual({ width: 2000, height: 1400 });
    expect(bufferSizeForDpr(912, 641.6, 1.25)).toEqual({ width: 1140, height: 802 });
    expect(bufferSizeForDpr(0, 0, 1)).toEqual({ width: 1, height: 1 });
  });

  it("converte scissor de câmera em CSS px para pixels físicos", () => {
    expect(scissorToBufferPixels(0, 0, 1600, 900, 1.25)).toEqual([0, 0, 2000, 1125]);
    expect(scissorToBufferPixels(10, 20, 100, 50, 2)).toEqual([20, 40, 200, 100]);
  });

  it("sincroniza Text aninhados em containers sem tocar em outros objetos", () => {
    const rootText = {
      type: "Text",
      style: { resolution: 1 },
      setResolution: vi.fn(function (this: { style: { resolution: number } }, r: number) {
        this.style.resolution = r;
      }),
    };
    const nestedText = {
      type: "Text",
      style: { resolution: 1 },
      setResolution: vi.fn(function (this: { style: { resolution: number } }, r: number) {
        this.style.resolution = r;
      }),
    };
    const alreadyOk = {
      type: "Text",
      style: { resolution: 2 },
      setResolution: vi.fn(),
    };
    const image = { type: "Image", list: undefined };
    const container = { type: "Container", list: [nestedText, alreadyOk, image] };

    syncTextResolution([rootText, container, null], 2);

    expect(rootText.setResolution).toHaveBeenCalledWith(2);
    expect(rootText.style.resolution).toBe(2);
    expect(nestedText.setResolution).toHaveBeenCalledWith(2);
    expect(alreadyOk.setResolution).not.toHaveBeenCalled();
  });
});
