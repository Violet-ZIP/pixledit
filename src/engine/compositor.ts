import {
  AdjustmentKind,
  DocumentState,
  FillLayerData,
  HistoryEntry,
  Layer,
  LayerSnapshot,
  Rect,
  TextLayerData,
  TransformState,
  VectorPath,
  VectorShapeData,
  createDefaultLayerStyles,
  hasAnyLayerStyle,
} from '../types/editor';
import {
  blendModeToCanvasOp,
  compositeCustomBlend,
  hasBlendIf,
  isNativeBlendMode,
} from './blendModes';
import { drawGradientOnCanvas, drawShapeOnCanvas } from './brush';
import { clamp, hexToRgb } from './color';
import { FilterId, gaussianBlurData, getDefaultFilterParams, renderFilterPreview } from './filters';
import { createProceduralPattern, renderLayerWithStyles } from './layerStyles';
import { buildSelectionMask } from './selection';

let uidCounter = 1;
export function genId(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

export function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = createCanvas(src.width, src.height);
  c.getContext('2d')?.drawImage(src, 0, 0);
  return c;
}

export function createMaskCanvas(width: number, height: number, fillWhite = true): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = fillWhite ? '#ffffff' : '#000000';
  ctx.fillRect(0, 0, width, height);
  return c;
}

export function createLayer(
  width: number,
  height: number,
  name: string,
  fillColor?: string
): Layer {
  const canvas = createCanvas(width, height);
  if (fillColor && fillColor !== 'transparent') {
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = fillColor;
    ctx.fillRect(0, 0, width, height);
  }
  return {
    id: genId('layer'),
    name,
    type: 'raster',
    parentGroupId: null,
    groupExpanded: true,
    colorTag: 'none',
    visible: true,
    locked: false,
    locks: { transparent: false, pixels: false, position: false, all: false },
    opacity: 100,
    fillOpacity: 100,
    blendMode: 'normal',
    clippingMask: false,
    canvas,
    mask: null,
    maskEnabled: true,
    maskDensity: 100,
    maskFeather: 0,
    styles: createDefaultLayerStyles(),
  };
}

export function createGroupLayer(width: number, height: number, name = 'Group 1'): Layer {
  const l = createLayer(width, height, name);
  l.type = 'group';
  l.groupExpanded = true;
  return l;
}

export function createAdjustmentLayer(
  width: number,
  height: number,
  kind: AdjustmentKind,
  name: string,
  params?: Record<string, number | string | boolean>
): Layer {
  const l = createLayer(width, height, name);
  l.type = 'adjustment';
  l.adjustmentData = {
    kind,
    params: params ? { ...params } : getDefaultFilterParams(kind),
  };
  return l;
}

export function createFillLayer(
  width: number,
  height: number,
  name: string,
  fillData: FillLayerData
): Layer {
  const l = createLayer(width, height, name);
  l.type = 'fill';
  l.fillData = { ...fillData };
  renderFillLayer(l);
  return l;
}

export function renderFillLayer(layer: Layer): void {
  if (!layer.fillData) return;
  const f = layer.fillData;
  const { width, height } = layer.canvas;
  const ctx = layer.canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  if (f.fillType === 'solid') {
    ctx.fillStyle = f.color;
    ctx.fillRect(0, 0, width, height);
  } else if (f.fillType === 'gradient') {
    const rad = (f.angle * Math.PI) / 180;
    const cx = width / 2, cy = height / 2;
    const len = Math.hypot(width, height) * 0.45;
    drawGradientOnCanvas(
      ctx,
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len,
      f.color,
      f.color2,
      f.gradientKind,
      'fg-bg',
      false,
      100
    );
  } else if (f.fillType === 'pattern') {
    const pat = createProceduralPattern(ctx, f.pattern, f.color, f.color2, f.patternScale);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, width, height);
    }
  }
}

export function renderVectorShapeLayer(layer: Layer, data: VectorShapeData): void {
  layer.type = 'vector';
  layer.vectorData = { ...data };
  const ctx = layer.canvas.getContext('2d')!;
  ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
  drawShapeOnCanvas(
    ctx,
    data.x,
    data.y,
    data.x + data.w,
    data.y + data.h,
    data.kind,
    data.style,
    data.fillColor,
    data.strokeColor,
    data.strokeWidth,
    data.cornerRadius,
    data.sides,
    data.strokeDash
  );
}

/**
 * Advanced Typography Renderer supporting Leading, Tracking, H/V Scale, Baseline Shift,
 * Underline, All Caps, Vertical Text, Outline, Blur, 3D Glossiness, Shadow, AND Non-Destructive Warp Text!
 */
