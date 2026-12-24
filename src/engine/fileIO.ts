import type { Layer as PsdLayer, BlendMode as PsdBlendMode } from 'ag-psd';
import {
  AdjustmentLayerData,
  BlendMode,
  DocumentState,
  FillLayerData,
  Layer,
  LayerColorTag,
  LayerStyles,
  LayerType,
  SmartFilterEntry,
  TextLayerData,
  VectorPath,
  VectorShapeData,
  createDefaultLayerStyles,
} from '../types/editor';
import {
  cloneCanvas,
  createCanvas,
  createLayer,
  flattenDocumentToCanvas,
  genId,
  snapshotDocument,
} from './compositor';

const PSD_TO_BLEND: Record<string, BlendMode> = {
  normal: 'normal',
  dissolve: 'dissolve',
  darken: 'darken',
  multiply: 'multiply',
  'color burn': 'color-burn',
  'linear burn': 'linear-burn',
  'darker color': 'darker-color',
  lighten: 'lighten',
  screen: 'screen',
  'color dodge': 'color-dodge',
  'linear dodge': 'linear-dodge',
  'lighter color': 'lighter-color',
  overlay: 'overlay',
  'soft light': 'soft-light',
  'hard light': 'hard-light',
  'vivid light': 'vivid-light',
  'linear light': 'linear-light',
  'pin light': 'pin-light',
  'hard mix': 'hard-mix',
  difference: 'difference',
  exclusion: 'exclusion',
  subtract: 'subtract',
  divide: 'divide',
  hue: 'hue',
  saturation: 'saturation',
  color: 'color',
  luminosity: 'luminosity',
};

const BLEND_TO_PSD: Record<BlendMode, PsdBlendMode> = {
  normal: 'normal',
  dissolve: 'dissolve',
  darken: 'darken',
  multiply: 'multiply',
  'color-burn': 'color burn',
  'linear-burn': 'linear burn',
  'darker-color': 'darker color',
  lighten: 'lighten',
  screen: 'screen',
  'color-dodge': 'color dodge',
  'linear-dodge': 'linear dodge',
  'lighter-color': 'lighter color',
  overlay: 'overlay',
  'soft-light': 'soft light',
  'hard-light': 'hard light',
  'vivid-light': 'vivid light',
  'linear-light': 'linear light',
  'pin-light': 'pin light',
  'hard-mix': 'hard mix',
  difference: 'difference',
  exclusion: 'exclusion',
  subtract: 'subtract',
  divide: 'divide',
  hue: 'hue',
  saturation: 'saturation',
  color: 'color',
  luminosity: 'luminosity',
};

interface SerializedPxeLayer {
  id?: string;
  name: string;
  type: LayerType;
  parentGroupId?: string | null;
  groupExpanded?: boolean;
  colorTag?: LayerColorTag;
  visible: boolean;
  locked: boolean;
  opacity: number;
  fillOpacity?: number;
  blendMode: BlendMode;
  clippingMask?: boolean;
  styles?: LayerStyles;
  textData?: TextLayerData;
  vectorData?: VectorShapeData;
  adjustmentData?: AdjustmentLayerData;
  fillData?: FillLayerData;
  smartFilters?: SmartFilterEntry[];
  dataUrl: string;
  smartSourceUrl?: string | null;
  maskUrl?: string | null;
  maskEnabled: boolean;
  maskDensity?: number;
  maskFeather?: number;
}

