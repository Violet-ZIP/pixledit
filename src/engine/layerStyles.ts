import { LayerStyles, PatternKind } from '../types/editor';
import { clamp, hexToRgb } from './color';

/**
 * Generates a tileable CanvasPattern for Pattern Fill layers, Pattern Overlay, and Paint Bucket Pattern mode.
 */
export function createProceduralPattern(
  ctx: CanvasRenderingContext2D,
  kind: PatternKind,
  fgColor = '#000000',
  bgColor = 'transparent',
  scalePct = 100
): CanvasPattern | null {
  const s = Math.max(8, Math.round((24 * scalePct) / 100));
  const tile = document.createElement('canvas');
  tile.width = s;
  tile.height = s;
  const t = tile.getContext('2d')!;

  if (bgColor && bgColor !== 'transparent') {
    t.fillStyle = bgColor;
    t.fillRect(0, 0, s, s);
  }
  t.fillStyle = fgColor;
  t.strokeStyle = fgColor;

  if (kind === 'checker') {
    const h = s / 2;
    t.fillRect(0, 0, h, h);
    t.fillRect(h, h, h, h);
  } else if (kind === 'stripes') {
    t.lineWidth = Math.max(2, s * 0.22);
    t.beginPath();
    t.moveTo(-s * 0.25, s * 0.25);
    t.lineTo(s * 0.25, -s * 0.25);
    t.moveTo(0, s);
    t.lineTo(s, 0);
    t.moveTo(s * 0.75, s * 1.25);
    t.lineTo(s * 1.25, s * 0.75);
    t.stroke();
  } else if (kind === 'dots') {
    t.beginPath();
    t.arc(s * 0.25, s * 0.25, s * 0.14, 0, Math.PI * 2);
    t.arc(s * 0.75, s * 0.75, s * 0.14, 0, Math.PI * 2);
    t.fill();
  } else if (kind === 'grid') {
    t.lineWidth = Math.max(1, s * 0.08);
    t.beginPath();
    t.moveTo(0, 0.5);
    t.lineTo(s, 0.5);
    t.moveTo(0.5, 0);
    t.lineTo(0.5, s);
    t.stroke();
  } else if (kind === 'crosshatch') {
    t.lineWidth = Math.max(1, s * 0.09);
    t.beginPath();
    t.moveTo(0, 0);
    t.lineTo(s, s);
    t.moveTo(s, 0);
    t.lineTo(0, s);
    t.stroke();
  } else if (kind === 'brick') {
    t.lineWidth = Math.max(1, s * 0.08);
    t.beginPath();
    t.moveTo(0, 0.5);
    t.lineTo(s, 0.5);
    t.moveTo(0, s / 2);
    t.lineTo(s, s / 2);
    t.moveTo(s * 0.5, 0);
    t.lineTo(s * 0.5, s / 2);
    t.moveTo(0.5, s / 2);
    t.lineTo(0.5, s);
    t.stroke();
  }

  return ctx.createPattern(tile, 'repeat');
}

