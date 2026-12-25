import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  applyAlgorithmicContentAwareFill,
  applyBackgroundEraserSegment,
  applyColorReplacementSegment,
  applyFloodFill,
  applyHealingBrushSegment,
  applyMagicEraser,
  applyRedEyeRemoval,
  applySmudgeBlurSharpenSegment,
  applySpotHealingSegment,
  applyTonalBrushSegment,
  drawGradientOnCanvas,
  drawLineOnCanvas,
  drawPixelPencilSegment,
  stampCloneSegment,
  stampDynamicBrushSegment,
  stampStrokeSegment,
} from '../engine/brush';
import { clamp, rgbToHex } from '../engine/color';
import {
  bumpCanvasVersion,
  cloneCanvas,
  compositeDocument,
  createCanvas,
  createLayer,
  flattenDocumentToCanvas,
  genId,
  getLayerContentBounds,
  renderTextToLayer,
} from '../engine/compositor';
import { ensureFontLoaded } from '../engine/fonts';
import { GoogleIcon } from './GoogleIcon';
import {
  SelectionMode,
  applyMaskedChange,
  buildSelectionMask,
  combineSelections,
  createEllipseSelectionData,
  createLassoSelectionData,
  createMagicWandSelectionData,
  createRectSelectionData,
  featherSelection,
  snapPointToStrongestEdge,
} from '../engine/selection';
import {
  DocumentState,
  PathAnchor,
  Rect,
  SelectionMask,
  TextLayerData,
  ToolId,
  ToolSettings,
  TransformState,
  VectorPath,
  VectorShapeData,
} from '../types/editor';

export interface ActiveTextEdit {
  layerId: string | null;
  asMask: boolean;
  data: TextLayerData;
}

interface CanvasWorkspaceProps {
  doc: DocumentState;
  activeTool: ToolId;
  toolSettings: ToolSettings;
  primaryColor: string;
  secondaryColor: string;
  showGrid: boolean;
  showRulers: boolean;
  spacePanning: boolean;
  animatedAnts: boolean;
  previewLayerId?: string;
  previewCanvas?: HTMLCanvasElement | null;
  filterSplitEnabled?: boolean;
  activeTransform: TransformState | null;
  editTextLayerIdRequest?: { layerId: string; nonce: number } | null;
  onUpdateTransform: (tr: TransformState | null) => void;
  onCommitTransform: () => void;
  onCancelTransform: () => void;
  onUpdateZoomPan: (zoom: number, panX: number, panY: number) => void;
  onCommitChange: (label: string, onlyChangedLayerId?: string) => void;
  onSelectLayerById: (id: string) => void;
  onSetSelection: (sel: SelectionMask | null, pushHistoryLabel?: string) => void;
  onPickColor: (hex: string, slot: 'primary' | 'secondary') => void;
  onApplyCrop: (rect: Rect) => void;
  onAddSlice: (rect: Rect) => void;
  onCommitTextLayer: (layerId: string | null, data: TextLayerData, asMask: boolean) => void;
  onSyncTextSettings?: (data: TextLayerData) => void;
  onCreateVectorShape: (data: VectorShapeData) => void;
  onUpdatePaths: (paths: VectorPath[], activeId: string | null) => void;
  onCanvasContextMenu: (clientX: number, clientY: number) => void;
  onCursorMove: (pos: { x: number; y: number } | null) => void;
  onNotify: (msg: string) => void;
  viewportSizeRef: React.MutableRefObject<{ w: number; h: number }>;
}

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate' | 'move';

