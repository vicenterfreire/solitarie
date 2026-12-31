import type Phaser from "phaser";

/** Valor de Phaser.WEBGL (evita importar o runtime do Phaser para manter este módulo testável em Node). */
const WEBGL_RENDERER_TYPE = 2;

interface ScissorAdapterState {
  ratio: number;
  bindingFramebuffer: boolean;
}

interface TextLike {
  type: string;
  setResolution?: (resolution: number) => unknown;
  style?: { resolution?: number };
  list?: unknown[];
}

const SCISSOR_ADAPTERS = new WeakMap<Phaser.Renderer.WebGL.WebGLRenderer, ScissorAdapterState>();

export function currentDevicePixelRatio(): number {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio : 1;
  return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
}

/**
 * Textos usam resolução inteira >= DPR (supersampling com filtro LINEAR): evita
 * canvas de textura com dimensões fracionárias e mantém a fonte nítida em 1.25/1.5.
 */
export function textResolutionForDpr(dpr: number): number {
  if (!Number.isFinite(dpr) || dpr <= 0) return 1;
  return Math.max(1, Math.ceil(dpr - 1e-6));
}

/** Tamanho do buffer físico do canvas em pixels de dispositivo. */
export function bufferSizeForDpr(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round(cssWidth * dpr)),
    height: Math.max(1, Math.round(cssHeight * dpr)),
  };
}

/** Converte o rect de scissor da câmera (pixels CSS) para pixels físicos do framebuffer. */
export function scissorToBufferPixels(
  x: number,
  y: number,
  width: number,
  height: number,
  ratio: number,
): [number, number, number, number] {
  return [
    Math.round(x * ratio),
    Math.round(y * ratio),
    Math.round(width * ratio),
    Math.round(height * ratio),
  ];
}

export function syncTextResolution(root: readonly unknown[], resolution: number): void {
  for (const item of root) {
    if (!item || typeof item !== "object") continue;
    const node = item as TextLike;
    if (node.type === "Text" && typeof node.setResolution === "function") {
      if (node.style?.resolution !== resolution) node.setResolution(resolution);
    } else if (Array.isArray(node.list)) {
      syncTextResolution(node.list, resolution);
    }
  }
}

/**
 * Mantém toda a pilha de scissor em pixels físicos (inclusive currentScissor,
 * defaultScissor e drawingBufferHeight), para que setScissor/popScissor/resetScissor
 * originais do Phaser continuem consistentes sem misturar unidades.
 *
 * preRenderCamera chama pushScissor em pixels CSS (fora de setFramebuffer); dentro
 * de setFramebuffer os rects de scissor já vêm em pixels físicos do FBO.
 */
function ensureScissorAdapter(renderer: Phaser.Renderer.WebGL.WebGLRenderer): ScissorAdapterState {
  const existing = SCISSOR_ADAPTERS.get(renderer);
  if (existing) return existing;

  const state: ScissorAdapterState = { ratio: 1, bindingFramebuffer: false };
  const originalPushScissor = renderer.pushScissor.bind(renderer);
  const originalSetFramebuffer = renderer.setFramebuffer.bind(renderer);

  renderer.pushScissor = (x, y, width, height, drawingBufferHeight) => {
    if (state.ratio !== 1 && !state.bindingFramebuffer) {
      const [sx, sy, sw, sh] = scissorToBufferPixels(x, y, width, height, state.ratio);
      return originalPushScissor(sx, sy, sw, sh, drawingBufferHeight);
    }
    return originalPushScissor(x, y, width, height, drawingBufferHeight);
  };

  renderer.setFramebuffer = (framebuffer, updateScissor, setViewport, texture, clear) => {
    state.bindingFramebuffer = true;
    try {
      return originalSetFramebuffer(framebuffer, updateScissor, setViewport, texture, clear);
    } finally {
      state.bindingFramebuffer = false;
    }
  };

  SCISSOR_ADAPTERS.set(renderer, state);
  return state;
}

/**
 * Faz o jogo renderizar na resolução física da tela (devicePixelRatio) mesmo com
 * Phaser 3 Scale.RESIZE, que força canvas.width = CSS px e deixa o compositor do
 * navegador esticar a imagem (borrando cartas e textos em DPR 1.25/1.5/2).
 *
 * Mantém gameSize/baseSize, câmeras, layout e pointer em pixels CSS; ajusta apenas
 * o buffer físico do canvas, viewport/scissor/projeção WebGL e resolução dos Text.
 * Deve ser chamado após o ScaleManager processar o RESIZE (ex.: handleResize da cena).
 */
export function applyDisplayResolution(scene: Phaser.Scene): number {
  const game = scene.game;
  const dpr = currentDevicePixelRatio();
  const textResolution = textResolutionForDpr(dpr);
  const cssWidth = Math.max(1, scene.scale.gameSize.width);
  const cssHeight = Math.max(1, scene.scale.gameSize.height);

  for (const activeScene of game.scene.scenes) {
    if (activeScene.sys.displayList) {
      syncTextResolution(activeScene.sys.displayList.list, textResolution);
    }
  }

  const canvas = game.canvas;
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  scene.scale.updateBounds();
  scene.scale.displayScale.set(
    scene.scale.baseSize.width / Math.max(1, scene.scale.canvasBounds.width),
    scene.scale.baseSize.height / Math.max(1, scene.scale.canvasBounds.height),
  );

  if (game.renderer.type !== WEBGL_RENDERER_TYPE) return dpr;

  const renderer = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const { width: bufferWidth, height: bufferHeight } = bufferSizeForDpr(cssWidth, cssHeight, dpr);
  const backingStoreChanged = canvas.width !== bufferWidth || canvas.height !== bufferHeight;

  if (backingStoreChanged) {
    canvas.width = bufferWidth;
    canvas.height = bufferHeight;
  }

  ensureScissorAdapter(renderer).ratio = dpr;

  if (
    backingStoreChanged ||
    renderer.width !== bufferWidth ||
    renderer.height !== bufferHeight
  ) {
    renderer.resize(bufferWidth, bufferHeight);
  }
  renderer.setProjectionMatrix(cssWidth, cssHeight);

  return dpr;
}

/**
 * Observa mudanças de DPR sem resize de CSS px (ex.: arrastar a janela entre monitores
 * com escalas 100% e 125%). Retorna função de limpeza para o shutdown da cena.
 */
export function watchDisplayResolution(onChange: () => void): () => void {
  let query: MediaQueryList | null = null;
  let active = true;

  const subscribe = () => {
    if (!active || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    query = window.matchMedia(`(resolution: ${currentDevicePixelRatio()}dppx)`);
    query.addEventListener("change", handleChange, { once: true });
  };

  const handleChange = () => {
    query = null;
    if (!active) return;
    onChange();
    subscribe();
  };

  subscribe();

  return () => {
    active = false;
    query?.removeEventListener("change", handleChange);
    query = null;
  };
}