interface SerializedPxeFile {
  format: 'pixledit-pxe';
  version: number;
  name: string;
  width: number;
  height: number;
  layers: SerializedPxeLayer[];
  paths?: VectorPath[];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function makeDocShell(
  name: string,
  width: number,
  height: number,
  layers: Layer[],
  openLabel: string,
  paths: VectorPath[] = []
): DocumentState {
  const flatInit = createCanvas(width, height);
  if (layers[0]) flatInit.getContext('2d')!.drawImage(layers[0].canvas, 0, 0);
  const vis: Record<string, boolean> = {};
  const ops: Record<string, number> = {};
  layers.forEach((l) => { vis[l.id] = l.visible; ops[l.id] = l.opacity; });

  const doc: DocumentState = {
    id: genId('doc'),
    name,
    width,
    height,
    colorMode: 'rgb',
    bitDepth: 8,
    gamutWarning: false,
    channelVis: { r: true, g: true, b: true },
    layers,
    activeLayerId: layers[layers.length - 1].id,
    editingMask: false,
    quickMaskMode: false,
    selection: null,
    paths,
    activePathId: paths[0]?.id ?? null,
    artboards: [],
    slices: [],
    timelineFrames: [{ id: genId('frame'), delayMs: 250, layerVisibility: vis, layerOpacity: ops }],
    activeFrameIndex: 0,
    initialSnapshotCanvas: flatInit,
    history: [],
    historyIndex: -1,
    zoom: 1,
    panX: 0,
    panY: 0,
    dirty: false,
    revision: 1,
  };
  doc.history = [snapshotDocument(doc, openLabel)];
  doc.historyIndex = 0;
  return doc;
}

export async function deserializePxeString(jsonText: string, fallbackName = 'Project.pxe'): Promise<DocumentState> {
  const parsed = JSON.parse(jsonText) as SerializedPxeFile;
  if (parsed.format !== 'pixledit-pxe') throw new Error('Invalid .pxe file.');
  const layers: Layer[] = [];
  for (const item of parsed.layers) {
    const base = createLayer(parsed.width, parsed.height, item.name);
    const img = await loadImage(item.dataUrl);
    base.canvas.getContext('2d')!.drawImage(img, 0, 0);

    let mask: HTMLCanvasElement | null = null;
    if (item.maskUrl) {
      mask = createCanvas(parsed.width, parsed.height);
      mask.getContext('2d')!.drawImage(await loadImage(item.maskUrl), 0, 0);
    }
    let smartSourceCanvas: HTMLCanvasElement | undefined;
    if (item.smartSourceUrl) {
      const sImg = await loadImage(item.smartSourceUrl);
      smartSourceCanvas = createCanvas(sImg.width, sImg.height);
      smartSourceCanvas.getContext('2d')!.drawImage(sImg, 0, 0);
    }

    layers.push({
      ...base,
      id: item.id || base.id,
      type: item.type || 'raster',
      parentGroupId: item.parentGroupId ?? null,
      groupExpanded: item.groupExpanded ?? true,
      colorTag: item.colorTag || 'none',
      visible: item.visible,
      locked: item.locked,
      locks: { transparent: false, pixels: item.locked, position: item.locked, all: item.locked },
      opacity: item.opacity,
      fillOpacity: item.fillOpacity ?? 100,
      blendMode: item.blendMode,
      clippingMask: Boolean(item.clippingMask),
      styles: item.styles || createDefaultLayerStyles(),
      textData: item.textData,
      vectorData: item.vectorData,
      adjustmentData: item.adjustmentData,
      fillData: item.fillData,
      smartFilters: item.smartFilters,
      smartSourceCanvas,
      mask,
      maskEnabled: item.maskEnabled ?? true,
      maskDensity: item.maskDensity ?? 100,
      maskFeather: item.maskFeather ?? 0,
    });
  }
  if (layers.length === 0) layers.push(createLayer(parsed.width, parsed.height, 'Background', '#ffffff'));
  return makeDocShell(
    parsed.name || fallbackName.replace(/\.pxe$/i, ''),
    parsed.width,
    parsed.height,
    layers,
    `Open ${fallbackName}`,
    parsed.paths || []
  );
}

export async function openFileAsDocument(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<DocumentState> {
  const lower = file.name.toLowerCase();
  onProgress?.(12, `Reading ${file.name}…`);

  // 1. Native PixlEdit .pxe layered project (preserves adjustment layers, styles, smart objects, groups, paths!)
  if (lower.endsWith('.pxe')) {
    const text = await file.text();
    onProgress?.(45, `Restoring layers from ${file.name}…`);
    const doc = await deserializePxeString(text, file.name);
    onProgress?.(100, 'Ready');
    return doc;
  }

  // 2. Adobe Photoshop .psd / .psb import via lazy-loaded ag-psd (saves ~280KB on initial page load!)
  if (lower.endsWith('.psd') || lower.endsWith('.psb')) {
    onProgress?.(25, 'Loading PSD decoder…');
    const { readPsd } = await import('ag-psd');
    onProgress?.(45, `Reading ${file.name}…`);
    const buf = await file.arrayBuffer();
    onProgress?.(68, 'Parsing PSD layers…');
    onProgress?.(68, 'Parsing PSD layers…');
    const psd = readPsd(buf);
    const width = psd.width || 1200;
    const height = psd.height || 800;
    const layers: Layer[] = [];

    const walk = (children?: PsdLayer[], parentGroupId: string | null = null) => {
      if (!children) return;
      for (const child of children) {
        if (child.children && child.children.length > 0) {
          const grp = createLayer(width, height, child.name || 'Group');
          grp.type = 'group';
          grp.visible = !child.hidden;
          grp.opacity = child.opacity !== undefined ? Math.round(child.opacity * 100) : 100;
          layers.push(grp);
          walk(child.children, grp.id);
        } else {
          const l = createLayer(width, height, child.name || `Layer ${layers.length + 1}`);
          l.parentGroupId = parentGroupId;
          l.visible = !child.hidden;
          l.opacity = child.opacity !== undefined ? Math.round(child.opacity * 100) : 100;
          l.blendMode = PSD_TO_BLEND[child.blendMode || 'normal'] || 'normal';
          l.clippingMask = Boolean(child.clipping);
          if (child.canvas) {
            l.canvas.getContext('2d')!.drawImage(child.canvas as HTMLCanvasElement, child.left || 0, child.top || 0);
          }
          layers.push(l);
        }
      }
    };
    walk(psd.children);

    if (layers.length === 0 && psd.canvas) {
      const bg = createLayer(width, height, 'Background');
      bg.canvas.getContext('2d')!.drawImage(psd.canvas as HTMLCanvasElement, 0, 0);
      layers.push(bg);
    }
    if (layers.length === 0) layers.push(createLayer(width, height, 'Background', '#ffffff'));
    return makeDocShell(file.name.replace(/\.(psd|psb)$/i, ''), width, height, layers, `Open PSD: ${file.name}`);
  }

  // 3. Standard images (PNG, JPG, WebP, GIF, BMP, SVG, AVIF, ICO)
  const url = URL.createObjectURL(file);
  try {
    onProgress?.(35, `Decoding ${file.name}…`);
    const img = await loadImage(url);
    const width = img.naturalWidth || 1200;
    const height = img.naturalHeight || 800;
    onProgress?.(72, `Preparing ${width}×${height} canvas…`);
    const bg = createLayer(width, height, 'Background');
    bg.canvas.getContext('2d')!.drawImage(img, 0, 0);
    onProgress?.(92, 'Finalizing document…');
    const res = makeDocShell(file.name.replace(/\.[^.]+$/, ''), width, height, [bg], `Open ${file.name}`);
    onProgress?.(100, 'Ready');
    return res;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadImageFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = createCanvas(img.naturalWidth || 512, img.naturalHeight || 512);
    c.getContext('2d')!.drawImage(img, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type ExportFormat = 'png' | 'jpeg' | 'webp' | 'bmp' | 'svg' | 'psd' | 'pxe';

/**
 * Quantize canvas to N colors with Floyd-Steinberg dithering (Save for Web PNG-8 / Indexed optimization!).
 */
export function applyWebQuantizeDither(
  source: HTMLCanvasElement,
  colorCount: number,
  dither: boolean
): HTMLCanvasElement {
  const out = cloneCanvas(source);
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const px = img.data;
  const levels = Math.max(2, Math.round(Math.cbrt(colorCount)));
  const step = 255 / (levels - 1);
  const w = out.width, h = out.height;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (px[p + 3] < 8) continue;
      for (let c = 0; c < 3; c++) {
        const oldV = px[p + c];
        const newV = Math.round(Math.round(oldV / step) * step);
        px[p + c] = newV;
        if (dither) {
          const err = oldV - newV;
          if (x + 1 < w) px[p + 4 + c] = Math.max(0, Math.min(255, px[p + 4 + c] + (err * 7) / 16));
          if (y + 1 < h) {
            if (x > 0) px[p + (w - 1) * 4 + c] = Math.max(0, Math.min(255, px[p + (w - 1) * 4 + c] + (err * 3) / 16));
            px[p + w * 4 + c] = Math.max(0, Math.min(255, px[p + w * 4 + c] + (err * 5) / 16));
            if (x + 1 < w) px[p + (w + 1) * 4 + c] = Math.max(0, Math.min(255, px[p + (w + 1) * 4 + c] + (err * 1) / 16));
          }
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function encodeBmp24(canvas: HTMLCanvasElement): Blob {
  const w = canvas.width, h = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const rowSize = Math.floor((24 * w + 31) / 32) * 4;
  const pixelBytes = rowSize * h;
  const buf = new ArrayBuffer(54 + pixelBytes);
  const v = new DataView(buf);
  v.setUint8(0, 0x42); v.setUint8(1, 0x4d);
  v.setUint32(2, 54 + pixelBytes, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, w, true);
  v.setInt32(22, h, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, pixelBytes, true);
  const bytes = new Uint8Array(buf);
  for (let y = 0; y < h; y++) {
    const dstRow = 54 + (h - 1 - y) * rowSize;
    for (let x = 0; x < w; x++) {
      const sp = (y * w + x) * 4;
      bytes[dstRow + x * 3] = px[sp + 2];
      bytes[dstRow + x * 3 + 1] = px[sp + 1];
      bytes[dstRow + x * 3 + 2] = px[sp];
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

export function serializeDocumentToPxeString(doc: DocumentState): string {
  const payload: SerializedPxeFile = {
    format: 'pixledit-pxe',
    version: 2,
    name: doc.name,
    width: doc.width,
    height: doc.height,
    paths: doc.paths,
    layers: doc.layers.map((l) => ({
      id: l.id,
      name: l.name,
      type: l.type,
      parentGroupId: l.parentGroupId,
      groupExpanded: l.groupExpanded,
      colorTag: l.colorTag,
      visible: l.visible,
      locked: l.locked,
      opacity: l.opacity,
      fillOpacity: l.fillOpacity,
      blendMode: l.blendMode,
      clippingMask: l.clippingMask,
      styles: l.styles,
      textData: l.textData,
      vectorData: l.vectorData,
      adjustmentData: l.adjustmentData,
      fillData: l.fillData,
      smartFilters: l.smartFilters,
      dataUrl: l.canvas.toDataURL('image/png'),
      smartSourceUrl: l.smartSourceCanvas ? l.smartSourceCanvas.toDataURL('image/png') : null,
      maskUrl: l.mask ? l.mask.toDataURL('image/png') : null,
      maskEnabled: l.maskEnabled,
      maskDensity: l.maskDensity,
      maskFeather: l.maskFeather,
    })),
  };
  return JSON.stringify(payload);
}

export async function exportDocumentBlob(
  doc: DocumentState,
  format: ExportFormat,
  quality = 0.92,
  jpegBg = '#ffffff',
  scale = 1
): Promise<{ blob: Blob; ext: string }> {
  if (format === 'pxe') {
    return { blob: new Blob([serializeDocumentToPxeString(doc)], { type: 'application/json' }), ext: 'pxe' };
  }

  if (format === 'psd') {
    const { writePsd } = await import('ag-psd');
    const flattened = flattenDocumentToCanvas(doc);
    const buffer = writePsd({
      width: doc.width,
      height: doc.height,
      canvas: flattened,
      children: doc.layers
        .filter((l) => l.type !== 'group' && l.type !== 'adjustment')
        .map((l) => ({
          name: l.name,
          hidden: !l.visible,
          opacity: l.opacity / 100,
          blendMode: BLEND_TO_PSD[l.blendMode] || 'normal',
          clipping: l.clippingMask,
          left: 0,
          top: 0,
          canvas: l.canvas,
        })),
    });
    return { blob: new Blob([buffer], { type: 'application/octet-stream' }), ext: 'psd' };
  }

  let flat = flattenDocumentToCanvas(doc);
  if (scale !== 1) {
    const scaled = createCanvas(Math.round(doc.width * scale), Math.round(doc.height * scale));
    const sCtx = scaled.getContext('2d')!;
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(flat, 0, 0, scaled.width, scaled.height);
    flat = scaled;
  }

  if (format === 'bmp') return { blob: encodeBmp24(flat), ext: 'bmp' };
  if (format === 'svg') {
    const pngUrl = flat.toDataURL('image/png');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${flat.width}" height="${flat.height}" viewBox="0 0 ${flat.width} ${flat.height}"><image href="${pngUrl}" width="${flat.width}" height="${flat.height}"/></svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), ext: 'svg' };
  }

  let target = flat;
  if (format === 'jpeg') {
    target = createCanvas(flat.width, flat.height);
    const ctx = target.getContext('2d')!;
    ctx.fillStyle = jpegBg;
    ctx.fillRect(0, 0, flat.width, flat.height);
    ctx.drawImage(flat, 0, 0);
  }
  const mime = format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise<Blob>((resolve, reject) => {
    target.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode'))), mime, format === 'png' ? undefined : quality);
  });
  return { blob, ext: format === 'jpeg' ? 'jpg' : format };
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