export function renderTextToLayer(layer: Layer, textData: TextLayerData): void {
  const w = layer.canvas.width;
  const h = layer.canvas.height;
  const ctx = layer.canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  layer.type = 'text';
  layer.textData = { ...textData };
  if (!textData.text) {
    bumpCanvasVersion(layer.canvas);
    return;
  }

  const rawText = textData.allCaps ? textData.text.toUpperCase() : textData.text;
  const leading = textData.leading ?? 1.22;
  const tracking = textData.tracking ?? 0;
  const scaleX = (textData.scaleX ?? 100) / 100;
  const scaleY = (textData.scaleY ?? 100) / 100;
  const baseline = textData.baselineShift ?? 0;
  const blurPx = clamp(textData.blur ?? 0, 0, 32);
  const glossyAmt = clamp(textData.glossy ?? 0, 0, 100) / 100;
  const outlineW = Math.max(0, textData.outlineWidth ?? 0);

  const fontSpec = `${textData.italic ? 'italic ' : ''}${textData.bold ? '700 ' : '400 '}${textData.size}px ${textData.font}`;
  const lines = rawText.split('\n');
  const lineH = textData.size * leading;

  // Helper to draw all glyphs onto any 2D context in fill or stroke mode
  const drawGlyphPass = (targetCtx: CanvasRenderingContext2D, mode: 'fill' | 'stroke') => {
    targetCtx.save();
    targetCtx.font = fontSpec;
    targetCtx.textBaseline = 'top';
    targetCtx.textAlign = 'left';

    const drawChar = (ch: string, x: number, y: number) => {
      targetCtx.save();
      targetCtx.translate(x, y - baseline);
      targetCtx.scale(scaleX, scaleY);
      if (mode === 'stroke') {
        targetCtx.lineJoin = 'round';
        targetCtx.miterLimit = 2;
        targetCtx.lineWidth = outlineW * 2;
        targetCtx.strokeStyle = textData.outlineColor;
        targetCtx.strokeText(ch, 0, 0);
      } else {
        targetCtx.fillStyle = textData.color;
        targetCtx.fillText(ch, 0, 0);
      }
      targetCtx.restore();
    };

    if (textData.vertical) {
      lines.forEach((line, colIdx) => {
        const colX = textData.x - colIdx * textData.size * leading;
        let curY = textData.y;
        for (const ch of line) {
          drawChar(ch, colX, curY);
          curY += textData.size * scaleY + tracking;
        }
      });
    } else {
      lines.forEach((line, idx) => {
        const ly = textData.y + idx * lineH;
        let totalW = 0;
        const widths: number[] = [];
        for (const ch of line) {
          const cw = targetCtx.measureText(ch).width * scaleX;
          widths.push(cw);
          totalW += cw + tracking;
        }
        if (line.length > 0) totalW -= tracking;

        let startX = textData.x;
        if (textData.align === 'center') startX -= totalW / 2;
        else if (textData.align === 'right') startX -= totalW;

        let cx = startX;
        for (let i = 0; i < line.length; i++) {
          drawChar(line[i], cx, ly);
          cx += widths[i] + tracking;
        }

        if (textData.underline && totalW > 0) {
          const uy = ly - baseline + textData.size * scaleY * 1.04;
          const uh = Math.max(2, textData.size * 0.06);
          if (mode === 'stroke') {
            targetCtx.strokeStyle = textData.outlineColor;
            targetCtx.lineWidth = outlineW * 2;
            targetCtx.lineJoin = 'round';
            targetCtx.strokeRect(startX, uy, totalW, uh);
          } else {
            targetCtx.fillStyle = textData.color;
            targetCtx.fillRect(startX, uy, totalW, uh);
          }
        }
      });
    }
    targetCtx.restore();
  };

  // Render onto temp buffer if Warp, Glossy, or Blur is enabled
  const useWarp = Boolean(textData.warp && textData.warp !== 'none' && Math.abs(textData.warpBend ?? 0) > 0);
  const drawCanvas = useWarp || blurPx > 0 ? createCanvas(w, h) : layer.canvas;
  const dCtx = drawCanvas.getContext('2d')!;

  // Build fill buffer (so Glossy glass shading clips cleanly strictly inside text glyphs!)
  const fillCanvas = createCanvas(w, h);
  const fCtx = fillCanvas.getContext('2d')!;
  drawGlyphPass(fCtx, 'fill');

  if (glossyAmt > 0) {
    const gBounds = getLayerContentBounds(fillCanvas);
    if (gBounds && gBounds.h > 2) {
      fCtx.save();
      fCtx.globalCompositeOperation = 'source-atop';

      // 1. Subtle 3D glossy body shading (rich depth at bottom, luminous upper half)
      const bodyGrad = fCtx.createLinearGradient(0, gBounds.y, 0, gBounds.y + gBounds.h);
      bodyGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.32 * glossyAmt).toFixed(3)})`);
      bodyGrad.addColorStop(0.48, `rgba(255, 255, 255, ${(0.06 * glossyAmt).toFixed(3)})`);
      bodyGrad.addColorStop(0.52, `rgba(0, 0, 0, ${(0.24 * glossyAmt).toFixed(3)})`);
      bodyGrad.addColorStop(0.86, `rgba(0, 0, 0, ${(0.12 * glossyAmt).toFixed(3)})`);
      bodyGrad.addColorStop(1, `rgba(255, 255, 255, ${(0.28 * glossyAmt).toFixed(3)})`);
      fCtx.fillStyle = bodyGrad;
      fCtx.fillRect(gBounds.x, gBounds.y, gBounds.w, gBounds.h);

      // 2. Curved glass specular highlight arc across upper half of glyphs
      fCtx.beginPath();
      fCtx.moveTo(gBounds.x - 4, gBounds.y - 4);
      fCtx.lineTo(gBounds.x + gBounds.w + 4, gBounds.y - 4);
      fCtx.lineTo(gBounds.x + gBounds.w + 4, gBounds.y + gBounds.h * 0.44);
      fCtx.quadraticCurveTo(
        gBounds.x + gBounds.w * 0.5,
        gBounds.y + gBounds.h * 0.58,
        gBounds.x - 4,
        gBounds.y + gBounds.h * 0.44
      );
      fCtx.closePath();

      const glossGrad = fCtx.createLinearGradient(0, gBounds.y, 0, gBounds.y + gBounds.h * 0.56);
      glossGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.82 * glossyAmt).toFixed(3)})`);
      glossGrad.addColorStop(0.62, `rgba(255, 255, 255, ${(0.34 * glossyAmt).toFixed(3)})`);
      glossGrad.addColorStop(1, `rgba(255, 255, 255, ${(0.14 * glossyAmt).toFixed(3)})`);
      fCtx.fillStyle = glossGrad;
      fCtx.fill();

      fCtx.restore();
    }
  }

  // Composite Drop Shadow + Clean Outline (behind fill) + Glossy/Solid Fill
  dCtx.save();
  if (textData.shadow) {
    const shRgb = hexToRgb(textData.shadowColor || '#000000');
    const shAlpha = clamp(textData.shadowOpacity ?? 65, 0, 100) / 100;
    dCtx.shadowColor = `rgba(${shRgb.r}, ${shRgb.g}, ${shRgb.b}, ${shAlpha.toFixed(3)})`;
    dCtx.shadowBlur = textData.shadowBlur ?? Math.max(4, Math.round(textData.size * 0.14));
    dCtx.shadowOffsetX = textData.shadowOffsetX ?? Math.max(2, Math.round(textData.size * 0.05));
    dCtx.shadowOffsetY = textData.shadowOffsetY ?? Math.max(2, Math.round(textData.size * 0.07));
  }
  if (outlineW > 0) {
    drawGlyphPass(dCtx, 'stroke');
    // Disable shadow on fill pass so outline already cast the clean outer shadow
    dCtx.shadowColor = 'transparent';
    dCtx.shadowBlur = 0;
  }
  dCtx.drawImage(fillCanvas, 0, 0);
  dCtx.restore();

  // Apply non-destructive Warp Text deformation (Arc, Arch, Bulge, Wave, Flag, Rise, Fish)
  if (useWarp) {
    const bounds = getLayerContentBounds(drawCanvas);
    if (bounds) {
      const bend = clamp(textData.warpBend ?? 35, -100, 100) / 100;
      const warp = textData.warp!;
      const sImg = drawCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
      const targetC = blurPx > 0 ? createCanvas(w, h) : layer.canvas;
      const tCtx = targetC.getContext('2d')!;
      const outImg = tCtx.createImageData(w, h);
      const src = sImg.data;
      const dst = outImg.data;
      const pad = Math.ceil(Math.max(bounds.w, bounds.h) * 0.65);
      const x0 = clamp(bounds.x - pad, 0, w - 1);
      const x1 = clamp(bounds.x + bounds.w + pad, 0, w - 1);
      const y0 = clamp(bounds.y - pad, 0, h - 1);
      const y1 = clamp(bounds.y + bounds.h + pad, 0, h - 1);

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = (x - bounds.x) / Math.max(1, bounds.w) - 0.5;
          const v = (y - bounds.y) / Math.max(1, bounds.h) - 0.5;
          let dy = 0;
          let syScale = 1;

          if (warp === 'arc' || warp === 'arch') {
            dy = (0.25 - u * u) * bounds.h * bend * 1.8;
          } else if (warp === 'arc-lower') {
            if (v > 0) dy = (0.25 - u * u) * bounds.h * bend * 2.0 * (v + 0.5);
          } else if (warp === 'arc-upper') {
            if (v < 0) dy = -(0.25 - u * u) * bounds.h * bend * 2.0 * (0.5 - v);
          } else if (warp === 'wave' || warp === 'flag') {
            dy = Math.sin(u * Math.PI * 2) * bounds.h * bend * 0.55;
          } else if (warp === 'rise') {
            dy = -u * bounds.h * bend * 0.8;
          } else if (warp === 'bulge') {
            syScale = 1 + (0.25 - u * u) * bend * 2.2;
          } else if (warp === 'fish') {
            syScale = 1 + Math.sin((u + 0.5) * Math.PI * 1.5) * bend * 0.85;
          }

          const srcX = x;
          const srcY = bounds.y + bounds.h / 2 + ((y + dy - (bounds.y + bounds.h / 2)) / Math.max(0.25, syScale));
          const ix = Math.round(srcX);
          const iy = Math.round(srcY);
          if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
            const sp = (iy * w + ix) * 4;
            const dp = (y * w + x) * 4;
            dst[dp] = src[sp];
            dst[dp + 1] = src[sp + 1];
            dst[dp + 2] = src[sp + 2];
            dst[dp + 3] = src[sp + 3];
          }
        }
      }
      tCtx.putImageData(outImg, 0, 0);
      if (blurPx > 0) {
        ctx.save();
        ctx.filter = `blur(${blurPx}px)`;
        ctx.drawImage(targetC, 0, 0);
        ctx.restore();
      }
    }
  } else if (blurPx > 0) {
    ctx.save();
    ctx.filter = `blur(${blurPx}px)`;
    ctx.drawImage(drawCanvas, 0, 0);
    ctx.restore();
  }

  bumpCanvasVersion(layer.canvas);
}

