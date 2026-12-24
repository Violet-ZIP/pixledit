import { EdgeSegment, Rect, SelectionMask, VectorPath } from '../types/editor';
import { clamp, hexToRgb } from './color';

export type SelectionMode = 'replace' | 'add' | 'subtract' | 'intersect';

export function buildSelectionMask(width: number, height: number, data: Uint8Array): SelectionMask | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (data[row + x] > 127) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const bounds: Rect = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  const edges: EdgeSegment[] = [];

  for (let y = minY; y <= maxY; y++) {
    const row = y * width;
    let inTop = false, topStart = 0, inBot = false, botStart = 0;
    for (let x = minX; x <= maxX + 1; x++) {
      const sel = x <= maxX && data[row + x] > 127;
      const upSel = x <= maxX && y > 0 && data[(y - 1) * width + x] > 127;
      const dnSel = x <= maxX && y < height - 1 && data[(y + 1) * width + x] > 127;
      const isTop = sel && !upSel;
      if (isTop && !inTop) { inTop = true; topStart = x; }
      else if (!isTop && inTop) { edges.push({ x1: topStart, y1: y, x2: x, y2: y }); inTop = false; }
      const isBot = sel && !dnSel;
      if (isBot && !inBot) { inBot = true; botStart = x; }
      else if (!isBot && inBot) { edges.push({ x1: botStart, y1: y + 1, x2: x, y2: y + 1 }); inBot = false; }
    }
  }

  for (let x = minX; x <= maxX; x++) {
    let inLeft = false, leftStart = 0, inRight = false, rightStart = 0;
    for (let y = minY; y <= maxY + 1; y++) {
      const sel = y <= maxY && data[y * width + x] > 127;
      const ltSel = y <= maxY && x > 0 && data[y * width + (x - 1)] > 127;
      const rtSel = y <= maxY && x < width - 1 && data[y * width + (x + 1)] > 127;
      const isLeft = sel && !ltSel;
      if (isLeft && !inLeft) { inLeft = true; leftStart = y; }
      else if (!isLeft && inLeft) { edges.push({ x1: x, y1: leftStart, x2: x, y2: y }); inLeft = false; }
      const isRight = sel && !rtSel;
      if (isRight && !inRight) { inRight = true; rightStart = y; }
      else if (!isRight && inRight) { edges.push({ x1: x + 1, y1: rightStart, x2: x + 1, y2: y }); inRight = false; }
    }
  }

  return { width, height, data, bounds, edges };
}

export function combineSelections(
  existing: SelectionMask | null,
  incoming: Uint8Array,
  width: number,
  height: number,
  mode: SelectionMode
): SelectionMask | null {
  if (!existing || mode === 'replace') {
    return buildSelectionMask(width, height, incoming);
  }
  const out = new Uint8Array(width * height);
  const prev = existing.data;
  for (let i = 0; i < out.length; i++) {
    if (mode === 'add') out[i] = Math.max(prev[i], incoming[i]);
    else if (mode === 'subtract') out[i] = Math.max(0, prev[i] - incoming[i]);
    else if (mode === 'intersect') out[i] = Math.min(prev[i], incoming[i]);
  }
  return buildSelectionMask(width, height, out);
}

export function createRectSelectionData(width: number, height: number, rect: Rect): Uint8Array {
  const data = new Uint8Array(width * height);
  const x0 = clamp(Math.floor(rect.x), 0, width);
  const y0 = clamp(Math.floor(rect.y), 0, height);
  const x1 = clamp(Math.ceil(rect.x + rect.w), 0, width);
  const y1 = clamp(Math.ceil(rect.y + rect.h), 0, height);
  for (let y = y0; y < y1; y++) data.fill(255, y * width + x0, y * width + x1);
  return data;
}

export function createEllipseSelectionData(width: number, height: number, rect: Rect): Uint8Array {
  const data = new Uint8Array(width * height);
  if (rect.w < 1 || rect.h < 1) return data;
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const rx = rect.w / 2, ry = rect.h / 2;
  const x0 = clamp(Math.floor(rect.x), 0, width), y0 = clamp(Math.floor(rect.y), 0, height);
  const x1 = clamp(Math.ceil(rect.x + rect.w), 0, width), y1 = clamp(Math.ceil(rect.y + rect.h), 0, height);
  for (let y = y0; y < y1; y++) {
    const dy = (y + 0.5 - cy) / ry, dy2 = dy * dy, row = y * width;
    for (let x = x0; x < x1; x++) {
      const dx = (x + 0.5 - cx) / rx;
      if (dx * dx + dy2 <= 1) data[row + x] = 255;
    }
  }
  return data;
}

