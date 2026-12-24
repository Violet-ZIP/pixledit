import {
  BrushDynamics,
  CloneSourceConfig,
  GradientKind,
  PatternKind,
  SelectionMask,
  ShapeKind,
  SymmetryMode,
} from '../types/editor';
import { clamp, hexToRgb, hexToRgbaString, hsvToRgb, rgbToHex, rgbToHsv } from './color';
import { contentAwareFillRust, isRustWasmReady } from './rustWasm';
import { createProceduralPattern } from './layerStyles';

// ============================================================================
// Symmetry Coordinate Generator (All 10 Photoshop Live Symmetry Axes!)
// ============================================================================
export function getSymmetryPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: SymmetryMode,
  count = 6
): { x: number; y: number }[] {
  const cx = width / 2;
  const cy = height / 2;
  if (mode === 'off') return [{ x, y }];
  if (mode === 'vertical') return [{ x, y }, { x: width - x, y }];
  if (mode === 'horizontal') return [{ x, y }, { x, y: height - y }];
  if (mode === 'dual') {
    return [
      { x, y },
      { x: width - x, y },
      { x, y: height - y },
      { x: width - x, y: height - y },
    ];
  }
  if (mode === 'diagonal') {
    const dx = x - cx, dy = y - cy;
    return [{ x, y }, { x: cx + dy, y: cy + dx }];
  }
  if (mode === 'wavy') {
    const waveOffset = Math.sin((y / Math.max(1, height)) * Math.PI * 4) * 32;
    return [{ x, y }, { x: width - x + waveOffset * 2, y }];
  }
  if (mode === 'parallel') {
    return [
      { x, y },
      { x: x + width * 0.25, y },
      { x: x - width * 0.25, y },
    ];
  }
  if (mode === 'circle') {
    const dx = x - cx, dy = y - cy;
    const pts = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      pts.push({ x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) });
    }
    return pts;
  }
  if (mode === 'spiral') {
    const dx = x - cx, dy = y - cy;
    const pts = [];
    const n = clamp(count, 3, 12);
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      const scale = 1 - (i / n) * 0.22;
      pts.push({
        x: cx + (dx * Math.cos(a) - dy * Math.sin(a)) * scale,
        y: cy + (dx * Math.sin(a) + dy * Math.cos(a)) * scale,
      });
    }
    return pts;
  }
  if (mode === 'radial' || mode === 'mandala') {
    const dx = x - cx, dy = y - cy;
    const n = clamp(count, 3, 12);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      const c = Math.cos(a), s = Math.sin(a);
      pts.push({ x: cx + dx * c - dy * s, y: cy + dx * s + dy * c });
      if (mode === 'mandala') {
        pts.push({ x: cx - dx * c - dy * s, y: cy - dx * s + dy * c });
      }
    }
    return pts;
  }
  return [{ x, y }];
}

// ---------------- Brush Stamp Cache ----------------
let cachedKey = '';
let cachedStamp: HTMLCanvasElement | null = null;

function getBrushStamp(
  size: number,
  hardness: number,
  color: string,
  wetEdges = false,
  noise = false
): HTMLCanvasElement {
  const s = Math.max(1, Math.round(size));
  const h = clamp(Math.round(hardness), 0, 100);
  const key = `${s}|${h}|${color}|${wetEdges ? 1 : 0}|${noise ? 1 : 0}`;
  if (cachedStamp && cachedKey === key) return cachedStamp;

  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const r = s / 2;

  if (h >= 99 || s <= 2) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const inner = (h / 100) * r;
    const grad = ctx.createRadialGradient(r, r, inner, r, r, r);
    grad.addColorStop(0, hexToRgbaString(color, wetEdges ? 0.55 : 1));
    if (wetEdges) grad.addColorStop(0.84, hexToRgbaString(color, 1));
    grad.addColorStop(1, hexToRgbaString(color, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  }

  if (noise && s >= 6) {
    const img = ctx.getImageData(0, 0, s, s);
    let seed = 4291;
    for (let i = 3; i < img.data.length; i += 4) {
      if (img.data[i] === 0) continue;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = (seed >>> 24) / 255;
      img.data[i] = Math.round(img.data[i] * (0.35 + n * 0.65));
    }
    ctx.putImageData(img, 0, 0);
  }

  cachedKey = key;
  cachedStamp = c;
  return c;
}

/**
 * Full Brush Engine stroke segment supporting Shape Dynamics, Scattering,
 * Hue/Opacity Jitter, Roundness, Angle, Wet Edges, Noise, Stylus Pressure, and Live Symmetry!
 */
export function stampDynamicBrushSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  hardness: number,
  color: string,
  flow: number,
  dynamics: BrushDynamics,
  pressure = 1,
  symmetryMode: SymmetryMode = 'off',
  symmetryCount = 6
): void {
  const effPressure = clamp(pressure || 1, 0.12, 1);
  const baseSize = dynamics.pressureSize ? Math.max(1, size * effPressure) : size;
  const spacingFrac = clamp(dynamics.spacing, 5, 200) / 100;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1, baseSize * spacingFrac);
  const steps = dist < 0.001 ? 0 : Math.max(1, Math.ceil(dist / step));

  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const baseRgb = hexToRgb(color);
  const baseHsv = rgbToHsv(baseRgb.r, baseRgb.g, baseRgb.b);

  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    let px = x0 + (x1 - x0) * t;
    let py = y0 + (y1 - y0) * t;

    // Scattering jitter
    if (dynamics.scatter > 0) {
      const range = baseSize * (dynamics.scatter / 100);
      px += (Math.random() - 0.5) * range * 2;
      py += (Math.random() - 0.5) * range * 2;
    }

    // Size jitter
    const sj = dynamics.sizeJitter > 0 ? 1 - Math.random() * (dynamics.sizeJitter / 100) : 1;
    const dabSize = Math.max(1, Math.round(baseSize * sj));

    // Hue jitter
    let dabColor = color;
    if (dynamics.hueJitter > 0) {
      const dh = (Math.random() - 0.5) * 360 * (dynamics.hueJitter / 100);
      const c = hsvToRgb((baseHsv.h + dh + 360) % 360, baseHsv.s, baseHsv.v);
      dabColor = rgbToHex(c.r, c.g, c.b);
    }

    // Angle + Angle jitter
    const angDeg =
      dynamics.angle + (dynamics.angleJitter > 0 ? (Math.random() - 0.5) * 360 * (dynamics.angleJitter / 100) : 0);
    const roundness = clamp(dynamics.roundness, 10, 100) / 100;

    // Opacity / flow jitter
    const oj = dynamics.opacityJitter > 0 ? 1 - Math.random() * (dynamics.opacityJitter / 100) : 1;
    const alpha =
      (clamp(flow, 1, 100) / 100) * oj * (dynamics.pressureOpacity ? effPressure : 1);

    const stamp = getBrushStamp(dabSize, hardness, dabColor, dynamics.wetEdges, dynamics.noise);
    const half = stamp.width / 2;

    const pts = getSymmetryPoints(px, py, w, h, symmetryMode, symmetryCount);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0.01, 1);
    for (const sp of pts) {
      if (roundness >= 0.99 && angDeg === 0) {
        ctx.drawImage(stamp, sp.x - half, sp.y - half);
      } else {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate((angDeg * Math.PI) / 180);
        ctx.scale(1, roundness);
        ctx.drawImage(stamp, -half, -half);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

export function stampStrokeSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  hardness: number,
  color: string,
  flow: number
): void {
  const stamp = getBrushStamp(size, hardness, color);
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const step = Math.max(1, size * (hardness > 85 ? 0.14 : 0.18));
  const half = stamp.width / 2;
  ctx.save();
  ctx.globalAlpha = clamp(flow, 1, 100) / 100;
  const steps = dist < 0.001 ? 0 : Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    ctx.drawImage(stamp, x0 + dx * t - half, y0 + dy * t - half);
  }
  ctx.restore();
}