/**
 * Re-renders a Smart Object from its preserved source canvas + its non-destructive Smart Filters stack!
 */
export function renderSmartObjectLayer(layer: Layer): void {
  if (layer.type !== 'smart' || !layer.smartSourceCanvas) return;
  let current: HTMLCanvasElement = cloneCanvas(layer.smartSourceCanvas);
  for (const sf of layer.smartFilters || []) {
    if (!sf.enabled) continue;
    current = renderFilterPreview(current, sf.filterId as FilterId, sf.params, null);
  }
  const ctx = layer.canvas.getContext('2d')!;
  ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
  ctx.drawImage(current, 0, 0, layer.canvas.width, layer.canvas.height);
}

/**
 * Applies a raster Layer Mask with Photoshop Mask Density (0-100%) and Mask Feather (0-40px)!
 */
export function applyLayerMaskToCanvas(
  source: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  density = 100,
  feather = 0
): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const out = createCanvas(w, h);
  const oCtx = out.getContext('2d', { willReadFrequently: true })!;
  oCtx.drawImage(source, 0, 0);

  const img = oCtx.getImageData(0, 0, w, h);
  const mImg = mask.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
  const mp = feather > 0 ? gaussianBlurData(mImg.data, w, h, feather) : mImg.data;
  const px = img.data;
  const dens = clamp(density, 0, 100) / 100;

  for (let i = 0; i < px.length; i += 4) {
    const rawMask = (((mp[i] * 77 + mp[i + 1] * 150 + mp[i + 2] * 29) >> 8) * mp[i + 3]) / 65025;
    const effMask = 1 - dens + rawMask * dens;
    px[i + 3] = Math.round(px[i + 3] * effMask);
  }
  oCtx.putImageData(img, 0, 0);
  return out;
}

/**
 * Renders an interactive Free Transform (including Skew, Flip, and Preset Mesh Warps!)
 */