export function createLassoSelectionData(width: number, height: number, points: { x: number; y: number }[]): Uint8Array {
  const data = new Uint8Array(width * height);
  if (points.length < 3) return data;
  const off = document.createElement('canvas');
  off.width = width; off.height = height;
  const ctx = off.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
  const img = ctx.getImageData(0, 0, width, height).data;
  for (let i = 0; i < data.length; i++) data[i] = img[i * 4 + 3];
  return data;
}

/**
 * Magnetic Lasso edge snapper: finds strongest luminance gradient within search radius.
 */
export function snapPointToStrongestEdge(
  canvas: HTMLCanvasElement,
  px: number,
  py: number,
  radius = 10
): { x: number; y: number } {
  const w = canvas.width, h = canvas.height;
  const bx = clamp(Math.floor(px - radius), 1, w - 2);
  const by = clamp(Math.floor(py - radius), 1, h - 2);
  const bw = clamp(Math.ceil(px + radius), 1, w - 1) - bx;
  const bh = clamp(Math.ceil(py + radius), 1, h - 1) - by;
  if (bw < 3 || bh < 3) return { x: px, y: py };

  const img = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(bx - 1, by - 1, bw + 2, bh + 2);
  const d = img.data;
  const stride = bw + 2;
  const lum = (x: number, y: number) => {
    const i = (y * stride + x) * 4;
    return d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  };
  let bestScore = 16; // minimum edge threshold
  let bestX = px, bestY = py;
  for (let y = 1; y <= bh; y++) {
    for (let x = 1; x <= bw; x++) {
      const gx = lum(x + 1, y) - lum(x - 1, y);
      const gy = lum(x, y + 1) - lum(x, y - 1);
      const mag = Math.hypot(gx, gy);
      if (mag > bestScore) {
        bestScore = mag;
        bestX = bx + x - 1;
        bestY = by + y - 1;
      }
    }
  }
  return { x: bestX, y: bestY };
}

export function createMagicWandSelectionData(
  imageData: ImageData,
  startX: number,
  startY: number,
  tolerance: number,
  contiguous: boolean
): Uint8Array {
  const { width, height, data: px } = imageData;
  const out = new Uint8Array(width * height);
  const sx = Math.floor(startX), sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return out;

  const baseIdx = (sy * width + sx) * 4;
  const sr = px[baseIdx], sg = px[baseIdx + 1], sb = px[baseIdx + 2], sa = px[baseIdx + 3];
  const tolSq = tolerance * tolerance * 4;

  const matches = (i: number) => {
    const idx = i * 4;
    const dr = px[idx] - sr, dg = px[idx + 1] - sg, db = px[idx + 2] - sb, da = px[idx + 3] - sa;
    return dr * dr + dg * dg + db * db + da * da <= tolSq;
  };

  if (!contiguous) {
    for (let i = 0; i < width * height; i++) if (matches(i)) out[i] = 255;
    return out;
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
      out[y * width + cx] = 255;
      if (y > 0) { const up = (y - 1) * width + cx; if (!visited[up] && matches(up)) { visited[up] = 1; stack.push(up); } }
      if (y < height - 1) { const dn = (y + 1) * width + cx; if (!visited[dn] && matches(dn)) { visited[dn] = 1; stack.push(dn); } }
    }
  }
  return out;
}

/**
 * Select > Color Range (supports sampled color, skin-tone preset, shadows/midtones/highlights, fuzziness!).
 */
export function createColorRangeSelection(
  canvas: HTMLCanvasElement,
  mode: 'sampled' | 'skin-tones' | 'highlights' | 'midtones' | 'shadows',
  targetHex: string,
  fuzziness: number
): SelectionMask | null {
  const w = canvas.width, h = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h);
  const rgb = hexToRgb(targetHex);
  const fuzz = Math.max(4, fuzziness);

  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (px[p + 3] < 10) continue;
    const r = px[p], g = px[p + 1], b = px[p + 2];
    const lum = r * 0.299 + g * 0.587 + b * 0.114;

    if (mode === 'sampled') {
      const dist = Math.hypot(r - rgb.r, g - rgb.g, b - rgb.b) / 1.732;
      if (dist <= fuzz) out[i] = Math.round((1 - dist / (fuzz * 1.15)) * 255);
    } else if (mode === 'skin-tones') {
      // Classic YCbCr chrominance skin-tone detector (pure algorithmic)
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const dCb = Math.abs(cb - 102);
      const dCr = Math.abs(cr - 153);
      const score = Math.hypot(dCb, dCr);
      const limit = 16 + fuzz * 0.25;
      if (score < limit && r > 65 && r > g && g > b * 0.7) {
        out[i] = Math.round(clamp(1 - score / limit, 0, 1) * 255);
      }
    } else if (mode === 'highlights') {
      const cutoff = 255 - fuzz;
      if (lum >= cutoff) out[i] = Math.round(clamp((lum - cutoff) / Math.max(1, fuzz), 0, 1) * 255);
    } else if (mode === 'shadows') {
      if (lum <= fuzz) out[i] = Math.round(clamp(1 - lum / Math.max(1, fuzz), 0, 1) * 255);
    } else if (mode === 'midtones') {
      const d = Math.abs(lum - 128);
      if (d <= fuzz) out[i] = Math.round(clamp(1 - d / Math.max(1, fuzz), 0, 1) * 255);
    }
  }
  return buildSelectionMask(w, h, out);
}