function parseAspectRatio(aspect: ToolSettings['cropAspect']): number | null {
  switch (aspect) {
    case '1:1': return 1;
    case '16:9': return 16 / 9;
    case '4:3': return 4 / 3;
    case '3:2': return 3 / 2;
    case '9:16': return 9 / 16;
    case '4:5': return 4 / 5;
    default: return null;
  }
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  doc,
  activeTool,
  toolSettings,
  primaryColor,
  secondaryColor,
  showGrid,
  showRulers,
  spacePanning,
  animatedAnts,
  previewLayerId,
  previewCanvas,
  filterSplitEnabled = false,
  activeTransform,
  editTextLayerIdRequest,
  onUpdateTransform,
  onCommitTransform,
  onCancelTransform,
  onUpdateZoomPan,
  onCommitChange,
  onSelectLayerById,
  onSetSelection,
  onPickColor,
  onApplyCrop,
  onAddSlice,
  onCommitTextLayer,
  onSyncTextSettings,
  onCreateVectorShape,
  onUpdatePaths,
  onCanvasContextMenu,
  onCursorMove,
  onNotify,
  viewportSizeRef,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const topRulerRef = useRef<HTMLCanvasElement | null>(null);
  const leftRulerRef = useRef<HTMLCanvasElement | null>(null);

  const [viewportSize, setViewportSize] = useState({ w: 800, h: 600 });
  const [eyedropperInfo, setEyedropperInfo] = useState<{ x: number; y: number; hex: string } | null>(null);
  const [cropRect, setCropRect] = useState<Rect | null>(null);
  const [textEdit, setTextEdit] = useState<ActiveTextEdit | null>(null);
  const [textPreviewBounds, setTextPreviewBounds] = useState<Rect | null>(null);
  const [splitX, setSplitX] = useState<number>(Math.round(doc.width / 2));
  const textPreviewLayerRef = useRef<ReturnType<typeof createLayer> | null>(null);
  const textEditRef = useRef<ActiveTextEdit | null>(null);
  textEditRef.current = textEdit;

  // Mutable high-FPS / zero-re-render refs
  const cursorDocRef = useRef<{ x: number; y: number } | null>(null);
  const isPointerDownRef = useRef(false);
  const dragModeRef = useRef<string | null>(null);
  const startScreenRef = useRef({ x: 0, y: 0 });
  const startPanRef = useRef({ x: 0, y: 0 });
  const startDocRef = useRef({ x: 0, y: 0 });
  const lastDocRef = useRef({ x: 0, y: 0 });
  const smoothPosRef = useRef({ x: 0, y: 0 });
  const lastStrokeEndRef = useRef<{ x: number; y: number } | null>(null);

  // Reusable GPU offscreen canvases (zero per-mousemove heap allocations!)
  const strokeBufferRef = useRef<HTMLCanvasElement | null>(null);
  const origSnapshotCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchCompositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const origTargetDataRef = useRef<ImageData | null>(null);

  const cloneAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const cloneOffsetRef = useRef<{ x: number; y: number } | null>(null);
  const cloneSourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgEraserSampleRef = useRef<{ r: number; g: number; b: number } | null>(null);
  const lassoPointsRef = useRef<{ x: number; y: number }[]>([]);
  const polyPointsRef = useRef<{ x: number; y: number }[]>([]);
  const patchLoopRef = useRef<{ x: number; y: number }[] | null>(null);
  const dragRectRef = useRef<Rect | null>(null);
  const dragLineRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const moveLayerBackupRef = useRef<HTMLCanvasElement | null>(null);
  const moveLayerOrigTextRef = useRef<TextLayerData | null>(null);
  const moveLayerOrigVecRef = useRef<VectorShapeData | null>(null);
  const cropHandleRef = useRef<HandleId | null>(null);
  const cropInitialRectRef = useRef<Rect | null>(null);
  const transformHandleRef = useRef<HandleId | null>(null);
  const transformInitialRef = useRef<TransformState | null>(null);
  const draggingSplitRef = useRef(false);
  const dragPathAnchorRef = useRef<{ pathId: string; ptIdx: number } | null>(null);
  const textDragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const antsOffsetRef = useRef(0);
  const overlayRafPendingRef = useRef(false);
  const compositeRafPendingRef = useRef(false);
  const cursorThrottleRef = useRef(0);
  const docRef = useRef(doc);
  docRef.current = doc;
  // Multi-touch pinch-to-zoom & 2-finger pan state for phones/tablets
  const touchPtsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; cx: number; cy: number; zoom: number; panX: number; panY: number } | null>(null);

  const rulerOffset = showRulers ? 20 : 0;

  useEffect(() => {
    setSplitX(Math.round(doc.width / 2));
    lastStrokeEndRef.current = null;
    cloneAnchorRef.current = null;
    polyPointsRef.current = [];
    patchLoopRef.current = null;
    setTextEdit(null);
  }, [doc.id, doc.width]);

  // Allow external trigger (double-click layer or Right-Click -> Edit Text) to open inline Text Editor immediately!
  useEffect(() => {
    if (!editTextLayerIdRequest) return;
    const layer = doc.layers.find((l) => l.id === editTextLayerIdRequest.layerId);
    if (layer && layer.type === 'text' && layer.textData) {
      setTextEdit({ layerId: layer.id, asMask: false, data: { ...layer.textData } });
      onSyncTextSettings?.(layer.textData);
    }
  }, [editTextLayerIdRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth, h = el.clientHeight;
      setViewportSize({ w, h });
      viewportSizeRef.current = { w, h };
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewportSizeRef]);

  useEffect(() => {
    if (activeTool === 'crop') {
      const ratio = parseAspectRatio(toolSettings.cropAspect);
      if (ratio) {
        let cw = doc.width, ch = Math.round(cw / ratio);
        if (ch > doc.height) { ch = doc.height; cw = Math.round(ch * ratio); }
        setCropRect({ x: Math.round((doc.width - cw) / 2), y: Math.round((doc.height - ch) / 2), w: cw, h: ch });
      } else {
        setCropRect({ x: 0, y: 0, w: doc.width, h: doc.height });
      }
    } else {
      setCropRect(null);
    }
    if (activeTool !== 'poly-lasso') polyPointsRef.current = [];
    if (activeTool !== 'patch') patchLoopRef.current = null;
  }, [activeTool, doc.id, doc.width, doc.height, toolSettings.cropAspect]);

  // Live sync typography settings into active inline text editor
  useEffect(() => {
    setTextEdit((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        data: {
          ...prev.data,
          font: toolSettings.textFont,
          size: toolSettings.textSize,
          bold: toolSettings.textBold,
          italic: toolSettings.textItalic,
          underline: toolSettings.textUnderline,
          allCaps: toolSettings.textAllCaps,
          align: toolSettings.textAlign,
          leading: toolSettings.textLeading,
          tracking: toolSettings.textTracking,
          scaleX: toolSettings.textScaleX,
          scaleY: toolSettings.textScaleY,
          baselineShift: toolSettings.textBaselineShift,
          color: primaryColor,
          outlineWidth: toolSettings.textOutlineWidth,
          outlineColor: toolSettings.textOutlineColor,
          blur: toolSettings.textBlur,
          glossy: toolSettings.textGlossy,
          shadow: toolSettings.textShadow,
          shadowColor: toolSettings.textShadowColor,
          shadowOpacity: toolSettings.textShadowOpacity,
          shadowBlur: toolSettings.textShadowBlur,
          shadowOffsetX: toolSettings.textShadowOffsetX,
          shadowOffsetY: toolSettings.textShadowOffsetY,
          warp: toolSettings.textWarp,
          warpBend: toolSettings.textWarpBend,
        },
      };
    });
  }, [
    primaryColor,
    toolSettings.textFont,
    toolSettings.textSize,
    toolSettings.textBold,
    toolSettings.textItalic,
    toolSettings.textUnderline,
    toolSettings.textAllCaps,
    toolSettings.textAlign,
    toolSettings.textLeading,
    toolSettings.textTracking,
    toolSettings.textScaleX,
    toolSettings.textScaleY,
    toolSettings.textBaselineShift,
    toolSettings.textOutlineWidth,
    toolSettings.textOutlineColor,
    toolSettings.textBlur,
    toolSettings.textGlossy,
    toolSettings.textShadow,
    toolSettings.textShadowColor,
    toolSettings.textShadowOpacity,
    toolSettings.textShadowBlur,
    toolSettings.textShadowOffsetX,
    toolSettings.textShadowOffsetY,
    toolSettings.textWarp,
    toolSettings.textWarpBend,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (cropRect && activeTool === 'crop') {
        if (e.key === 'Enter') { e.preventDefault(); onApplyCrop(cropRect); setCropRect(null); }
        else if (e.key === 'Escape') { e.preventDefault(); setCropRect({ x: 0, y: 0, w: doc.width, h: doc.height }); }
      }
      if (activeTool === 'poly-lasso' && polyPointsRef.current.length >= 3) {
        if (e.key === 'Enter') {
          e.preventDefault();
          const data = createLassoSelectionData(doc.width, doc.height, polyPointsRef.current);
          polyPointsRef.current = [];
          let sel = combineSelections(doc.selection, data, doc.width, doc.height, toolSettings.selectionMode);
          if (sel && toolSettings.selectionFeather > 0) sel = featherSelection(sel, toolSettings.selectionFeather);
          onSetSelection(sel, 'Polygonal Lasso');
        } else if (e.key === 'Escape') {
          polyPointsRef.current = [];
        }
      }
      if ((activeTool === 'pen' || activeTool === 'curvature-pen') && e.key === 'Enter' && doc.activePathId) {
        const next = doc.paths.map((p) => (p.id === doc.activePathId ? { ...p, closed: true } : p));
        onUpdatePaths(next, doc.activePathId);
        onNotify('Closed Work Path — use Paths tab to Fill, Stroke, or Make Selection.');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cropRect, activeTool, doc, toolSettings, onApplyCrop, onSetSelection, onUpdatePaths, onNotify]);

  const getCanvasOrigin = useCallback(() => {
    const vw = viewportSize.w - rulerOffset;
    const vh = viewportSize.h - rulerOffset;
    const ox = rulerOffset + vw / 2 + doc.panX - (doc.width * doc.zoom) / 2;
    const oy = rulerOffset + vh / 2 + doc.panY - (doc.height * doc.zoom) / 2;
    return { ox, oy };
  }, [viewportSize.w, viewportSize.h, rulerOffset, doc.panX, doc.panY, doc.width, doc.height, doc.zoom]);

  const screenToDoc = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current!.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { ox, oy } = getCanvasOrigin();
      return { x: (sx - ox) / doc.zoom, y: (sy - oy) / doc.zoom, sx, sy };
    },
    [getCanvasOrigin, doc.zoom]
  );

  const redrawComposite = useCallback(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    compositeDocument(docRef.current, canvas, {
      previewLayerId,
      previewCanvas: previewCanvas || undefined,
      hiddenLayerId: textEditRef.current?.layerId ?? null,
      splitX: previewCanvas && filterSplitEnabled ? splitX : null,
      activeTransform,
    });
    // Overlay exact pixel-identical live WYSIWYG text preview directly on canvas!
    const liveEdit = textEditRef.current;
    const prevLayer = textPreviewLayerRef.current;
    if (liveEdit && liveEdit.data.text.length > 0 && prevLayer) {
      const ctx = canvas.getContext('2d')!;
      ctx.save();
      if (liveEdit.asMask) ctx.globalAlpha = 0.65;
      ctx.drawImage(prevLayer.canvas, 0, 0);
      ctx.restore();
    }
  }, [previewLayerId, previewCanvas, filterSplitEnabled, splitX, activeTransform]);

  // Coalesce rapid mouse/pen composites to at most 1 per animation frame!
  const scheduleComposite = useCallback(() => {
    if (compositeRafPendingRef.current) return;
    compositeRafPendingRef.current = true;
    requestAnimationFrame(() => {
      compositeRafPendingRef.current = false;
      redrawComposite();
    });
  }, [redrawComposite]);

  // Render live WYSIWYG text preview pixel-for-pixel whenever text or any text effect changes
  useEffect(() => {
    if (!textEdit) {
      setTextPreviewBounds(null);
      scheduleComposite();
      return;
    }

    let cancelled = false;
    const renderPreview = () => {
      if (cancelled) return;
      if (
        !textPreviewLayerRef.current ||
        textPreviewLayerRef.current.canvas.width !== doc.width ||
        textPreviewLayerRef.current.canvas.height !== doc.height
      ) {
        textPreviewLayerRef.current = createLayer(doc.width, doc.height, '__text_preview__');
      }
      const previewLayer = textPreviewLayerRef.current;
      const previewData: TextLayerData = textEdit.asMask
        ? { ...textEdit.data, color: '#f87171', glossy: 0, outlineWidth: 0, blur: 0, shadow: false }
        : textEdit.data;
      renderTextToLayer(previewLayer, previewData);
      setTextPreviewBounds(textEdit.data.text.trim() ? getLayerContentBounds(previewLayer.canvas) : null);
      scheduleComposite();
    };

    renderPreview();
    ensureFontLoaded(textEdit.data.font).then(renderPreview);
    return () => {
      cancelled = true;
    };
  }, [textEdit, doc.width, doc.height, scheduleComposite]);

  // ONLY re-composite when visual pixel/layer state changes — NEVER on zoom, pan, or mouse move!
  useEffect(() => {
    redrawComposite();
  }, [
    redrawComposite,
    doc.id,
    doc.revision,
    doc.width,
    doc.height,
    doc.layers,
    doc.colorMode,
    doc.gamutWarning,
    doc.channelVis,
  ]);

  // Event-Driven Overlay Renderer (0.0% idle CPU on old PCs!!)
  const drawOverlayNow = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    if (canvas.width !== viewportSize.w || canvas.height !== viewportSize.h) {
      canvas.width = viewportSize.w;
      canvas.height = viewportSize.h;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const { ox, oy } = getCanvasOrigin();
    const z = doc.zoom;
    const toSX = (dx: number) => ox + dx * z;
    const toSY = (dy: number) => oy + dy * z;
    const cursorDoc = cursorDocRef.current;

    // 1. Artboards
    for (const ab of doc.artboards) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.2;
      ctx.strokeRect(toSX(ab.x), toSY(ab.y), ab.w * z, ab.h * z);
      ctx.fillStyle = '#38bdf8'; ctx.font = '600 10.5px sans-serif';
      ctx.fillText(ab.name, toSX(ab.x), toSY(ab.y) - 5);
      ctx.restore();
    }

    // 2. Slices
    doc.slices.forEach((sl, idx) => {
      ctx.save();
      ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 3]);
      ctx.strokeRect(toSX(sl.x), toSY(sl.y), sl.w * z, sl.h * z);
      ctx.fillStyle = '#2563eb'; ctx.fillRect(toSX(sl.x), toSY(sl.y), 22, 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText(String(idx + 1).padStart(2, '0'), toSX(sl.x) + 4, toSY(sl.y) + 10);
      ctx.restore();
    });

    // 3. Pixel Grid (only drawn when toggled on or deeply zoomed, avoiding extra path work on normal zooms)
    if (showGrid && z >= 4) {
      ctx.save();
      ctx.strokeStyle = 'rgba(140,140,140,0.28)'; ctx.lineWidth = 1;
      const startX = Math.max(0, Math.floor(-ox / z)), endX = Math.min(doc.width, Math.ceil((viewportSize.w - ox) / z));
      const startY = Math.max(0, Math.floor(-oy / z)), endY = Math.min(doc.height, Math.ceil((viewportSize.h - oy) / z));
      ctx.beginPath();
      for (let x = startX; x <= endX; x++) { const sx = Math.round(toSX(x)) + 0.5; ctx.moveTo(sx, toSY(startY)); ctx.lineTo(sx, toSY(endY)); }
      for (let y = startY; y <= endY; y++) { const sy = Math.round(toSY(y)) + 0.5; ctx.moveTo(toSX(startX), sy); ctx.lineTo(toSX(endX), sy); }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Symmetry Guides
    if ((activeTool === 'brush' || activeTool === 'pencil') && toolSettings.symmetryMode !== 'off') {
      const sm = toolSettings.symmetryMode;
      const cx = toSX(doc.width / 2), cy = toSY(doc.height / 2);
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.2; ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (sm === 'vertical' || sm === 'dual') { ctx.moveTo(cx, toSY(0)); ctx.lineTo(cx, toSY(doc.height)); }
      if (sm === 'horizontal' || sm === 'dual') { ctx.moveTo(toSX(0), cy); ctx.lineTo(toSX(doc.width), cy); }
      if (sm === 'diagonal') { ctx.moveTo(toSX(0), toSY(0)); ctx.lineTo(toSX(doc.width), toSY(doc.height)); }
      if (sm === 'radial' || sm === 'mandala' || sm === 'spiral' || sm === 'circle') {
        const n = sm === 'circle' ? 4 : toolSettings.symmetryCount;
        const rad = Math.hypot(doc.width, doc.height) * z * 0.5;
        for (let i = 0; i < n; i++) { const a = (i * Math.PI * 2) / n; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
      }
      if (sm === 'parallel') {
        ctx.moveTo(toSX(doc.width * 0.25), toSY(0)); ctx.lineTo(toSX(doc.width * 0.25), toSY(doc.height));
        ctx.moveTo(toSX(doc.width * 0.75), toSY(0)); ctx.lineTo(toSX(doc.width * 0.75), toSY(doc.height));
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. Quick Mask Rubylith
    if (doc.quickMaskMode && doc.selection) {
      ctx.save();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
      ctx.beginPath();
      ctx.rect(toSX(0), toSY(0), doc.width * z, doc.height * z);
      if (doc.selection.bounds) {
        const b = doc.selection.bounds;
        ctx.rect(toSX(b.x), toSY(b.y), b.w * z, b.h * z);
      }
      ctx.fill('evenodd');
      ctx.restore();
    }

    // 6. Selection Marching Ants
    if (doc.selection && doc.selection.edges.length > 0) {
      const edges = doc.selection.edges;
      ctx.save();
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        ctx.moveTo(toSX(e.x1), toSY(e.y1));
        ctx.lineTo(toSX(e.x2), toSY(e.y2));
      }
      ctx.strokeStyle = '#ffffff'; ctx.setLineDash([]); ctx.stroke();
      ctx.strokeStyle = '#000000'; ctx.setLineDash([5, 5]); ctx.lineDashOffset = -antsOffsetRef.current; ctx.stroke();
      ctx.restore();
    }

    // 7. Vector Paths
    if (doc.activePathId && (activeTool === 'pen' || activeTool === 'curvature-pen' || activeTool === 'freeform-pen' || activeTool === 'path-select')) {
      const path = doc.paths.find((p) => p.id === doc.activePathId);
      if (path && path.points.length > 0) {
        const pts = path.points;
        ctx.save();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(toSX(pts[0].x), toSY(pts[0].y));
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1], p1 = pts[i];
          ctx.bezierCurveTo(toSX(p0.outX), toSY(p0.outY), toSX(p1.inX), toSY(p1.inY), toSX(p1.x), toSY(p1.y));
        }
        if (path.closed && pts.length > 2) {
          const last = pts[pts.length - 1], first = pts[0];
          ctx.bezierCurveTo(toSX(last.outX), toSY(last.outY), toSX(first.inX), toSY(first.inY), toSX(first.x), toSY(first.y));
        }
        ctx.stroke();
        for (const pt of pts) {
          ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(toSX(pt.inX), toSY(pt.inY)); ctx.lineTo(toSX(pt.x), toSY(pt.y)); ctx.lineTo(toSX(pt.outX), toSY(pt.outY)); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0284c7';
          ctx.fillRect(toSX(pt.x) - 3.5, toSY(pt.y) - 3.5, 7, 7);
          ctx.strokeRect(toSX(pt.x) - 3.5, toSY(pt.y) - 3.5, 7, 7);
        }
        ctx.restore();
      }
    }

    // 8. Polygonal Lasso
    if (activeTool === 'poly-lasso' && polyPointsRef.current.length > 0) {
      const pts = polyPointsRef.current;
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(toSX(pts[0].x), toSY(pts[0].y));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(toSX(pts[i].x), toSY(pts[i].y));
      if (cursorDoc) ctx.lineTo(toSX(cursorDoc.x), toSY(cursorDoc.y));
      ctx.stroke();
      ctx.fillStyle = '#fff';
      for (const p of pts) ctx.fillRect(toSX(p.x) - 3, toSY(p.y) - 3, 6, 6);
      ctx.restore();
    }

    // 9. Active Drag Rect / Lasso / Gradient
    if (isPointerDownRef.current && dragRectRef.current) {
      const r = dragRectRef.current;
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
      if (activeTool === 'ellipse-select') {
        ctx.beginPath();
        ctx.ellipse(toSX(r.x + r.w / 2), toSY(r.y + r.h / 2), Math.abs(r.w * z) / 2, Math.abs(r.h * z) / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(toSX(r.x), toSY(r.y), r.w * z, r.h * z);
      }
      ctx.restore();
    }

    const activeLassoPts =
      isPointerDownRef.current && (activeTool === 'lasso' || activeTool === 'magnetic-lasso' || activeTool === 'patch')
        ? lassoPointsRef.current
        : patchLoopRef.current;
    if (activeLassoPts && activeLassoPts.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(toSX(activeLassoPts[0].x), toSY(activeLassoPts[0].y));
      for (let i = 1; i < activeLassoPts.length; i++) ctx.lineTo(toSX(activeLassoPts[i].x), toSY(activeLassoPts[i].y));
      if (patchLoopRef.current) ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    if (isPointerDownRef.current && activeTool === 'gradient' && dragLineRef.current) {
      const dl = dragLineRef.current;
      ctx.save();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(toSX(dl.x0), toSY(dl.y0)); ctx.lineTo(toSX(dl.x1), toSY(dl.y1)); ctx.stroke();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    }

    // 10. Crop Frame
    if (activeTool === 'crop' && cropRect) {
      const cx = toSX(cropRect.x), cy = toSY(cropRect.y), cw = cropRect.w * z, ch = cropRect.h * z;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.beginPath();
      ctx.rect(toSX(0), toSY(0), doc.width * z, doc.height * z);
      ctx.rect(cx, cy, cw, ch);
      ctx.fill('evenodd');

      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath();
      if (toolSettings.cropOverlay === 'thirds') {
        ctx.moveTo(cx + cw / 3, cy); ctx.lineTo(cx + cw / 3, cy + ch);
        ctx.moveTo(cx + (cw * 2) / 3, cy); ctx.lineTo(cx + (cw * 2) / 3, cy + ch);
        ctx.moveTo(cx, cy + ch / 3); ctx.lineTo(cx + cw, cy + ch / 3);
        ctx.moveTo(cx, cy + (ch * 2) / 3); ctx.lineTo(cx + cw, cy + (ch * 2) / 3);
      } else if (toolSettings.cropOverlay === 'golden') {
        ctx.moveTo(cx + cw * 0.382, cy); ctx.lineTo(cx + cw * 0.382, cy + ch);
        ctx.moveTo(cx + cw * 0.618, cy); ctx.lineTo(cx + cw * 0.618, cy + ch);
        ctx.moveTo(cx, cy + ch * 0.382); ctx.lineTo(cx + cw, cy + ch * 0.382);
        ctx.moveTo(cx, cy + ch * 0.618); ctx.lineTo(cx + cw, cy + ch * 0.618);
      } else if (toolSettings.cropOverlay === 'diagonal') {
        ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy + ch);
        ctx.moveTo(cx + cw, cy); ctx.lineTo(cx, cy + ch);
      } else if (toolSettings.cropOverlay === 'grid') {
        for (let i = 1; i < 6; i++) {
          ctx.moveTo(cx + (cw * i) / 6, cy); ctx.lineTo(cx + (cw * i) / 6, cy + ch);
          ctx.moveTo(cx, cy + (ch * i) / 6); ctx.lineTo(cx + cw, cy + (ch * i) / 6);
        }
      }
      ctx.stroke();

      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.strokeRect(cx, cy, cw, ch);
      const handles = [
        [cx, cy], [cx + cw / 2, cy], [cx + cw, cy], [cx + cw, cy + ch / 2],
        [cx + cw, cy + ch], [cx + cw / 2, cy + ch], [cx, cy + ch], [cx, cy + ch / 2],
      ];
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2;
      for (const [hx, hy] of handles) { ctx.fillRect(hx - 4, hy - 4, 8, 8); ctx.strokeRect(hx - 4, hy - 4, 8, 8); }
      ctx.restore();
    }

    // 11. Free Transform Box
    if (activeTransform) {
      const tr = activeTransform;
      const cx = toSX(tr.x + tr.w / 2), cy = toSY(tr.y + tr.h / 2);
      const sw = tr.w * z, sh = tr.h * z;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(tr.rotation);
      ctx.strokeStyle = '#2680eb'; ctx.lineWidth = 1.5; ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
      ctx.beginPath(); ctx.moveTo(0, -sh / 2); ctx.lineTo(0, -sh / 2 - 24); ctx.stroke();
      ctx.fillStyle = '#2680eb'; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, -sh / 2 - 24, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const pts = [
        [-sw / 2, -sh / 2], [0, -sh / 2], [sw / 2, -sh / 2], [sw / 2, 0],
        [sw / 2, sh / 2], [0, sh / 2], [-sw / 2, sh / 2], [-sw / 2, 0],
      ];
      for (const [hx, hy] of pts) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2680eb'; ctx.fillRect(hx - 4, hy - 4, 8, 8); ctx.strokeRect(hx - 4, hy - 4, 8, 8); }
      ctx.restore();
    }

    // 12. Before / After Split Curtain
    if (previewCanvas && filterSplitEnabled) {
      const sx = toSX(splitX), topY = toSY(0), botY = toSY(doc.height);
      ctx.save();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, topY); ctx.lineTo(sx, botY); ctx.stroke();
      const midY = (topY + botY) / 2;
      ctx.fillStyle = '#2680eb'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, midY, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⇄', sx, midY);
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(sx - 66, topY + 8, 58, 18); ctx.fillRect(sx + 8, topY + 8, 56, 18);
      ctx.fillStyle = '#fff'; ctx.fillText('BEFORE', sx - 37, topY + 17); ctx.fillText('AFTER', sx + 36, topY + 17);
      ctx.restore();
    }

    // 13. Clone / Healing Crosshair
    if ((activeTool === 'clone' || activeTool === 'heal') && cloneAnchorRef.current) {
      const pt = isPointerDownRef.current && cloneOffsetRef.current && cursorDoc
        ? { x: cursorDoc.x + cloneOffsetRef.current.x, y: cursorDoc.y + cloneOffsetRef.current.y }
        : cloneAnchorRef.current;
      const sx = toSX(pt.x), sy = toSY(pt.y);
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.moveTo(sx - 13, sy); ctx.lineTo(sx + 13, sy);
      ctx.moveTo(sx, sy - 13); ctx.lineTo(sx, sy + 13);
      ctx.stroke();
      ctx.restore();
    }

    // 14. Brush Size Circle Ring
    const brushTools: ToolId[] = [
      'brush', 'pencil', 'color-replace', 'mixer-brush', 'history-brush',
      'eraser', 'bg-eraser', 'clone', 'spot-heal', 'heal', 'red-eye',
      'blur-brush', 'sharpen-brush', 'smudge', 'dodge', 'burn', 'sponge', 'quick-select', 'select-brush',
    ];
    if (cursorDoc && !spacePanning && !draggingSplitRef.current && brushTools.includes(activeTool)) {
      const size =
        activeTool === 'pencil' ? toolSettings.pencilSize
        : activeTool === 'eraser' || activeTool === 'bg-eraser' ? toolSettings.eraserSize
        : activeTool === 'clone' ? toolSettings.cloneSize
        : activeTool === 'spot-heal' || activeTool === 'heal' || activeTool === 'red-eye' ? toolSettings.healSize
        : activeTool === 'quick-select' || activeTool === 'select-brush' ? toolSettings.quickSelectSize
        : activeTool === 'blur-brush' || activeTool === 'sharpen-brush' || activeTool === 'smudge' || activeTool === 'dodge' || activeTool === 'burn' || activeTool === 'sponge'
        ? toolSettings.retouchSize
        : toolSettings.brushSize;
      const r = Math.max(2, (size * z) / 2);
      const cx = toSX(cursorDoc.x), cy = toSY(cursorDoc.y);
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
  }, [
    viewportSize, getCanvasOrigin, doc, showGrid, activeTool, cropRect,
    activeTransform, previewCanvas, filterSplitEnabled, splitX, spacePanning, toolSettings,
  ]);

  const scheduleOverlay = useCallback(() => {
    if (overlayRafPendingRef.current) return;
    overlayRafPendingRef.current = true;
    requestAnimationFrame(() => {
      overlayRafPendingRef.current = false;
      drawOverlayNow();
    });
  }, [drawOverlayNow]);

  // Redraw overlay whenever relevant state changes
  useEffect(() => {
    drawOverlayNow();
  }, [drawOverlayNow]);

  // Lightweight 10fps marching ants timer ONLY when a selection exists AND animatedAnts is enabled!
  useEffect(() => {
    if (!doc.selection || !animatedAnts) return;
    const id = window.setInterval(() => {
      antsOffsetRef.current = (antsOffsetRef.current + 1.2) % 10;
      drawOverlayNow();
    }, 95);
    return () => clearInterval(id);
  }, [doc.selection, animatedAnts, drawOverlayNow]);

  // Draw Rulers (only when showRulers enabled)
  useEffect(() => {
    if (!showRulers) return;
    const { ox, oy } = getCanvasOrigin();
    const bg = '#181c24', fg = '#9ea6b8';
    let step = 100;
    if (doc.zoom >= 4) step = 10;
    else if (doc.zoom >= 1.5) step = 50;
    else if (doc.zoom < 0.35) step = 250;

    if (topRulerRef.current) {
      const c = topRulerRef.current; c.width = viewportSize.w; c.height = 20;
      const ctx = c.getContext('2d')!; ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, 20);
      ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.font = '9px monospace';
      for (let x = Math.floor(-ox / doc.zoom / step) * step; x <= Math.ceil((c.width - ox) / doc.zoom / step) * step; x += step) {
        const sx = Math.round(ox + x * doc.zoom) + 0.5;
        if (sx < 20) continue;
        ctx.beginPath(); ctx.moveTo(sx, 11); ctx.lineTo(sx, 20); ctx.stroke();
        ctx.fillText(String(x), sx + 2, 9);
      }
    }
    if (leftRulerRef.current) {
      const c = leftRulerRef.current; c.width = 20; c.height = viewportSize.h;
      const ctx = c.getContext('2d')!; ctx.fillStyle = bg; ctx.fillRect(0, 0, 20, c.height);
      ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.font = '9px monospace';
      for (let y = Math.floor(-oy / doc.zoom / step) * step; y <= Math.ceil((c.height - oy) / doc.zoom / step) * step; y += step) {
        const sy = Math.round(oy + y * doc.zoom) + 0.5;
        if (sy < 20) continue;
        ctx.beginPath(); ctx.moveTo(11, sy); ctx.lineTo(20, sy); ctx.stroke();
        ctx.save(); ctx.translate(9, sy + 2); ctx.rotate(-Math.PI / 2); ctx.fillText(String(y), 0, 0); ctx.restore();
      }
    }
  }, [showRulers, viewportSize, getCanvasOrigin, doc.zoom]);

  const getActiveLayer = () => doc.layers.find((l) => l.id === doc.activeLayerId);

  const getPaintTargetCanvas = (): HTMLCanvasElement | null => {
    const layer = getActiveLayer();
    if (!layer) return null;
    if (layer.type === 'group' || layer.type === 'adjustment') {
      onNotify('Select a Pixel layer (or its Mask) to paint.');
      return null;
    }
    if (layer.locked || layer.locks.pixels) {
      onNotify('Active layer pixels are locked.');
      return null;
    }
    if (doc.editingMask && layer.mask) return layer.mask;
    return layer.canvas;
  };

  const ensureScratchCanvas = (ref: React.MutableRefObject<HTMLCanvasElement | null>, w: number, h: number) => {
    if (!ref.current) ref.current = createCanvas(w, h);
    if (ref.current.width !== w || ref.current.height !== h) {
      ref.current.width = w; ref.current.height = h;
    }
    return ref.current;
  };

  // ULTRA-FAST GPU-ACCELERATED STROKE COMPOSITING (100x faster on old PCs!)
  const compositeStrokeOntoTarget = (target: HTMLCanvasElement, isEraser: boolean, opacity: number) => {
    const strokeBuf = strokeBufferRef.current;
    const snapCanvas = origSnapshotCanvasRef.current;
    if (!strokeBuf || !snapCanvas) return;

    const layer = getActiveLayer();
    const lockTrans = Boolean(!doc.editingMask && layer?.locks.transparent);

    // Fast GPU path (no selection, no transparent lock): ZERO getImageData, ZERO pixel loops!
    if (!doc.selection && !lockTrans) {
      const ctx = target.getContext('2d')!;
      ctx.save();
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(snapCanvas, 0, 0);
      ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
      ctx.globalAlpha = clamp(opacity, 0, 100) / 100;
      ctx.drawImage(strokeBuf, 0, 0);
      ctx.restore();
      bumpCanvasVersion(target);
      scheduleComposite();
      return;
    }

    // Selection or Lock-Transparent path using reused scratch canvas
    const orig = origTargetDataRef.current;
    if (!orig) return;
    const scratch = ensureScratchCanvas(scratchCompositeCanvasRef, target.width, target.height);
    const sCtx = scratch.getContext('2d', { willReadFrequently: true })!;
    sCtx.globalCompositeOperation = 'copy';
    sCtx.drawImage(snapCanvas, 0, 0);
    sCtx.save();
    sCtx.globalAlpha = clamp(opacity, 0, 100) / 100;
    sCtx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    sCtx.drawImage(strokeBuf, 0, 0);
    sCtx.restore();

    const modData = sCtx.getImageData(0, 0, target.width, target.height);
    applyMaskedChange(target.getContext('2d')!, orig, modData, doc.selection, lockTrans);
    bumpCanvasVersion(target);
    scheduleComposite();
  };

  const hitTestRectHandles = (sx: number, sy: number, rect: Rect, ox: number, oy: number, z: number): HandleId | null => {
    const x0 = ox + rect.x * z, y0 = oy + rect.y * z, x1 = ox + (rect.x + rect.w) * z, y1 = oy + (rect.y + rect.h) * z;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const pts: [HandleId, number, number][] = [
      ['nw', x0, y0], ['n', mx, y0], ['ne', x1, y0], ['e', x1, my],
      ['se', x1, y1], ['s', mx, y1], ['sw', x0, y1], ['w', x0, my],
    ];
    for (const [id, hx, hy] of pts) if (Math.hypot(sx - hx, sy - hy) <= 11) return id;
    if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) return 'move';
    return null;
  };

  const hitTestTransformHandles = (sx: number, sy: number, tr: TransformState, ox: number, oy: number, z: number): HandleId | null => {
    const cx = ox + (tr.x + tr.w / 2) * z, cy = oy + (tr.y + tr.h / 2) * z;
    const dx = sx - cx, dy = sy - cy;
    const cos = Math.cos(-tr.rotation), sin = Math.sin(-tr.rotation);
    const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
    const hw = (tr.w * z) / 2, hh = (tr.h * z) / 2;
    if (Math.hypot(lx, ly - (-hh - 24)) <= 12) return 'rotate';
    const pts: [HandleId, number, number][] = [
      ['nw', -hw, -hh], ['n', 0, -hh], ['ne', hw, -hh], ['e', hw, 0],
      ['se', hw, hh], ['s', 0, hh], ['sw', -hw, hh], ['w', -hw, 0],
    ];
    for (const [id, hx, hy] of pts) if (Math.hypot(lx - hx, ly - hy) <= 11) return id;
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return 'move';
    return null;
  };

  const sampleColorAt = (docX: number, docY: number): string | null => {
    const ix = Math.floor(docX), iy = Math.floor(docY);
    if (ix < 0 || iy < 0 || ix >= doc.width || iy >= doc.height) return null;
    const src = toolSettings.eyedropperSampleAll ? displayCanvasRef.current : getActiveLayer()?.canvas;
    if (!src) return null;
    const px = src.getContext('2d', { willReadFrequently: true })!.getImageData(ix, iy, 1, 1).data;
    return rgbToHex(px[0], px[1], px[2]);
  };

  const paintSelectionBrushAt = (docX: number, docY: number, subtract: boolean, quickGrow: boolean) => {
    const data = doc.selection ? new Uint8Array(doc.selection.data) : new Uint8Array(doc.width * doc.height);
    if (quickGrow) {
      const layer = getActiveLayer();
      if (!layer) return;
      const img = layer.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, doc.width, doc.height);
      const wand = createMagicWandSelectionData(img, docX, docY, toolSettings.wandTolerance, true);
      for (let i = 0; i < data.length; i++) if (wand[i] > 0) data[i] = subtract ? 0 : 255;
    } else {
      const r = Math.max(2, toolSettings.quickSelectSize / 2);
      const x0 = clamp(Math.floor(docX - r), 0, doc.width - 1), y0 = clamp(Math.floor(docY - r), 0, doc.height - 1);
      const x1 = clamp(Math.ceil(docX + r), 0, doc.width - 1), y1 = clamp(Math.ceil(docY + r), 0, doc.height - 1);
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++)
          if (Math.hypot(x - docX, y - docY) <= r) data[y * doc.width + x] = subtract ? 0 : 255;
    }
    onSetSelection(buildSelectionMask(doc.width, doc.height, data));
  };

  const runRetouchSegment = (mode: string, wCtx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
    if (mode === 'spot-heal') applySpotHealingSegment(wCtx, x0, y0, x1, y1, toolSettings.healSize);
    else if (mode === 'heal' && cloneSourceCanvasRef.current && cloneOffsetRef.current)
      applyHealingBrushSegment(wCtx, cloneSourceCanvasRef.current, x0, y0, x1, y1, cloneOffsetRef.current.x, cloneOffsetRef.current.y, toolSettings.healSize);
    else if (mode === 'bg-eraser' && bgEraserSampleRef.current)
      applyBackgroundEraserSegment(wCtx, x0, y0, x1, y1, toolSettings.eraserSize, toolSettings.bgEraserTolerance, bgEraserSampleRef.current);
    else if (mode === 'color-replace')
      applyColorReplacementSegment(wCtx, x0, y0, x1, y1, toolSettings.brushSize, primaryColor, toolSettings.brushOpacity);
    else if (mode === 'mixer-brush')
      applySmudgeBlurSharpenSegment(wCtx, 'mixer', x0, y0, x1, y1, toolSettings.brushSize, toolSettings.brushOpacity);
    else if (mode === 'blur-brush')
      applySmudgeBlurSharpenSegment(wCtx, 'blur', x0, y0, x1, y1, toolSettings.retouchSize, toolSettings.retouchStrength);
    else if (mode === 'sharpen-brush')
      applySmudgeBlurSharpenSegment(wCtx, 'sharpen', x0, y0, x1, y1, toolSettings.retouchSize, toolSettings.retouchStrength);
    else if (mode === 'smudge')
      applySmudgeBlurSharpenSegment(wCtx, 'smudge', x0, y0, x1, y1, toolSettings.retouchSize, toolSettings.retouchStrength);
    else if (mode === 'dodge')
      applyTonalBrushSegment(wCtx, 'dodge', x0, y0, x1, y1, toolSettings.retouchSize, toolSettings.retouchStrength);
    else if (mode === 'burn')
      applyTonalBrushSegment(wCtx, 'burn', x0, y0, x1, y1, toolSettings.retouchSize, toolSettings.retouchStrength);
    else if (mode === 'sponge')
      applyTonalBrushSegment(wCtx, toolSettings.spongeMode, x0, y0, x1, y1, toolSettings.retouchSize, toolSettings.retouchStrength);
  };

  // Double-click any Text layer on canvas to edit it immediately!
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const pt = screenToDoc(e.clientX, e.clientY);
    const ix = Math.floor(pt.x), iy = Math.floor(pt.y);
    if (ix < 0 || iy < 0 || ix >= doc.width || iy >= doc.height) return;

    // Check active layer first, then scan topmost visible text layer under cursor
    const active = getActiveLayer();
    if (active && active.type === 'text' && active.textData) {
      setTextEdit({ layerId: active.id, asMask: false, data: { ...active.textData } });
      onSyncTextSettings?.(active.textData);
      return;
    }
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const l = doc.layers[i];
      if (!l.visible || l.type !== 'text' || !l.textData) continue;
      const alpha = l.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(ix, iy, 1, 1).data[3];
      if (alpha > 10) {
        onSelectLayerById(l.id);
        setTextEdit({ layerId: l.id, asMask: false, data: { ...l.textData } });
        onSyncTextSettings?.(l.textData);
        return;
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Track multi-touch pointers for 2-finger pinch-zoom & pan on mobile/tablets!
    if (e.pointerType === 'touch') {
      touchPtsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPtsRef.current.size === 2) {
        const [a, b] = Array.from(touchPtsRef.current.values());
        isPointerDownRef.current = false;
        dragModeRef.current = null;
        pinchStartRef.current = {
          dist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)),
          cx: (a.x + b.x) * 0.5,
          cy: (a.y + b.y) * 0.5,
          zoom: doc.zoom,
          panX: doc.panX,
          panY: doc.panY,
        };
        return;
      }
    }

    // Commit any active text edit when clicking outside it on the canvas
    if (textEdit) {
      if (textEdit.data.text.trim()) onCommitTextLayer(textEdit.layerId, textEdit.data, textEdit.asMask);
      setTextEdit(null);
      return;
    }

    if (e.button === 1 || spacePanning || activeTool === 'hand') {
      e.currentTarget.setPointerCapture(e.pointerId);
      isPointerDownRef.current = true;
      dragModeRef.current = 'pan';
      startScreenRef.current = { x: e.clientX, y: e.clientY };
      startPanRef.current = { x: doc.panX, y: doc.panY };
      return;
    }

    const pt = screenToDoc(e.clientX, e.clientY);
    const { ox, oy } = getCanvasOrigin();

    if (previewCanvas && filterSplitEnabled && Math.abs(pt.sx - (ox + splitX * doc.zoom)) <= 16) {
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingSplitRef.current = true;
      return;
    }

    if (activeTransform) {
      const handle = hitTestTransformHandles(pt.sx, pt.sy, activeTransform, ox, oy, doc.zoom);
      if (handle) {
        e.currentTarget.setPointerCapture(e.pointerId);
        isPointerDownRef.current = true;
        dragModeRef.current = 'transform';
        transformHandleRef.current = handle;
        transformInitialRef.current = { ...activeTransform };
        startDocRef.current = { x: pt.x, y: pt.y };
        return;
      }
    }

    if (activeTool === 'zoom') {
      const factor = e.altKey || e.button === 2 ? 0.72 : 1.38;
      onUpdateZoomPan(clamp(doc.zoom * factor, 0.05, 32), doc.panX, doc.panY);
      return;
    }

    if (activeTool === 'eyedropper') {
      const hex = sampleColorAt(pt.x, pt.y);
      if (hex) {
        onPickColor(hex, e.button === 2 || e.altKey ? 'secondary' : 'primary');
        setEyedropperInfo({ x: pt.sx, y: pt.sy, hex });
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      isPointerDownRef.current = true;
      dragModeRef.current = 'eyedropper';
      return;
    }

    if (e.button !== 0) return;

    // Typography Tools
    if (activeTool === 'text' || activeTool === 'vertical-text' || activeTool === 'text-mask') {
      const ix = clamp(Math.floor(pt.x), 0, doc.width - 1), iy = clamp(Math.floor(pt.y), 0, doc.height - 1);
      // If clicking on an existing text layer's pixels (not text-mask), edit that existing text layer!
      if (activeTool !== 'text-mask') {
        for (let i = doc.layers.length - 1; i >= 0; i--) {
          const l = doc.layers[i];
          if (!l.visible || l.type !== 'text' || !l.textData) continue;
          const alpha = l.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(ix, iy, 1, 1).data[3];
          if (alpha > 10) {
            onSelectLayerById(l.id);
            setTextEdit({ layerId: l.id, asMask: false, data: { ...l.textData } });
            onSyncTextSettings?.(l.textData);
            return;
          }
        }
      }
      // Otherwise create a fresh Text layer right where you clicked!
      setTextEdit({
        layerId: null,
        asMask: activeTool === 'text-mask',
        data: {
          text: '',
          x: Math.round(clamp(pt.x, 8, doc.width - 20)),
          y: Math.round(clamp(pt.y, 8, doc.height - 20)),
          font: toolSettings.textFont,
          size: toolSettings.textSize,
          bold: toolSettings.textBold,
          italic: toolSettings.textItalic,
          underline: toolSettings.textUnderline,
          allCaps: toolSettings.textAllCaps,
          vertical: activeTool === 'vertical-text',
          color: primaryColor,
          align: toolSettings.textAlign,
          leading: toolSettings.textLeading,
          tracking: toolSettings.textTracking,
          scaleX: toolSettings.textScaleX,
          scaleY: toolSettings.textScaleY,
          baselineShift: toolSettings.textBaselineShift,
          outlineWidth: toolSettings.textOutlineWidth,
          outlineColor: toolSettings.textOutlineColor,
          blur: toolSettings.textBlur,
          glossy: toolSettings.textGlossy,
          shadow: toolSettings.textShadow,
          shadowColor: toolSettings.textShadowColor,
          shadowOpacity: toolSettings.textShadowOpacity,
          shadowBlur: toolSettings.textShadowBlur,
          shadowOffsetX: toolSettings.textShadowOffsetX,
          shadowOffsetY: toolSettings.textShadowOffsetY,
          warp: toolSettings.textWarp,
          warpBend: toolSettings.textWarpBend,
        },
      });
      return;
    }

    if (activeTool === 'poly-lasso') {
      const pts = polyPointsRef.current;
      if (pts.length >= 3 && Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) * doc.zoom < 12) {
        const data = createLassoSelectionData(doc.width, doc.height, pts);
        polyPointsRef.current = [];
        let sel = combineSelections(doc.selection, data, doc.width, doc.height, toolSettings.selectionMode);
        if (sel && toolSettings.selectionFeather > 0) sel = featherSelection(sel, toolSettings.selectionFeather);
        onSetSelection(sel, 'Polygonal Lasso');
      } else {
        pts.push({ x: pt.x, y: pt.y });
        scheduleOverlay();
      }
      return;
    }

    if (activeTool === 'row-select' || activeTool === 'col-select') {
      const rect: Rect =
        activeTool === 'row-select'
          ? { x: 0, y: clamp(Math.floor(pt.y), 0, doc.height - 1), w: doc.width, h: 1 }
          : { x: clamp(Math.floor(pt.x), 0, doc.width - 1), y: 0, w: 1, h: doc.height };
      const data = createRectSelectionData(doc.width, doc.height, rect);
      const selMode: SelectionMode = e.shiftKey ? 'add' : e.altKey ? 'subtract' : toolSettings.selectionMode;
      onSetSelection(combineSelections(doc.selection, data, doc.width, doc.height, selMode), activeTool === 'row-select' ? 'Single Row Select' : 'Single Column Select');
      return;
    }

    if (activeTool === 'pen' || activeTool === 'curvature-pen') {
      e.currentTarget.setPointerCapture(e.pointerId);
      isPointerDownRef.current = true;
      dragModeRef.current = 'pen-point';
      startDocRef.current = { x: pt.x, y: pt.y };
      let paths = [...doc.paths];
      let active = paths.find((p) => p.id === doc.activePathId);
      if (!active || active.closed) {
        active = { id: genId('path'), name: `Work Path ${paths.length + 1}`, points: [], closed: false };
        paths.push(active);
      }
      if (active.points.length >= 3 && Math.hypot(pt.x - active.points[0].x, pt.y - active.points[0].y) * doc.zoom < 12) {
        active = { ...active, closed: true };
        paths = paths.map((p) => (p.id === active!.id ? active! : p));
        onUpdatePaths(paths, active.id);
        isPointerDownRef.current = false;
        onNotify('Closed Work Path — use Paths tab to Fill, Stroke, or Make Selection.');
        return;
      }
      const newAnchor: PathAnchor = { x: pt.x, y: pt.y, inX: pt.x, inY: pt.y, outX: pt.x, outY: pt.y };
      const nextPts = [...active.points, newAnchor];
      if (activeTool === 'curvature-pen' && nextPts.length >= 3) {
        const pi = nextPts.length - 2;
        const tx = (nextPts[pi + 1].x - nextPts[pi - 1].x) * 0.22;
        const ty = (nextPts[pi + 1].y - nextPts[pi - 1].y) * 0.22;
        nextPts[pi] = { ...nextPts[pi], inX: nextPts[pi].x - tx, inY: nextPts[pi].y - ty, outX: nextPts[pi].x + tx, outY: nextPts[pi].y + ty };
      }
      active = { ...active, points: nextPts };
      paths = paths.map((p) => (p.id === active!.id ? active! : p));
      onUpdatePaths(paths, active.id);
      dragPathAnchorRef.current = { pathId: active.id, ptIdx: nextPts.length - 1 };
      return;
    }

    if (activeTool === 'path-select' && doc.activePathId) {
      const path = doc.paths.find((p) => p.id === doc.activePathId);
      if (path) {
        const hitIdx = path.points.findIndex((a) => Math.hypot(a.x - pt.x, a.y - pt.y) * doc.zoom < 12);
        if (hitIdx >= 0) {
          e.currentTarget.setPointerCapture(e.pointerId);
          isPointerDownRef.current = true;
          dragModeRef.current = 'path-drag';
          dragPathAnchorRef.current = { pathId: path.id, ptIdx: hitIdx };
          return;
        }
      }
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isPointerDownRef.current = true;
    startDocRef.current = { x: pt.x, y: pt.y };
    lastDocRef.current = { x: pt.x, y: pt.y };
    smoothPosRef.current = { x: pt.x, y: pt.y };

    if (activeTool === 'freeform-pen') { dragModeRef.current = 'freeform-pen'; lassoPointsRef.current = [{ x: pt.x, y: pt.y }]; return; }
    if (activeTool === 'crop') {
      const handle = cropRect ? hitTestRectHandles(pt.sx, pt.sy, cropRect, ox, oy, doc.zoom) : null;
      dragModeRef.current = 'crop'; cropHandleRef.current = handle; cropInitialRectRef.current = cropRect ? { ...cropRect } : null;
      if (!handle) setCropRect({ x: pt.x, y: pt.y, w: 1, h: 1 });
      return;
    }
    if (activeTool === 'slice') { dragModeRef.current = 'slice'; dragRectRef.current = { x: pt.x, y: pt.y, w: 0, h: 0 }; return; }

    if (activeTool === 'move') {
      let layer = getActiveLayer();
      if (toolSettings.autoSelectLayer) {
        const ix = Math.floor(pt.x), iy = Math.floor(pt.y);
        if (ix >= 0 && iy >= 0 && ix < doc.width && iy < doc.height) {
          for (let i = doc.layers.length - 1; i >= 0; i--) {
            const cand = doc.layers[i];
            if (!cand.visible || cand.type === 'group' || cand.type === 'adjustment') continue;
            if (cand.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(ix, iy, 1, 1).data[3] > 15) {
              layer = cand; onSelectLayerById(cand.id); break;
            }
          }
        }
      }
      if (!layer || layer.locked || layer.locks.position || layer.type === 'group' || layer.type === 'adjustment') {
        if (layer?.locked || layer?.locks.position) onNotify('Layer position is locked.');
        isPointerDownRef.current = false; return;
      }
      dragModeRef.current = 'move-layer';
      moveLayerBackupRef.current = cloneCanvas(layer.canvas);
      moveLayerOrigTextRef.current = layer.textData ? { ...layer.textData } : null;
      moveLayerOrigVecRef.current = layer.vectorData ? { ...layer.vectorData } : null;
      return;
    }

    if (activeTool === 'rect-select' || activeTool === 'ellipse-select') { dragModeRef.current = activeTool; dragRectRef.current = { x: pt.x, y: pt.y, w: 0, h: 0 }; return; }
    if (activeTool === 'lasso' || activeTool === 'magnetic-lasso') { dragModeRef.current = activeTool; lassoPointsRef.current = [{ x: pt.x, y: pt.y }]; return; }

    if (activeTool === 'magic-wand') {
      const layer = getActiveLayer(); if (!layer) return;
      const img = layer.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, doc.width, doc.height);
      const data = createMagicWandSelectionData(img, pt.x, pt.y, toolSettings.wandTolerance, toolSettings.wandContiguous);
      const mode: SelectionMode = e.shiftKey ? 'add' : e.altKey ? 'subtract' : toolSettings.selectionMode;
      let combined = combineSelections(doc.selection, data, doc.width, doc.height, mode);
      if (combined && toolSettings.selectionFeather > 0) combined = featherSelection(combined, toolSettings.selectionFeather);
      onSetSelection(combined, 'Magic Wand');
      isPointerDownRef.current = false; return;
    }

    if (activeTool === 'quick-select' || activeTool === 'select-brush') {
      dragModeRef.current = activeTool;
      paintSelectionBrushAt(pt.x, pt.y, e.altKey || toolSettings.selectionMode === 'subtract', activeTool === 'quick-select');
      return;
    }

    if (doc.quickMaskMode && (activeTool === 'brush' || activeTool === 'eraser')) {
      dragModeRef.current = 'quick-mask-paint';
      paintSelectionBrushAt(pt.x, pt.y, activeTool === 'eraser', false);
      return;
    }

    if (activeTool === 'shape') { dragModeRef.current = 'shape-vector'; dragRectRef.current = { x: pt.x, y: pt.y, w: 0, h: 0 }; return; }

    if (activeTool === 'patch') {
      if (patchLoopRef.current) dragModeRef.current = 'patch-drag';
      else { dragModeRef.current = 'patch-draw'; lassoPointsRef.current = [{ x: pt.x, y: pt.y }]; }
      return;
    }

    if (activeTool === 'content-move') {
      if (!doc.selection?.bounds) { onNotify('Make a selection first!'); isPointerDownRef.current = false; return; }
      const target = getPaintTargetCanvas(); if (!target) { isPointerDownRef.current = false; return; }
      origTargetDataRef.current = target.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, target.width, target.height);
      dragModeRef.current = 'content-move'; return;
    }

    const target = getPaintTargetCanvas();
    if (!target) { isPointerDownRef.current = false; return; }

    if (activeTool === 'magic-eraser') {
      if (applyMagicEraser(target.getContext('2d', { willReadFrequently: true })!, pt.x, pt.y, toolSettings.bgEraserTolerance, toolSettings.wandContiguous, doc.selection)) {
        redrawComposite(); onCommitChange('Magic Eraser', doc.activeLayerId);
      }
      isPointerDownRef.current = false; return;
    }

    if (activeTool === 'fill') {
      if (applyFloodFill(target.getContext('2d', { willReadFrequently: true })!, pt.x, pt.y, primaryColor, toolSettings.fillOpacity, toolSettings.fillTolerance, toolSettings.fillContiguous, doc.selection, toolSettings.fillMode === 'pattern' ? toolSettings.fillPattern : null, secondaryColor)) {
        redrawComposite(); onCommitChange('Paint Bucket Fill', doc.activeLayerId);
      }
      isPointerDownRef.current = false; return;
    }

    if (activeTool === 'red-eye') {
      applyRedEyeRemoval(target.getContext('2d', { willReadFrequently: true })!, pt.x, pt.y, toolSettings.healSize / 2);
      redrawComposite(); onCommitChange('Red Eye Removal', doc.activeLayerId);
      isPointerDownRef.current = false; return;
    }

    if ((activeTool === 'clone' || activeTool === 'heal') && e.altKey) {
      cloneAnchorRef.current = { x: pt.x, y: pt.y }; cloneOffsetRef.current = null;
      onNotify(`Source anchor set to (${Math.round(pt.x)}, ${Math.round(pt.y)})`);
      isPointerDownRef.current = false; scheduleOverlay(); return;
    }
    if ((activeTool === 'clone' || activeTool === 'heal') && !cloneAnchorRef.current) {
      onNotify('Hold Alt + Click first to set the source point!');
      isPointerDownRef.current = false; return;
    }

    // Fast GPU snapshot for zero-copy brush strokes
    const snap = ensureScratchCanvas(origSnapshotCanvasRef, target.width, target.height);
    const snapCtx = snap.getContext('2d')!;
    snapCtx.globalCompositeOperation = 'copy';
    snapCtx.drawImage(target, 0, 0);

    const needsPixelData =
      Boolean(doc.selection) ||
      Boolean(!doc.editingMask && getActiveLayer()?.locks.transparent) ||
      !['brush', 'pencil', 'eraser', 'clone', 'history-brush'].includes(activeTool);

    origTargetDataRef.current = needsPixelData
      ? target.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, target.width, target.height)
      : null;

    if (activeTool === 'bg-eraser' && origTargetDataRef.current) {
      const ix = clamp(Math.floor(pt.x), 0, doc.width - 1), iy = clamp(Math.floor(pt.y), 0, doc.height - 1);
      const p = (iy * doc.width + ix) * 4;
      bgEraserSampleRef.current = { r: origTargetDataRef.current.data[p], g: origTargetDataRef.current.data[p + 1], b: origTargetDataRef.current.data[p + 2] };
    }

    if (activeTool === 'brush' || activeTool === 'pencil' || activeTool === 'eraser' || activeTool === 'clone' || activeTool === 'history-brush') {
      dragModeRef.current = activeTool;
      const buf = ensureScratchCanvas(strokeBufferRef, target.width, target.height);
      const bCtx = buf.getContext('2d')!;
      bCtx.clearRect(0, 0, buf.width, buf.height);

      const fromX = e.shiftKey && lastStrokeEndRef.current ? lastStrokeEndRef.current.x : pt.x;
      const fromY = e.shiftKey && lastStrokeEndRef.current ? lastStrokeEndRef.current.y : pt.y;
      const pressure = e.pointerType === 'pen' ? e.pressure : 1;

      if (activeTool === 'brush') {
        stampDynamicBrushSegment(bCtx, fromX, fromY, pt.x, pt.y, toolSettings.brushSize, toolSettings.brushHardness, primaryColor, toolSettings.brushFlow, toolSettings.brushDynamics, pressure, toolSettings.symmetryMode, toolSettings.symmetryCount);
        compositeStrokeOntoTarget(target, false, toolSettings.brushOpacity);
      } else if (activeTool === 'pencil') {
        drawPixelPencilSegment(bCtx, fromX, fromY, pt.x, pt.y, toolSettings.pencilSize, primaryColor, toolSettings.symmetryMode, toolSettings.symmetryCount);
        compositeStrokeOntoTarget(target, false, toolSettings.brushOpacity);
      } else if (activeTool === 'eraser') {
        stampStrokeSegment(bCtx, fromX, fromY, pt.x, pt.y, toolSettings.eraserSize, toolSettings.eraserHardness, '#ffffff', 100);
        compositeStrokeOntoTarget(target, true, toolSettings.eraserOpacity);
      } else if (activeTool === 'clone') {
        cloneSourceCanvasRef.current = toolSettings.cloneSource.sampleAll ? flattenDocumentToCanvas(doc) : cloneCanvas(target);
        cloneOffsetRef.current = { x: cloneAnchorRef.current!.x - pt.x, y: cloneAnchorRef.current!.y - pt.y };
        stampCloneSegment(bCtx, cloneSourceCanvasRef.current, pt.x, pt.y, pt.x, pt.y, cloneOffsetRef.current.x, cloneOffsetRef.current.y, toolSettings.cloneSize, toolSettings.cloneHardness, toolSettings.cloneSource);
        compositeStrokeOntoTarget(target, false, toolSettings.cloneOpacity);
      } else if (activeTool === 'history-brush') {
        const histSrc = doc.initialSnapshotCanvas || target;
        cloneSourceCanvasRef.current = histSrc;
        stampCloneSegment(bCtx, histSrc, pt.x, pt.y, pt.x, pt.y, 0, 0, toolSettings.brushSize, toolSettings.brushHardness);
        compositeStrokeOntoTarget(target, false, toolSettings.brushOpacity);
      }
      return;
    }

    if (
      activeTool === 'spot-heal' || activeTool === 'heal' || activeTool === 'bg-eraser' || activeTool === 'color-replace' ||
      activeTool === 'mixer-brush' || activeTool === 'blur-brush' || activeTool === 'sharpen-brush' || activeTool === 'smudge' ||
      activeTool === 'dodge' || activeTool === 'burn' || activeTool === 'sponge'
    ) {
      dragModeRef.current = activeTool;
      const work = ensureScratchCanvas(strokeBufferRef, target.width, target.height);
      const wCtx = work.getContext('2d', { willReadFrequently: true })!;
      wCtx.globalCompositeOperation = 'copy';
      wCtx.drawImage(snap, 0, 0);
      if (activeTool === 'heal') {
        cloneSourceCanvasRef.current = cloneCanvas(target);
        cloneOffsetRef.current = { x: cloneAnchorRef.current!.x - pt.x, y: cloneAnchorRef.current!.y - pt.y };
      }
      runRetouchSegment(activeTool, wCtx, pt.x, pt.y, pt.x, pt.y);
      if (doc.selection && origTargetDataRef.current) {
        applyMaskedChange(target.getContext('2d')!, origTargetDataRef.current, wCtx.getImageData(0, 0, target.width, target.height), doc.selection);
      } else {
        const tCtx = target.getContext('2d')!;
        tCtx.globalCompositeOperation = 'copy';
        tCtx.drawImage(work, 0, 0);
        tCtx.globalCompositeOperation = 'source-over';
      }
      redrawComposite();
      return;
    }

    if (activeTool === 'gradient' || activeTool === 'line') {
      dragModeRef.current = activeTool;
      dragLineRef.current = { x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && touchPtsRef.current.has(e.pointerId)) {
      touchPtsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPtsRef.current.size === 2 && pinchStartRef.current) {
        const [a, b] = Array.from(touchPtsRef.current.values());
        const ps = pinchStartRef.current;
        const dist = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
        const cx = (a.x + b.x) * 0.5;
        const cy = (a.y + b.y) * 0.5;
        const nextZoom = clamp(ps.zoom * (dist / ps.dist), 0.1, 16);
        onUpdateZoomPan(nextZoom, ps.panX + (cx - ps.cx), ps.panY + (cy - ps.cy));
        return;
      }
    }

    const pt = screenToDoc(e.clientX, e.clientY);
    cursorDocRef.current = { x: pt.x, y: pt.y };

    // Throttle status bar React coordinate updates (~20fps max) to save CPU on slow PCs!
    const now = performance.now();
    if (now - cursorThrottleRef.current > 48) {
      cursorThrottleRef.current = now;
      onCursorMove({ x: Math.round(pt.x), y: Math.round(pt.y) });
    }
    scheduleOverlay();

    if (draggingSplitRef.current) { setSplitX(clamp(Math.round(pt.x), 0, doc.width)); return; }

    if (activeTool === 'eyedropper') {
      const hex = sampleColorAt(pt.x, pt.y);
      setEyedropperInfo(hex ? { x: pt.sx, y: pt.sy, hex } : null);
      if (isPointerDownRef.current && hex) onPickColor(hex, e.buttons === 2 || e.altKey ? 'secondary' : 'primary');
      return;
    } else if (eyedropperInfo) setEyedropperInfo(null);

    if (!isPointerDownRef.current) return;
    const mode = dragModeRef.current;

    if (mode === 'pan') {
      onUpdateZoomPan(doc.zoom, startPanRef.current.x + (e.clientX - startScreenRef.current.x), startPanRef.current.y + (e.clientY - startScreenRef.current.y));
      return;
    }

    if (mode === 'pen-point' && dragPathAnchorRef.current && activeTool === 'pen') {
      const { pathId, ptIdx } = dragPathAnchorRef.current;
      const next = doc.paths.map((p) => {
        if (p.id !== pathId) return p;
        return {
          ...p,
          points: p.points.map((a, idx) =>
            idx === ptIdx ? { ...a, outX: pt.x, outY: pt.y, inX: a.x - (pt.x - a.x), inY: a.y - (pt.y - a.y) } : a
          ),
        };
      });
      onUpdatePaths(next, pathId);
      return;
    }

    if (mode === 'path-drag' && dragPathAnchorRef.current) {
      const { pathId, ptIdx } = dragPathAnchorRef.current;
      const next = doc.paths.map((p) => {
        if (p.id !== pathId) return p;
        return {
          ...p,
          points: p.points.map((a, idx) => {
            if (idx !== ptIdx) return a;
            const dx = pt.x - a.x, dy = pt.y - a.y;
            return { x: pt.x, y: pt.y, inX: a.inX + dx, inY: a.inY + dy, outX: a.outX + dx, outY: a.outY + dy };
          }),
        };
      });
      onUpdatePaths(next, pathId);
      return;
    }

    if (mode === 'transform' && activeTransform && transformInitialRef.current && transformHandleRef.current) {
      const init = transformInitialRef.current, handle = transformHandleRef.current;
      const dx = pt.x - startDocRef.current.x, dy = pt.y - startDocRef.current.y;
      if (handle === 'move') { onUpdateTransform({ ...init, x: Math.round(init.x + dx), y: Math.round(init.y + dy) }); return; }
      if (handle === 'rotate') {
        let ang = Math.atan2(pt.y - (init.y + init.h / 2), pt.x - (init.x + init.w / 2)) + Math.PI / 2;
        if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        onUpdateTransform({ ...init, rotation: ang }); return;
      }
      let nx = init.x, ny = init.y, nw = init.w, nh = init.h;
      const aspect = init.w / Math.max(1, init.h);
      if (handle.includes('e')) nw = Math.max(8, init.w + dx);
      if (handle.includes('s')) nh = Math.max(8, init.h + dy);
      if (handle.includes('w')) { nw = Math.max(8, init.w - dx); nx = init.x + (init.w - nw); }
      if (handle.includes('n')) { nh = Math.max(8, init.h - dy); ny = init.y + (init.h - nh); }
      if (e.shiftKey && handle.length === 2) {
        if (Math.abs(dx) > Math.abs(dy)) { nh = Math.max(8, nw / aspect); if (handle.includes('n')) ny = init.y + (init.h - nh); }
        else { nw = Math.max(8, nh * aspect); if (handle.includes('w')) nx = init.x + (init.w - nw); }
      }
      onUpdateTransform({ ...init, x: Math.round(nx), y: Math.round(ny), w: Math.round(nw), h: Math.round(nh) });
      return;
    }

    if (mode === 'crop') {
      const ratio = parseAspectRatio(toolSettings.cropAspect);
      const handle = cropHandleRef.current, init = cropInitialRectRef.current;
      if (!handle || !init) {
        const x0 = clamp(startDocRef.current.x, 0, doc.width), y0 = clamp(startDocRef.current.y, 0, doc.height);
        const x1 = clamp(pt.x, 0, doc.width), y1 = clamp(pt.y, 0, doc.height);
        let w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
        if (ratio) h = w / ratio;
        setCropRect({ x: Math.round(x1 < x0 ? x0 - w : x0), y: Math.round(y1 < y0 ? y0 - h : y0), w: Math.max(4, Math.round(w)), h: Math.max(4, Math.round(h)) });
        return;
      }
      const dx = pt.x - startDocRef.current.x, dy = pt.y - startDocRef.current.y;
      if (handle === 'move') {
        setCropRect({ ...init, x: clamp(Math.round(init.x + dx), 0, doc.width - init.w), y: clamp(Math.round(init.y + dy), 0, doc.height - init.h) });
        return;
      }
      let x = init.x, y = init.y, w = init.w, h = init.h;
      if (handle.includes('e')) w = clamp(init.w + dx, 4, doc.width - init.x);
      if (handle.includes('s')) h = clamp(init.h + dy, 4, doc.height - init.y);
      if (handle.includes('w')) { x = clamp(init.x + dx, 0, init.x + init.w - 4); w = init.x + init.w - x; }
      if (handle.includes('n')) { y = clamp(init.y + dy, 0, init.y + init.h - 4); h = init.y + init.h - y; }
      if (ratio) { h = Math.max(4, Math.min(doc.height - y, w / ratio)); w = Math.max(4, Math.min(doc.width - x, h * ratio)); }
      setCropRect({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
      return;
    }

    if (mode === 'move-layer') {
      const layer = getActiveLayer(), backup = moveLayerBackupRef.current;
      if (!layer || !backup) return;
      const dx = Math.round(pt.x - startDocRef.current.x), dy = Math.round(pt.y - startDocRef.current.y);
      const ctx = layer.canvas.getContext('2d')!;
      ctx.clearRect(0, 0, doc.width, doc.height);
      ctx.drawImage(backup, dx, dy);
      if (layer.textData && moveLayerOrigTextRef.current) layer.textData = { ...moveLayerOrigTextRef.current, x: moveLayerOrigTextRef.current.x + dx, y: moveLayerOrigTextRef.current.y + dy };
      if (layer.vectorData && moveLayerOrigVecRef.current) layer.vectorData = { ...moveLayerOrigVecRef.current, x: moveLayerOrigVecRef.current.x + dx, y: moveLayerOrigVecRef.current.y + dy };
      bumpCanvasVersion(layer.canvas);
      lastDocRef.current = { x: pt.x, y: pt.y };
      scheduleComposite();
      return;
    }

    if (mode === 'rect-select' || mode === 'ellipse-select' || mode === 'slice' || mode === 'shape-vector') {
      let w = pt.x - startDocRef.current.x, h = pt.y - startDocRef.current.y;
      if (e.shiftKey) { const s = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * s; h = Math.sign(h || 1) * s; }
      dragRectRef.current = { x: w < 0 ? startDocRef.current.x + w : startDocRef.current.x, y: h < 0 ? startDocRef.current.y + h : startDocRef.current.y, w: Math.abs(w), h: Math.abs(h) };
      return;
    }

    if (mode === 'lasso' || mode === 'magnetic-lasso' || mode === 'freeform-pen' || mode === 'patch-draw') {
      const pts = lassoPointsRef.current;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= (mode === 'freeform-pen' ? 8 : 3)) {
        if (mode === 'magnetic-lasso' && displayCanvasRef.current) pts.push(snapPointToStrongestEdge(displayCanvasRef.current, pt.x, pt.y, 10));
        else pts.push({ x: pt.x, y: pt.y });
      }
      return;
    }

    if (mode === 'quick-select' || mode === 'select-brush' || mode === 'quick-mask-paint') {
      paintSelectionBrushAt(pt.x, pt.y, e.altKey || activeTool === 'eraser' || toolSettings.selectionMode === 'subtract', mode === 'quick-select');
      return;
    }

    const target = getPaintTargetCanvas();
    if (!target) return;

    const smoothAlpha = 1 - clamp(toolSettings.brushDynamics.smoothing, 0, 92) / 100;
    const bx = mode === 'brush' ? smoothPosRef.current.x + (pt.x - smoothPosRef.current.x) * smoothAlpha : pt.x;
    const by = mode === 'brush' ? smoothPosRef.current.y + (pt.y - smoothPosRef.current.y) * smoothAlpha : pt.y;
    const prevX = mode === 'brush' ? smoothPosRef.current.x : lastDocRef.current.x;
    const prevY = mode === 'brush' ? smoothPosRef.current.y : lastDocRef.current.y;
    smoothPosRef.current = { x: bx, y: by };
    const pressure = e.pointerType === 'pen' ? e.pressure : 1;

    if (mode === 'brush' && strokeBufferRef.current) {
      stampDynamicBrushSegment(strokeBufferRef.current.getContext('2d')!, prevX, prevY, bx, by, toolSettings.brushSize, toolSettings.brushHardness, primaryColor, toolSettings.brushFlow, toolSettings.brushDynamics, pressure, toolSettings.symmetryMode, toolSettings.symmetryCount);
      compositeStrokeOntoTarget(target, false, toolSettings.brushOpacity);
    } else if (mode === 'pencil' && strokeBufferRef.current) {
      drawPixelPencilSegment(strokeBufferRef.current.getContext('2d')!, prevX, prevY, bx, by, toolSettings.pencilSize, primaryColor, toolSettings.symmetryMode, toolSettings.symmetryCount);
      compositeStrokeOntoTarget(target, false, toolSettings.brushOpacity);
    } else if (mode === 'eraser' && strokeBufferRef.current) {
      stampStrokeSegment(strokeBufferRef.current.getContext('2d')!, prevX, prevY, bx, by, toolSettings.eraserSize, toolSettings.eraserHardness, '#ffffff', 100);
      compositeStrokeOntoTarget(target, true, toolSettings.eraserOpacity);
    } else if (mode === 'clone' && strokeBufferRef.current && cloneSourceCanvasRef.current && cloneOffsetRef.current) {
      stampCloneSegment(strokeBufferRef.current.getContext('2d')!, cloneSourceCanvasRef.current, prevX, prevY, bx, by, cloneOffsetRef.current.x, cloneOffsetRef.current.y, toolSettings.cloneSize, toolSettings.cloneHardness, toolSettings.cloneSource);
      compositeStrokeOntoTarget(target, false, toolSettings.cloneOpacity);
    } else if (mode === 'history-brush' && strokeBufferRef.current && cloneSourceCanvasRef.current) {
      stampCloneSegment(strokeBufferRef.current.getContext('2d')!, cloneSourceCanvasRef.current, prevX, prevY, bx, by, 0, 0, toolSettings.brushSize, toolSettings.brushHardness);
      compositeStrokeOntoTarget(target, false, toolSettings.brushOpacity);
    } else if (
      strokeBufferRef.current &&
      (mode === 'spot-heal' || mode === 'heal' || mode === 'bg-eraser' || mode === 'color-replace' || mode === 'mixer-brush' ||
        mode === 'blur-brush' || mode === 'sharpen-brush' || mode === 'smudge' || mode === 'dodge' || mode === 'burn' || mode === 'sponge')
    ) {
      const wCtx = strokeBufferRef.current.getContext('2d', { willReadFrequently: true })!;
      runRetouchSegment(mode, wCtx, lastDocRef.current.x, lastDocRef.current.y, pt.x, pt.y);
      if (doc.selection && origTargetDataRef.current) {
        applyMaskedChange(target.getContext('2d')!, origTargetDataRef.current, wCtx.getImageData(0, 0, target.width, target.height), doc.selection);
      } else {
        const tCtx = target.getContext('2d')!;
        tCtx.globalCompositeOperation = 'copy';
        tCtx.drawImage(strokeBufferRef.current, 0, 0);
        tCtx.globalCompositeOperation = 'source-over';
      }
      bumpCanvasVersion(target);
      scheduleComposite();
    } else if ((mode === 'gradient' || mode === 'line') && origSnapshotCanvasRef.current) {
      let x1 = pt.x, y1 = pt.y;
      if (e.shiftKey) {
        const ang = Math.atan2(y1 - startDocRef.current.y, x1 - startDocRef.current.x);
        const dist = Math.hypot(x1 - startDocRef.current.x, y1 - startDocRef.current.y);
        const sn = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        x1 = startDocRef.current.x + Math.cos(sn) * dist; y1 = startDocRef.current.y + Math.sin(sn) * dist;
      }
      dragLineRef.current = { x0: startDocRef.current.x, y0: startDocRef.current.y, x1, y1 };
      const scratch = ensureScratchCanvas(scratchCompositeCanvasRef, target.width, target.height);
      const sCtx = scratch.getContext('2d', { willReadFrequently: true })!;
      sCtx.globalCompositeOperation = 'copy';
      sCtx.drawImage(origSnapshotCanvasRef.current, 0, 0);
      sCtx.globalCompositeOperation = 'source-over';
      if (mode === 'gradient') {
        drawGradientOnCanvas(sCtx, startDocRef.current.x, startDocRef.current.y, x1, y1, primaryColor, secondaryColor, toolSettings.gradientKind, toolSettings.gradientColorMode, toolSettings.gradientReverse, toolSettings.gradientOpacity);
      } else {
        drawLineOnCanvas(sCtx, startDocRef.current.x, startDocRef.current.y, x1, y1, primaryColor, toolSettings.lineWidth, toolSettings.lineStyle, toolSettings.lineArrowStart, toolSettings.lineArrowEnd);
      }
      if (doc.selection && origTargetDataRef.current) {
        applyMaskedChange(target.getContext('2d')!, origTargetDataRef.current, sCtx.getImageData(0, 0, target.width, target.height), doc.selection);
      } else {
        const tCtx = target.getContext('2d')!;
        tCtx.globalCompositeOperation = 'copy';
        tCtx.drawImage(scratch, 0, 0);
        tCtx.globalCompositeOperation = 'source-over';
      }
      redrawComposite();
    }

    lastDocRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') {
      touchPtsRef.current.delete(e.pointerId);
      if (touchPtsRef.current.size < 2) pinchStartRef.current = null;
    }
    if (draggingSplitRef.current) { draggingSplitRef.current = false; return; }
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    const mode = dragModeRef.current;
    dragModeRef.current = null;
    dragPathAnchorRef.current = null;

    if (mode === 'move-layer') {
      const dx = Math.round(lastDocRef.current.x - startDocRef.current.x);
      const dy = Math.round(lastDocRef.current.y - startDocRef.current.y);
      moveLayerBackupRef.current = null; moveLayerOrigTextRef.current = null; moveLayerOrigVecRef.current = null;
      if (dx !== 0 || dy !== 0) onCommitChange('Move Layer', doc.activeLayerId);
      return;
    }

    if (mode === 'slice' && dragRectRef.current) {
      const r = dragRectRef.current; dragRectRef.current = null;
      if (r.w >= 4 && r.h >= 4) onAddSlice({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });
      scheduleOverlay(); return;
    }

    if (mode === 'shape-vector' && dragRectRef.current) {
      const r = dragRectRef.current; dragRectRef.current = null;
      if (r.w >= 2 && r.h >= 2) {
        onCreateVectorShape({
          kind: toolSettings.shapeKind, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h),
          style: toolSettings.shapeStyle, fillColor: primaryColor, strokeColor: secondaryColor,
          strokeWidth: toolSettings.shapeStrokeWidth, strokeDash: toolSettings.shapeStrokeDash,
          cornerRadius: toolSettings.shapeCornerRadius, sides: toolSettings.shapeSides,
        });
      }
      scheduleOverlay(); return;
    }

    if (mode === 'freeform-pen') {
      const pts = lassoPointsRef.current; lassoPointsRef.current = [];
      if (pts.length >= 2) {
        const anchors: PathAnchor[] = pts.map((p) => ({ x: p.x, y: p.y, inX: p.x, inY: p.y, outX: p.x, outY: p.y }));
        const newPath: VectorPath = { id: genId('path'), name: `Freeform Path ${doc.paths.length + 1}`, points: anchors, closed: true };
        onUpdatePaths([...doc.paths, newPath], newPath.id);
        onNotify('Saved Freeform Work Path in Paths tab.');
      }
      return;
    }

    if (mode === 'patch-draw') {
      const pts = lassoPointsRef.current; lassoPointsRef.current = [];
      if (pts.length >= 3) { patchLoopRef.current = pts; onNotify('Drag inside loop to clean area to patch.'); scheduleOverlay(); }
      return;
    }

    if (mode === 'patch-drag' && patchLoopRef.current) {
      const pts = patchLoopRef.current; patchLoopRef.current = null;
      const target = getPaintTargetCanvas();
      if (target) {
        const dx = Math.round(lastDocRef.current.x - startDocRef.current.x), dy = Math.round(lastDocRef.current.y - startDocRef.current.y);
        const patchSel = buildSelectionMask(doc.width, doc.height, createLassoSelectionData(doc.width, doc.height, pts));
        const feathered = patchSel ? featherSelection(patchSel, 3) : null;
        if (feathered) {
          const ctx = target.getContext('2d', { willReadFrequently: true })!;
          const orig = ctx.getImageData(0, 0, doc.width, doc.height);
          const shifted = createCanvas(doc.width, doc.height);
          shifted.getContext('2d')!.drawImage(target, -dx, -dy);
          applyMaskedChange(ctx, orig, shifted.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, doc.width, doc.height), feathered);
          redrawComposite(); onCommitChange('Patch Tool', doc.activeLayerId);
        }
      }
      scheduleOverlay(); return;
    }

    if (mode === 'content-move' && doc.selection && origTargetDataRef.current) {
      const target = getPaintTargetCanvas();
      if (target) {
        const dx = Math.round(lastDocRef.current.x - startDocRef.current.x), dy = Math.round(lastDocRef.current.y - startDocRef.current.y);
        if (Math.hypot(dx, dy) > 2) {
          const cut = createCanvas(doc.width, doc.height);
          const cCtx = cut.getContext('2d')!;
          cCtx.putImageData(origTargetDataRef.current, 0, 0);
          const cImg = cCtx.getImageData(0, 0, doc.width, doc.height);
          for (let i = 0; i < doc.selection.data.length; i++) cImg.data[i * 4 + 3] = (cImg.data[i * 4 + 3] * doc.selection.data[i]) >> 8;
          cCtx.putImageData(cImg, 0, 0);
          const tCtx = target.getContext('2d', { willReadFrequently: true })!;
          tCtx.putImageData(origTargetDataRef.current, 0, 0);
          applyAlgorithmicContentAwareFill(tCtx, doc.selection);
          tCtx.drawImage(cut, dx, dy);
          redrawComposite(); onSetSelection(null); onCommitChange('Content-Aware Move', doc.activeLayerId);
        }
      }
      origTargetDataRef.current = null; return;
    }

    if ((mode === 'rect-select' || mode === 'ellipse-select') && dragRectRef.current) {
      const r = dragRectRef.current; dragRectRef.current = null;
      if (r.w < 2 || r.h < 2) { if (!e.shiftKey && !e.altKey) onSetSelection(null, 'Deselect'); scheduleOverlay(); return; }
      const data = mode === 'rect-select' ? createRectSelectionData(doc.width, doc.height, r) : createEllipseSelectionData(doc.width, doc.height, r);
      const selMode: SelectionMode = e.shiftKey ? 'add' : e.altKey ? 'subtract' : toolSettings.selectionMode;
      let sel = combineSelections(doc.selection, data, doc.width, doc.height, selMode);
      if (sel && toolSettings.selectionFeather > 0) sel = featherSelection(sel, toolSettings.selectionFeather);
      onSetSelection(sel, mode === 'rect-select' ? 'Rectangular Marquee' : 'Elliptical Marquee');
      return;
    }

    if (mode === 'lasso' || mode === 'magnetic-lasso') {
      const pts = lassoPointsRef.current; lassoPointsRef.current = [];
      if (pts.length >= 3) {
        const data = createLassoSelectionData(doc.width, doc.height, pts);
        const selMode: SelectionMode = e.shiftKey ? 'add' : e.altKey ? 'subtract' : toolSettings.selectionMode;
        let sel = combineSelections(doc.selection, data, doc.width, doc.height, selMode);
        if (sel && toolSettings.selectionFeather > 0) sel = featherSelection(sel, toolSettings.selectionFeather);
        onSetSelection(sel, mode === 'magnetic-lasso' ? 'Magnetic Lasso' : 'Lasso Select');
      }
      scheduleOverlay(); return;
    }

    if (mode === 'brush' || mode === 'eraser' || mode === 'pencil') lastStrokeEndRef.current = { ...lastDocRef.current };

    const labels: Record<string, string> = {
      brush: 'Brush Tool', pencil: 'Pencil Tool', eraser: 'Eraser Tool', 'bg-eraser': 'Background Eraser',
      clone: 'Clone Stamp', 'history-brush': 'History Brush', 'spot-heal': 'Spot Healing', heal: 'Healing Brush',
      'color-replace': 'Color Replace', 'mixer-brush': 'Mixer Brush', 'blur-brush': 'Blur Tool',
      'sharpen-brush': 'Sharpen Tool', smudge: 'Smudge Tool', dodge: 'Dodge Tool', burn: 'Burn Tool',
      sponge: 'Sponge Tool', gradient: 'Gradient Tool', line: 'Line Tool',
    };

    if (mode && labels[mode]) {
      origTargetDataRef.current = null;
      dragLineRef.current = null;
      onCommitChange(labels[mode], doc.activeLayerId);
      scheduleOverlay();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current!.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const { ox, oy } = getCanvasOrigin();
    const docX = (sx - ox) / doc.zoom, docY = (sy - oy) / doc.zoom;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const nextZoom = clamp(doc.zoom * factor, 0.05, 32);
    const vw = viewportSize.w - rulerOffset, vh = viewportSize.h - rulerOffset;
    const nextPanX = sx - rulerOffset - vw / 2 - docX * nextZoom + (doc.width * nextZoom) / 2;
    const nextPanY = sy - rulerOffset - vh / 2 - docY * nextZoom + (doc.height * nextZoom) / 2;
    onUpdateZoomPan(nextZoom, nextPanX, nextPanY);
  };

  const { ox, oy } = getCanvasOrigin();
  const hideCursorTools: ToolId[] = [
    'brush', 'pencil', 'color-replace', 'mixer-brush', 'history-brush', 'eraser', 'bg-eraser',
    'clone', 'spot-heal', 'heal', 'red-eye', 'blur-brush', 'sharpen-brush', 'smudge', 'dodge', 'burn', 'sponge', 'quick-select', 'select-brush',
  ];
  const cursorStyle = spacePanning || activeTool === 'hand' ? 'grab'
    : activeTool === 'zoom' ? 'zoom-in'
    : activeTool === 'move' ? 'move'
    : activeTool === 'text' || activeTool === 'vertical-text' || activeTool === 'text-mask' ? 'text'
    : hideCursorTools.includes(activeTool) ? 'none' : 'crosshair';

  return (
    <div className="ps-canvas-stage">
      {activeTool === 'crop' && cropRect && (
        <div className="ps-canvas-action-pill win-surface">
          <strong>Crop: {cropRect.w} × {cropRect.h}px</strong>
          <button className="ps-btn primary" style={{ padding: '2px 9px' }} onClick={() => { onApplyCrop(cropRect); setCropRect(null); }}>
            <Check size={12} /> Commit
          </button>
          <button className="ps-btn" style={{ padding: '2px 8px' }} onClick={() => setCropRect({ x: 0, y: 0, w: doc.width, h: doc.height })}>
            <X size={12} /> Reset
          </button>
        </div>
      )}

      {activeTransform && (
        <div className="ps-canvas-action-pill win-surface" style={{ flexWrap: 'wrap', maxWidth: '92%' }}>
          <strong>{activeTransform.w}×{activeTransform.h} · {Math.round((activeTransform.rotation * 180) / Math.PI)}°</strong>
          <span style={{ fontSize: 10.5 }}>SkewX:</span>
          <input type="range" min={-40} max={40} value={activeTransform.skewX} onChange={(e) => onUpdateTransform({ ...activeTransform, skewX: Number(e.target.value) })} style={{ width: 52 }} />
          <select className="ps-select" style={{ height: 20, fontSize: 10.5 }} value={activeTransform.warpPreset} onChange={(e) => onUpdateTransform({ ...activeTransform, warpPreset: e.target.value as TransformState['warpPreset'], warpBend: activeTransform.warpBend || 35 })}>
            <option value="none">Warp: None</option>
            <option value="arc">Warp: Arc</option>
            <option value="bulge">Warp: Bulge</option>
            <option value="wave">Warp: Wave</option>
            <option value="flag">Warp: Flag</option>
            <option value="fisheye">Warp: Fisheye</option>
          </select>
          {activeTransform.warpPreset !== 'none' && (
            <input type="range" min={-100} max={100} value={activeTransform.warpBend} onChange={(e) => onUpdateTransform({ ...activeTransform, warpBend: Number(e.target.value) })} style={{ width: 52 }} />
          )}
          <button className="ps-btn primary" style={{ padding: '2px 8px' }} onClick={onCommitTransform}><Check size={12} /> Apply</button>
          <button className="ps-btn" style={{ padding: '2px 7px' }} onClick={onCancelTransform}><X size={12} /></button>
        </div>
      )}

      <div
        ref={containerRef}
        className="ps-canvas-viewport"
        style={{ cursor: cursorStyle, touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onPointerLeave={() => { cursorDocRef.current = null; setEyedropperInfo(null); onCursorMove(null); scheduleOverlay(); }}
        onWheel={handleWheel}
        onContextMenu={(e) => {
          e.preventDefault();
          if (activeTool !== 'eyedropper' && activeTool !== 'zoom') {
            onCanvasContextMenu(e.clientX, e.clientY);
          }
        }}
      >
        <canvas
          ref={displayCanvasRef}
          width={doc.width}
          height={doc.height}
          className="checkerboard-bg"
          style={{
            position: 'absolute',
            left: ox,
            top: oy,
            width: doc.width * doc.zoom,
            height: doc.height * doc.zoom,
            imageRendering: doc.zoom >= 3 ? 'pixelated' : 'auto',
            boxShadow: '0 6px 20px rgba(0,0,0,0.48), 0 0 0 1px var(--m3-outline-variant)',
            pointerEvents: 'none',
          }}
        />
        <canvas ref={overlayCanvasRef} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />

        {showRulers && (
          <>
            <canvas ref={topRulerRef} style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', borderBottom: '1px solid var(--m3-outline-variant)', zIndex: 6 }} />
            <canvas ref={leftRulerRef} style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', borderRight: '1px solid var(--m3-outline-variant)', zIndex: 6 }} />
            <div style={{ position: 'absolute', top: 0, left: 0, width: 20, height: 20, background: 'var(--m3-surface-low)', borderRight: '1px solid var(--m3-outline-variant)', borderBottom: '1px solid var(--m3-outline-variant)', zIndex: 7, fontSize: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ps-text-dim)' }}>px</div>
          </>
        )}

        {eyedropperInfo && activeTool === 'eyedropper' && (
          <div className="win-surface" style={{ position: 'absolute', left: eyedropperInfo.x + 16, top: eyedropperInfo.y - 32, padding: '3px 7px', display: 'flex', alignItems: 'center', gap: 6, pointerEvents: 'none', zIndex: 40 }}>
            <span style={{ width: 16, height: 16, background: eyedropperInfo.hex, border: '1px solid #fff' }} />
            <code style={{ fontSize: 10.5, fontWeight: 700 }}>{eyedropperInfo.hex.toUpperCase()}</code>
          </div>
        )}

        {/* True Live WYSIWYG Text Editor: live canvas renders exact final pixels + direct drag frame + clean M3 composer bar */}
        {textEdit && (() => {
          const boxX = textPreviewBounds ? ox + textPreviewBounds.x * doc.zoom : ox + textEdit.data.x * doc.zoom;
          const boxY = textPreviewBounds ? oy + textPreviewBounds.y * doc.zoom : oy + textEdit.data.y * doc.zoom;
          const boxW = textPreviewBounds
            ? Math.max(48, textPreviewBounds.w * doc.zoom)
            : Math.max(120, textEdit.data.size * doc.zoom * 2.2);
          const boxH = textPreviewBounds
            ? Math.max(28, textPreviewBounds.h * doc.zoom)
            : Math.max(32, textEdit.data.size * doc.zoom * 1.25);

          const composerW = Math.min(440, Math.max(280, viewportSize.w - 32));
          const composerLeft = Math.max(
            16,
            Math.min(viewportSize.w - composerW - 16, Math.round(boxX + boxW / 2 - composerW / 2))
          );
          const prefersBelow = boxY + boxH + 112 < viewportSize.h;
          const composerTop = prefersBelow
            ? Math.max(16, Math.round(boxY + boxH + 16))
            : Math.max(16, Math.round(boxY - 104));

          const startDragText = (e: React.PointerEvent<HTMLDivElement>) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            textDragRef.current = { sx: e.clientX, sy: e.clientY, ox: textEdit.data.x, oy: textEdit.data.y };
          };
          const moveDragText = (e: React.PointerEvent<HTMLDivElement>) => {
            if (!textDragRef.current) return;
            const { sx, sy, ox, oy } = textDragRef.current;
            const dx = (e.clientX - sx) / doc.zoom;
            const dy = (e.clientY - sy) / doc.zoom;
            setTextEdit((p) =>
              p
                ? {
                    ...p,
                    data: {
                      ...p.data,
                      x: Math.round(ox + dx),
                      y: Math.round(oy + dy),
                    },
                  }
                : null
            );
          };
          const endDragText = () => {
            textDragRef.current = null;
          };

          return (
            <>
              {/* Direct-on-canvas drag frame around the real WYSIWYG rendered text */}
              <div
                onPointerDown={startDragText}
                onPointerMove={moveDragText}
                onPointerUp={endDragText}
                title="Drag directly on text to move"
                style={{
                  position: 'absolute',
                  left: boxX - 6,
                  top: boxY - 6,
                  width: boxW + 12,
                  height: boxH + 12,
                  border: '1.5px dashed var(--m3-primary)',
                  borderRadius: 8,
                  cursor: 'move',
                  zIndex: 52,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: textEdit.data.text.trim() ? 'transparent' : 'rgba(14, 16, 21, 0.25)',
                }}
              >
                {!textEdit.data.text.trim() && (
                  <span style={{ fontSize: 12.5, color: 'var(--m3-primary)', fontWeight: 600, pointerEvents: 'none' }}>
                    Type below to preview live
                  </span>
                )}
              </div>

              {/* Clean Material 3 Floating Text Composer Bar */}
              <div
                className="win-surface"
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: composerLeft,
                  top: composerTop,
                  width: composerW,
                  zIndex: 58,
                  padding: '10px 12px',
                  borderRadius: 18,
                  borderColor: 'var(--m3-primary-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--ps-text-dim)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--ps-text)' }}>
                    <GoogleIcon name="title" size={16} color="var(--m3-primary)" />
                    {textEdit.layerId ? 'Edit text' : textEdit.asMask ? 'Type mask' : 'New text'}
                  </span>
                  <span>Drag text on canvas to move</span>
                </div>

                <textarea
                  autoFocus
                  rows={Math.min(4, Math.max(1, textEdit.data.text.split('\n').length))}
                  className="ps-input"
                  placeholder="Type your text here..."
                  value={textEdit.data.text}
                  onChange={(e) => setTextEdit((p) => (p ? { ...p, data: { ...p.data, text: e.target.value } } : null))}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setTextEdit(null);
                    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      if (textEdit.data.text.trim()) onCommitTextLayer(textEdit.layerId, textEdit.data, textEdit.asMask);
                      setTextEdit(null);
                    }
                  }}
                  style={{
                    width: '100%',
                    height: 'auto',
                    minHeight: 38,
                    padding: '8px 10px',
                    fontSize: 14,
                    resize: 'vertical',
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--ps-text-dim)' }}>Ctrl+Enter to apply</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="ps-btn" style={{ padding: '5px 12px' }} onClick={() => setTextEdit(null)}>
                      Cancel
                    </button>
                    <button
                      className="ps-btn primary"
                      style={{ padding: '5px 14px' }}
                      onClick={() => {
                        if (textEdit.data.text.trim()) onCommitTextLayer(textEdit.layerId, textEdit.data, textEdit.asMask);
                        setTextEdit(null);
                      }}
                    >
                      <GoogleIcon name="check" size={16} />
                      {textEdit.asMask ? 'Make selection' : 'Done'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
};

export { getLayerContentBounds, renderTextToLayer };