export function renderTransformPreview(
  tr: TransformState,
  docW: number,
  docH: number
): HTMLCanvasElement {
  const temp = createCanvas(docW, docH);
  const ctx = temp.getContext('2d')!;
  ctx.save();
  const cx = tr.x + tr.w / 2;
  const cy = tr.y + tr.h / 2;
  ctx.translate(cx, cy);
  ctx.rotate(tr.rotation);
  const skX = Math.tan(((tr.skewX || 0) * Math.PI) / 180);
  const skY = Math.tan(((tr.skewY || 0) * Math.PI) / 180);
  ctx.transform(tr.flipH ? -1 : 1, skY, skX, tr.flipV ? -1 : 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    tr.originalCanvas,
    tr.origBounds.x,
    tr.origBounds.y,
    tr.origBounds.w,
    tr.origBounds.h,
    -tr.w / 2,
    -tr.h / 2,
    tr.w,
    tr.h
  );
  ctx.restore();

  if (tr.warpPreset && tr.warpPreset !== 'none' && Math.abs(tr.warpBend) > 0) {
    const warp = tr.warpPreset;
    const bend = tr.warpBend / 100;
    const sImg = ctx.getImageData(0, 0, docW, docH);
    const out = createCanvas(docW, docH);
    const oCtx = out.getContext('2d')!;
    const dImg = oCtx.createImageData(docW, docH);
    const src = sImg.data, dst = dImg.data;
    for (let y = 0; y < docH; y++) {
      for (let x = 0; x < docW; x++) {
        const u = (x - tr.x) / Math.max(1, tr.w) - 0.5;
        const v = (y - tr.y) / Math.max(1, tr.h) - 0.5;
        let sx = x, sy = y;
        if (warp === 'arc') sy += (0.25 - u * u) * tr.h * bend * 1.4;
        else if (warp === 'wave' || warp === 'flag') sy += Math.sin(u * Math.PI * 2) * tr.h * bend * 0.4;
        else if (warp === 'bulge' || warp === 'fisheye') {
          const r = Math.hypot(u * 2, v * 2);
          if (r < 1) {
            const factor = 1 - (1 - r * r) * bend * 0.45;
            sx = tr.x + tr.w / 2 + u * tr.w * factor;
            sy = tr.y + tr.h / 2 + v * tr.h * factor;
          }
        }
        const ix = Math.round(sx), iy = Math.round(sy);
        if (ix >= 0 && ix < docW && iy >= 0 && iy < docH) {
          const sp = (iy * docW + ix) * 4;
          const dp = (y * docW + x) * 4;
          dst[dp] = src[sp]; dst[dp + 1] = src[sp + 1]; dst[dp + 2] = src[sp + 2]; dst[dp + 3] = src[sp + 3];
        }
      }
    }
    oCtx.putImageData(dImg, 0, 0);
    return out;
  }
  return temp;
}

export interface CompositeOptions {
  previewLayerId?: string;
  previewCanvas?: HTMLCanvasElement;
  hiddenLayerId?: string | null;
  splitX?: number | null;
  activeTransform?: TransformState | null;
  applyColorManagement?: boolean;
}

/**
 * Full Photoshop-Class Document Compositor:
 * - Collapsible Groups (respects parent group visibility & opacity!)
 * - Non-Destructive Adjustment Layers (processes current composite stack underneath!)
 * - Clipping Masks (clips upper layer to underlying base layer's alpha!)
 * - Layer Styles (fx) + Separate Fill vs Opacity!
 * - All 27 Blend Modes + Blend If luminosity sliders!
 * - Layer Masks with Density & Feather!
 * - Color Mode Simulation (CMYK Soft Proof, Grayscale, Indexed, Duotone, Bitmap), Gamut Warning, & Channel Isolation!
 */
const canvasVersionMap = new WeakMap<HTMLCanvasElement, number>();
const styleCacheMap = new WeakMap<
  HTMLCanvasElement,
  { ver: number; key: string; canvas: HTMLCanvasElement }
>();

export function bumpCanvasVersion(canvas: HTMLCanvasElement): void {
  canvasVersionMap.set(canvas, (canvasVersionMap.get(canvas) ?? 0) + 1);
}