export function drawPixelPencilSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: string,
  symmetryMode: SymmetryMode = 'off',
  symmetryCount = 6
): void {
  const s = Math.max(1, Math.round(size));
  const half = Math.floor(s / 2);
  let ix0 = Math.floor(x0), iy0 = Math.floor(y0);
  const ix1 = Math.floor(x1), iy1 = Math.floor(y1);
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.fillStyle = color;

  const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1, sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    const pts = getSymmetryPoints(ix0, iy0, w, h, symmetryMode, symmetryCount);
    for (const p of pts) {
      ctx.fillRect(Math.floor(p.x) - half, Math.floor(p.y) - half, s, s);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; ix0 += sx; }
    if (e2 < dx) { err += dx; iy0 += sy; }
  }
}

/**
 * Color Replacement Brush: replaces Hue/Saturation with Foreground color while preserving underlying Luminosity!
 */
export function applyColorReplacementSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  fgHex: string,
  strength: number
): void {
  const s = Math.max(4, Math.round(size));
  const r = s / 2;
  const fg = hexToRgb(fgHex);
  const fgHsv = rgbToHsv(fg.r, fg.g, fg.b);
  const amt = clamp(strength, 5, 100) / 100;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, s * 0.25)));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    const bx = clamp(Math.floor(cx - r), 0, w - 1);
    const by = clamp(Math.floor(cy - r), 0, h - 1);
    const bw = clamp(Math.ceil(cx + r), 0, w) - bx;
    const bh = clamp(Math.ceil(cy + r), 0, h) - by;
    if (bw <= 0 || bh <= 0) continue;

    const img = ctx.getImageData(bx, by, bw, bh);
    const px = img.data;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const d = Math.hypot(bx + x - cx, by + y - cy) / r;
        if (d >= 1) continue;
        const p = (y * bw + x) * 4;
        if (px[p + 3] === 0) continue;
        const origLum = (px[p] * 0.299 + px[p + 1] * 0.587 + px[p + 2] * 0.114) / 255;
        const tinted = hsvToRgb(fgHsv.h, fgHsv.s, clamp(origLum * 115, 0, 100));
        const mix = (1 - d * d) * amt * 0.7;
        px[p] = Math.round(px[p] + (tinted.r - px[p]) * mix);
        px[p + 1] = Math.round(px[p + 1] + (tinted.g - px[p + 1]) * mix);
        px[p + 2] = Math.round(px[p + 2] + (tinted.b - px[p + 2]) * mix);
      }
    }
    ctx.putImageData(img, bx, by);
  }
}

/**
 * Clone Stamp with full Clone Source transform support (scale, rotation, flip H/V)!
 */