/**
 * Select > Focus Area: selects sharpest in-focus high-frequency regions using local Laplacian variance.
 */
export function createFocusAreaSelection(
  canvas: HTMLCanvasElement,
  threshold = 18
): SelectionMask | null {
  const w = canvas.width, h = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    lum[i] = px[p] * 0.299 + px[p + 1] * 0.587 + px[p + 2] * 0.114;
  }
  const sharp = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = Math.abs(4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w]);
      if (lap >= threshold) sharp[i] = 255;
    }
  }
  const initial = buildSelectionMask(w, h, sharp);
  if (!initial) return null;
  const dilated = growShrinkSelection(initial, 5);
  return dilated ? featherSelection(dilated, 3) : null;
}

/**
 * Convert any VectorPath (Pen Tool) into a razor-sharp SelectionMask!
 */
export function pathToSelectionMask(path: VectorPath, width: number, height: number): SelectionMask | null {
  if (path.points.length < 2) return null;
  const off = document.createElement('canvas');
  off.width = width; off.height = height;
  const ctx = off.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const pts = path.points;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1], cur = pts[i];
    ctx.bezierCurveTo(prev.outX, prev.outY, cur.inX, cur.inY, cur.x, cur.y);
  }
  if (path.closed && pts.length > 2) {
    const last = pts[pts.length - 1], first = pts[0];
    ctx.bezierCurveTo(last.outX, last.outY, first.inX, first.inY, first.x, first.y);
    ctx.closePath();
  }
  ctx.fill();
  const img = ctx.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = img[i * 4 + 3];
  return buildSelectionMask(width, height, data);
}

/**
 * Load a specific RGB or Alpha channel into a SelectionMask.
 */
export function channelToSelectionMask(
  canvas: HTMLCanvasElement,
  channel: 'rgb' | 'r' | 'g' | 'b' | 'alpha'
): SelectionMask | null {
  const w = canvas.width, h = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (channel === 'r') data[i] = px[p];
    else if (channel === 'g') data[i] = px[p + 1];
    else if (channel === 'b') data[i] = px[p + 2];
    else if (channel === 'alpha') data[i] = px[p + 3];
    else data[i] = (px[p] * 77 + px[p + 1] * 150 + px[p + 2] * 29) >> 8;
  }
  return buildSelectionMask(w, h, data);
}

export function createSelectAll(width: number, height: number): SelectionMask {
  const data = new Uint8Array(width * height);
  data.fill(255);
  return buildSelectionMask(width, height, data)!;
}

export function invertSelection(sel: SelectionMask | null, width: number, height: number): SelectionMask | null {
  const data = new Uint8Array(width * height);
  if (!sel) { data.fill(255); return buildSelectionMask(width, height, data); }
  for (let i = 0; i < data.length; i++) data[i] = 255 - sel.data[i];
  return buildSelectionMask(width, height, data);
}

export function featherSelection(sel: SelectionMask, radius: number): SelectionMask | null {
  const r = Math.max(1, Math.round(radius));
  const { width, height, data } = sel;
  const tmp = new Uint8Array(width * height);
  const out = new Uint8Array(width * height);
  const win = r * 2 + 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let dx = -r; dx <= r; dx++) sum += data[row + clamp(dx, 0, width - 1)];
    for (let x = 0; x < width; x++) {
      tmp[row + x] = Math.round(sum / win);
      sum += data[row + clamp(x + r + 1, 0, width - 1)] - data[row + clamp(x - r, 0, width - 1)];
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let dy = -r; dy <= r; dy++) sum += tmp[clamp(dy, 0, height - 1) * width + x];
    for (let y = 0; y < height; y++) {
      out[y * width + x] = Math.round(sum / win);
      sum += tmp[clamp(y + r + 1, 0, height - 1) * width + x] - tmp[clamp(y - r, 0, height - 1) * width + x];
    }
  }
  return buildSelectionMask(width, height, out);
}