export function compositeDocument(
  doc: DocumentState,
  targetCanvas: HTMLCanvasElement,
  options: CompositeOptions = {}
): void {
  const w = doc.width;
  const h = doc.height;
  if (targetCanvas.width !== w || targetCanvas.height !== h) {
    targetCanvas.width = w;
    targetCanvas.height = h;
  }
  // Keep main display canvas GPU-accelerated (never force CPU readback with willReadFrequently!)
  const ctx = targetCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Map group visibility & opacity
  const groupMap = new Map<string, Layer>();
  for (const l of doc.layers) if (l.type === 'group') groupMap.set(l.id, l);

  let lastNonClippedAlphaCanvas: HTMLCanvasElement | null = null;

  for (const layer of doc.layers) {
    if (layer.type === 'group') continue;
    if (!layer.visible || layer.opacity <= 0) continue;
    if (options.hiddenLayerId && options.hiddenLayerId === layer.id) continue;

    // Respect parent group visibility & opacity
    let effOpacity = layer.opacity / 100;
    if (layer.parentGroupId) {
      const grp = groupMap.get(layer.parentGroupId);
      if (grp) {
        if (!grp.visible || grp.opacity <= 0) continue;
        effOpacity *= grp.opacity / 100;
      }
    }

    // 1. NON-DESTRUCTIVE ADJUSTMENT LAYER!
    if (layer.type === 'adjustment' && layer.adjustmentData) {
      const adjusted = renderFilterPreview(
        targetCanvas,
        layer.adjustmentData.kind,
        layer.adjustmentData.params,
        null
      );
      let adjSource = adjusted;
      if (layer.mask && layer.maskEnabled) {
        adjSource = applyLayerMaskToCanvas(adjusted, layer.mask, layer.maskDensity, layer.maskFeather);
      }
      if (layer.clippingMask && lastNonClippedAlphaCanvas) {
        const clipped = createCanvas(w, h);
        const cCtx = clipped.getContext('2d')!;
        cCtx.drawImage(adjSource, 0, 0);
        cCtx.globalCompositeOperation = 'destination-in';
        cCtx.drawImage(lastNonClippedAlphaCanvas, 0, 0);
        adjSource = clipped;
      }

      const useCustom = !isNativeBlendMode(layer.blendMode) || hasBlendIf(layer.styles?.blendIf);
      if (useCustom) {
        compositeCustomBlend(ctx, adjSource, layer.blendMode, effOpacity, layer.styles?.blendIf);
      } else {
        ctx.save();
        ctx.globalAlpha = effOpacity;
        ctx.globalCompositeOperation = blendModeToCanvasOp(layer.blendMode);
        ctx.drawImage(adjSource, 0, 0);
        ctx.restore();
      }
      continue;
    }

    // 2. RASTER / VECTOR / TEXT / FILL / SMART OBJECT LAYER
    let baseSource: HTMLCanvasElement = layer.canvas;

    if (options.activeTransform && options.activeTransform.layerId === layer.id) {
      baseSource = renderTransformPreview(options.activeTransform, w, h);
    } else if (options.previewLayerId === layer.id && options.previewCanvas) {
      if (options.splitX !== null && options.splitX !== undefined) {
        const sx = clamp(options.splitX, 0, w);
        const splitC = createCanvas(w, h);
        const sCtx = splitC.getContext('2d')!;
        sCtx.save();
        sCtx.beginPath(); sCtx.rect(0, 0, sx, h); sCtx.clip();
        sCtx.drawImage(layer.canvas, 0, 0);
        sCtx.restore();
        sCtx.save();
        sCtx.beginPath(); sCtx.rect(sx, 0, w - sx, h); sCtx.clip();
        sCtx.drawImage(options.previewCanvas, 0, 0);
        sCtx.restore();
        baseSource = splitC;
      } else {
        baseSource = options.previewCanvas;
      }
    }

    // Apply Layer Styles (fx) + Fill Opacity with per-layer cache so unchanged styled layers cost 0ms!
    let styledSource: HTMLCanvasElement = baseSource;
    if (hasAnyLayerStyle(layer.styles) || layer.fillOpacity < 100) {
      const ver = canvasVersionMap.get(baseSource) ?? 0;
      const key = `${layer.fillOpacity}|${JSON.stringify(layer.styles)}`;
      const cached = styleCacheMap.get(baseSource);
      if (cached && cached.ver === ver && cached.key === key) {
        styledSource = cached.canvas;
      } else {
        styledSource = renderLayerWithStyles(baseSource, layer.styles, layer.fillOpacity);
        styleCacheMap.set(baseSource, { ver, key, canvas: styledSource });
      }
    }

    // Apply Layer Mask with Density & Feather
    if (layer.mask && layer.maskEnabled) {
      styledSource = applyLayerMaskToCanvas(
        styledSource,
        layer.mask,
        layer.maskDensity ?? 100,
        layer.maskFeather ?? 0
      );
    }

    // Clipping Mask support (clips pixels strictly to alpha of base layer below!)
    if (layer.clippingMask && lastNonClippedAlphaCanvas) {
      const clipped = createCanvas(w, h);
      const cCtx = clipped.getContext('2d')!;
      cCtx.drawImage(styledSource, 0, 0);
      cCtx.globalCompositeOperation = 'destination-in';
      cCtx.drawImage(lastNonClippedAlphaCanvas, 0, 0);
      styledSource = clipped;
    } else {
      lastNonClippedAlphaCanvas = baseSource;
    }

    // Composite using either native Canvas2D or full 27-mode + Blend-If custom engine
    const needsCustom = !isNativeBlendMode(layer.blendMode) || hasBlendIf(layer.styles?.blendIf);
    if (needsCustom) {
      compositeCustomBlend(ctx, styledSource, layer.blendMode, effOpacity, layer.styles?.blendIf);
    } else {
      ctx.save();
      ctx.globalAlpha = effOpacity;
      ctx.globalCompositeOperation = blendModeToCanvasOp(layer.blendMode);
      ctx.drawImage(styledSource, 0, 0);
      ctx.restore();
    }
  }

  // 3. COLOR MANAGEMENT PIPELINE, CHANNELS ISOLATION & CMYK GAMUT WARNING
  if (options.applyColorManagement !== false) {
    const ch = doc.channelVis;
    const hideChannel = !ch.r || !ch.g || !ch.b;
    const specialMode = doc.colorMode !== 'rgb';
    const showGamut = doc.gamutWarning;

    if (hideChannel || specialMode || showGamut) {
      const img = ctx.getImageData(0, 0, w, h);
      const px = img.data;
      const singleR = ch.r && !ch.g && !ch.b;
      const singleG = !ch.r && ch.g && !ch.b;
      const singleB = !ch.r && !ch.g && ch.b;

      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue;
        let r = px[i], g = px[i + 1], b = px[i + 2];

        // Color Mode simulation
        if (doc.colorMode === 'grayscale') {
          const y = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
          r = g = b = y;
        } else if (doc.colorMode === 'cmyk') {
          // Soft-proof CMYK ink gamut compression (slightly mutes ultra-saturated RGB neons)
          const rn = r / 255, gn = g / 255, bn = b / 255;
          const k = 1 - Math.max(rn, gn, bn);
          const c = k < 1 ? (1 - rn - k) / (1 - k) : 0;
          const m = k < 1 ? (1 - gn - k) / (1 - k) : 0;
          const y = k < 1 ? (1 - bn - k) / (1 - k) : 0;
          // Paper reflectance & ink gamut compression
          r = clamp(Math.round((1 - c * 0.88) * (1 - k * 0.92) * 246 + 4), 0, 255);
          g = clamp(Math.round((1 - m * 0.86) * (1 - k * 0.92) * 244 + 4), 0, 255);
          b = clamp(Math.round((1 - y * 0.84) * (1 - k * 0.92) * 240 + 6), 0, 255);
        } else if (doc.colorMode === 'indexed') {
          r = Math.round(r / 51) * 51;
          g = Math.round(g / 51) * 51;
          b = Math.round(b / 51) * 51;
        } else if (doc.colorMode === 'duotone') {
          const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          r = Math.round(28 + lum * 222);
          g = Math.round(24 + lum * 194);
          b = Math.round(52 + lum * 138);
        } else if (doc.colorMode === 'bitmap') {
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          const v = lum >= 128 ? 255 : 0;
          r = g = b = v;
        }

        // Gamut Warning overlay (highlights out-of-CMYK-gamut vivid RGB colors in PS neutral gray)
        if (showGamut) {
          const mx = Math.max(r, g, b);
          const mn = Math.min(r, g, b);
          const sat = mx > 0 ? (mx - mn) / mx : 0;
          if (sat > 0.78 && mx > 180) {
            r = 128; g = 128; b = 128;
          }
        }

        // Channels Panel isolation
        if (singleR) { g = b = r; }
        else if (singleG) { r = b = g; }
        else if (singleB) { r = g = b; }
        else if (hideChannel) {
          if (!ch.r) r = 0;
          if (!ch.g) g = 0;
          if (!ch.b) b = 0;
        }

        px[i] = r; px[i + 1] = g; px[i + 2] = b;
      }
      ctx.putImageData(img, 0, 0);
    }
  }
}