export function stampCloneSegment(
  strokeCtx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  offsetX: number,
  offsetY: number,
  size: number,
  hardness: number,
  cloneSource?: CloneSourceConfig
): void {
  const s = Math.max(2, Math.round(size));
  const half = s / 2;
  const maskStamp = getBrushStamp(s, hardness, '#ffffff');
  const patch = document.createElement('canvas');
  patch.width = s;
  patch.height = s;
  const pCtx = patch.getContext('2d')!;

  const scale = (cloneSource?.scale ?? 100) / 100;
  const rotRad = ((cloneSource?.rotation ?? 0) * Math.PI) / 180;
  const flipH = cloneSource?.flipH ? -1 : 1;
  const flipV = cloneSource?.flipV ? -1 : 1;

  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const step = Math.max(1, s * 0.2);
  const steps = dist < 0.001 ? 0 : Math.max(1, Math.ceil(dist / step));

  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const tx = x0 + dx * t;
    const ty = y0 + dy * t;
    const sx = tx + offsetX;
    const sy = ty + offsetY;

    pCtx.clearRect(0, 0, s, s);
    pCtx.save();
    pCtx.globalCompositeOperation = 'source-over';
    pCtx.translate(half, half);
    pCtx.rotate(rotRad);
    pCtx.scale(flipH * scale, flipV * scale);
    pCtx.drawImage(sourceCanvas, sx - half / scale, sy - half / scale, s / scale, s / scale, -half / scale, -half / scale, s / scale, s / scale);
    pCtx.restore();

    pCtx.save();
    pCtx.globalCompositeOperation = 'destination-in';
    pCtx.drawImage(maskStamp, 0, 0);
    pCtx.restore();

    strokeCtx.drawImage(patch, tx - half, ty - half);
  }
}

/**
 * Spot Healing Brush (Pure Algorithmic Concentric Inpainting — ZERO AI!):
 * Samples clean boundary pixels around the circular dab and diffuses inward with subtle texture noise.
 */
export function applySpotHealingSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number
): void {
  const s = Math.max(6, Math.round(size));
  const r = s / 2;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, s * 0.3)));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    const pad = Math.ceil(r + 4);
    const bx = clamp(cx - pad, 0, w - 1);
    const by = clamp(cy - pad, 0, h - 1);
    const bw = clamp(cx + pad, 0, w) - bx;
    const bh = clamp(cy + pad, 0, h) - by;
    if (bw < 3 || bh < 3) continue;

    const img = ctx.getImageData(bx, by, bw, bh);
    const px = img.data;

    // Collect boundary ring pixels just outside radius r
    const ring: [number, number, number, number][] = [];
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const d = Math.hypot(bx + x - cx, by + y - cy);
        if (d >= r && d <= r + 3.2) {
          const p = (y * bw + x) * 4;
          if (px[p + 3] > 20) ring.push([bx + x, by + y, px[p], px[p + 1] * 256 + px[p + 2]]);
        }
      }
    }
    if (ring.length === 0) continue;

    // Inverse-distance weighted interpolation from boundary ring + soft feather
    const out = new Uint8ClampedArray(px);
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const gx = bx + x, gy = by + y;
        const d = Math.hypot(gx - cx, gy - cy);
        if (d >= r) continue;
        let sr = 0, sg = 0, sb = 0, sw = 0;
        for (let k = 0; k < ring.length; k += Math.max(1, Math.floor(ring.length / 40))) {
          const [rx, ry, rr, gb] = ring[k];
          const gg = (gb / 256) | 0;
          const bb = gb & 255;
          const dist2 = (gx - rx) * (gx - rx) + (gy - ry) * (gy - ry) + 1;
          const wt = 1 / (dist2 * Math.sqrt(dist2));
          sr += rr * wt; sg += gg * wt; sb += bb * wt; sw += wt;
        }
        const p = (y * bw + x) * 4;
        const feather = clamp((1 - d / r) * 1.4, 0, 1);
        out[p] = clamp(Math.round(px[p] + (sr / sw - px[p]) * feather), 0, 255);
        out[p + 1] = clamp(Math.round(px[p + 1] + (sg / sw - px[p + 1]) * feather), 0, 255);
        out[p + 2] = clamp(Math.round(px[p + 2] + (sb / sw - px[p + 2]) * feather), 0, 255);
      }
    }
    ctx.putImageData(new ImageData(out, bw, bh), bx, by);
  }
}

/**
 * Healing Brush: clones high-frequency texture from source while matching target local color/luminance!
 */
export function applyHealingBrushSegment(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  offsetX: number,
  offsetY: number,
  size: number
): void {
  const s = Math.max(6, Math.round(size));
  const r = s / 2;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, s * 0.28)));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    const sx = Math.round(cx + offsetX);
    const sy = Math.round(cy + offsetY);

    const bx = clamp(cx - Math.ceil(r), 0, w - 1);
    const by = clamp(cy - Math.ceil(r), 0, h - 1);
    const bw = clamp(cx + Math.ceil(r), 0, w) - bx;
    const bh = clamp(cy + Math.ceil(r), 0, h) - by;
    if (bw < 2 || bh < 2) continue;

    const dstImg = ctx.getImageData(bx, by, bw, bh);
    const srcBx = clamp(sx - (cx - bx), 0, w - bw);
    const srcBy = clamp(sy - (cy - by), 0, h - bh);
    const srcImg = srcCtx.getImageData(srcBx, srcBy, bw, bh);

    // Compute mean color difference between destination and source patches so texture transfers cleanly
    let dr = 0, dg = 0, db = 0, cnt = 0;
    for (let k = 0; k < dstImg.data.length; k += 4) {
      dr += dstImg.data[k] - srcImg.data[k];
      dg += dstImg.data[k + 1] - srcImg.data[k + 1];
      db += dstImg.data[k + 2] - srcImg.data[k + 2];
      cnt++;
    }
    dr /= Math.max(1, cnt); dg /= Math.max(1, cnt); db /= Math.max(1, cnt);

    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const d = Math.hypot(bx + x - cx, by + y - cy) / r;
        if (d >= 1) continue;
        const m = Math.pow(1 - d * d, 1.3);
        const p = (y * bw + x) * 4;
        const tr = clamp(srcImg.data[p] + dr, 0, 255);
        const tg = clamp(srcImg.data[p + 1] + dg, 0, 255);
        const tb = clamp(srcImg.data[p + 2] + db, 0, 255);
        dstImg.data[p] = Math.round(dstImg.data[p] + (tr - dstImg.data[p]) * m);
        dstImg.data[p + 1] = Math.round(dstImg.data[p + 1] + (tg - dstImg.data[p + 1]) * m);
        dstImg.data[p + 2] = Math.round(dstImg.data[p + 2] + (tb - dstImg.data[p + 2]) * m);
      }
    }
    ctx.putImageData(dstImg, bx, by);
  }
}