function createTintedSilhouette(
  source: HTMLCanvasElement,
  color: string,
  offsetX = 0,
  offsetY = 0
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(source, offsetX, offsetY);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Renders full non-destructive Photoshop Layer Styles (fx) around and onto a layer canvas:
 * Drop Shadow, Outer Glow, Stroke, Color/Gradient/Pattern Overlay, Satin, Inner Shadow,
 * Inner Glow, and Bevel & Emboss — while respecting separate Fill Opacity!
 */
export function renderLayerWithStyles(
  source: HTMLCanvasElement,
  styles: LayerStyles,
  fillOpacity: number // 0..100
): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;

  const useFx = styles.enabled;

  // 1. DROP SHADOW (behind object)
  if (useFx && styles.dropShadow.enabled) {
    const ds = styles.dropShadow;
    const ang = ((ds.useGlobalLight ? styles.globalLightAngle : ds.angle) * Math.PI) / 180;
    const ox = Math.cos(ang) * ds.distance;
    const oy = Math.sin(ang) * ds.distance;
    ctx.save();
    ctx.globalAlpha = clamp(ds.opacity, 0, 100) / 100;
    if (ds.blur > 0) ctx.filter = `blur(${ds.blur}px)`;
    const sil = createTintedSilhouette(source, ds.color, ox, oy);
    ctx.drawImage(sil, 0, 0);
    ctx.restore();
  }

  // 2. OUTER GLOW (behind object)
  if (useFx && styles.outerGlow.enabled) {
    const og = styles.outerGlow;
    ctx.save();
    ctx.globalAlpha = clamp(og.opacity, 0, 100) / 100;
    ctx.filter = `blur(${Math.max(1, og.size)}px)`;
    const sil = createTintedSilhouette(source, og.color);
    ctx.drawImage(sil, 0, 0);
    ctx.drawImage(sil, 0, 0);
    ctx.restore();
  }

  // 3. STROKE (Outside / Center — behind interior)
  if (useFx && styles.stroke.enabled && styles.stroke.position !== 'inside') {
    const st = styles.stroke;
    const rad = st.position === 'center' ? st.size * 0.5 : st.size;
    const sil = createTintedSilhouette(source, st.color);
    const steps = Math.max(14, Math.round(rad * 4));
    ctx.save();
    ctx.globalAlpha = clamp(st.opacity, 0, 100) / 100;
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps;
      ctx.drawImage(sil, Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.restore();
  }

  // 4. INTERIOR BODY (layer pixels at Fill Opacity + Overlays + Inner Shadows + Bevel)
  const body = document.createElement('canvas');
  body.width = w;
  body.height = h;
  const bCtx = body.getContext('2d')!;

  if (fillOpacity > 0) {
    bCtx.save();
    bCtx.globalAlpha = clamp(fillOpacity, 0, 100) / 100;
    bCtx.drawImage(source, 0, 0);
    bCtx.restore();
  }

  // Color Overlay (clipped to source alpha)
  if (useFx && styles.colorOverlay.enabled) {
    const ov = createTintedSilhouette(source, styles.colorOverlay.color);
    bCtx.save();
    bCtx.globalAlpha = clamp(styles.colorOverlay.opacity, 0, 100) / 100;
    bCtx.drawImage(ov, 0, 0);
    bCtx.restore();
  }

  // Gradient Overlay (clipped to source alpha)
  if (useFx && styles.gradientOverlay.enabled) {
    const go = styles.gradientOverlay;
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tCtx = temp.getContext('2d')!;
    tCtx.drawImage(source, 0, 0);
    tCtx.globalCompositeOperation = 'source-in';
    const rad = (go.angle * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const len = Math.hypot(w, h) / 2;
    const grad = tCtx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len
    );
    grad.addColorStop(0, go.color1);
    grad.addColorStop(1, go.color2);
    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, w, h);

    bCtx.save();
    bCtx.globalAlpha = clamp(go.opacity, 0, 100) / 100;
    bCtx.drawImage(temp, 0, 0);
    bCtx.restore();
  }

  // Pattern Overlay (clipped to source alpha)
  if (useFx && styles.patternOverlay.enabled) {
    const po = styles.patternOverlay;
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tCtx = temp.getContext('2d')!;
    tCtx.drawImage(source, 0, 0);
    tCtx.globalCompositeOperation = 'source-in';
    const pat = createProceduralPattern(tCtx, po.pattern, '#ffffff', 'transparent', po.scale);
    if (pat) {
      tCtx.fillStyle = pat;
      tCtx.fillRect(0, 0, w, h);
      bCtx.save();
      bCtx.globalAlpha = clamp(po.opacity, 0, 100) / 100;
      bCtx.drawImage(temp, 0, 0);
      bCtx.restore();
    }
  }

  // Satin (internal offset silky sheen)
  if (useFx && styles.satin.enabled) {
    const sat = styles.satin;
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tCtx = temp.getContext('2d')!;
    tCtx.drawImage(source, 0, 0);
    tCtx.globalCompositeOperation = 'source-in';
    tCtx.filter = `blur(${Math.max(1, sat.size)}px)`;
    const s1 = createTintedSilhouette(source, sat.color, sat.distance, sat.distance);
    tCtx.drawImage(s1, 0, 0);
    bCtx.save();
    bCtx.globalAlpha = clamp(sat.opacity, 0, 100) / 100;
    bCtx.globalCompositeOperation = 'multiply';
    bCtx.drawImage(temp, 0, 0);
    bCtx.restore();
  }

  // Inner Shadow
  if (useFx && styles.innerShadow.enabled) {
    const is = styles.innerShadow;
    const ang = (is.angle * Math.PI) / 180;
    const ox = Math.cos(ang) * is.distance;
    const oy = Math.sin(ang) * is.distance;

    // Inverted alpha mask blurred & clipped inside source
    const inv = document.createElement('canvas');
    inv.width = w;
    inv.height = h;
    const iCtx = inv.getContext('2d')!;
    iCtx.fillStyle = is.color;
    iCtx.fillRect(0, 0, w, h);
    iCtx.globalCompositeOperation = 'destination-out';
    iCtx.drawImage(source, 0, 0);

    const clipped = document.createElement('canvas');
    clipped.width = w;
    clipped.height = h;
    const cCtx = clipped.getContext('2d')!;
    cCtx.drawImage(source, 0, 0);
    cCtx.globalCompositeOperation = 'source-in';
    if (is.blur > 0) cCtx.filter = `blur(${is.blur}px)`;
    cCtx.drawImage(inv, ox, oy);

    bCtx.save();
    bCtx.globalAlpha = clamp(is.opacity, 0, 100) / 100;
    bCtx.drawImage(clipped, 0, 0);
    bCtx.restore();
  }

  // Inner Glow
  if (useFx && styles.innerGlow.enabled) {
    const ig = styles.innerGlow;
    const inv = document.createElement('canvas');
    inv.width = w;
    inv.height = h;
    const iCtx = inv.getContext('2d')!;
    iCtx.fillStyle = ig.color;
    iCtx.fillRect(0, 0, w, h);
    iCtx.globalCompositeOperation = 'destination-out';
    iCtx.drawImage(source, 0, 0);

    const clipped = document.createElement('canvas');
    clipped.width = w;
    clipped.height = h;
    const cCtx = clipped.getContext('2d')!;
    cCtx.drawImage(source, 0, 0);
    cCtx.globalCompositeOperation = 'source-in';
    cCtx.filter = `blur(${Math.max(1, ig.size)}px)`;
    cCtx.drawImage(inv, 0, 0);

    bCtx.save();
    bCtx.globalAlpha = clamp(ig.opacity, 0, 100) / 100;
    bCtx.globalCompositeOperation = 'screen';
    bCtx.drawImage(clipped, 0, 0);
    bCtx.restore();
  }

  // Bevel & Emboss (Directional lit edge highlight + dark opposing edge)
  if (useFx && styles.bevelEmboss.enabled) {
    const bev = styles.bevelEmboss;
    const ang = (bev.angle * Math.PI) / 180;
    const dist = Math.max(1, bev.size * 0.65);
    const hx = Math.cos(ang) * dist;
    const hy = Math.sin(ang) * dist;
    const strength = clamp(bev.depth, 1, 100) / 100;

    const makeEdge = (color: string, ox: number, oy: number) => {
      const inv = document.createElement('canvas');
      inv.width = w;
      inv.height = h;
      const iCtx = inv.getContext('2d')!;
      iCtx.fillStyle = color;
      iCtx.fillRect(0, 0, w, h);
      iCtx.globalCompositeOperation = 'destination-out';
      iCtx.drawImage(source, 0, 0);

      const clipped = document.createElement('canvas');
      clipped.width = w;
      clipped.height = h;
      const cCtx = clipped.getContext('2d')!;
      cCtx.drawImage(source, 0, 0);
      cCtx.globalCompositeOperation = 'source-in';
      cCtx.filter = `blur(${Math.max(1, bev.size * 0.55)}px)`;
      cCtx.drawImage(inv, ox, oy);
      return clipped;
    };

    const hi = makeEdge('#ffffff', hx, hy);
    const sh = makeEdge('#000000', -hx, -hy);

    bCtx.save();
    bCtx.globalAlpha = (bev.highlightOpacity / 100) * strength;
    bCtx.globalCompositeOperation = 'screen';
    bCtx.drawImage(hi, 0, 0);
    bCtx.globalAlpha = (bev.shadowOpacity / 100) * strength;
    bCtx.globalCompositeOperation = 'multiply';
    bCtx.drawImage(sh, 0, 0);
    bCtx.restore();
  }

  // Inside Stroke (drawn clipped inside source)
  if (useFx && styles.stroke.enabled && styles.stroke.position === 'inside') {
    const st = styles.stroke;
    const inv = document.createElement('canvas');
    inv.width = w;
    inv.height = h;
    const iCtx = inv.getContext('2d')!;
    iCtx.fillStyle = st.color;
    iCtx.fillRect(0, 0, w, h);
    iCtx.globalCompositeOperation = 'destination-out';
    iCtx.drawImage(source, 0, 0);

    const clipped = document.createElement('canvas');
    clipped.width = w;
    clipped.height = h;
    const cCtx = clipped.getContext('2d')!;
    cCtx.drawImage(source, 0, 0);
    cCtx.globalCompositeOperation = 'source-in';
    const steps = Math.max(12, st.size * 4);
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps;
      cCtx.drawImage(inv, Math.cos(a) * st.size, Math.sin(a) * st.size);
    }
    bCtx.save();
    bCtx.globalAlpha = clamp(st.opacity, 0, 100) / 100;
    bCtx.drawImage(clipped, 0, 0);
    bCtx.restore();
  }

  ctx.drawImage(body, 0, 0);
  return out;
}