export function flattenDocumentToCanvas(doc: DocumentState): HTMLCanvasElement {
  const out = createCanvas(doc.width, doc.height);
  compositeDocument(doc, out, { applyColorManagement: true });
  return out;
}

export function getLayerContentBounds(canvas: HTMLCanvasElement): Rect | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Stroke or Fill a VectorPath onto any canvas (for Paths Panel).
 */
export function renderPathOntoCanvas(
  ctx: CanvasRenderingContext2D,
  path: VectorPath,
  mode: 'stroke' | 'fill',
  color: string,
  lineWidth = 4
): void {
  if (path.points.length < 2) return;
  ctx.save();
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
  if (mode === 'fill') {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Image Stacks (Mean, Median, Maximum, Minimum) across all visible raster layers!
 */
export function computeImageStackLayer(
  doc: DocumentState,
  mode: 'mean' | 'median' | 'max' | 'min'
): Layer {
  const sources = doc.layers.filter((l) => l.visible && l.type !== 'group' && l.type !== 'adjustment');
  const outLayer = createLayer(doc.width, doc.height, `Stack (${mode})`);
  if (sources.length === 0) return outLayer;
  const w = doc.width, h = doc.height;
  const buffers = sources.map((s) =>
    s.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data
  );
  const outImg = outLayer.canvas.getContext('2d')!.createImageData(w, h);
  const dst = outImg.data;
  const n = buffers.length;
  const vals = new Uint8Array(n);

  for (let i = 0; i < dst.length; i += 4) {
    for (let c = 0; c < 4; c++) {
      if (mode === 'mean') {
        let sum = 0;
        for (let k = 0; k < n; k++) sum += buffers[k][i + c];
        dst[i + c] = (sum / n) | 0;
      } else if (mode === 'max') {
        let m = 0;
        for (let k = 0; k < n; k++) if (buffers[k][i + c] > m) m = buffers[k][i + c];
        dst[i + c] = m;
      } else if (mode === 'min') {
        let m = 255;
        for (let k = 0; k < n; k++) if (buffers[k][i + c] < m) m = buffers[k][i + c];
        dst[i + c] = m;
      } else {
        for (let k = 0; k < n; k++) vals[k] = buffers[k][i + c];
        vals.sort();
        dst[i + c] = vals[n >> 1];
      }
    }
  }
  outLayer.canvas.getContext('2d')!.putImageData(outImg, 0, 0);
  return outLayer;
}

// ---------------- Low-RAM Structural-Sharing History Snapshots ----------------
export function snapshotDocument(
  doc: DocumentState,
  label: string,
  prevEntry?: HistoryEntry,
  onlyChangedLayerId?: string
): HistoryEntry {
  const prevById = new Map<string, LayerSnapshot>();
  if (prevEntry && prevEntry.width === doc.width && prevEntry.height === doc.height) {
    for (const pl of prevEntry.layers) prevById.set(pl.id, pl);
  }

  const layers: LayerSnapshot[] = doc.layers.map((layer) => {
    const prev = onlyChangedLayerId && layer.id !== onlyChangedLayerId ? prevById.get(layer.id) : undefined;
    const imageData = prev
      ? prev.imageData
      : layer.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, layer.canvas.width, layer.canvas.height);

    let maskData: ImageData | null = null;
    if (layer.mask) {
      maskData =
        prev && prev.maskData
          ? prev.maskData
          : layer.mask.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, layer.mask.width, layer.mask.height);
    }

    let smartSourceData: ImageData | null = null;
    if (layer.smartSourceCanvas) {
      smartSourceData =
        prev && prev.smartSourceData
          ? prev.smartSourceData
          : layer.smartSourceCanvas
              .getContext('2d', { willReadFrequently: true })!
              .getImageData(0, 0, layer.smartSourceCanvas.width, layer.smartSourceCanvas.height);
    }
    return {
      id: layer.id,
      name: layer.name,
      type: layer.type,
      parentGroupId: layer.parentGroupId,
      groupExpanded: layer.groupExpanded,
      colorTag: layer.colorTag,
      visible: layer.visible,
      locked: layer.locked,
      locks: { ...layer.locks },
      opacity: layer.opacity,
      fillOpacity: layer.fillOpacity,
      blendMode: layer.blendMode,
      clippingMask: layer.clippingMask,
      styles: JSON.parse(JSON.stringify(layer.styles)),
      textData: layer.textData ? { ...layer.textData } : undefined,
      vectorData: layer.vectorData ? { ...layer.vectorData } : undefined,
      adjustmentData: layer.adjustmentData
        ? { kind: layer.adjustmentData.kind, params: { ...layer.adjustmentData.params } }
        : undefined,
      fillData: layer.fillData ? { ...layer.fillData } : undefined,
      smartFilters: layer.smartFilters ? JSON.parse(JSON.stringify(layer.smartFilters)) : undefined,
      imageData,
      smartSourceData,
      maskData,
      maskEnabled: layer.maskEnabled,
      maskDensity: layer.maskDensity,
      maskFeather: layer.maskFeather,
    };
  });

  return {
    id: genId('hist'),
    label,
    timestamp: Date.now(),
    width: doc.width,
    height: doc.height,
    layers,
    activeLayerId: doc.activeLayerId,
    editingMask: doc.editingMask,
    selectionData: doc.selection ? new Uint8Array(doc.selection.data) : null,
  };
}