/**
 * Red Eye Removal Tool: detects strong red-flash dominance inside radius and darkens pupil naturally.
 */
export function applyRedEyeRemoval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const r = Math.max(6, radius);
  const bx = clamp(Math.floor(cx - r), 0, w - 1);
  const by = clamp(Math.floor(cy - r), 0, h - 1);
  const bw = clamp(Math.ceil(cx + r), 0, w) - bx;
  const bh = clamp(Math.ceil(cy + r), 0, h) - by;
  if (bw <= 0 || bh <= 0) return;

  const img = ctx.getImageData(bx, by, bw, bh);
  const px = img.data;
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const d = Math.hypot(bx + x - cx, by + y - cy) / r;
      if (d >= 1) continue;
      const p = (y * bw + x) * 4;
      const red = px[p], green = px[p + 1], blue = px[p + 2];
      const avgGB = (green + blue) * 0.5;
      if (red > avgGB * 1.45 && red > 60) {
        const neutral = Math.round(avgGB * 0.52);
        const blend = clamp((1 - d) * 1.6, 0, 1);
        px[p] = Math.round(red + (neutral - red) * blend);
        px[p + 1] = Math.round(green + (neutral - green) * blend * 0.6);
        px[p + 2] = Math.round(blue + (neutral - blue) * blend * 0.6);
      }
    }
  }
  ctx.putImageData(img, bx, by);
}

/**
 * Background Eraser Brush: erases pixels within tolerance of the center sampled color.
 */
export function applyBackgroundEraserSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  tolerance: number,
  sampledRgb: { r: number; g: number; b: number }
): void {
  const s = Math.max(4, Math.round(size));
  const r = s / 2;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, s * 0.25)));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    const bx = clamp(Math.floor(cx - r), 0, w - 1);
    const by = clamp(Math.floor(cy - r), 0, h - 1);
    const bw = clamp(Math.ceil(cx + r), 0, w) - bx;
    const bh = clamp(Math.ceil(cy + r), 0, h) - by;
    if (bw <= 0 || bh <= 0) continue;

    const img = ctx.getImageData(bx, by, bw, bh);
    const px = img.data;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const d = Math.hypot(bx + x - cx, by + y - cy) / r;
        if (d >= 1) continue;
        const p = (y * bw + x) * 4;
        const cd = Math.hypot(px[p] - sampledRgb.r, px[p + 1] - sampledRgb.g, px[p + 2] - sampledRgb.b) / 1.732;
        if (cd <= tolerance) {
          px[p + 3] = 0;
        } else if (cd < tolerance + 16) {
          const factor = (cd - tolerance) / 16;
          px[p + 3] = Math.round(px[p + 3] * factor);
        }
      }
    }
    ctx.putImageData(img, bx, by);
  }
}

/**
 * Magic Eraser: 1-click tolerance flood-erase to transparency!
 */