export function growShrinkSelection(sel: SelectionMask, pixels: number): SelectionMask | null {
  const steps = Math.abs(Math.round(pixels));
  if (steps === 0) return sel;
  const grow = pixels > 0;
  const { width, height } = sel;
  let curr = new Uint8Array(sel.data);
  let next = new Uint8Array(width * height);
  for (let s = 0; s < steps; s++) {
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const idx = row + x;
        let val = curr[idx];
        if (grow) {
          if (x > 0 && curr[idx - 1] > val) val = curr[idx - 1];
          if (x < width - 1 && curr[idx + 1] > val) val = curr[idx + 1];
          if (y > 0 && curr[idx - width] > val) val = curr[idx - width];
          if (y < height - 1 && curr[idx + width] > val) val = curr[idx + width];
        } else {
          if (x === 0 || x === width - 1 || y === 0 || y === height - 1) val = 0;
          else {
            if (curr[idx - 1] < val) val = curr[idx - 1];
            if (curr[idx + 1] < val) val = curr[idx + 1];
            if (curr[idx - width] < val) val = curr[idx - width];
            if (curr[idx + width] < val) val = curr[idx + width];
          }
        }
        next[idx] = val;
      }
    }
    const swap = curr; curr = next; next = swap;
  }
  return buildSelectionMask(width, height, curr);
}

/**
 * Select > Modify > Border: turns selection perimeter into a band of `widthPx` pixels.
 */
export function borderSelection(sel: SelectionMask, widthPx: number): SelectionMask | null {
  const half = Math.max(1, Math.round(widthPx / 2));
  const outer = growShrinkSelection(sel, half);
  const inner = growShrinkSelection(sel, -half);
  if (!outer) return null;
  const data = new Uint8Array(sel.width * sel.height);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.max(0, outer.data[i] - (inner ? inner.data[i] : 0));
  }
  return buildSelectionMask(sel.width, sel.height, data);
}

/**
 * Select & Mask full refinement pipeline: Shift Edge + Smooth + Feather + Contrast!
 */
export function refineSelectionMask(
  sel: SelectionMask,
  opts: { smooth: number; feather: number; contrast: number; shiftEdge: number }
): SelectionMask | null {
  let cur: SelectionMask | null = sel;
  if (opts.shiftEdge !== 0 && cur) {
    cur = growShrinkSelection(cur, Math.round(opts.shiftEdge / 5));
  }
  if (!cur) return null;
  if (opts.smooth > 0) {
    const f = featherSelection(cur, Math.max(1, Math.round(opts.smooth / 2)));
    if (f) {
      const thresh = new Uint8Array(f.data.length);
      for (let i = 0; i < thresh.length; i++) thresh[i] = f.data[i] > 127 ? 255 : 0;
      cur = buildSelectionMask(cur.width, cur.height, thresh);
    }
  }
  if (!cur) return null;
  if (opts.feather > 0) {
    cur = featherSelection(cur, opts.feather);
  }
  if (!cur) return null;
  if (opts.contrast > 0) {
    const gain = 1 + (opts.contrast / 100) * 4;
    const out = new Uint8Array(cur.data.length);
    for (let i = 0; i < out.length; i++) {
      out[i] = clamp(Math.round((cur.data[i] - 128) * gain + 128), 0, 255);
    }
    cur = buildSelectionMask(cur.width, cur.height, out);
  }
  return cur;
}

export function applyMaskedChange(
  targetCtx: CanvasRenderingContext2D,
  originalData: ImageData,
  modifiedData: ImageData,
  selection: SelectionMask | null,
  lockTransparent = false
): void {
  const out = new ImageData(new Uint8ClampedArray(originalData.data), originalData.width, originalData.height);
  const src = originalData.data;
  const mod = modifiedData.data;
  const dst = out.data;
  const mask = selection ? selection.data : null;
  const count = originalData.width * originalData.height;

  for (let i = 0; i < count; i++) {
    const m = mask ? mask[i] : 255;
    if (m === 0) continue;
    const p = i * 4;
    if (lockTransparent && src[p + 3] === 0) continue;

    if (m === 255) {
      dst[p] = mod[p];
      dst[p + 1] = mod[p + 1];
      dst[p + 2] = mod[p + 2];
      dst[p + 3] = lockTransparent ? src[p + 3] : mod[p + 3];
    } else {
      const t = m / 255, it = 1 - t;
      dst[p] = Math.round(src[p] * it + mod[p] * t);
      dst[p + 1] = Math.round(src[p + 1] * it + mod[p + 1] * t);
      dst[p + 2] = Math.round(src[p + 2] * it + mod[p + 2] * t);
      dst[p + 3] = lockTransparent ? src[p + 3] : Math.round(src[p + 3] * it + mod[p + 3] * t);
    }
  }
  targetCtx.putImageData(out, 0, 0);
}