export function restoreFromHistory(doc: DocumentState, entry: HistoryEntry): DocumentState {
  const layers: Layer[] = entry.layers.map((snap) => {
    const canvas = createCanvas(entry.width, entry.height);
    canvas.getContext('2d')!.putImageData(snap.imageData, 0, 0);
    let mask: HTMLCanvasElement | null = null;
    if (snap.maskData) {
      mask = createCanvas(entry.width, entry.height);
      mask.getContext('2d')!.putImageData(snap.maskData, 0, 0);
    }
    let smartSourceCanvas: HTMLCanvasElement | undefined;
    if (snap.smartSourceData) {
      smartSourceCanvas = createCanvas(snap.smartSourceData.width, snap.smartSourceData.height);
      smartSourceCanvas.getContext('2d')!.putImageData(snap.smartSourceData, 0, 0);
    }
    return {
      id: snap.id,
      name: snap.name,
      type: snap.type,
      parentGroupId: snap.parentGroupId,
      groupExpanded: snap.groupExpanded,
      colorTag: snap.colorTag,
      visible: snap.visible,
      locked: snap.locked,
      locks: { ...snap.locks },
      opacity: snap.opacity,
      fillOpacity: snap.fillOpacity,
      blendMode: snap.blendMode,
      clippingMask: snap.clippingMask,
      styles: JSON.parse(JSON.stringify(snap.styles)),
      textData: snap.textData ? { ...snap.textData } : undefined,
      vectorData: snap.vectorData ? { ...snap.vectorData } : undefined,
      adjustmentData: snap.adjustmentData
        ? { kind: snap.adjustmentData.kind, params: { ...snap.adjustmentData.params } }
        : undefined,
      fillData: snap.fillData ? { ...snap.fillData } : undefined,
      smartFilters: snap.smartFilters ? JSON.parse(JSON.stringify(snap.smartFilters)) : undefined,
      smartSourceCanvas,
      canvas,
      mask,
      maskEnabled: snap.maskEnabled,
      maskDensity: snap.maskDensity,
      maskFeather: snap.maskFeather,
    };
  });

  const selection = entry.selectionData
    ? buildSelectionMask(entry.width, entry.height, new Uint8Array(entry.selectionData))
    : null;

  return {
    ...doc,
    width: entry.width,
    height: entry.height,
    layers,
    activeLayerId: entry.activeLayerId,
    editingMask: entry.editingMask,
    selection,
    revision: doc.revision + 1,
    dirty: true,
  };
}

export const MAX_HISTORY = 20;

export function pushHistory(
  doc: DocumentState,
  label: string,
  maxStates = MAX_HISTORY,
  onlyChangedLayerId?: string
): DocumentState {
  const prevEntry = doc.history[doc.historyIndex];
  const entry = snapshotDocument(doc, label, prevEntry, onlyChangedLayerId);
  const trimmed = doc.history.slice(0, doc.historyIndex + 1);
  trimmed.push(entry);
  const limit = Math.max(2, maxStates);
  while (trimmed.length > limit) trimmed.shift();
  return {
    ...doc,
    history: trimmed,
    historyIndex: trimmed.length - 1,
    dirty: true,
    revision: doc.revision + 1,
  };
}

/**
 * Estimates unique pixel buffer memory across a document's history (accounting for structural sharing).
 */
export function estimateDocRamMB(doc: DocumentState): number {
  const seen = new Set<ImageData>();
  let bytes = doc.width * doc.height * 4 * doc.layers.length;
  for (const h of doc.history) {
    for (const l of h.layers) {
      if (!seen.has(l.imageData)) { seen.add(l.imageData); bytes += l.imageData.data.byteLength; }
      if (l.maskData && !seen.has(l.maskData)) { seen.add(l.maskData); bytes += l.maskData.data.byteLength; }
    }
  }
  return Number((bytes / (1024 * 1024)).toFixed(1));
}

export function createNewDocument(
  name: string,
  width: number,
  height: number,
  bgFill = '#ffffff'
): DocumentState {
  const bg = createLayer(width, height, 'Background', bgFill);
  const doc: DocumentState = {
    id: genId('doc'),
    name,
    width,
    height,
    colorMode: 'rgb',
    bitDepth: 8,
    gamutWarning: false,
    channelVis: { r: true, g: true, b: true },
    layers: [bg],
    activeLayerId: bg.id,
    editingMask: false,
    quickMaskMode: false,
    selection: null,
    paths: [],
    activePathId: null,
    artboards: [],
    slices: [],
    timelineFrames: [
      {
        id: genId('frame'),
        delayMs: 250,
        layerVisibility: { [bg.id]: true },
        layerOpacity: { [bg.id]: 100 },
      },
    ],
    activeFrameIndex: 0,
    initialSnapshotCanvas: cloneCanvas(bg.canvas),
    history: [],
    historyIndex: -1,
    zoom: 1,
    panX: 0,
    panY: 0,
    dirty: false,
    revision: 1,
  };
  doc.history = [snapshotDocument(doc, 'New Document')];
  doc.historyIndex = 0;
  return doc;
}

export function cropDocumentLayers(doc: DocumentState, rect: Rect): DocumentState {
  const x = Math.max(0, Math.round(rect.x));
  const y = Math.max(0, Math.round(rect.y));
  const w = Math.max(1, Math.min(doc.width - x, Math.round(rect.w)));
  const h = Math.max(1, Math.min(doc.height - y, Math.round(rect.h)));

  const layers = doc.layers.map((layer) => {
    const c = createCanvas(w, h);
    c.getContext('2d')!.drawImage(layer.canvas, x, y, w, h, 0, 0, w, h);
    let mask: HTMLCanvasElement | null = null;
    if (layer.mask) {
      mask = createCanvas(w, h);
      mask.getContext('2d')!.drawImage(layer.mask, x, y, w, h, 0, 0, w, h);
    }
    const textData = layer.textData
      ? { ...layer.textData, x: layer.textData.x - x, y: layer.textData.y - y }
      : undefined;
    const vectorData = layer.vectorData
      ? { ...layer.vectorData, x: layer.vectorData.x - x, y: layer.vectorData.y - y }
      : undefined;
    return { ...layer, canvas: c, mask, textData, vectorData };
  });

  return pushHistory({ ...doc, width: w, height: h, layers, selection: null }, `Crop (${w}×${h})`);
}