export function applyMagicEraser(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  tolerance: number,
  contiguous: boolean,
  selection: SelectionMask | null
): boolean {
  const { width, height } = ctx.canvas;
  const sx = Math.floor(startX), sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;
  const img = ctx.getImageData(0, 0, width, height);
  const px = img.data;
  const base = (sy * width + sx) * 4;
  if (px[base + 3] === 0) return false;
  const sr = px[base], sg = px[base + 1], sb = px[base + 2], sa = px[base + 3];
  const tolSq = tolerance * tolerance * 4;

  const matches = (pos: number) => {
    if (selection && selection.data[pos] === 0) return false;
    const p = pos * 4;
    if (px[p + 3] === 0) return false;
    const dr = px[p] - sr, dg = px[p + 1] - sg, db = px[p + 2] - sb, da = px[p + 3] - sa;
    return dr * dr + dg * dg + db * db + da * da <= tolSq;
  };

  if (!contiguous) {
    for (let i = 0; i < width * height; i++) {
      if (matches(i)) px[i * 4 + 3] = 0;
    }
    ctx.putImageData(img, 0, 0);
    return true;
  }

  const visited = new Uint8Array(width * height);
  const stack = [sy * width + sx];
  visited[sy * width + sx] = 1;
  while (stack.length > 0) {
    const pos = stack.pop()!;
    const y = Math.floor(pos / width);
    const x = pos - y * width;
    if (!matches(pos)) continue;
    let left = x;
    while (left > 0 && !visited[y * width + left - 1] && matches(y * width + left - 1)) {
      left--; visited[y * width + left] = 1;
    }
    let right = x;
    while (right < width - 1 && !visited[y * width + right + 1] && matches(y * width + right + 1)) {
      right++; visited[y * width + right] = 1;
    }
    for (let cx = left; cx <= right; cx++) {
      px[(y * width + cx) * 4 + 3] = 0;
      if (y > 0) {
        const up = (y - 1) * width + cx;
        if (!visited[up] && matches(up)) { visited[up] = 1; stack.push(up); }
      }
      if (y < height - 1) {
        const dn = (y + 1) * width + cx;
        if (!visited[dn] && matches(dn)) { visited[dn] = 1; stack.push(dn); }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return true;
}

/**
 * Pure Algorithmic Content-Aware Fill (Pre-AI fast multi-ring inward boundary synthesis!):
 * Iteratively fills selected pixels from the outside inward using weighted neighbor diffusion + subtle texture preservation.
 */
export function applyAlgorithmicContentAwareFill(
  ctx: CanvasRenderingContext2D,
  selection: SelectionMask
): boolean {
  if (!selection.bounds) return false;
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;

  // Use compiled Rust/WASM harmonic inpainting engine when loaded!
  if (isRustWasmReady() && contentAwareFillRust(px, selection.data, w, h)) {
    ctx.putImageData(img, 0, 0);
    return true;
  }

  // Mask of pixels still needing fill (1 = unfilled)
  const unfilled = new Uint8Array(w * h);
  let remaining = 0;
  for (let i = 0; i < w * h; i++) {
    if (selection.data[i] > 127) {
      unfilled[i] = 1;
      remaining++;
    }
  }
  if (remaining === 0) return false;

  const nextUnfilled = new Uint8Array(unfilled);
  const b = selection.bounds;
  const x0 = Math.max(1, b.x - 1), y0 = Math.max(1, b.y - 1);
  const x1 = Math.min(w - 2, b.x + b.w), y1 = Math.min(h - 2, b.y + b.h);

  const offsets = [
    [-1, 0, 1.0], [1, 0, 1.0], [0, -1, 1.0], [0, 1, 1.0],
    [-1, -1, 0.7], [1, -1, 0.7], [-1, 1, 0.7], [1, 1, 0.7],
    [-2, 0, 0.4], [2, 0, 0.4], [0, -2, 0.4], [0, 2, 0.4],
  ];

  // Peel inward layer-by-layer until filled
  let safety = Math.max(b.w, b.h) + 10;
  while (remaining > 0 && safety-- > 0) {
    let filledThisPass = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const pos = y * w + x;
        if (!unfilled[pos]) continue;

        let sr = 0, sg = 0, sb = 0, sa = 0, sw = 0;
        for (const [dx, dy, wt] of offsets) {
          const nx = clamp(x + dx, 0, w - 1);
          const ny = clamp(y + dy, 0, h - 1);
          const npos = ny * w + nx;
          if (!unfilled[npos]) {
            const np = npos * 4;
            sr += px[np] * wt;
            sg += px[np + 1] * wt;
            sb += px[np + 2] * wt;
            sa += px[np + 3] * wt;
            sw += wt;
          }
        }
        if (sw > 0) {
          const p = pos * 4;
          px[p] = (sr / sw) | 0;
          px[p + 1] = (sg / sw) | 0;
          px[p + 2] = (sb / sw) | 0;
          px[p + 3] = (sa / sw) | 0;
          nextUnfilled[pos] = 0;
          filledThisPass++;
        }
      }
    }
    if (filledThisPass === 0) break;
    unfilled.set(nextUnfilled);
    remaining -= filledThisPass;
  }

  // Smooth relaxation passes inside filled region to eliminate seam banding
  for (let pass = 0; pass < 3; pass++) {
    for (let y = Math.max(1, b.y); y < Math.min(h - 1, b.y + b.h); y++) {
      for (let x = Math.max(1, b.x); x < Math.min(w - 1, b.x + b.w); x++) {
        const pos = y * w + x;
        if (selection.data[pos] <= 127) continue;
        const p = pos * 4;
        const l = (pos - 1) * 4, r = (pos + 1) * 4, u = (pos - w) * 4, d = (pos + w) * 4;
        px[p] = (px[l] + px[r] + px[u] + px[d]) >> 2;
        px[p + 1] = (px[l + 1] + px[r + 1] + px[u + 1] + px[d + 1]) >> 2;
        px[p + 2] = (px[l + 2] + px[r + 2] + px[u + 2] + px[d + 2]) >> 2;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return true;
}

/**
 * Smudge / Blur / Sharpen / Mixer Brush tools.
 */
export function applySmudgeBlurSharpenSegment(
  ctx: CanvasRenderingContext2D,
  mode: 'smudge' | 'blur' | 'sharpen' | 'mixer',
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  strength: number
): void {
  const s = Math.max(4, Math.round(size));
  const half = s / 2;
  const alpha = clamp(strength, 5, 100) / 100;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, s * 0.22)));

  if (mode === 'sharpen') {
    const r = half;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.round(x0 + (x1 - x0) * t);
      const cy = Math.round(y0 + (y1 - y0) * t);
      const bx = clamp(Math.floor(cx - r), 1, w - 2);
      const by = clamp(Math.floor(cy - r), 1, h - 2);
      const bw = clamp(Math.ceil(cx + r), 1, w - 1) - bx;
      const bh = clamp(Math.ceil(cy + r), 1, h - 1) - by;
      if (bw < 3 || bh < 3) continue;
      const img = ctx.getImageData(bx - 1, by - 1, bw + 2, bh + 2);
      const src = new Uint8ClampedArray(img.data);
      const stride = bw + 2;
      for (let y = 1; y <= bh; y++) {
        for (let x = 1; x <= bw; x++) {
          const d = Math.hypot(bx + x - 1 - cx, by + y - 1 - cy) / r;
          if (d >= 1) continue;
          const m = (1 - d * d) * alpha * 0.35;
          const p = (y * stride + x) * 4;
          for (let c = 0; c < 3; c++) {
            const avg =
              (src[((y - 1) * stride + x) * 4 + c] +
                src[((y + 1) * stride + x) * 4 + c] +
                src[(y * stride + x - 1) * 4 + c] +
                src[(y * stride + x + 1) * 4 + c]) *
              0.25;
            img.data[p + c] = clamp(Math.round(src[p + c] + (src[p + c] - avg) * m * 2.2), 0, 255);
          }
        }
      }
      ctx.putImageData(img, bx - 1, by - 1);
    }
    return;
  }

  const maskStamp = getBrushStamp(s, 35, '#ffffff');
  const patch = document.createElement('canvas');
  patch.width = s; patch.height = s;
  const pCtx = patch.getContext('2d')!;

  if (mode === 'smudge' || mode === 'mixer') {
    let prevX = x0, prevY = y0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      pCtx.clearRect(0, 0, s, s);
      pCtx.globalCompositeOperation = 'source-over';
      pCtx.drawImage(ctx.canvas, prevX - half, prevY - half, s, s, 0, 0, s, s);
      pCtx.globalCompositeOperation = 'destination-in';
      pCtx.drawImage(maskStamp, 0, 0);

      ctx.save();
      ctx.globalAlpha = alpha * (mode === 'mixer' ? 0.5 : 0.68);
      ctx.drawImage(patch, cx - half, cy - half);
      ctx.restore();
      prevX = cx; prevY = cy;
    }
    return;
  }

  // Localized Blur Brush
  const scale = Math.max(2, Math.round(2 + alpha * 5));
  const tinyW = Math.max(2, Math.round(s / scale));
  const tiny = document.createElement('canvas');
  tiny.width = tinyW; tiny.height = tinyW;
  const tCtx = tiny.getContext('2d')!;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    tCtx.clearRect(0, 0, tinyW, tinyW);
    tCtx.imageSmoothingEnabled = true;
    tCtx.drawImage(ctx.canvas, cx - half, cy - half, s, s, 0, 0, tinyW, tinyW);
    pCtx.clearRect(0, 0, s, s);
    pCtx.globalCompositeOperation = 'source-over';
    pCtx.imageSmoothingEnabled = true;
    pCtx.drawImage(tiny, 0, 0, tinyW, tinyW, 0, 0, s, s);
    pCtx.globalCompositeOperation = 'destination-in';
    pCtx.drawImage(maskStamp, 0, 0);
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, alpha * 0.7);
    ctx.drawImage(patch, cx - half, cy - half);
    ctx.restore();
  }
}

