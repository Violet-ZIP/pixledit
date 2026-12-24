import { BlendIfConfig, BlendMode } from '../types/editor';
import { clamp } from './color';
import { compositeLayerRust, isRustWasmReady } from './rustWasm';

const NATIVE_CANVAS_MODES = new Set<BlendMode>([
  'normal',
  'darken',
  'multiply',
  'color-burn',
  'lighten',
  'screen',
  'color-dodge',
  'overlay',
  'soft-light',
  'hard-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
]);

export function isNativeBlendMode(mode: BlendMode): boolean {
  return NATIVE_CANVAS_MODES.has(mode);
}

export function blendModeToCanvasOp(mode: BlendMode): GlobalCompositeOperation {
  if (mode === 'normal') return 'source-over';
  return mode as GlobalCompositeOperation;
}

export function hasBlendIf(cfg?: BlendIfConfig): boolean {
  if (!cfg) return false;
  return cfg.thisMin > 0 || cfg.thisMax < 255 || cfg.underMin > 0 || cfg.underMax < 255;
}

function calcBlendIfFactor(lum: number, minV: number, maxV: number, feather: number): number {
  let a = 1;
  if (minV > 0) {
    if (feather <= 0) {
      if (lum < minV) return 0;
    } else {
      const f = clamp((lum - (minV - feather)) / Math.max(1, feather * 2), 0, 1);
      a = Math.min(a, f);
    }
  }
  if (maxV < 255) {
    if (feather <= 0) {
      if (lum > maxV) return 0;
    } else {
      const f = clamp((maxV + feather - lum) / Math.max(1, feather * 2), 0, 1);
      a = Math.min(a, f);
    }
  }
  return a;
}

function blendChannel(mode: BlendMode, b: number, s: number): number {
  // b = backdrop (0..1), s = source (0..1)
  switch (mode) {
    case 'linear-burn':
      return clamp(b + s - 1, 0, 1);
    case 'linear-dodge':
      return clamp(b + s, 0, 1);
    case 'vivid-light':
      if (s <= 0.5) {
        return s === 0 ? 0 : clamp(1 - (1 - b) / (2 * s), 0, 1);
      }
      return s === 1 ? 1 : clamp(b / (2 * (1 - s)), 0, 1);
    case 'linear-light':
      return clamp(b + 2 * s - 1, 0, 1);
    case 'pin-light':
      return s <= 0.5 ? Math.min(b, 2 * s) : Math.max(b, 2 * (s - 0.5));
    case 'hard-mix':
      return b + s >= 1 ? 1 : 0;
    case 'subtract':
      return clamp(b - s, 0, 1);
    case 'divide':
      return s <= 0.001 ? 1 : clamp(b / s, 0, 1);
    case 'multiply':
      return b * s;
    case 'screen':
      return 1 - (1 - b) * (1 - s);
    case 'overlay':
      return b < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s);
    case 'darken':
      return Math.min(b, s);
    case 'lighten':
      return Math.max(b, s);
    case 'difference':
      return Math.abs(b - s);
    case 'exclusion':
      return b + s - 2 * b * s;
    default:
      return s;
  }
}

/**
 * Custom pixel-level compositor supporting ALL 27 Photoshop Blend Modes
 * (including Dissolve, Linear Burn, Linear Dodge, Darker/Lighter Color, Vivid/Linear/Pin Light,
 * Hard Mix, Subtract, Divide) AND Photoshop's Blend If luminosity sliders!
 */
export function compositeCustomBlend(
  dstCtx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  mode: BlendMode,
  opacity: number, // 0..1
  blendIf?: BlendIfConfig
): void {
  const w = dstCtx.canvas.width;
  const h = dstCtx.canvas.height;
  const dstImg = dstCtx.getImageData(0, 0, w, h);
  const srcImg = srcCanvas
    .getContext('2d', { willReadFrequently: true })!
    .getImageData(0, 0, w, h);

  const dst = dstImg.data;
  const src = srcImg.data;
  const useBlendIf = hasBlendIf(blendIf);

  // Route through compiled Rust/WASM 27-mode + Blend If engine when booted!
  if (isRustWasmReady()) {
    const ok = compositeLayerRust(
      dst,
      src,
      w,
      h,
      mode,
      opacity,
      blendIf?.thisMin ?? 0,
      blendIf?.thisMax ?? 255,
      blendIf?.underMin ?? 0,
      blendIf?.underMax ?? 255,
      blendIf?.thisFeather ?? 12
    );
    if (ok) {
      dstCtx.putImageData(dstImg, 0, 0);
      return;
    }
  }

  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967295;
  };

  for (let i = 0; i < dst.length; i += 4) {
    let sa = (src[i + 3] / 255) * opacity;
    if (sa <= 0.0001) continue;

    const sr = src[i];
    const sg = src[i + 1];
    const sb = src[i + 2];
    const br = dst[i];
    const bg = dst[i + 1];
    const bb = dst[i + 2];
    const ba = dst[i + 3] / 255;

    if (useBlendIf && blendIf) {
      const sLum = sr * 0.299 + sg * 0.587 + sb * 0.114;
      const bLum = br * 0.299 + bg * 0.587 + bb * 0.114;
      const f1 = calcBlendIfFactor(sLum, blendIf.thisMin, blendIf.thisMax, blendIf.thisFeather);
      const f2 = calcBlendIfFactor(bLum, blendIf.underMin, blendIf.underMax, blendIf.underFeather);
      sa *= f1 * f2;
      if (sa <= 0.0001) continue;
    }

    if (mode === 'dissolve') {
      if (rand() > sa) continue;
      dst[i] = sr;
      dst[i + 1] = sg;
      dst[i + 2] = sb;
      dst[i + 3] = 255;
      continue;
    }

    let rr = sr;
    let rg = sg;
    let rb = sb;

    if (ba > 0.001) {
      if (mode === 'darker-color') {
        const sLum = sr * 0.299 + sg * 0.587 + sb * 0.114;
        const bLum = br * 0.299 + bg * 0.587 + bb * 0.114;
        if (bLum < sLum) {
          rr = br;
          rg = bg;
          rb = bb;
        }
      } else if (mode === 'lighter-color') {
        const sLum = sr * 0.299 + sg * 0.587 + sb * 0.114;
        const bLum = br * 0.299 + bg * 0.587 + bb * 0.114;
        if (bLum > sLum) {
          rr = br;
          rg = bg;
          rb = bb;
        }
      } else if (mode !== 'normal') {
        rr = Math.round(blendChannel(mode, br / 255, sr / 255) * 255);
        rg = Math.round(blendChannel(mode, bg / 255, sg / 255) * 255);
        rb = Math.round(blendChannel(mode, bb / 255, sb / 255) * 255);
      }
    }

    const outA = sa + ba * (1 - sa);
    if (outA > 0) {
      dst[i] = Math.round(((rr * sa + br * ba * (1 - sa)) / outA));
      dst[i + 1] = Math.round(((rg * sa + bg * ba * (1 - sa)) / outA));
      dst[i + 2] = Math.round(((rb * sa + bb * ba * (1 - sa)) / outA));
      dst[i + 3] = Math.round(outA * 255);
    }
  }

  dstCtx.putImageData(dstImg, 0, 0);
}