export function resizeDocumentImage(
  doc: DocumentState,
  newW: number,
  newH: number,
  interpolation: 'smooth' | 'pixelated'
): DocumentState {
  const w = Math.max(1, Math.round(newW));
  const h = Math.max(1, Math.round(newH));
  const sx = w / doc.width;
  const sy = h / doc.height;

  const layers = doc.layers.map((layer) => {
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = interpolation === 'smooth';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(layer.canvas, 0, 0, w, h);

    let mask: HTMLCanvasElement | null = null;
    if (layer.mask) {
      mask = createCanvas(w, h);
      const mCtx = mask.getContext('2d')!;
      mCtx.imageSmoothingEnabled = interpolation === 'smooth';
      mCtx.drawImage(layer.mask, 0, 0, w, h);
    }
    const textData = layer.textData
      ? {
          ...layer.textData,
          x: Math.round(layer.textData.x * sx),
          y: Math.round(layer.textData.y * sy),
          size: Math.max(6, Math.round(layer.textData.size * Math.min(sx, sy))),
        }
      : undefined;
    const vectorData = layer.vectorData
      ? {
          ...layer.vectorData,
          x: Math.round(layer.vectorData.x * sx),
          y: Math.round(layer.vectorData.y * sy),
          w: Math.max(1, Math.round(layer.vectorData.w * sx)),
          h: Math.max(1, Math.round(layer.vectorData.h * sy)),
        }
      : undefined;
    return { ...layer, canvas: c, mask, textData, vectorData };
  });

  return pushHistory({ ...doc, width: w, height: h, layers, selection: null }, `Image Size (${w}×${h})`);
}

export type AnchorPos = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br';

export function resizeDocumentCanvas(
  doc: DocumentState,
  newW: number,
  newH: number,
  anchor: AnchorPos
): DocumentState {
  const w = Math.max(1, Math.round(newW));
  const h = Math.max(1, Math.round(newH));
  const dx = anchor.endsWith('l') ? 0 : anchor.endsWith('r') ? w - doc.width : Math.round((w - doc.width) / 2);
  const dy = anchor.startsWith('t') ? 0 : anchor.startsWith('b') ? h - doc.height : Math.round((h - doc.height) / 2);

  const layers = doc.layers.map((layer) => {
    const c = createCanvas(w, h);
    c.getContext('2d')!.drawImage(layer.canvas, dx, dy);
    if (layer.type === 'fill') renderFillLayer({ ...layer, canvas: c });
    let mask: HTMLCanvasElement | null = null;
    if (layer.mask) {
      mask = createMaskCanvas(w, h, true);
      mask.getContext('2d')!.drawImage(layer.mask, dx, dy);
    }
    const textData = layer.textData ? { ...layer.textData, x: layer.textData.x + dx, y: layer.textData.y + dy } : undefined;
    const vectorData = layer.vectorData ? { ...layer.vectorData, x: layer.vectorData.x + dx, y: layer.vectorData.y + dy } : undefined;
    return { ...layer, canvas: c, mask, textData, vectorData };
  });

  return pushHistory({ ...doc, width: w, height: h, layers, selection: null }, `Canvas Size (${w}×${h})`);
}

export function transformDocumentAll(
  doc: DocumentState,
  op: 'flip-h' | 'flip-v' | 'rot-90-cw' | 'rot-90-ccw' | 'rot-180'
): DocumentState {
  const swapDims = op === 'rot-90-cw' || op === 'rot-90-ccw';
  const newW = swapDims ? doc.height : doc.width;
  const newH = swapDims ? doc.width : doc.height;

  const transformOne = (src: HTMLCanvasElement): HTMLCanvasElement => {
    const dst = createCanvas(newW, newH);
    const ctx = dst.getContext('2d')!;
    ctx.save();
    if (op === 'flip-h') { ctx.translate(newW, 0); ctx.scale(-1, 1); }
    else if (op === 'flip-v') { ctx.translate(0, newH); ctx.scale(1, -1); }
    else if (op === 'rot-90-cw') { ctx.translate(newW, 0); ctx.rotate(Math.PI / 2); }
    else if (op === 'rot-90-ccw') { ctx.translate(0, newH); ctx.rotate(-Math.PI / 2); }
    else if (op === 'rot-180') { ctx.translate(newW, newH); ctx.rotate(Math.PI); }
    ctx.drawImage(src, 0, 0);
    ctx.restore();
    return dst;
  };

  const layers = doc.layers.map((l) => ({
    ...l,
    type: l.type === 'adjustment' || l.type === 'group' ? l.type : ('raster' as const),
    textData: undefined,
    vectorData: undefined,
    canvas: transformOne(l.canvas),
    mask: l.mask ? transformOne(l.mask) : null,
  }));

  const names: Record<typeof op, string> = {
    'flip-h': 'Flip Canvas Horizontal',
    'flip-v': 'Flip Canvas Vertical',
    'rot-90-cw': 'Rotate 90° CW',
    'rot-90-ccw': 'Rotate 90° CCW',
    'rot-180': 'Rotate 180°',
  };

  return pushHistory({ ...doc, width: newW, height: newH, layers, selection: null }, names[op]);
}

export function flipActiveLayer(doc: DocumentState, axis: 'h' | 'v'): DocumentState {
  const layers = doc.layers.map((l) => {
    if (l.id !== doc.activeLayerId) return l;
    const dst = createCanvas(doc.width, doc.height);
    const ctx = dst.getContext('2d')!;
    ctx.save();
    if (axis === 'h') { ctx.translate(doc.width, 0); ctx.scale(-1, 1); }
    else { ctx.translate(0, doc.height); ctx.scale(1, -1); }
    ctx.drawImage(l.canvas, 0, 0);
    ctx.restore();
    return { ...l, canvas: dst, type: 'raster' as const, textData: undefined, vectorData: undefined };
  });
  return pushHistory({ ...doc, layers }, axis === 'h' ? 'Flip Layer Horizontal' : 'Flip Layer Vertical');
}