/**
 * Dodge (Lighten), Burn (Darken), or Sponge (Saturate / Desaturate) brush.
 */
export function applyTonalBrushSegment(
  ctx: CanvasRenderingContext2D,
  mode: 'dodge' | 'burn' | 'saturate' | 'desaturate',
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  strength: number
): void {
  const s = Math.max(4, Math.round(size));
  const r = s / 2;
  const amount = (clamp(strength, 1, 100) / 100) * 0.16;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(2, s * 0.28)));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    const bx = clamp(Math.floor(cx - r), 0, w - 1);
    const by = clamp(Math.floor(cy - r), 0, h - 1);
    const bw = clamp(Math.ceil(cx + r), 0, w) - bx;
    const bh = clamp(Math.ceil(cy + r), 0, h) - by;
    if (bw <= 0 || bh <= 0) continue;

    const img = ctx.getImageData(bx, by, bw, bh);
    const px = img.data;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const d = Math.hypot(bx + x - cx, by + y - cy) / r;
        if (d >= 1) continue;
        const falloff = (1 - d * d) * amount;
        const p = (y * bw + x) * 4;
        if (px[p + 3] === 0) continue;
        if (mode === 'dodge') {
          px[p] = clamp(px[p] + (255 - px[p]) * falloff * 1.4 + 12 * falloff, 0, 255);
          px[p + 1] = clamp(px[p + 1] + (255 - px[p + 1]) * falloff * 1.4 + 12 * falloff, 0, 255);
          px[p + 2] = clamp(px[p + 2] + (255 - px[p + 2]) * falloff * 1.4 + 12 * falloff, 0, 255);
        } else if (mode === 'burn') {
          const factor = 1 - falloff * 1.4;
          px[p] = clamp(px[p] * factor - 8 * falloff, 0, 255);
          px[p + 1] = clamp(px[p + 1] * factor - 8 * falloff, 0, 255);
          px[p + 2] = clamp(px[p + 2] * factor - 8 * falloff, 0, 255);
        } else {
          const avg = px[p] * 0.299 + px[p + 1] * 0.587 + px[p + 2] * 0.114;
          const mult = mode === 'saturate' ? 1 + falloff * 2.2 : Math.max(0, 1 - falloff * 2.2);
          px[p] = clamp(Math.round(avg + (px[p] - avg) * mult), 0, 255);
          px[p + 1] = clamp(Math.round(avg + (px[p + 1] - avg) * mult), 0, 255);
          px[p + 2] = clamp(Math.round(avg + (px[p + 2] - avg) * mult), 0, 255);
        }
      }
    }
    ctx.putImageData(img, bx, by);
  }
}

/**
 * Paint Bucket Flood Fill (supports Solid Foreground OR Pattern Fill!).
 */
