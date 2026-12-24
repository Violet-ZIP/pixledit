import { DocumentState } from '../types/editor';
import {
  cloneCanvas,
  createAdjustmentLayer,
  createLayer,
  flattenDocumentToCanvas,
  genId,
  renderTextToLayer,
  renderVectorShapeLayer,
  snapshotDocument,
} from './compositor';

/**
 * Rich multi-layer practice project (with Raster, Vector Shape, Editable Warped Text,
 * Drop Shadow Layer Style, and a Non-Destructive Adjustment Layer!) for trying out
 * PixlEdit immediately and following the Interactive Tutorial.
 */
export function createSampleDocument(): DocumentState {
  const width = 1280;
  const height = 800;

  // 1. Sunset Sky (Background)
  const sky = createLayer(width, height, 'Background');
  const sCtx = sky.canvas.getContext('2d')!;
  const grad = sCtx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.35, '#3b1d5e');
  grad.addColorStop(0.68, '#d9534f');
  grad.addColorStop(0.92, '#f59e0b');
  grad.addColorStop(1, '#fde68a');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, width, height);

  sCtx.fillStyle = 'rgba(255,255,255,0.78)';
  let seed = 4219;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967295; };
  for (let i = 0; i < 95; i++) {
    sCtx.beginPath();
    sCtx.arc(rand() * width, rand() * height * 0.45, rand() * 1.8 + 0.5, 0, Math.PI * 2);
    sCtx.fill();
  }

  // 2. Glowing Sun (Vector Shape Layer!)
  const sun = createLayer(width, height, 'Glowing Sun');
  renderVectorShapeLayer(sun, {
    kind: 'ellipse',
    x: 540,
    y: 345,
    w: 200,
    h: 200,
    style: 'fill',
    fillColor: '#fef3c7',
    strokeColor: '#fde047',
    strokeWidth: 0,
    strokeDash: 'solid',
    cornerRadius: 0,
    sides: 5,
  });
  sun.styles.outerGlow = { enabled: true, color: '#fb923c', opacity: 85, size: 28 };

  // 3. Mountains & Lake Reflection
  const mountains = createLayer(width, height, 'Mountains & Lake');
  const mCtx = mountains.canvas.getContext('2d')!;
  mCtx.fillStyle = '#31204b';
  mCtx.beginPath();
  mCtx.moveTo(0, 560); mCtx.lineTo(190, 395); mCtx.lineTo(380, 485);
  mCtx.lineTo(580, 340); mCtx.lineTo(790, 470); mCtx.lineTo(1020, 355);
  mCtx.lineTo(1280, 495); mCtx.lineTo(1280, 800); mCtx.lineTo(0, 800);
  mCtx.closePath(); mCtx.fill();

  mCtx.fillStyle = '#1b1432';
  mCtx.beginPath();
  mCtx.moveTo(0, 600); mCtx.lineTo(270, 470); mCtx.lineTo(470, 555);
  mCtx.lineTo(720, 455); mCtx.lineTo(950, 565); mCtx.lineTo(1160, 465);
  mCtx.lineTo(1280, 540); mCtx.lineTo(1280, 800); mCtx.lineTo(0, 800);
  mCtx.closePath(); mCtx.fill();

  const lake = mCtx.createLinearGradient(0, 610, 0, 800);
  lake.addColorStop(0, '#1e1b4b'); lake.addColorStop(0.5, '#312e81'); lake.addColorStop(1, '#0f172a');
  mCtx.fillStyle = lake;
  mCtx.fillRect(0, 615, width, 185);
  mCtx.fillStyle = 'rgba(253, 224, 71, 0.55)';
  for (let i = 0; i < 16; i++) {
    const rw = Math.max(18, 175 - i * 9);
    mCtx.fillRect(640 - rw / 2 + Math.sin(i * 1.4) * 14, 626 + i * 10, rw, 3.5);
  }

  // 4. Editable Title Typography with Drop Shadow Style
  const titleLayer = createLayer(width, height, 'PixlEdit Title');
  renderTextToLayer(titleLayer, {
    text: 'PixlEdit Studio',
    x: 640,
    y: 112,
    font: 'Inter, system-ui, sans-serif',
    size: 80,
    bold: true,
    italic: false,
    color: '#ffffff',
    align: 'center',
    outlineWidth: 2,
    outlineColor: '#1e1b4b',
    shadow: false,
    warp: 'none',
    warpBend: 0,
  });
  titleLayer.styles.dropShadow = {
    enabled: true,
    color: '#000000',
    opacity: 60,
    angle: 115,
    distance: 8,
    blur: 14,
    useGlobalLight: true,
  };

  // 5. Non-Destructive Vibrance Adjustment Layer!
  const vibAdj = createAdjustmentLayer(width, height, 'vibrance', 'Vibrance 1', {
    vibrance: 22,
    saturation: 5,
  });

  const layers = [sky, sun, mountains, titleLayer, vibAdj];
  const vis: Record<string, boolean> = {};
  const ops: Record<string, number> = {};
  layers.forEach((l) => { vis[l.id] = true; ops[l.id] = l.opacity; });

  const doc: DocumentState = {
    id: genId('doc'),
    name: 'Practice_Landscape.psd',
    width,
    height,
    colorMode: 'rgb',
    bitDepth: 8,
    gamutWarning: false,
    channelVis: { r: true, g: true, b: true },
    layers,
    activeLayerId: mountains.id,
    editingMask: false,
    quickMaskMode: false,
    selection: null,
    paths: [],
    activePathId: null,
    artboards: [],
    slices: [],
    timelineFrames: [{ id: genId('frame'), delayMs: 300, layerVisibility: vis, layerOpacity: ops }],
    activeFrameIndex: 0,
    history: [],
    historyIndex: -1,
    zoom: 1,
    panX: 0,
    panY: 0,
    dirty: false,
    revision: 1,
  };
  doc.initialSnapshotCanvas = cloneCanvas(flattenDocumentToCanvas(doc));
  doc.history = [snapshotDocument(doc, 'Open Practice Project')];
  doc.historyIndex = 0;
  return doc;
}