// Helper for 1-click Layer Style Presets in Styles Panel
export interface StylePreset {
  id: string;
  name: string;
  previewBg: string;
  apply: () => Partial<LayerStyles>;
}

export const LAYER_STYLE_PRESETS: StylePreset[] = [
  {
    id: 'sticker-white',
    name: 'White Sticker',
    previewBg: 'linear-gradient(135deg, #ffffff 0%, #e2e8f0 100%)',
    apply: () => ({
      stroke: { enabled: true, size: 6, position: 'outside', color: '#ffffff', opacity: 100 },
      dropShadow: { enabled: true, color: '#000000', opacity: 55, angle: 110, distance: 8, blur: 14, useGlobalLight: false },
    }),
  },
  {
    id: 'neon-cyan',
    name: 'Neon Glow',
    previewBg: 'radial-gradient(circle, #22d3ee, #0f172a)',
    apply: () => ({
      outerGlow: { enabled: true, color: '#22d3ee', opacity: 90, size: 18 },
      innerGlow: { enabled: true, color: '#e0f2fe', opacity: 75, size: 6 },
      stroke: { enabled: true, size: 2, position: 'outside', color: '#67e8f9', opacity: 100 },
    }),
  },
  {
    id: 'bevel-metal',
    name: '3D Bevel Metal',
    previewBg: 'linear-gradient(135deg, #f8fafc, #64748b)',
    apply: () => ({
      bevelEmboss: { enabled: true, depth: 85, size: 8, angle: 125, highlightOpacity: 85, shadowOpacity: 70 },
      gradientOverlay: { enabled: true, color1: '#e2e8f0', color2: '#64748b', angle: 135, opacity: 75 },
      dropShadow: { enabled: true, color: '#000000', opacity: 60, angle: 120, distance: 8, blur: 12, useGlobalLight: true },
    }),
  },
  {
    id: 'gold-emboss',
    name: 'Gold Foil',
    previewBg: 'linear-gradient(135deg, #fef08a, #b45309)',
    apply: () => ({
      gradientOverlay: { enabled: true, color1: '#fef08a', color2: '#ca8a04', angle: 120, opacity: 90 },
      bevelEmboss: { enabled: true, depth: 80, size: 6, angle: 120, highlightOpacity: 80, shadowOpacity: 60 },
      dropShadow: { enabled: true, color: '#451a03', opacity: 60, angle: 120, distance: 6, blur: 10, useGlobalLight: true },
    }),
  },
  {
    id: 'soft-shadow',
    name: 'Soft Elevation',
    previewBg: 'linear-gradient(135deg, #475569, #1e293b)',
    apply: () => ({
      dropShadow: { enabled: true, color: '#000000', opacity: 48, angle: 90, distance: 12, blur: 24, useGlobalLight: false },
    }),
  },
  {
    id: 'sunset-grad',
    name: 'Sunset Gradient',
    previewBg: 'linear-gradient(135deg, #f43f5e, #f59e0b)',
    apply: () => ({
      gradientOverlay: { enabled: true, color1: '#f43f5e', color2: '#f59e0b', angle: 45, opacity: 95 },
      innerShadow: { enabled: true, color: '#881337', opacity: 35, angle: 120, distance: 4, blur: 8 },
    }),
  },
];

export { hexToRgb };