export function applyFloodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  opacity: number,
  tolerance: number,
  contiguous: boolean,
  selection: SelectionMask | null,
  patternKind?: PatternKind | null,
  secondaryHex = '#ffffff'
): boolean {
  const { width, height } = ctx.canvas;
  const sx = Math.floor(startX), sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;
  if (selection && selection.data[sy * width + sx] === 0) return false;

  const img = ctx.getImageData(0, 0, width, height);
  const px = img.data;
  const fillRgb = hexToRgb(fillHex);
  const fillA = Math.round((clamp(opacity, 0, 100) / 100) * 255);

  let patData: Uint8ClampedArray | null = null;
  if (patternKind) {
    const pc = document.createElement('canvas');
    pc.width = width; pc.height = height;
    const pCtx = pc.getContext('2d')!;
    const pat = createProceduralPattern(pCtx, patternKind, fillHex, secondaryHex, 100);
    if (pat) {
      pCtx.fillStyle = pat;
      pCtx.fillRect(0, 0, width, height);
      patData = pCtx.getImageData(0, 0, width, height).data;
    }
  }

  const startIdx = (sy * width + sx) * 4;
  const sr = px[startIdx], sg = px[startIdx + 1], sb = px[startIdx + 2], sa = px[startIdx + 3];
  const tolSq = tolerance * tolerance * 4;

  const matches = (pos: number) => {
    if (selection && selection.data[pos] === 0) return false;
    const p = pos * 4;
    const dr = px[p] - sr, dg = px[p + 1] - sg, db = px[p + 2] - sb, da = px[p + 3] - sa;
    return dr * dr + dg * dg + db * db + da * da <= tolSq;
  };

  const blendPixel = (pos: number) => {
    const selWeight = selection ? selection.data[pos] / 255 : 1;
    const a = (fillA / 255) * selWeight;
    const p = pos * 4;
    const fr = patData ? patData[p] : fillRgb.r;
    const fg = patData ? patData[p + 1] : fillRgb.g;
    const fb = patData ? patData[p + 2] : fillRgb.b;
    if (a >= 0.999) {
      px[p] = fr; px[p + 1] = fg; px[p + 2] = fb; px[p + 3] = 255;
    } else {
      const dstA = px[p + 3] / 255;
      const outA = a + dstA * (1 - a);
      if (outA > 0) {
        px[p] = Math.round((fr * a + px[p] * dstA * (1 - a)) / outA);
        px[p + 1] = Math.round((fg * a + px[p + 1] * dstA * (1 - a)) / outA);
        px[p + 2] = Math.round((fb * a + px[p + 2] * dstA * (1 - a)) / outA);
        px[p + 3] = Math.round(outA * 255);
      }
    }
  };

  if (!contiguous) {
    for (let i = 0; i < width * height; i++) if (matches(i)) blendPixel(i);
    ctx.putImageData(img, 0, 0);
    return true;
  }

  const visited = new Uint8Array(width * height);
  const stack = [sy * width + sx];
  visited[sy * width + sx] = 1;
  while (stack.length > 0) {
    const pos = stack.pop()!;
    const y = Math.floor(pos / width);
    const x = pos - y * width;
    if (!matches(pos)) continue;
    let left = x;
    while (left > 0 && !visited[y * width + left - 1] && matches(y * width + left - 1)) { left--; visited[y * width + left] = 1; }
    let right = x;
    while (right < width - 1 && !visited[y * width + right + 1] && matches(y * width + right + 1)) { right++; visited[y * width + right] = 1; }
    for (let cx = left; cx <= right; cx++) {
      blendPixel(y * width + cx);
      if (y > 0) { const up = (y - 1) * width + cx; if (!visited[up] && matches(up)) { visited[up] = 1; stack.push(up); } }
      if (y < height - 1) { const dn = (y + 1) * width + cx; if (!visited[dn] && matches(dn)) { visited[dn] = 1; stack.push(dn); } }
    }
  }
  ctx.putImageData(img, 0, 0);
  return true;
}

/**
 * Full 5-mode Photoshop Gradient Renderer: Linear, Radial, Angle, Reflected, Diamond!
 */
export function drawGradientOnCanvas(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fgHex: string,
  bgHex: string,
  kind: GradientKind,
  colorMode: 'fg-bg' | 'fg-transparent',
  reverse: boolean,
  opacity: number
): void {
  const { width, height } = ctx.canvas;
  const dist = Math.max(1, Math.hypot(x1 - x0, y1 - y0));

  if (kind === 'diamond') {
    const c1 = hexToRgb(reverse ? bgHex : fgHex);
    const c2 = hexToRgb(reverse ? fgHex : bgHex);
    const a1 = reverse && colorMode === 'fg-transparent' ? 0 : 1;
    const a2 = !reverse && colorMode === 'fg-transparent' ? 0 : 1;
    const op = clamp(opacity, 0, 100) / 100;
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const cos = Math.cos(-angle), sin = Math.sin(-angle);
    const img = ctx.createImageData(width, height);
    const px = img.data;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dx = x - x0, dy = y - y0;
        const rx = Math.abs(dx * cos - dy * sin);
        const ry = Math.abs(dx * sin + dy * cos);
        const t = clamp((rx + ry) / dist, 0, 1);
        const p = (y * width + x) * 4;
        px[p] = Math.round(c1.r + (c2.r - c1.r) * t);
        px[p + 1] = Math.round(c1.g + (c2.g - c1.g) * t);
        px[p + 2] = Math.round(c1.b + (c2.b - c1.b) * t);
        px[p + 3] = Math.round((a1 + (a2 - a1) * t) * op * 255);
      }
    }
    const tmp = document.createElement('canvas');
    tmp.width = width; tmp.height = height;
    tmp.getContext('2d')!.putImageData(img, 0, 0);
    ctx.drawImage(tmp, 0, 0);
    return;
  }

  const c1 = reverse
    ? colorMode === 'fg-transparent' ? hexToRgbaString(fgHex, 0) : hexToRgbaString(bgHex, 1)
    : hexToRgbaString(fgHex, 1);
  const c2 = reverse
    ? hexToRgbaString(fgHex, 1)
    : colorMode === 'fg-transparent' ? hexToRgbaString(fgHex, 0) : hexToRgbaString(bgHex, 1);

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 100) / 100;
  let grad: CanvasGradient;
  if (kind === 'linear') {
    grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
  } else if (kind === 'radial') {
    grad = ctx.createRadialGradient(x0, y0, 0, x0, y0, dist);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
  } else if (kind === 'reflected') {
    const dx = x1 - x0, dy = y1 - y0;
    grad = ctx.createLinearGradient(x0 - dx, y0 - dy, x0 + dx, y0 + dy);
    grad.addColorStop(0, c2); grad.addColorStop(0.5, c1); grad.addColorStop(1, c2);
  } else {
    const angle = Math.atan2(y1 - y0, x1 - x0);
    grad = ctx.createConicGradient(angle, x0, y0);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function drawLineOnCanvas(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  lineWidth: number,
  style: 'solid' | 'dashed' | 'dotted',
  arrowStart: boolean,
  arrowEnd: boolean
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1, lineWidth);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (style === 'dashed') ctx.setLineDash([lineWidth * 3.5, lineWidth * 2.2]);
  else if (style === 'dotted') ctx.setLineDash([lineWidth * 0.2, lineWidth * 2.2]);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
  const drawHead = (tipX: number, tipY: number, fromX: number, fromY: number) => {
    const angle = Math.atan2(tipY - fromY, tipX - fromX);
    const headLen = Math.max(12, lineWidth * 3.8);
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - headLen * Math.cos(angle - Math.PI / 6), tipY - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(tipX - headLen * Math.cos(angle + Math.PI / 6), tipY - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  };
  if (Math.hypot(x1 - x0, y1 - y0) > 2) {
    if (arrowEnd) drawHead(x1, y1, x0, y0);
    if (arrowStart) drawHead(x0, y0, x1, y1);
  }
  ctx.restore();
}

export function drawShapeOnCanvas(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  kind: ShapeKind,
  style: 'fill' | 'stroke' | 'both',
  fillColor: string,
  strokeColor: string,
  strokeWidth: number,
  cornerRadius: number,
  sides: number,
  strokeDash: 'solid' | 'dashed' | 'dotted' = 'solid'
): void {
  const x = Math.min(x0, x1), y = Math.min(y0, y1);
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
  if (w < 1 || h < 1) return;
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2, ry = h / 2;

  ctx.save();
  ctx.beginPath();
  if (kind === 'rect') {
    ctx.rect(x, y, w, h);
  } else if (kind === 'rounded-rect') {
    const r = Math.min(cornerRadius, w / 2, h / 2);
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  } else if (kind === 'ellipse') {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  } else if (kind === 'triangle') {
    ctx.moveTo(cx, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  } else if (kind === 'polygon') {
    const n = clamp(Math.round(sides), 3, 12);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (kind === 'star') {
    const pts = clamp(Math.round(sides), 4, 12);
    for (let i = 0; i < pts * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / pts;
      const mult = i % 2 === 0 ? 1 : 0.44;
      const px = cx + Math.cos(a) * rx * mult, py = cy + Math.sin(a) * ry * mult;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (kind === 'heart') {
    ctx.moveTo(cx, y + h * 0.28);
    ctx.bezierCurveTo(cx, y, x, y, x, y + h * 0.34);
    ctx.bezierCurveTo(x, y + h * 0.65, cx, y + h * 0.84, cx, y + h);
    ctx.bezierCurveTo(cx, y + h * 0.84, x + w, y + h * 0.65, x + w, y + h * 0.34);
    ctx.bezierCurveTo(x + w, y, cx, y, cx, y + h * 0.28);
    ctx.closePath();
  } else if (kind === 'arrow-right') {
    ctx.moveTo(x, y + h * 0.28);
    ctx.lineTo(x + w * 0.6, y + h * 0.28);
    ctx.lineTo(x + w * 0.6, y);
    ctx.lineTo(x + w, cy);
    ctx.lineTo(x + w * 0.6, y + h);
    ctx.lineTo(x + w * 0.6, y + h * 0.72);
    ctx.lineTo(x, y + h * 0.72);
    ctx.closePath();
  } else if (kind === 'speech-bubble') {
    const r = Math.min(18, w * 0.15, h * 0.18);
    const bh = h * 0.78;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + bh, r);
    ctx.arcTo(x + w, y + bh, x, y + bh, r);
    ctx.lineTo(x + w * 0.36, y + bh);
    ctx.lineTo(x + w * 0.16, y + h);
    ctx.lineTo(x + w * 0.2, y + bh);
    ctx.arcTo(x, y + bh, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  } else if (kind === 'shield') {
    ctx.moveTo(cx, y);
    ctx.lineTo(x + w, y + h * 0.2);
    ctx.quadraticCurveTo(x + w, y + h * 0.72, cx, y + h);
    ctx.quadraticCurveTo(x, y + h * 0.72, x, y + h * 0.2);
    ctx.closePath();
  }

  if (style === 'fill' || style === 'both') {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (style === 'stroke' || style === 'both') {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1, strokeWidth);
    ctx.lineJoin = 'round';
    if (strokeDash === 'dashed') ctx.setLineDash([strokeWidth * 3, strokeWidth * 2]);
    else if (strokeDash === 'dotted') ctx.setLineDash([strokeWidth, strokeWidth * 2]);
    ctx.stroke();
  }
  ctx.restore();
}
