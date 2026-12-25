import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdjustmentsPanel } from './components/AdjustmentsPanel';
import { CanvasWorkspace, getLayerContentBounds, renderTextToLayer } from './components/CanvasWorkspace';
import { ColorPanel } from './components/ColorPanel';
import { ContextMenu, ContextMenuItem } from './components/ContextMenu';
import { DocumentTabs } from './components/DocumentTabs';
import { DockHover, DockSide, DraggableWindow, FloatingWinRect, SnapRect } from './components/DraggableWindow';
import { GoogleIcon } from './components/GoogleIcon';
import { LandingHub } from './components/LandingHub';
import { LayersPanel } from './components/LayersPanel';
import {
  LazyBatchProcessorModal,
  LazyCameraRawModal,
  LazyColorRangeModal,
  LazyCsvTemplateModal,
  LazyLayerStylesModal,
  LazyLiquifyModal,
  LazyQuickSearchModal,
  LazySaveForWebModal,
  LazyScriptRunnerModal,
  LazySelectAndMaskModal,
  LazySettingsModal,
  LazyTutorialModal,
} from './components/LazyStudios';
import {
  AboutModal,
  CanvasSizeModal,
  ExportModal,
  FilterDialog,
  NewImageModal,
  ResizeImageModal,
  ShortcutsModal,
} from './components/Modals';
import {
  MobileBottomNavBar,
  MobileBottomSheet,
  MobileEffectsSheetContent,
  MobileSheetId,
  MobileToolsSheetContent,
  MobileTopAppBar,
} from './components/MobileStudioChrome';
import { OnboardingWindow } from './components/OnboardingWindow';
import { RailDrawerId, RailDrawers } from './components/RailDrawers';
import { BootResult, FileProgressOverlay, SplashScreen } from './components/SplashScreen';
import { WindowTransition } from './components/WindowTransition';
import {
  deleteFromVault,
  duplicateInVault,
  listSavedMedia,
  loadDocumentFromVault,
  SavedMediaSummary,
  saveDocumentToVault,
} from './engine/localVault';
import { TUTORIAL_LESSONS, TutorialCoachCard, TutorialLesson } from './components/TutorialData';
import { TimelinePanel } from './components/TimelinePanel';
import { ToolOptionsBar } from './components/ToolOptionsBar';
import { Toolbox } from './components/Toolbox';
import { MenuActions, TopMenuBar } from './components/TopMenuBar';
import { applyAlgorithmicContentAwareFill } from './engine/brush';
import { clamp } from './engine/color';
import {
  AnchorPos,
  applyLayerMaskToCanvas,
  cloneCanvas,
  compositeDocument,
  computeImageStackLayer,
  createAdjustmentLayer,
  createCanvas,
  createFillLayer,
  createGroupLayer,
  createLayer,
  createMaskCanvas,
  createNewDocument,
  cropDocumentLayers,
  estimateDocRamMB,
  flattenDocumentToCanvas,
  flipActiveLayer,
  genId,
  pushHistory,
  renderFillLayer,
  renderPathOntoCanvas,
  renderSmartObjectLayer,
  renderTransformPreview,
  renderVectorShapeLayer,
  resizeDocumentCanvas,
  resizeDocumentImage,
  restoreFromHistory,
  snapshotDocument,
  transformDocumentAll,
} from './engine/compositor';
import { exportDocumentBlob, loadImageFileToCanvas, openFileAsDocument, triggerDownload } from './engine/fileIO';
import { ensureFontLoaded, loadSavedCustomFonts } from './engine/fonts';
import {
  FILTER_DEFINITIONS,
  FilterId,
  applyInstantAdjustment,
  getDefaultFilterParams,
  renderFilterPreview,
} from './engine/filters';
import { encodeAnimatedGif } from './engine/gifEncoder';
import { createSampleDocument } from './engine/samples';
import {
  borderSelection,
  buildSelectionMask,
  channelToSelectionMask,
  createFocusAreaSelection,
  createSelectAll,
  invertSelection,
  pathToSelectionMask,
} from './engine/selection';
import {
  AdjustmentKind,
  BitDepth,
  BlendMode,
  BrushPreset,
  ColorMode,
  DEFAULT_TOOL_SETTINGS,
  DocumentState,
  EditorAction,
  FillLayerData,
  LayerColorTag,
  LayerStyles,
  Rect,
  RecordedActionStep,
  TOOL_META,
  TOOL_SLOTS,
  TextLayerData,
  ToolId,
  ToolMeta,
  ToolSettings,
  TransformState,
  VectorPath,
  VectorShapeData,
} from './types/editor';
import { AppSettings, loadAppSettings, saveAppSettings, setUsedBeforeCookie } from './types/settings';

const DEFAULT_STARTER_ACTIONS: EditorAction[] = [
  {
    id: 'act-warm-grade',
    name: 'Cinematic Warm Grade',
    steps: [
      { type: 'add-adjustment', label: 'Color Lookup', payload: { kind: 'color-lookup', params: { lut: 'warm-film', intensity: 70 } } },
      { type: 'add-adjustment', label: 'Clarity & Dehaze', payload: { kind: 'clarity-dehaze', params: { clarity: 22, dehaze: 12 } } },
    ],
  },
  {
    id: 'act-crisp-sharpen',
    name: 'Crisp Web Sharpen + Vibrance',
    steps: [
      { type: 'filter', label: 'Sharpen', payload: { filterId: 'sharpen', params: { amount: 95, radius: 2, threshold: 0 } } },
      { type: 'add-adjustment', label: 'Vibrance', payload: { kind: 'vibrance', params: { vibrance: 25, saturation: 5 } } },
    ],
  },
  {
    id: 'act-bw-drama',
    name: 'High-Contrast Silver B&W',
    steps: [
      { type: 'add-adjustment', label: 'B&W Mixer', payload: { kind: 'black-white', params: { reds: 50, yellows: 70, greens: 30, cyans: 40, blues: 10, magentas: 60 } } },
      { type: 'add-adjustment', label: 'Contrast', payload: { kind: 'brightness-contrast', params: { brightness: 0, contrast: 28 } } },
    ],
  },
];

const COLOR_TAG_ORDER: LayerColorTag[] = ['none', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray'];

type WindowId = 'color' | 'adjustments' | 'layers' | 'drawer';

const WIN_LAYOUT_KEY = 'pixledit_win_layout_v1';

function createDefaultWindows(): Record<WindowId, FloatingWinRect> {
  return {
    color: { floating: false, dockZone: 'right', order: 10, collapsed: false, x: 90, y: 100, w: 292, h: 210, z: 120 },
    adjustments: { floating: false, dockZone: 'right', order: 20, collapsed: false, x: 110, y: 140, w: 292, h: 250, z: 121 },
    layers: { floating: false, dockZone: 'right', order: 30, collapsed: false, x: 130, y: 180, w: 292, h: 360, z: 122 },
    drawer: { floating: false, dockZone: 'right', order: 40, collapsed: false, x: 76, y: 100, w: 274, h: 430, z: 125 },
  };
}

function loadSavedWindows(): Record<WindowId, FloatingWinRect> {
  const def = createDefaultWindows();
  try {
    const raw = localStorage.getItem(WIN_LAYOUT_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<Record<WindowId, Partial<FloatingWinRect>>>;
    const mergeOne = (id: WindowId): FloatingWinRect => {
      const saved = parsed[id] || {};
      return {
        ...def[id],
        ...saved,
        order: typeof saved.order === 'number' ? saved.order : def[id].order,
        x: Math.max(4, Math.min(Math.max(4, window.innerWidth - 90), saved.x ?? def[id].x)),
        y: Math.max(48, Math.min(Math.max(48, window.innerHeight - 44), saved.y ?? def[id].y)),
        dockZone:
          saved.dockZone === 'left' || saved.dockZone === 'right' || saved.dockZone === 'bottom'
            ? saved.dockZone
            : def[id].dockZone,
      };
    };
    return {
      color: mergeOne('color'),
      adjustments: mergeOne('adjustments'),
      layers: mergeOne('layers'),
      drawer: mergeOne('drawer'),
    };
  } catch {
    return def;
  }
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(loadAppSettings);
  // GIMP-style smart boot loader (only visible on first-ever visit or when loading many saved projects!)
  const [booting, setBooting] = useState<boolean>(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [savedMedia, setSavedMedia] = useState<SavedMediaSummary[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState<boolean>(true);
  // Clean progress bar popup when loading heavy files (4K images, PSDs, large projects)
  const [fileProgress, setFileProgress] = useState<{ title: string; status: string; progress: number } | null>(null);
  // Landing Hub & Draggable Create/Open Project Window (Home never reopens popup!)
  const [showLandingHub, setShowLandingHub] = useState<boolean>(true);
  const [showLauncherWin, setShowLauncherWin] = useState<boolean>(false);
  const [mobileStudioOpen, setMobileStudioOpen] = useState<boolean>(false);

  // NO default PSD on first load! Clean landing hub with 0 MB canvas RAM until user creates or opens a file
  const [documents, setDocuments] = useState<DocumentState[]>([]);
  const [activeDocId, setActiveDocId] = useState<string>('');

  const [activeTool, setActiveTool] = useState<ToolId>('move');
  const [slotSelections, setSlotSelections] = useState<Record<string, ToolId>>({});
  const [toolSettings, setToolSettings] = useState<ToolSettings>(() => ({
    ...DEFAULT_TOOL_SETTINGS,
    brushDynamics: { ...DEFAULT_TOOL_SETTINGS.brushDynamics, smoothing: loadAppSettings().defaultBrushSmoothing },
  }));
  const [hoveredTool, setHoveredTool] = useState<ToolMeta | null>(null);

  const [primaryColor, setPrimaryColor] = useState('#000000');
  const [secondaryColor, setSecondaryColor] = useState('#ffffff');
  const [activeColorSlot, setActiveColorSlot] = useState<'primary' | 'secondary'>('primary');

  const [showGrid, setShowGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(() => loadAppSettings().showRulersDefault);
  const [showTimeline, setShowTimeline] = useState(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const cursorReadoutRef = useRef<HTMLSpanElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Paint.NET-Style Stick-Anywhere & Magnetic Dock Panel State
  const [winStates, setWinStates] = useState<Record<WindowId, FloatingWinRect>>(loadSavedWindows);
  const [hoverDock, setHoverDock] = useState<DockHover | null>(null);
  const topZRef = useRef(
    Math.max(130, ...Object.values(loadSavedWindows()).map((w) => w.z))
  );
  const [colorTab, setColorTab] = useState<'color' | 'swatches'>('color');
  const [middleTab, setMiddleTab] = useState<'adjustments' | 'styles' | 'properties'>('adjustments');
  const [layersTab, setLayersTab] = useState<'layers' | 'channels' | 'paths'>('layers');
  const [railDrawer, setRailDrawer] = useState<RailDrawerId>(null);

  // Right-Click Context Menu State
  const [ctxMenu, setCtxMenu] = useState<{
    x: number;
    y: number;
    items: ContextMenuItem[];
    customTop?: React.ReactNode;
  } | null>(null);

  // Text edit trigger from Layers/Properties/Context Menu
  const [editTextReq, setEditTextReq] = useState<{ layerId: string; nonce: number } | null>(null);

  // Brush Presets & Actions Recorder
  const [customPresets, setCustomPresets] = useState<BrushPreset[]>([]);
  const [actionsList, setActionsList] = useState<EditorAction[]>(DEFAULT_STARTER_ACTIONS);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedSteps, setRecordedSteps] = useState<RecordedActionStep[]>([]);

  // Interactive Tutorial Coach
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [coachState, setCoachState] = useState<{ lesson: TutorialLesson; stepIdx: number } | null>(null);

  // Modals & Studio Workspaces
  const [showNewModal, setShowNewModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSaveForWebModal, setShowSaveForWebModal] = useState(false);
  const [showResizeModal, setShowResizeModal] = useState(false);
  const [showCanvasSizeModal, setShowCanvasSizeModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [showCameraRaw, setShowCameraRaw] = useState(false);
  const [showLiquify, setShowLiquify] = useState(false);
  const [showSelectAndMask, setShowSelectAndMask] = useState(false);
  const [showColorRange, setShowColorRange] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [showHomeConfirm, setShowHomeConfirm] = useState(false);
  const [savingBeforeHome, setSavingBeforeHome] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetId>(null);
  const [viewportW, setViewportW] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  const [hiddenPanels, setHiddenPanels] = useState<{ color: boolean; adjustments: boolean; layers: boolean }>({
    color: false,
    adjustments: false,
    layers: false,
  });
  const [layerStylesBackup, setLayerStylesBackup] = useState<LayerStyles | null>(null);

  const [activeFilter, setActiveFilter] = useState<{
    id: FilterId;
    params: Record<string, number | string | boolean>;
    splitEnabled: boolean;
    holdingCompare: boolean;
  } | null>(null);

  const [activeTransform, setActiveTransform] = useState<TransformState | null>(null);

  const internalClipboardRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const layerFileInputRef = useRef<HTMLInputElement | null>(null);
  const viewportSizeRef = useRef<{ w: number; h: number }>({ w: 900, h: 650 });
  const toastTimerRef = useRef<number | null>(null);

  const doc = useMemo<DocumentState | null>(
    () => documents.find((d) => d.id === activeDocId) || documents[0] || null,
    [documents, activeDocId]
  );

  const activeLayer = useMemo(
    () => (doc ? doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0] : null),
    [doc]
  );

  // Memoized 1x1 fallback doc so RailDrawers never allocates a new canvas on render when no project is open
  const emptyFallbackDoc = useMemo(() => createNewDocument('Empty', 1, 1, 'transparent'), []);

  // Sync Material Design 3 Dark accent, UI scale, layout mode, and visual settings to root DOM
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', settings.accentTheme);
    root.setAttribute('data-shadows', String(settings.enableShadows));
    root.setAttribute('data-transitions', String(settings.enableSmoothTransitions));
    root.setAttribute('data-checker', settings.checkerSize);
    root.setAttribute('data-layout-mode', settings.layoutMode);
    root.style.setProperty('--ui-scale', String(settings.uiScale));
    saveAppSettings(settings);
  }, [settings]);

  // Load any user-imported custom fonts (.ttf/.otf/.woff/.woff2) from browser storage on boot
  useEffect(() => {
    loadSavedCustomFonts();
  }, []);

  // Track viewport width for responsive Mobile / Tablet M3 view
  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobileView = settings.layoutMode === 'mobile' || (settings.layoutMode === 'auto' && viewportW <= 900);

  // Persist custom module docking/floating positions locally
  useEffect(() => {
    try {
      localStorage.setItem(WIN_LAYOUT_KEY, JSON.stringify(winStates));
    } catch {
      // ignore quota errors
    }
  }, [winStates]);

  const handleBootLoaded = useCallback((res: BootResult) => {
    setSavedMedia(res.savedMedia);
    setIsLoadingMedia(false);
    setBooting(false);
    if (res.isFirstTimeEver) {
      setShowOnboarding(true);
    }
  }, []);

  const refreshSavedMedia = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) setIsLoadingMedia(true);
    try {
      const list = await listSavedMedia();
      setSavedMedia(list);
    } finally {
      setIsLoadingMedia(false);
    }
  }, []);

  const bringWindowToFront = useCallback((id: WindowId) => {
    topZRef.current += 1;
    const z = topZRef.current;
    setWinStates((prev) => ({ ...prev, [id]: { ...prev[id], z } }));
  }, []);

  const handleCursorMoveDirect = useCallback((pos: { x: number; y: number } | null) => {
    if (cursorReadoutRef.current) {
      cursorReadoutRef.current.textContent = pos ? `X:${pos.x} Y:${pos.y}` : '';
    }
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const recordStep = useCallback(
    (step: RecordedActionStep) => { if (isRecording) setRecordedSteps((p) => [...p, step]); },
    [isRecording]
  );

  const updateDoc = useCallback(
    (updater: (d: DocumentState) => DocumentState) => {
      setDocuments((prev) => prev.map((d) => (d.id === activeDocId ? updater(d) : d)));
    },
    [activeDocId]
  );

  const commitHistory = useCallback(
    (d: DocumentState, label: string, onlyChangedLayerId?: string) =>
      pushHistory(d, label, settings.maxHistoryStates, onlyChangedLayerId),
    [settings.maxHistoryStates]
  );

  const fitZoomToWindow = useCallback(
    (targetDoc?: DocumentState | null) => {
      const d = targetDoc || doc;
      if (!d) return;
      const vw = Math.max(200, viewportSizeRef.current.w - 48);
      const vh = Math.max(200, viewportSizeRef.current.h - 48);
      const fit = clamp(Math.min(vw / d.width, vh / d.height, 1), 0.08, 8);
      setDocuments((prev) =>
        prev.map((item) => (item.id === d.id ? { ...item, zoom: Number(fit.toFixed(3)), panX: 0, panY: 0 } : item))
      );
    },
    [doc]
  );

  const handleSelectTool = useCallback((tool: ToolId, slotId?: string) => {
    setActiveTool(tool);
    if (slotId) setSlotSelections((p) => ({ ...p, [slotId]: tool }));
    else {
      const slot = TOOL_SLOTS.find((s) => s.tools.includes(tool));
      if (slot) setSlotSelections((p) => ({ ...p, [slot.slotId]: tool }));
    }
  }, []);

  // Fast Half-Res Live Filter Preview (full crisp quality rendered on OK!)
  const filterPreviewCanvas = useMemo(() => {
    if (!activeFilter || !activeLayer || !doc || activeFilter.holdingCompare) return null;
    const maxDim = 640;
    if (settings.fastFilterPreview && Math.max(doc.width, doc.height) > maxDim && !doc.selection) {
      const sc = maxDim / Math.max(doc.width, doc.height);
      const small = createCanvas(Math.round(doc.width * sc), Math.round(doc.height * sc));
      small.getContext('2d')!.drawImage(activeLayer.canvas, 0, 0, small.width, small.height);
      const smallRes = renderFilterPreview(small, activeFilter.id, activeFilter.params, null);
      const full = createCanvas(doc.width, doc.height);
      full.getContext('2d')!.drawImage(smallRes, 0, 0, doc.width, doc.height);
      return full;
    }
    return renderFilterPreview(activeLayer.canvas, activeFilter.id, activeFilter.params, doc.selection);
  }, [activeFilter, activeLayer, doc, settings.fastFilterPreview]);

  /* ---------------- History ---------------- */
  const handleUndo = useCallback(() => {
    if (!doc) return;
    setActiveFilter(null); setActiveTransform(null);
    updateDoc((d) => {
      if (d.historyIndex <= 0) return d;
      const nextIdx = d.historyIndex - 1;
      return { ...restoreFromHistory(d, d.history[nextIdx]), historyIndex: nextIdx };
    });
  }, [doc, updateDoc]);

  const handleRedo = useCallback(() => {
    if (!doc) return;
    setActiveFilter(null); setActiveTransform(null);
    updateDoc((d) => {
      if (d.historyIndex >= d.history.length - 1) return d;
      const nextIdx = d.historyIndex + 1;
      return { ...restoreFromHistory(d, d.history[nextIdx]), historyIndex: nextIdx };
    });
  }, [doc, updateDoc]);

  const handleJumpHistory = useCallback(
    (index: number) => {
      setActiveFilter(null); setActiveTransform(null);
      updateDoc((d) => {
        if (index < 0 || index >= d.history.length) return d;
        return { ...restoreFromHistory(d, d.history[index]), historyIndex: index };
      });
    },
    [updateDoc]
  );

  /* ---------------- Layer Helpers ---------------- */
  const insertLayerAboveActive = useCallback(
    (newLayer: ReturnType<typeof createLayer>, histLabel: string) => {
      updateDoc((d) => {
        const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
        const cur = d.layers[idx];
        if (cur?.type === 'group') newLayer.parentGroupId = cur.id;
        else if (cur?.parentGroupId) newLayer.parentGroupId = cur.parentGroupId;
        const next = [...d.layers];
        next.splice(idx + 1, 0, newLayer);
        return commitHistory({ ...d, layers: next, activeLayerId: newLayer.id, editingMask: false }, histLabel, newLayer.id);
      });
    },
    [updateDoc, commitHistory]
  );

  const handleAddLayer = useCallback(() => {
    if (!doc) return;
    insertLayerAboveActive(createLayer(doc.width, doc.height, `Layer ${doc.layers.length + 1}`), 'New Layer');
  }, [doc, insertLayerAboveActive]);

  const handleAddGroup = useCallback(() => {
    if (!doc) return;
    insertLayerAboveActive(createGroupLayer(doc.width, doc.height, `Group ${doc.layers.filter((l) => l.type === 'group').length + 1}`), 'New Group');
  }, [doc, insertLayerAboveActive]);

  const handleAddAdjustmentLayer = useCallback(
    (kind: AdjustmentKind, customParams?: Record<string, number | string | boolean>) => {
      if (!doc) return;
      const def = FILTER_DEFINITIONS[kind];
      const layer = createAdjustmentLayer(doc.width, doc.height, kind, def.name, customParams);
      if (doc.selection) {
        const mask = createMaskCanvas(doc.width, doc.height, false);
        const mCtx = mask.getContext('2d')!;
        const img = mCtx.createImageData(doc.width, doc.height);
        for (let i = 0; i < doc.selection.data.length; i++) {
          const v = doc.selection.data[i];
          img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
          img.data[i * 4 + 3] = 255;
        }
        mCtx.putImageData(img, 0, 0);
        layer.mask = mask;
      }
      insertLayerAboveActive(layer, `Add ${def.name} Layer`);
      setMiddleTab('properties');
      recordStep({ type: 'add-adjustment', label: def.name, payload: { kind, params: layer.adjustmentData!.params } });
    },
    [doc, insertLayerAboveActive, recordStep]
  );

  const handleAddFillLayer = useCallback(
    (fillType: 'solid' | 'gradient' | 'pattern') => {
      if (!doc) return;
      const fillData: FillLayerData = {
        fillType, color: primaryColor, color2: secondaryColor, gradientKind: 'linear', angle: 135, pattern: 'stripes', patternScale: 100,
      };
      const name = fillType === 'solid' ? 'Color Fill' : fillType === 'gradient' ? 'Gradient Fill' : 'Pattern Fill';
      insertLayerAboveActive(createFillLayer(doc.width, doc.height, name, fillData), `New ${name}`);
      setMiddleTab('properties');
    },
    [doc, primaryColor, secondaryColor, insertLayerAboveActive]
  );

  const handleConvertSmartObject = useCallback(() => {
    if (!doc) return;
    updateDoc((d) =>
      commitHistory(
        {
          ...d,
          layers: d.layers.map((l) =>
            l.id === d.activeLayerId ? { ...l, type: 'smart' as const, smartSourceCanvas: cloneCanvas(l.canvas), smartFilters: l.smartFilters || [] } : l
          ),
        },
        'Convert to Smart Object',
        d.activeLayerId
      )
    );
    setMiddleTab('properties');
    notify('Converted to Smart Object!');
  }, [doc, updateDoc, commitHistory, notify]);

  const handleDuplicateLayer = useCallback(() => {
    if (!doc) return;
    updateDoc((d) => {
      const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
      if (idx < 0) return d;
      const orig = d.layers[idx];
      const dup = {
        ...orig, id: genId('layer'), name: `${orig.name} copy`,
        canvas: cloneCanvas(orig.canvas), mask: orig.mask ? cloneCanvas(orig.mask) : null,
        smartSourceCanvas: orig.smartSourceCanvas ? cloneCanvas(orig.smartSourceCanvas) : undefined,
        styles: JSON.parse(JSON.stringify(orig.styles)),
        textData: orig.textData ? { ...orig.textData } : undefined,
        vectorData: orig.vectorData ? { ...orig.vectorData } : undefined,
        adjustmentData: orig.adjustmentData ? { kind: orig.adjustmentData.kind, params: { ...orig.adjustmentData.params } } : undefined,
        fillData: orig.fillData ? { ...orig.fillData } : undefined,
      };
      const next = [...d.layers];
      next.splice(idx + 1, 0, dup);
      return commitHistory({ ...d, layers: next, activeLayerId: dup.id }, 'Duplicate Layer', dup.id);
    });
  }, [doc, updateDoc, commitHistory]);

  const handleDeleteLayer = useCallback(() => {
    if (!doc) return;
    updateDoc((d) => {
      if (d.layers.length <= 1) return d;
      const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
      const next = d.layers.filter((l) => l.id !== d.activeLayerId).map((l) => (l.parentGroupId === d.activeLayerId ? { ...l, parentGroupId: null } : l));
      return commitHistory({ ...d, layers: next, activeLayerId: next[Math.max(0, idx - 1)].id, editingMask: false }, 'Delete Layer');
    });
  }, [doc, updateDoc, commitHistory]);

  const handleMergeDown = useCallback(() => {
    if (!doc) return;
    updateDoc((d) => {
      const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
      if (idx <= 0) return d;
      const upper = d.layers[idx], lower = d.layers[idx - 1];
      if (lower.type === 'group' || lower.type === 'adjustment') return d;
      const merged = cloneCanvas(lower.canvas);
      const ctx = merged.getContext('2d')!;
      ctx.save(); ctx.globalAlpha = upper.opacity / 100;
      const upperSrc = upper.mask && upper.maskEnabled ? applyLayerMaskToCanvas(upper.canvas, upper.mask, upper.maskDensity, upper.maskFeather) : upper.canvas;
      ctx.drawImage(upperSrc, 0, 0);
      ctx.restore();
      const updated = { ...lower, canvas: merged, type: 'raster' as const, textData: undefined, vectorData: undefined };
      const next = [...d.layers];
      next.splice(idx - 1, 2, updated);
      return commitHistory({ ...d, layers: next, activeLayerId: updated.id, editingMask: false }, 'Merge Down', updated.id);
    });
  }, [doc, updateDoc, commitHistory]);

  const handleFlattenAll = useCallback(() => {
    if (!doc) return;
    updateDoc((d) => {
      const flat = flattenDocumentToCanvas(d);
      const bg = createLayer(d.width, d.height, 'Background');
      bg.canvas.getContext('2d')!.drawImage(flat, 0, 0);
      return commitHistory({ ...d, layers: [bg], activeLayerId: bg.id, editingMask: false }, 'Flatten Image');
    });
    recordStep({ type: 'flatten', label: 'Flatten Image', payload: {} });
  }, [doc, updateDoc, commitHistory, recordStep]);

  const handleToggleMask = useCallback(() => {
    if (!doc) return;
    updateDoc((d) => {
      const layer = d.layers.find((l) => l.id === d.activeLayerId);
      if (!layer) return d;
      const had = Boolean(layer.mask);
      const next = d.layers.map((l) => {
        if (l.id !== layer.id) return l;
        if (had) return { ...l, mask: null };
        const mask = createMaskCanvas(d.width, d.height, !d.selection);
        if (d.selection) {
          const mCtx = mask.getContext('2d')!;
          const img = mCtx.createImageData(d.width, d.height);
          for (let i = 0; i < d.selection.data.length; i++) {
            const v = d.selection.data[i];
            img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
            img.data[i * 4 + 3] = 255;
          }
          mCtx.putImageData(img, 0, 0);
        }
        return { ...l, mask, maskEnabled: true };
      });
      return commitHistory({ ...d, layers: next, editingMask: !had }, had ? 'Delete Layer Mask' : 'Add Layer Mask', layer.id);
    });
  }, [doc, updateDoc, commitHistory]);

  const handleFrequencySeparation = useCallback(() => {
    if (!doc || !activeLayer || activeLayer.type === 'group' || activeLayer.type === 'adjustment') return;
    const lowLayer = createLayer(doc.width, doc.height, `${activeLayer.name} (Low Freq)`);
    lowLayer.canvas.getContext('2d')!.drawImage(renderFilterPreview(activeLayer.canvas, 'gaussian-blur', { radius: 6 }, null), 0, 0);
    const highLayer = createLayer(doc.width, doc.height, `${activeLayer.name} (High Freq)`);
    highLayer.canvas.getContext('2d')!.drawImage(renderFilterPreview(activeLayer.canvas, 'high-pass', { radius: 6 }, null), 0, 0);
    highLayer.blendMode = 'linear-light';
    updateDoc((d) => {
      const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
      const next = [...d.layers]; next.splice(idx + 1, 0, lowLayer, highLayer);
      return commitHistory({ ...d, layers: next, activeLayerId: highLayer.id }, 'Frequency Separation');
    });
    notify('Created Low-Frequency + High-Frequency (Linear Light) layers.');
  }, [doc, activeLayer, updateDoc, commitHistory, notify]);

  const handleAlignLayer = useCallback(
    (dir: 'left' | 'cx' | 'right' | 'top' | 'cy' | 'bottom') => {
      if (!doc || !activeLayer || activeLayer.locked || activeLayer.type === 'group' || activeLayer.type === 'adjustment') return;
      const b = getLayerContentBounds(activeLayer.canvas); if (!b) return;
      let dx = 0, dy = 0;
      if (dir === 'left') dx = -b.x; else if (dir === 'right') dx = doc.width - (b.x + b.w); else if (dir === 'cx') dx = Math.round((doc.width - b.w) / 2) - b.x;
      else if (dir === 'top') dy = -b.y; else if (dir === 'bottom') dy = doc.height - (b.y + b.h); else if (dir === 'cy') dy = Math.round((doc.height - b.h) / 2) - b.y;
      if (dx === 0 && dy === 0) return;
      const copy = cloneCanvas(activeLayer.canvas);
      const ctx = activeLayer.canvas.getContext('2d')!;
      ctx.clearRect(0, 0, doc.width, doc.height); ctx.drawImage(copy, dx, dy);
      if (activeLayer.textData) activeLayer.textData = { ...activeLayer.textData, x: activeLayer.textData.x + dx, y: activeLayer.textData.y + dy };
      if (activeLayer.vectorData) activeLayer.vectorData = { ...activeLayer.vectorData, x: activeLayer.vectorData.x + dx, y: activeLayer.vectorData.y + dy };
      updateDoc((d) => commitHistory(d, `Align (${dir})`, activeLayer.id));
    },
    [doc, activeLayer, updateDoc, commitHistory]
  );

  const handleStartFreeTransform = useCallback(() => {
    if (!doc || !activeLayer || activeLayer.locked || activeLayer.type === 'group' || activeLayer.type === 'adjustment') return;
    const bounds = getLayerContentBounds(activeLayer.canvas) || { x: 0, y: 0, w: doc.width, h: doc.height };
    handleSelectTool('move');
    setActiveTransform({
      layerId: activeLayer.id, originalCanvas: cloneCanvas(activeLayer.canvas), origBounds: bounds,
      x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h,
      rotation: 0, skewX: 0, skewY: 0, flipH: false, flipV: false, warpPreset: 'none', warpBend: 0,
    });
  }, [doc, activeLayer, handleSelectTool]);

  const handleCommitTransform = useCallback(() => {
    if (!activeTransform) return;
    const tr = activeTransform;
    updateDoc((d) => {
      const next = d.layers.map((l) => (l.id !== tr.layerId ? l : { ...l, canvas: renderTransformPreview(tr, d.width, d.height), type: 'raster' as const, textData: undefined, vectorData: undefined }));
      return commitHistory({ ...d, layers: next }, 'Free Transform / Warp', tr.layerId);
    });
    setActiveTransform(null);
  }, [activeTransform, updateDoc, commitHistory]);

  /* ---------------- Clipboard & File Open ---------------- */
  const openOrCreateDoc = useCallback((newDoc: DocumentState) => {
    setShowLandingHub(false);
    setShowLauncherWin(false);
    setDocuments((prev) => [...prev, newDoc]);
    setActiveDocId(newDoc.id);
    setTimeout(() => fitZoomToWindow(newDoc), 45);
  }, [fitZoomToWindow]);

  const copyCanvasToClipboards = useCallback(
    async (src: HTMLCanvasElement, label: string) => {
      if (!doc) return;
      let clip = src;
      if (doc.selection?.bounds) {
        const b = doc.selection.bounds;
        clip = createCanvas(b.w, b.h);
        const cCtx = clip.getContext('2d')!;
        cCtx.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
        const img = cCtx.getImageData(0, 0, b.w, b.h);
        for (let y = 0; y < b.h; y++)
          for (let x = 0; x < b.w; x++)
            img.data[(y * b.w + x) * 4 + 3] = (img.data[(y * b.w + x) * 4 + 3] * doc.selection.data[(b.y + y) * doc.width + (b.x + x)]) >> 8;
        cCtx.putImageData(img, 0, 0);
      }
      internalClipboardRef.current = clip;
      try {
        const blob = await new Promise<Blob | null>((r) => clip.toBlob(r, 'image/png'));
        if (blob && navigator.clipboard && 'write' in navigator.clipboard) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        }
      } catch { /* fallback ok */ }
      notify(label);
    },
    [doc, notify]
  );

  const pasteCanvasAsNewLayer = useCallback(
    (source: HTMLCanvasElement, label = 'Pasted Layer') => {
      if (!doc) {
        // If no document open yet, automatically create one sized to the pasted image!
        const nd = createNewDocument('Clipboard.psd', source.width, source.height, 'transparent');
        nd.layers[0].canvas.getContext('2d')!.drawImage(source, 0, 0);
        nd.history = [snapshotDocument(nd, 'Paste New Image')];
        openOrCreateDoc(nd);
        notify(`Created new document from clipboard (${source.width}×${source.height})`);
        return;
      }
      const layer = createLayer(doc.width, doc.height, label);
      layer.canvas.getContext('2d')!.drawImage(source, Math.round((doc.width - source.width) / 2), Math.round((doc.height - source.height) / 2));
      insertLayerAboveActive(layer, `Paste (${label})`);
    },
    [doc, openOrCreateDoc, insertLayerAboveActive, notify]
  );

  const handlePasteAction = useCallback(async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            pasteCanvasAsNewLayer(await loadImageFileToCanvas(new File([await item.getType(imgType)], 'paste.png', { type: imgType })), 'Clipboard Image');
            return;
          }
        }
      }
    } catch { /* fallback */ }
    if (internalClipboardRef.current) pasteCanvasAsNewLayer(internalClipboardRef.current, 'Pasted Layer');
    else notify('Clipboard empty — copy an image or press Ctrl+V with a screenshot.');
  }, [pasteCanvasAsNewLayer, notify]);

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      for (const item of Array.from(e.clipboardData?.items || [])) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const f = item.getAsFile();
          if (f) pasteCanvasAsNewLayer(await loadImageFileToCanvas(f), 'Pasted Image');
          return;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [pasteCanvasAsNewLayer]);

  const handleFilesOpen = useCallback(
    async (files: FileList | File[], asLayer = false) => {
      for (const file of Array.from(files)) {
        const isHeavy = file.size > 600_000 || /\.(psd|psb|pxe)$/i.test(file.name);
        let progressShown = isHeavy;
        let showTimer = 0;

        if (isHeavy) {
          setFileProgress({ title: `Opening ${file.name}`, status: 'Reading file…', progress: 8 });
        } else {
          showTimer = window.setTimeout(() => {
            progressShown = true;
            setFileProgress({ title: `Opening ${file.name}`, status: 'Decoding image…', progress: 25 });
          }, 90);
        }

        try {
          if (asLayer && doc && !file.name.toLowerCase().endsWith('.pxe') && !file.name.toLowerCase().endsWith('.psd')) {
            pasteCanvasAsNewLayer(await loadImageFileToCanvas(file), file.name.replace(/\.[^.]+$/, ''));
          } else {
            const newDoc = await openFileAsDocument(file, (pct, st) => {
              if (progressShown) {
                setFileProgress({ title: `Opening ${file.name}`, status: st, progress: pct });
              }
            });
            openOrCreateDoc(newDoc);
            notify(`Opened "${file.name}" (${newDoc.width}×${newDoc.height})`);
          }
        } catch (err) {
          notify(`Could not open ${file.name}: ${err instanceof Error ? err.message : 'Error'}`);
        } finally {
          if (showTimer) window.clearTimeout(showTimer);
          setFileProgress(null);
        }
      }
    },
    [doc, pasteCanvasAsNewLayer, openOrCreateDoc, notify]
  );

  /* ---------------- Selection / Fill / Text / Vector Actions ---------------- */
  const handleContentAwareFill = useCallback(() => {
    if (!doc?.selection || !activeLayer || activeLayer.locked) { notify('Make a selection on an unlocked pixel layer first.'); return; }
    if (applyAlgorithmicContentAwareFill(activeLayer.canvas.getContext('2d', { willReadFrequently: true })!, doc.selection)) {
      updateDoc((d) => commitHistory(d, 'Content-Aware Fill', activeLayer.id));
    }
  }, [doc, activeLayer, updateDoc, commitHistory, notify]);

  const handleDropDock = useCallback((id: string, zone: DockSide, index: number) => {
    setWinStates((prev) => {
      const wid = id as WindowId;
      const visibleIds: WindowId[] = ([
        !hiddenPanels.color ? 'color' : null,
        !hiddenPanels.adjustments ? 'adjustments' : null,
        !hiddenPanels.layers ? 'layers' : null,
        railDrawer ? 'drawer' : null,
      ].filter(Boolean) as WindowId[]);
      const others = visibleIds
        .filter((k) => k !== wid && !prev[k].floating && prev[k].dockZone === zone)
        .sort((a, b) => prev[a].order - prev[b].order);
      const at = Math.max(0, Math.min(index, others.length));
      others.splice(at, 0, wid);
      const next = { ...prev };
      others.forEach((k, i) => {
        next[k] = k === wid
          ? { ...next[k], order: i * 10, floating: false, dockZone: zone, collapsed: false }
          : { ...next[k], order: i * 10 };
      });
      return next;
    });
  }, [hiddenPanels, railDrawer]);

  const setWinFor = useCallback(
    (id: WindowId) => (s: FloatingWinRect) =>
      setWinStates((p) => ({ ...p, [id]: { ...s, z: Math.max(p[id].z, s.z) } })),
    []
  );

  const handleClearSelection = useCallback(() => {
    if (!doc || !activeLayer || activeLayer.locked || activeLayer.locks.pixels || activeLayer.type === 'group' || activeLayer.type === 'adjustment') return;
    const ctx = activeLayer.canvas.getContext('2d', { willReadFrequently: true })!;
    if (!doc.selection) ctx.clearRect(0, 0, doc.width, doc.height);
    else {
      const img = ctx.getImageData(0, 0, doc.width, doc.height);
      for (let i = 0; i < doc.selection.data.length; i++) if (doc.selection.data[i] > 0) img.data[i * 4 + 3] = Math.round(img.data[i * 4 + 3] * (1 - doc.selection.data[i] / 255));
      ctx.putImageData(img, 0, 0);
    }
    updateDoc((d) => commitHistory(d, doc.selection ? 'Clear Selection' : 'Clear Layer', activeLayer.id));
  }, [doc, activeLayer, updateDoc, commitHistory]);

  const handleFillPrimary = useCallback(() => {
    if (!doc || !activeLayer || activeLayer.locked) return;
    const target = doc.editingMask && activeLayer.mask ? activeLayer.mask : activeLayer.canvas;
    const ctx = target.getContext('2d', { willReadFrequently: true })!;
    if (!doc.selection) {
      ctx.fillStyle = primaryColor; ctx.fillRect(0, 0, doc.width, doc.height);
    } else {
      const orig = ctx.getImageData(0, 0, doc.width, doc.height);
      const tmp = createCanvas(doc.width, doc.height);
      const tCtx = tmp.getContext('2d', { willReadFrequently: true })!;
      tCtx.fillStyle = primaryColor; tCtx.fillRect(0, 0, doc.width, doc.height);
      const filled = tCtx.getImageData(0, 0, doc.width, doc.height);
      const out = new ImageData(new Uint8ClampedArray(orig.data), doc.width, doc.height);
      for (let i = 0; i < doc.selection.data.length; i++) {
        const m = doc.selection.data[i] / 255; if (m === 0) continue;
        const p = i * 4;
        out.data[p] = Math.round(orig.data[p] * (1 - m) + filled.data[p] * m);
        out.data[p + 1] = Math.round(orig.data[p + 1] * (1 - m) + filled.data[p + 1] * m);
        out.data[p + 2] = Math.round(orig.data[p + 2] * (1 - m) + filled.data[p + 2] * m);
        out.data[p + 3] = Math.round(orig.data[p + 3] * (1 - m) + 255 * m);
      }
      ctx.putImageData(out, 0, 0);
    }
    updateDoc((d) => commitHistory(d, 'Fill Foreground', activeLayer.id));
  }, [doc, activeLayer, primaryColor, updateDoc, commitHistory]);

  const handleLayerViaCopy = useCallback(() => {
    if (!doc || !activeLayer) return;
    if (!doc.selection) { handleDuplicateLayer(); return; }
    const nl = createLayer(doc.width, doc.height, `${activeLayer.name} (Selection)`);
    const srcImg = activeLayer.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, doc.width, doc.height);
    for (let i = 0; i < doc.selection.data.length; i++) {
      srcImg.data[i * 4 + 3] = (srcImg.data[i * 4 + 3] * doc.selection.data[i]) >> 8;
    }
    nl.canvas.getContext('2d')!.putImageData(srcImg, 0, 0);
    insertLayerAboveActive(nl, 'Layer via Copy');
  }, [doc, activeLayer, handleDuplicateLayer, insertLayerAboveActive]);

  const handleCommitTextLayer = useCallback(
    (layerId: string | null, data: TextLayerData, asMask: boolean) => {
      if (!doc) return;
      if (asMask) {
        const tmp = createLayer(doc.width, doc.height, 'tmp');
        renderTextToLayer(tmp, data);
        const px = tmp.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, doc.width, doc.height).data;
        const maskData = new Uint8Array(doc.width * doc.height);
        for (let i = 0; i < maskData.length; i++) maskData[i] = px[i * 4 + 3];
        updateDoc((d) => commitHistory({ ...d, selection: buildSelectionMask(d.width, d.height, maskData) }, 'Type Mask Selection'));
        return;
      }
      if (layerId) {
        updateDoc((d) => {
          const next = d.layers.map((l) => {
            if (l.id !== layerId) return l;
            const copy = { ...l, canvas: cloneCanvas(l.canvas), name: data.text.split('\n')[0].slice(0, 24) || 'Text' };
            renderTextToLayer(copy, data);
            return copy;
          });
          return commitHistory({ ...d, layers: next }, 'Edit Text', layerId);
        });
      } else {
        const nl = createLayer(doc.width, doc.height, data.text.split('\n')[0].slice(0, 24) || 'Text');
        renderTextToLayer(nl, data);
        insertLayerAboveActive(nl, 'Add Text Layer');
      }
    },
    [doc, updateDoc, commitHistory, insertLayerAboveActive]
  );

  const triggerEditTextLayer = useCallback((layerId: string) => {
    setEditTextReq({ layerId, nonce: Date.now() });
    setMiddleTab('properties');
  }, []);

  const handleCreateVectorShape = useCallback(
    (data: VectorShapeData) => {
      if (!doc) return;
      const nl = createLayer(doc.width, doc.height, `Shape (${data.kind})`);
      renderVectorShapeLayer(nl, data);
      insertLayerAboveActive(nl, `Draw ${data.kind}`);
      setMiddleTab('properties');
    },
    [doc, insertLayerAboveActive]
  );

  /* ---------------- Actions & JS Macros ---------------- */
  const handlePlayAction = useCallback(
    (act: EditorAction) => {
      if (!doc) { notify('Open or create a document first!'); return; }
      for (const step of act.steps) {
        if (step.type === 'add-adjustment' && step.payload.kind) {
          handleAddAdjustmentLayer(step.payload.kind as AdjustmentKind, step.payload.params as Record<string, number | string | boolean>);
        } else if (step.type === 'filter' && step.payload.filterId && activeLayer) {
          const out = renderFilterPreview(activeLayer.canvas, step.payload.filterId as FilterId, (step.payload.params as Record<string, number | string | boolean>) || {}, doc.selection);
          activeLayer.canvas.getContext('2d')!.clearRect(0, 0, doc.width, doc.height);
          activeLayer.canvas.getContext('2d')!.drawImage(out, 0, 0);
          updateDoc((d) => commitHistory(d, `Action: ${step.label}`, activeLayer.id));
        } else if (step.type === 'flatten') handleFlattenAll();
      }
      notify(`Completed Action: "${act.name}"`);
    },
    [doc, activeLayer, handleAddAdjustmentLayer, handleFlattenAll, updateDoc, commitHistory, notify]
  );

  const handleRunJsMacro = useCallback(
    (code: string) => {
      if (!doc) return;
      try {
        const api = {
          addAdjustment: (kind: AdjustmentKind, params: Record<string, number | string | boolean> = {}) => handleAddAdjustmentLayer(kind, params),
          applyFilter: (filterId: FilterId, params: Record<string, number | string | boolean> = {}) => {
            if (!activeLayer) return;
            const out = renderFilterPreview(activeLayer.canvas, filterId, params, doc.selection);
            activeLayer.canvas.getContext('2d')!.clearRect(0, 0, doc.width, doc.height);
            activeLayer.canvas.getContext('2d')!.drawImage(out, 0, 0);
            updateDoc((d) => commitHistory(d, `Script: ${filterId}`, activeLayer.id));
          },
          flatten: handleFlattenAll,
          notify,
        };
        new Function('api', code)(api);
      } catch (err) {
        notify(`Script error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [doc, activeLayer, handleAddAdjustmentLayer, handleFlattenAll, updateDoc, commitHistory, notify]
  );

  /* ---------------- Timeline & Exports ---------------- */
  const applyTimelineFrameToDoc = useCallback(
    (index: number) => {
      updateDoc((d) => {
        const frame = d.timelineFrames[index]; if (!frame) return d;
        return {
          ...d, activeFrameIndex: index, revision: d.revision + 1,
          layers: d.layers.map((l) => ({ ...l, visible: frame.layerVisibility[l.id] ?? l.visible, opacity: frame.layerOpacity[l.id] ?? l.opacity })),
        };
      });
    },
    [updateDoc]
  );

  const handleExportAnimatedGif = useCallback(() => {
    if (!doc) return;
    const frames = doc.timelineFrames.map((f) => ({
      canvas: flattenDocumentToCanvas({ ...doc, layers: doc.layers.map((l) => ({ ...l, visible: f.layerVisibility[l.id] ?? l.visible, opacity: f.layerOpacity[l.id] ?? l.opacity })) }),
      delayMs: f.delayMs,
    }));
    triggerDownload(encodeAnimatedGif(frames, 0), `${doc.name.replace(/\.[^.]+$/, '')}_anim.gif`);
    notify(`Exported ${frames.length}-frame Animated GIF!`);
  }, [doc, notify]);

  const handleExportWebm = useCallback(async () => {
    if (!doc || typeof MediaRecorder === 'undefined') return;
    const stage = createCanvas(doc.width, doc.height);
    const rec = new MediaRecorder(stage.captureStream(30), { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    rec.onstop = () => { triggerDownload(new Blob(chunks, { type: 'video/webm' }), `${doc.name.replace(/\.[^.]+$/, '')}.webm`); notify('Exported WebM Video!'); };
    rec.start();
    for (const f of doc.timelineFrames) {
      compositeDocument({ ...doc, layers: doc.layers.map((l) => ({ ...l, visible: f.layerVisibility[l.id] ?? l.visible, opacity: f.layerOpacity[l.id] ?? l.opacity })) }, stage);
      await new Promise((r) => setTimeout(r, Math.max(100, f.delayMs)));
    }
    rec.stop();
  }, [doc, notify]);

  const handleStartTutorialLesson = useCallback(
    (lesson: TutorialLesson) => {
      setShowLandingHub(false);
      setCoachState({ lesson, stepIdx: 0 });
      if (!doc || lesson.id === 'tour') {
        openOrCreateDoc(createSampleDocument());
      }
      if (lesson.id === 'masks') { handleSelectTool('brush'); setPrimaryColor('#000000'); setSecondaryColor('#ffffff'); }
      else if (lesson.id === 'selections') handleSelectTool('quick-select');
      else if (lesson.id === 'adjustments') setShowCameraRaw(true);
      else if (lesson.id === 'retouch') handleSelectTool('spot-heal');
      else if (lesson.id === 'paint-vector-type') { handleSelectTool('brush'); setToolSettings((s) => ({ ...s, symmetryMode: 'mandala', symmetryCount: 6 })); setRailDrawer('brush'); }
      else if (lesson.id === 'liquify-timeline-export') setShowTimeline(true);
    },
    [doc, openOrCreateDoc, handleSelectTool]
  );

  /* ---------------- RIGHT-CLICK CONTEXT MENUS (Canvas & Layers!) ---------------- */
  const openCanvasContextMenu = useCallback(
    (clientX: number, clientY: number) => {
      if (!doc) return;
      const paintTools: ToolId[] = ['brush', 'eraser', 'clone', 'spot-heal', 'heal', 'blur-brush', 'sharpen-brush', 'smudge', 'dodge', 'burn', 'sponge'];
      const isPaintTool = paintTools.includes(activeTool);

      // Authentic Photoshop right-click Brush Size / Hardness quick popover!
      const customTop = isPaintTool ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--m3-primary)' }}>{TOOL_META[activeTool].name} Quick Settings</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Size</span>
            <span>{activeTool === 'eraser' ? toolSettings.eraserSize : toolSettings.brushSize}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={250}
            value={activeTool === 'eraser' ? toolSettings.eraserSize : toolSettings.brushSize}
            onChange={(e) => {
              const v = Number(e.target.value);
              setToolSettings((s) => ({ ...s, brushSize: v, eraserSize: v, cloneSize: v, healSize: v, retouchSize: v }));
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Hardness</span>
            <span>{activeTool === 'eraser' ? toolSettings.eraserHardness : toolSettings.brushHardness}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={activeTool === 'eraser' ? toolSettings.eraserHardness : toolSettings.brushHardness}
            onChange={(e) => {
              const v = Number(e.target.value);
              setToolSettings((s) => ({ ...s, brushHardness: v, eraserHardness: v, cloneHardness: v }));
            }}
          />
        </div>
      ) : undefined;

      const items: ContextMenuItem[] = [];
      if (doc.selection) {
        items.push(
          { type: 'header', label: 'Selection' },
          { label: 'Deselect', shortcut: 'Ctrl+D', onClick: () => updateDoc((d) => ({ ...d, selection: null })) },
          { label: 'Select Inverse', shortcut: 'Ctrl+Shift+I', onClick: () => updateDoc((d) => ({ ...d, selection: invertSelection(d.selection, d.width, d.height) })) },
          { label: 'Select and Mask…', shortcut: 'Ctrl+Alt+R', onClick: () => setShowSelectAndMask(true) },
          { label: 'Content-Aware Fill', shortcut: 'Shift+F5', onClick: handleContentAwareFill },
          { label: 'Layer via Copy', shortcut: 'Ctrl+J', onClick: handleLayerViaCopy },
          { label: 'Fill with Foreground', shortcut: 'Alt+Bksp', onClick: handleFillPrimary },
          { label: 'Crop to Selection', onClick: () => doc.selection?.bounds && updateDoc((d) => cropDocumentLayers(d, d.selection!.bounds!)) },
          { type: 'sep' }
        );
      }

      if (activeLayer?.type === 'text') {
        items.push({ label: 'Edit Text Layer', onClick: () => triggerEditTextLayer(activeLayer.id) }, { type: 'sep' });
      }

      items.push(
        { label: 'Free Transform (Scale / Rotate / Warp)', shortcut: 'Ctrl+T', onClick: handleStartFreeTransform },
        { label: 'Duplicate Layer', shortcut: 'Ctrl+J', onClick: handleDuplicateLayer },
        { label: 'New Layer', shortcut: 'Ctrl+Shift+N', onClick: handleAddLayer },
        { label: 'Layer Styles (fx) & Blend If…', onClick: () => activeLayer && setLayerStylesBackup(JSON.parse(JSON.stringify(activeLayer.styles))) },
        { label: activeLayer?.mask ? 'Remove Layer Mask' : 'Add Layer Mask', onClick: handleToggleMask },
        { type: 'sep' },
        { label: 'Copy', shortcut: 'Ctrl+C', onClick: () => activeLayer && copyCanvasToClipboards(activeLayer.canvas, 'Copied layer.') },
        { label: 'Paste as New Layer', shortcut: 'Ctrl+V', onClick: handlePasteAction },
        { label: 'Flip Layer Horizontal', onClick: () => updateDoc((d) => flipActiveLayer(d, 'h')) },
        { label: 'Flip Layer Vertical', onClick: () => updateDoc((d) => flipActiveLayer(d, 'v')) },
        { type: 'sep' },
        { label: 'Fit on Screen', shortcut: 'Ctrl+0', onClick: () => fitZoomToWindow() },
        { label: 'Actual Pixels (100%)', shortcut: 'Ctrl+1', onClick: () => updateDoc((d) => ({ ...d, zoom: 1, panX: 0, panY: 0 })) }
      );

      setCtxMenu({ x: clientX, y: clientY, items, customTop });
    },
    [
      doc, activeTool, activeLayer, toolSettings, updateDoc, handleContentAwareFill, handleLayerViaCopy,
      handleFillPrimary, triggerEditTextLayer, handleStartFreeTransform, handleDuplicateLayer, handleAddLayer,
      handleToggleMask, copyCanvasToClipboards, handlePasteAction, fitZoomToWindow,
    ]
  );

  const openLayerContextMenu = useCallback(
    (layerId: string, clientX: number, clientY: number) => {
      if (!doc) return;
      const l = doc.layers.find((x) => x.id === layerId);
      if (!l) return;
      const items: ContextMenuItem[] = [
        ...(l.type === 'text' ? [{ label: 'Edit Text on Canvas', onClick: () => triggerEditTextLayer(l.id) }, { type: 'sep' as const }] : []),
        { label: 'Blending Options / Layer Styles (fx)…', onClick: () => setLayerStylesBackup(JSON.parse(JSON.stringify(l.styles))) },
        { label: 'Duplicate Layer', shortcut: 'Ctrl+J', onClick: handleDuplicateLayer },
        { label: 'New Layer Above', shortcut: 'Ctrl+Shift+N', onClick: handleAddLayer },
        { type: 'sep' },
        { label: l.clippingMask ? 'Release Clipping Mask' : 'Create Clipping Mask', shortcut: 'Ctrl+Alt+G', onClick: () => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((x) => (x.id === l.id ? { ...x, clippingMask: !x.clippingMask } : x)) }, 'Clipping Mask')) },
        { label: l.mask ? 'Remove Layer Mask' : 'Add Layer Mask', onClick: handleToggleMask },
        { label: 'Convert to Smart Object', disabled: l.type === 'smart', onClick: handleConvertSmartObject },
        { label: 'Rasterize Layer', disabled: l.type === 'raster', onClick: () => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((x) => (x.id === l.id ? { ...x, type: 'raster', textData: undefined, vectorData: undefined, smartSourceCanvas: undefined, smartFilters: undefined } : x)) }, 'Rasterize')) },
        { type: 'sep' },
        { label: 'Merge Down', shortcut: 'Ctrl+E', onClick: handleMergeDown },
        { label: 'Flatten Image', shortcut: 'Ctrl+Shift+F', onClick: handleFlattenAll },
        { type: 'sep' },
        { label: 'Delete Layer', danger: true, disabled: doc.layers.length <= 1, onClick: handleDeleteLayer },
      ];
      setCtxMenu({ x: clientX, y: clientY, items });
    },
    [
      doc, triggerEditTextLayer, handleDuplicateLayer, handleAddLayer, updateDoc, commitHistory,
      handleToggleMask, handleConvertSmartObject, handleMergeDown, handleFlattenAll, handleDeleteLayer,
    ]
  );

  const handleSaveToLocalVault = useCallback(async () => {
    if (!doc) return;
    try {
      await saveDocumentToVault(doc);
      updateDoc((d) => ({ ...d, dirty: false }));
      await refreshSavedMedia();
      notify(`Saved "${doc.name}" to Local Media Library!`);
    } catch (err) {
      notify(`Local save failed: ${err instanceof Error ? err.message : 'Storage full'}`);
    }
  }, [doc, updateDoc, refreshSavedMedia, notify]);

  const discardAllAndGoHome = useCallback(() => {
    setShowHomeConfirm(false);
    setActiveFilter(null);
    setActiveTransform(null);
    setLayerStylesBackup(null);
    setShowCameraRaw(false);
    setShowLiquify(false);
    setShowSelectAndMask(false);
    setShowColorRange(false);
    setShowExportModal(false);
    setShowSaveForWebModal(false);
    setShowResizeModal(false);
    setShowCanvasSizeModal(false);
    setShowCsvModal(false);
    setShowScriptModal(false);
    setShowTimeline(false);
    setCtxMenu(null);
    setShowLauncherWin(false);
    setMobileStudioOpen(false);
    setDocuments([]);
    setActiveDocId('');
    setShowLandingHub(true);
    refreshSavedMedia();
  }, [refreshSavedMedia]);

  const handleSaveAndGoHome = useCallback(async () => {
    setSavingBeforeHome(true);
    try {
      const toSave = documents.filter((d) => d.dirty);
      const targets = toSave.length > 0 ? toSave : doc ? [doc] : [];
      for (const item of targets) {
        await saveDocumentToVault(item);
      }
      await refreshSavedMedia();
      discardAllAndGoHome();
      notify(
        targets.length === 1
          ? `Saved "${targets[0].name}" to Saved Media!`
          : `Saved ${targets.length} projects to Saved Media!`
      );
    } catch (err) {
      notify(`Save failed: ${err instanceof Error ? err.message : 'Storage full'}`);
    } finally {
      setSavingBeforeHome(false);
    }
  }, [documents, doc, refreshSavedMedia, discardAllAndGoHome, notify]);

  /* ---------------- Menu Actions ---------------- */
  const menuActions: MenuActions = useMemo(
    () => ({
      onGoHome: () => {
        setShowLauncherWin(false);
        setMobileStudioOpen(false);
        if (showLandingHub || documents.length === 0) {
          setShowLandingHub(true);
          refreshSavedMedia();
          return;
        }
        const hasUnsaved = documents.some((d) => d.dirty) || Boolean(activeFilter || activeTransform);
        if (hasUnsaved) {
          setShowHomeConfirm(true);
          return;
        }
        discardAllAndGoHome();
      },
      onToggleMobileStudio: () => setMobileStudioOpen((v) => !v),
      onSaveLocalVault: handleSaveToLocalVault,
      onNew: () => setShowNewModal(true),
      onOpenFile: () => fileInputRef.current?.click(),
      onOpenAsLayer: () => layerFileInputRef.current?.click(),
      onOpenSample: () => openOrCreateDoc(createSampleDocument()),
      onExport: () => doc && setShowExportModal(true),
      onSaveForWeb: () => doc && setShowSaveForWebModal(true),
      onQuickSavePsd: async () => {
        if (!doc) return;
        const { blob } = await exportDocumentBlob(doc, 'psd');
        triggerDownload(blob, `${doc.name.replace(/\.[^.]+$/, '')}.psd`);
        updateDoc((d) => ({ ...d, dirty: false }));
        notify('Saved layered .psd file!');
      },
      onQuickSavePxe: async () => {
        if (!doc) return;
        const { blob } = await exportDocumentBlob(doc, 'pxe');
        triggerDownload(blob, `${doc.name.replace(/\.[^.]+$/, '')}.pxe`);
        updateDoc((d) => ({ ...d, dirty: false }));
        notify('Saved PixlEdit (.pxe) project!');
      },
      onGenerateAssets: async () => {
        if (!doc) return;
        const named = doc.layers.filter((l) => /\.(png|jpg|jpeg|webp)$/i.test(l.name));
        if (named.length === 0) { notify('Rename any layer to end in .png, .jpg, or .webp first.'); return; }
        for (const l of named) {
          const ext = l.name.split('.').pop()!.toLowerCase();
          const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
          const blob = await new Promise<Blob | null>((r) => l.canvas.toBlob(r, mime, 0.92));
          if (blob) triggerDownload(blob, l.name);
        }
        notify(`Generated ${named.length} asset(s)!`);
      },
      onExportSlices: async () => {
        if (!doc || doc.slices.length === 0) { notify('Use the Slice Tool (under Crop C) first.'); return; }
        const flat = flattenDocumentToCanvas(doc);
        for (let i = 0; i < doc.slices.length; i++) {
          const sl = doc.slices[i];
          const c = createCanvas(sl.w, sl.h); c.getContext('2d')!.drawImage(flat, sl.x, sl.y, sl.w, sl.h, 0, 0, sl.w, sl.h);
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
          if (blob) triggerDownload(blob, `${doc.name.replace(/\.[^.]+$/, '')}_slice_${i + 1}.png`);
        }
      },
      onOpenBatch: () => setShowBatchModal(true),
      onOpenCsv: () => doc && setShowCsvModal(true),
      onOpenScript: () => doc && setShowScriptModal(true),
      onUndo: handleUndo,
      onRedo: handleRedo,
      onCopy: () => activeLayer && copyCanvasToClipboards(activeLayer.canvas, 'Copied layer.'),
      onCopyMerged: () => doc && copyCanvasToClipboards(flattenDocumentToCanvas(doc), 'Copied merged image.'),
      onPaste: handlePasteAction,
      onContentAwareFill: handleContentAwareFill,
      onFillWithPrimary: handleFillPrimary,
      onClearSelectionArea: handleClearSelection,
      onStartFreeTransform: handleStartFreeTransform,
      onResizeImage: () => doc && setShowResizeModal(true),
      onCanvasSize: () => doc && setShowCanvasSizeModal(true),
      onCropToSelection: () => { if (doc?.selection?.bounds) updateDoc((d) => cropDocumentLayers(d, d.selection!.bounds!)); },
      onTrimTransparent: () => { if (!doc) return; const b = getLayerContentBounds(flattenDocumentToCanvas(doc)); if (b) updateDoc((d) => cropDocumentLayers(d, b)); },
      onTransformDoc: (op) => doc && updateDoc((d) => transformDocumentAll(d, op)),
      onSetColorMode: (colorMode: ColorMode) => doc && updateDoc((d) => ({ ...d, colorMode, revision: d.revision + 1 })),
      onSetBitDepth: (bitDepth: BitDepth) => doc && updateDoc((d) => ({ ...d, bitDepth })),
      onToggleGamutWarning: () => doc && updateDoc((d) => ({ ...d, gamutWarning: !d.gamutWarning, revision: d.revision + 1 })),
      onAddLayer: handleAddLayer,
      onAddGroup: handleAddGroup,
      onAddArtboard: () => doc && updateDoc((d) => ({ ...d, artboards: [...d.artboards, { id: genId('ab'), name: `Artboard ${d.artboards.length + 1}`, x: 40 + d.artboards.length * 30, y: 40 + d.artboards.length * 30, w: Math.min(600, d.width - 80), h: Math.min(480, d.height - 80), bgColor: '#ffffff' }] })),
      onAddFillLayer: handleAddFillLayer,
      onAddAdjustmentLayer: handleAddAdjustmentLayer,
      onConvertSmartObject: handleConvertSmartObject,
      onDuplicateLayer: handleDuplicateLayer,
      onDeleteLayer: handleDeleteLayer,
      onToggleClippingMask: () => doc && updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === d.activeLayerId ? { ...l, clippingMask: !l.clippingMask } : l)) }, 'Clipping Mask')),
      onToggleMask: handleToggleMask,
      onOpenLayerStyles: () => { if (activeLayer) setLayerStylesBackup(JSON.parse(JSON.stringify(activeLayer.styles))); },
      onRasterizeLayer: () => doc && updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === d.activeLayerId ? { ...l, type: 'raster', textData: undefined, vectorData: undefined, smartSourceCanvas: undefined, smartFilters: undefined } : l)) }, 'Rasterize')),
      onMergeDown: handleMergeDown,
      onFlattenAll: handleFlattenAll,
      onFlipLayer: (axis) => doc && updateDoc((d) => flipActiveLayer(d, axis)),
      onImageStack: (mode) => { if (!doc) return; insertLayerAboveActive(computeImageStackLayer(doc, mode), `Stack (${mode})`); },
      onFrequencySeparation: handleFrequencySeparation,
      onOpenFilter: (id) => {
        if (!doc || !activeLayer || activeLayer.locked) { notify('Open a document and unlock active layer first.'); return; }
        setActiveTransform(null);
        setActiveFilter({ id, params: getDefaultFilterParams(id), splitEnabled: false, holdingCompare: false });
      },
      onOpenCameraRaw: () => doc && setShowCameraRaw(true),
      onOpenLiquify: () => doc && setShowLiquify(true),
      onInstantAdj: (kind) => {
        if (!doc || !activeLayer || activeLayer.locked) return;
        const out = applyInstantAdjustment(activeLayer.canvas, kind, doc.selection);
        activeLayer.canvas.getContext('2d')!.clearRect(0, 0, doc.width, doc.height);
        activeLayer.canvas.getContext('2d')!.drawImage(out, 0, 0);
        updateDoc((d) => commitHistory(d, `Adjustment: ${kind}`, activeLayer.id));
      },
      onSelectAll: () => doc && updateDoc((d) => ({ ...d, selection: createSelectAll(d.width, d.height) })),
      onDeselect: () => doc && updateDoc((d) => ({ ...d, selection: null })),
      onInvertSelection: () => doc && updateDoc((d) => ({ ...d, selection: invertSelection(d.selection, d.width, d.height) })),
      onOpenColorRange: () => doc && setShowColorRange(true),
      onFocusAreaSelect: () => doc && updateDoc((d) => commitHistory({ ...d, selection: createFocusAreaSelection(flattenDocumentToCanvas(d), 18) }, 'Focus Area')),
      onOpenSelectAndMask: () => doc?.selection && setShowSelectAndMask(true),
      onSelectBorder: () => doc?.selection && updateDoc((d) => commitHistory({ ...d, selection: borderSelection(d.selection!, 8) }, 'Border Selection')),
      onToggleQuickMask: () => doc && updateDoc((d) => ({ ...d, quickMaskMode: !d.quickMaskMode })),
      onZoomIn: () => doc && updateDoc((d) => ({ ...d, zoom: clamp(d.zoom * 1.25, 0.05, 32) })),
      onZoomOut: () => doc && updateDoc((d) => ({ ...d, zoom: clamp(d.zoom / 1.25, 0.05, 32) })),
      onZoomFit: () => fitZoomToWindow(),
      onZoomReset: () => doc && updateDoc((d) => ({ ...d, zoom: 1, panX: 0, panY: 0 })),
      onToggleGrid: () => setShowGrid((v) => !v),
      onToggleRulers: () => setShowRulers((v) => !v),
      onToggleTimeline: () => setShowTimeline((v) => !v),
      onOpenRailDrawer: (d) => { setRailDrawer((cur) => (cur === d ? null : d)); bringWindowToFront('drawer'); },
      onOpenTutorial: () => setShowTutorialModal(true),
      onOpenShortcuts: () => setShowShortcutsModal(true),
      onOpenAbout: () => setShowAboutModal(true),
      onOpenQuickSearch: () => setShowQuickSearch(true),
      onOpenSettings: () => setShowSettingsModal(true),
      onResetWindowLayout: () => {
        setWinStates(createDefaultWindows());
        setHiddenPanels({ color: false, adjustments: false, layers: false });
        try { localStorage.removeItem(WIN_LAYOUT_KEY); } catch { /* ignore */ }
        notify('Reset all module windows back to right dock.');
      },
      onToggleStudioWindow: (win: 'color' | 'adjustments' | 'layers' | 'history') => {
        if (win === 'history') {
          setRailDrawer((cur) => (cur === 'history' ? null : 'history'));
          bringWindowToFront('drawer');
          return;
        }
        setHiddenPanels((prev) => ({ ...prev, [win]: !prev[win] }));
        bringWindowToFront(win);
      },
    }),
    [
      doc, documents, showLandingHub, activeFilter, activeTransform, activeLayer, openOrCreateDoc, updateDoc, commitHistory, fitZoomToWindow, notify,
      handleUndo, handleRedo, copyCanvasToClipboards, handlePasteAction, handleContentAwareFill,
      handleFillPrimary, handleClearSelection, handleStartFreeTransform, handleAddLayer, handleAddGroup,
      handleAddFillLayer, handleAddAdjustmentLayer, handleConvertSmartObject, handleDuplicateLayer,
      handleDeleteLayer, handleToggleMask, handleMergeDown, handleFlattenAll, insertLayerAboveActive,
      handleFrequencySeparation, bringWindowToFront, handleSaveToLocalVault, discardAllAndGoHome, refreshSavedMedia,
    ]
  );

  /* ---------------- Global Keyboard Shortcuts ---------------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'F1') { e.preventDefault(); setShowTutorialModal((v) => !v); return; }
      if (e.code === 'Space' && !typing && target?.tagName !== 'BUTTON' && !showLandingHub && doc) { e.preventDefault(); setSpacePanning(true); return; }
      if (activeTransform && !typing) {
        if (e.key === 'Enter') { e.preventDefault(); handleCommitTransform(); return; }
        if (e.key === 'Escape') { e.preventDefault(); setActiveTransform(null); return; }
      }
      if (typing) return;
      // Block canvas shortcuts while any dialog is open, and on Home (no canvas)
      if (document.querySelector('.ps-modal-backdrop, .px-draggable-dialog, .px-gimp-splash-backdrop')) return;
      if ((showLandingHub || !doc) && !((e.ctrlKey || e.metaKey) && ['n', 'o', 'v', ','].includes(e.key.toLowerCase()))) return;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod) {
        if (e.key === ',') { e.preventDefault(); setShowSettingsModal(true); return; }
        if (key === 'z' && !e.shiftKey) { e.preventDefault(); handleUndo(); return; }
        if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); handleRedo(); return; }
        if (key === 'f' && !e.shiftKey) { e.preventDefault(); setShowQuickSearch(true); return; }
        if (key === 'f' && e.shiftKey) { e.preventDefault(); handleFlattenAll(); return; }
        if (key === 'n' && e.shiftKey) { e.preventDefault(); handleAddLayer(); return; }
        if (key === 'n') { e.preventDefault(); setShowNewModal(true); return; }
        if (key === 'o') { e.preventDefault(); fileInputRef.current?.click(); return; }
        if (key === 's' && e.altKey && e.shiftKey) { e.preventDefault(); if (doc) setShowSaveForWebModal(true); return; }
        if (key === 's' && e.shiftKey) { e.preventDefault(); if (doc) setShowExportModal(true); return; }
        if (key === 's') { e.preventDefault(); if (doc) handleSaveToLocalVault(); return; }
        if (key === 'c' && e.shiftKey) { e.preventDefault(); menuActions.onCopyMerged(); return; }
        if (key === 'c') { e.preventDefault(); menuActions.onCopy(); return; }
        if (key === 'a' && e.shiftKey) { e.preventDefault(); if (doc) setShowCameraRaw(true); return; }
        if (key === 'a') { e.preventDefault(); menuActions.onSelectAll(); return; }
        if (key === 'd') { e.preventDefault(); menuActions.onDeselect(); return; }
        if (key === 'x' && e.shiftKey) { e.preventDefault(); if (doc) setShowLiquify(true); return; }
        if (key === 'i' && e.shiftKey) { e.preventDefault(); menuActions.onInvertSelection(); return; }
        if (key === 'i' && e.altKey) { e.preventDefault(); if (doc) setShowResizeModal(true); return; }
        if (key === 'i') { e.preventDefault(); menuActions.onInstantAdj('invert'); return; }
        if (key === 'j') { e.preventDefault(); handleLayerViaCopy(); return; }
        if (key === 'g' && e.altKey) { e.preventDefault(); menuActions.onToggleClippingMask(); return; }
        if (key === 'g') { e.preventDefault(); handleAddGroup(); return; }
        if (key === 'e') { e.preventDefault(); handleMergeDown(); return; }
        if (key === 't') { e.preventDefault(); handleStartFreeTransform(); return; }
        if (key === 'u') { e.preventDefault(); menuActions.onOpenFilter('hue-saturation'); return; }
        if (key === 'l' && e.shiftKey) { e.preventDefault(); menuActions.onInstantAdj('auto-level'); return; }
        if (key === 'l') { e.preventDefault(); menuActions.onOpenFilter('levels'); return; }
        if (key === 'm') { e.preventDefault(); menuActions.onOpenFilter('curves'); return; }
        if (key === 'b') { e.preventDefault(); menuActions.onOpenFilter('color-balance'); return; }
        if (key === 'r' && e.altKey) { e.preventDefault(); if (doc?.selection) setShowSelectAndMask(true); return; }
        if (key === 'r') { e.preventDefault(); setShowRulers((v) => !v); return; }
        if (key === '0') { e.preventDefault(); menuActions.onZoomFit(); return; }
        if (key === '1') { e.preventDefault(); menuActions.onZoomReset(); return; }
        if (key === '=' || key === '+') { e.preventDefault(); menuActions.onZoomIn(); return; }
        if (key === '-') { e.preventDefault(); menuActions.onZoomOut(); return; }
        return;
      }

      if (e.shiftKey && e.key === 'F5') { e.preventDefault(); handleContentAwareFill(); return; }
      if (e.altKey && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); handleFillPrimary(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); handleClearSelection(); return; }

      if (key === 'x') { setPrimaryColor(secondaryColor); setSecondaryColor(primaryColor); return; }
      if (key === 'd') { setPrimaryColor('#000000'); setSecondaryColor('#ffffff'); return; }
      if (key === 'q') { menuActions.onToggleQuickMask(); return; }
      if (e.key === '?') { setShowShortcutsModal((v) => !v); return; }
      if (e.key === '[') { setToolSettings((s) => ({ ...s, brushSize: Math.max(1, s.brushSize - 4), eraserSize: Math.max(1, s.eraserSize - 4), healSize: Math.max(4, s.healSize - 4) })); return; }
      if (e.key === ']') { setToolSettings((s) => ({ ...s, brushSize: Math.min(250, s.brushSize + 4), eraserSize: Math.min(250, s.eraserSize + 4), healSize: Math.min(180, s.healSize + 4) })); return; }

      const shortcutMap: Record<string, ToolId> = {
        v: 'move', m: 'rect-select', l: 'lasso', w: 'quick-select', c: 'crop', i: 'eyedropper',
        j: 'spot-heal', b: 'brush', s: 'clone', y: 'history-brush', e: 'eraser', g: 'gradient',
        r: 'blur-brush', o: 'dodge', p: 'pen', t: 'text', a: 'path-select', u: 'shape', h: 'hand', z: 'zoom',
      };
      if (shortcutMap[key]) handleSelectTool(shortcutMap[key]);
    };

    const onKeyUp = (e: KeyboardEvent) => { if (e.code === 'Space') setSpacePanning(false); };
    const onBlur = () => setSpacePanning(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); };
  }, [
    showLandingHub, handleSaveToLocalVault,
    doc, activeTransform, primaryColor, secondaryColor, handleCommitTransform, handleUndo, handleRedo,
    handleFlattenAll, handleAddLayer, handleAddGroup, handleLayerViaCopy, handleMergeDown,
    handleStartFreeTransform, handleContentAwareFill, handleFillPrimary, handleClearSelection, handleSelectTool, menuActions,
  ]);

  const activeToolMeta = hoveredTool || TOOL_META[activeTool];
  const drawerTitleMap: Record<Exclude<RailDrawerId, null>, string> = {
    history: 'History',
    brush: 'Brush Settings & Presets',
    character: 'Character & Typography',
    clone: 'Clone Source',
    actions: 'Actions & Automation',
  };

  // Live magnetic snap targets for floating module windows
  const floatingSnapTargets: SnapRect[] = useMemo(() => {
    const ids: WindowId[] = ['color', 'adjustments', 'layers', 'drawer'];
    return ids
      .filter((id) => (id !== 'drawer' || Boolean(railDrawer)) && winStates[id].floating)
      .map((id) => ({
        id,
        x: winStates[id].x,
        y: winStates[id].y,
        w: winStates[id].w,
        h: winStates[id].collapsed ? 42 : winStates[id].h,
      }));
  }, [winStates, railDrawer]);

  const renderStudioModule = (id: WindowId, inBottomDock = false) => {
    const bottomStyle: React.CSSProperties = { flex: '1 1 260px', minWidth: 240, height: '100%' };
    if (id === 'drawer') {
      if (!railDrawer) return null;
      return (
        <DraggableWindow
          key="drawer"
          id="drawer"
          title={drawerTitleMap[railDrawer]}
          state={winStates.drawer}
          snapTargets={floatingSnapTargets}
          onChangeState={setWinFor('drawer')}
          onDragHoverDock={setHoverDock}
          onDropDock={handleDropDock}
          onBringToFront={() => bringWindowToFront('drawer')}
          onClose={() => setRailDrawer(null)}
          dockedStyle={inBottomDock ? bottomStyle : { flex: '1 1 240px', minHeight: 160 }}
        >
          <RailDrawers
            hideHeader
            activeDrawer={railDrawer}
            onClose={() => setRailDrawer(null)}
            doc={doc || emptyFallbackDoc}
            toolSettings={toolSettings}
            onChangeToolSettings={(patch) => setToolSettings((s) => ({ ...s, ...patch }))}
            customPresets={customPresets}
            onSaveBrushPreset={(name) => {
              setCustomPresets((p) => [...p, { id: genId('br'), name: name.trim() || 'Brush', size: toolSettings.brushSize, hardness: toolSettings.brushHardness, opacity: toolSettings.brushOpacity, flow: toolSettings.brushFlow, dynamics: { ...toolSettings.brushDynamics } }]);
              notify(`Saved brush "${name}"`);
            }}
            onApplyBrushPreset={(pr) => {
              setToolSettings((s) => ({ ...s, brushSize: pr.size, brushHardness: pr.hardness, brushOpacity: pr.opacity, brushFlow: pr.flow, brushDynamics: { ...pr.dynamics } }));
              handleSelectTool('brush');
            }}
            onJumpHistory={handleJumpHistory}
            onUndo={handleUndo}
            onRedo={handleRedo}
            actions={actionsList}
            isRecording={isRecording}
            recordingStepsCount={recordedSteps.length}
            onStartRecord={() => { setRecordedSteps([]); setIsRecording(true); notify('Recording Action…'); }}
            onStopRecord={(name) => {
              setIsRecording(false);
              if (recordedSteps.length > 0) setActionsList((p) => [{ id: genId('act'), name, steps: recordedSteps }, ...p]);
              setRecordedSteps([]);
            }}
            onPlayAction={handlePlayAction}
            onDeleteAction={(id) => setActionsList((p) => p.filter((a) => a.id !== id))}
            onOpenBatchModal={() => setShowBatchModal(true)}
            onOpenCsvModal={() => doc && setShowCsvModal(true)}
            onOpenScriptModal={() => doc && setShowScriptModal(true)}
          />
        </DraggableWindow>
      );
    }

    if (id === 'color') {
      return (
        <DraggableWindow
          key="color"
          id="color"
          tourId="color-panel"
          title="Color"
          state={winStates.color}
          snapTargets={floatingSnapTargets}
          onChangeState={setWinFor('color')}
          onDragHoverDock={setHoverDock}
          onDropDock={handleDropDock}
          onBringToFront={() => bringWindowToFront('color')}
          dockedStyle={inBottomDock ? bottomStyle : { flex: '0 0 auto' }}
          headerTabs={
            <div className="ps-panel-tab-list">
              <button className={`ps-panel-tab ${colorTab === 'color' ? 'active' : ''}`} onClick={() => setColorTab('color')}>Color</button>
              <button className={`ps-panel-tab ${colorTab === 'swatches' ? 'active' : ''}`} onClick={() => setColorTab('swatches')}>Swatches</button>
            </div>
          }
        >
          <ColorPanel
            hideHeader
            activeTab={colorTab}
            onChangeTab={setColorTab}
            primaryColor={primaryColor}
            secondaryColor={secondaryColor}
            activeSlot={activeColorSlot}
            onChangeActiveSlot={setActiveColorSlot}
            onChangePrimary={setPrimaryColor}
            onChangeSecondary={setSecondaryColor}
          />
        </DraggableWindow>
      );
    }

    if (id === 'adjustments') {
      return (
        <DraggableWindow
          key="adjustments"
          id="adjustments"
          tourId="adjustments-panel"
          title="Adjustments"
          state={winStates.adjustments}
          snapTargets={floatingSnapTargets}
          onChangeState={setWinFor('adjustments')}
          onDragHoverDock={setHoverDock}
          onDropDock={handleDropDock}
          onBringToFront={() => bringWindowToFront('adjustments')}
          dockedStyle={inBottomDock ? bottomStyle : { flex: '0 1 225px', maxHeight: 245 }}
          headerTabs={
            <div className="ps-panel-tab-list">
              <button className={`ps-panel-tab ${middleTab === 'adjustments' ? 'active' : ''}`} onClick={() => setMiddleTab('adjustments')}>Adjustments</button>
              <button className={`ps-panel-tab ${middleTab === 'properties' ? 'active' : ''}`} onClick={() => setMiddleTab('properties')}>Properties</button>
              <button className={`ps-panel-tab ${middleTab === 'styles' ? 'active' : ''}`} onClick={() => setMiddleTab('styles')}>Styles</button>
            </div>
          }
        >
          {doc ? (
            <AdjustmentsPanel
              hideHeader
              doc={doc}
              activeTab={middleTab}
              onChangeTab={setMiddleTab}
              onAddAdjustmentLayer={(kind) => handleAddAdjustmentLayer(kind)}
              onUpdateAdjustmentParams={(layerId, params) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => (l.id === layerId && l.adjustmentData ? { ...l, adjustmentData: { ...l.adjustmentData, params } } : l)) }))}
              onUpdateFillLayer={(layerId, fillData) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => { if (l.id !== layerId) return l; const copy = { ...l, fillData }; renderFillLayer(copy); return copy; }) }))}
              onUpdateVectorShape={(layerId, data) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => { if (l.id !== layerId) return l; const copy = { ...l }; renderVectorShapeLayer(copy, data); return copy; }) }))}
              onUpdateMaskProps={(layerId, density, feather) => updateDoc((d) => ({ ...d, revision: d.revision + 1, layers: d.layers.map((l) => (l.id === layerId ? { ...l, maskDensity: density, maskFeather: feather } : l)) }))}
              onUpdateTextData={(layerId, patch) => {
                const applyTextPatch = () =>
                  updateDoc((d) => ({
                    ...d, revision: d.revision + 1, dirty: true,
                    layers: d.layers.map((l) => {
                      if (l.id !== layerId || !l.textData) return l;
                      const merged = { ...l.textData, ...patch };
                      const copy = { ...l, name: merged.text.split('\n')[0].slice(0, 24) || 'Text' };
                      renderTextToLayer(copy, merged);
                      return copy;
                    }),
                  }));
                applyTextPatch();
                if (patch.font) {
                  ensureFontLoaded(patch.font).then(applyTextPatch);
                }
              }}
              onEditTextOnCanvas={triggerEditTextLayer}
              onToggleSmartFilter={(layerId, sfId) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => { if (l.id !== layerId) return l; const copy = { ...l, smartFilters: (l.smartFilters || []).map((sf) => (sf.id === sfId ? { ...sf, enabled: !sf.enabled } : sf)) }; renderSmartObjectLayer(copy); return copy; }) }, 'Toggle Smart Filter', layerId))}
              onApplyStylePreset={(patch) => activeLayer && updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === activeLayer.id ? { ...l, styles: { ...l.styles, ...patch, enabled: true } } : l)) }, 'Apply Style Preset', activeLayer.id))}
              onOpenLayerStylesModal={menuActions.onOpenLayerStyles}
            />
          ) : (
            <div style={{ padding: 14, color: 'var(--ps-text-dim)', fontSize: 12 }}>Open or create a document to add live Adjustments and inspect Properties.</div>
          )}
        </DraggableWindow>
      );
    }

    return (
      <DraggableWindow
        key="layers"
        id="layers"
        tourId="layers-panel"
        title="Layers"
        state={winStates.layers}
        snapTargets={floatingSnapTargets}
        onChangeState={setWinFor('layers')}
        onDragHoverDock={setHoverDock}
          onDropDock={handleDropDock}
        onBringToFront={() => bringWindowToFront('layers')}
        dockedStyle={inBottomDock ? bottomStyle : { flex: '1 1 220px' }}
        headerTabs={
          <div className="ps-panel-tab-list">
            <button className={`ps-panel-tab ${layersTab === 'layers' ? 'active' : ''}`} onClick={() => setLayersTab('layers')}>Layers</button>
            <button className={`ps-panel-tab ${layersTab === 'channels' ? 'active' : ''}`} onClick={() => setLayersTab('channels')}>Channels</button>
            <button className={`ps-panel-tab ${layersTab === 'paths' ? 'active' : ''}`} onClick={() => setLayersTab('paths')}>Paths</button>
          </div>
        }
      >
        {doc ? (
          <LayersPanel
            hideHeader
            activeTab={layersTab}
            onChangeTab={setLayersTab}
            doc={doc}
            onSelectLayer={(id, editMask = false) => updateDoc((d) => ({ ...d, activeLayerId: id, editingMask: editMask }))}
            onAddLayer={handleAddLayer}
            onAddGroup={handleAddGroup}
            onAddQuickAdjustmentMenu={() => setMiddleTab('adjustments')}
            onDeleteLayer={handleDeleteLayer}
            onToggleVisibility={(id) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)) }, 'Toggle Visibility', id))}
            onToggleGroupExpand={(id) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, groupExpanded: l.groupExpanded === false ? true : false } : l)) }))}
            onToggleLockMode={(id, mode) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => { if (l.id !== id) return l; if (mode === 'all') { const na = !l.locked; return { ...l, locked: na, locks: { transparent: na, pixels: na, position: na, all: na } }; } const locks = { ...l.locks, [mode]: !l.locks[mode] }; return { ...l, locks, locked: locks.pixels && locks.position && locks.transparent }; }) }))}
            onChangeOpacity={(id, opacity) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => (l.id === id ? { ...l, opacity } : l)) }))}
            onCommitOpacity={() => updateDoc((d) => commitHistory(d, 'Layer Opacity / Fill', d.activeLayerId))}
            onChangeFillOpacity={(id, fillOpacity) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => (l.id === id ? { ...l, fillOpacity } : l)) }))}
            onChangeBlendMode={(id, blendMode: BlendMode) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, blendMode } : l)) }, `Blend: ${blendMode}`, id))}
            onToggleClippingMask={(id) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, clippingMask: !l.clippingMask } : l)) }, 'Clipping Mask', id))}
            onCycleColorTag={(id) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, colorTag: COLOR_TAG_ORDER[(COLOR_TAG_ORDER.indexOf(l.colorTag) + 1) % COLOR_TAG_ORDER.length] } : l)) }))}
            onRenameLayer={(id, name) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, name } : l)) }))}
            onMoveLayer={(id, dir) => updateDoc((d) => { const idx = d.layers.findIndex((l) => l.id === id); const t = dir === 'up' ? idx + 1 : idx - 1; if (idx < 0 || t < 0 || t >= d.layers.length) return d; const next = [...d.layers]; const [it] = next.splice(idx, 1); next.splice(t, 0, it); return commitHistory({ ...d, layers: next }, 'Reorder Layers'); })}
            onToggleMask={handleToggleMask}
            onOpenLayerStyles={menuActions.onOpenLayerStyles}
            onToggleChannel={(ch) => updateDoc((d) => (ch === 'rgb' ? { ...d, channelVis: { r: true, g: true, b: true }, revision: d.revision + 1 } : { ...d, channelVis: { ...d.channelVis, [ch]: !d.channelVis[ch] }, revision: d.revision + 1 }))}
            onLoadChannelSelection={(ch) => updateDoc((d) => commitHistory({ ...d, selection: channelToSelectionMask(ch === 'alpha' && activeLayer ? activeLayer.canvas : flattenDocumentToCanvas(d), ch) }, `Channel Select (${ch})`))}
            onSelectPath={(id) => updateDoc((d) => ({ ...d, activePathId: id }))}
            onStrokePath={(id) => { const p = doc.paths.find((x) => x.id === id); if (!p || !activeLayer || activeLayer.locked) return; renderPathOntoCanvas(activeLayer.canvas.getContext('2d')!, p, 'stroke', primaryColor, toolSettings.brushSize); updateDoc((d) => commitHistory(d, 'Stroke Path', activeLayer.id)); }}
            onFillPath={(id) => { const p = doc.paths.find((x) => x.id === id); if (!p || !activeLayer || activeLayer.locked) return; renderPathOntoCanvas(activeLayer.canvas.getContext('2d')!, p, 'fill', primaryColor); updateDoc((d) => commitHistory(d, 'Fill Path', activeLayer.id)); }}
            onPathToSelection={(id) => { const p = doc.paths.find((x) => x.id === id); if (!p) return; updateDoc((d) => commitHistory({ ...d, selection: pathToSelectionMask(p, d.width, d.height) }, 'Path to Selection')); }}
            onDeletePath={(id) => updateDoc((d) => ({ ...d, paths: d.paths.filter((x) => x.id !== id), activePathId: d.activePathId === id ? null : d.activePathId }))}
            onLayerContextMenu={openLayerContextMenu}
            onEditTextLayer={triggerEditTextLayer}
          />
        ) : (
          <div style={{ padding: 14, color: 'var(--ps-text-dim)', fontSize: 12 }}>No document open. Click New canvas or open an image to begin.</div>
        )}
      </DraggableWindow>
    );
  };

  const activeModuleIds: WindowId[] = ([
    !hiddenPanels.color ? 'color' : null,
    !hiddenPanels.adjustments ? 'adjustments' : null,
    !hiddenPanels.layers ? 'layers' : null,
    railDrawer ? 'drawer' : null,
  ].filter(Boolean) as WindowId[]);
  const byOrder = (a: WindowId, b: WindowId) => winStates[a].order - winStates[b].order;
  const leftDockedIds = activeModuleIds.filter((id) => !winStates[id].floating && winStates[id].dockZone === 'left').sort(byOrder);
  const rightDockedIds = activeModuleIds.filter((id) => !winStates[id].floating && winStates[id].dockZone === 'right').sort(byOrder);
  const bottomDockedIds = activeModuleIds.filter((id) => !winStates[id].floating && winStates[id].dockZone === 'bottom').sort(byOrder);
  const floatingIds = activeModuleIds.filter((id) => winStates[id].floating);

  return (
    <div
      className="ps-app"
      onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setIsDraggingFile(false); }}
      onDrop={(e) => {
        e.preventDefault(); setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) { setShowLandingHub(false); handleFilesOpen(e.dataTransfer.files, false); }
      }}
    >
      {/* Seamless boot cover & smart loader (zero enter flash; smooth 220ms fade-out when ready!) */}
      <WindowTransition open={booting} animateEnter={false} durationMs={220}>
        <SplashScreen onLoaded={handleBootLoaded} />
      </WindowTransition>

      {/* First-Time Material 3 Onboarding Window (cookie `used_before` absent) */}
      <WindowTransition open={showOnboarding}>
        <OnboardingWindow
          accentTheme={settings.accentTheme}
          onChangeAccent={(accentTheme) => setSettings((s) => ({ ...s, accentTheme }))}
          onFinish={(openTutorial) => {
            setUsedBeforeCookie();
            setShowOnboarding(false);
            if (openTutorial) {
              handleStartTutorialLesson(TUTORIAL_LESSONS[0]);
            }
          }}
        />
      </WindowTransition>

      {/* Clean Progress Bar Overlay when loading heavy/4K images or large projects */}
      <WindowTransition open={Boolean(fileProgress)}>
        {fileProgress && (
          <FileProgressOverlay
            title={fileProgress.title}
            status={fileProgress.status}
            progress={fileProgress.progress}
          />
        )}
      </WindowTransition>

      <input ref={fileInputRef} type="file" accept="image/*,.psd,.psb,.pxe" multiple style={{ display: 'none' }} onChange={(e) => { if (e.target.files?.length) { setShowLauncherWin(false); setShowLandingHub(false); handleFilesOpen(e.target.files, false); } e.target.value = ''; }} />
      <input ref={layerFileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { if (e.target.files?.length) handleFilesOpen(e.target.files, true); e.target.value = ''; }} />

      {/* 1. Top Bar (Material 3 Mobile App Bar on phones/tablets, Desktop Paint.NET Menu + Command Bar otherwise) */}
      {isMobileView ? (
        <MobileTopAppBar
          doc={doc}
          isOnLanding={showLandingHub || !doc}
          canUndo={Boolean(doc && doc.historyIndex > 0)}
          canRedo={Boolean(doc && doc.historyIndex < doc.history.length - 1)}
          onGoHome={menuActions.onGoHome}
          onUndo={menuActions.onUndo}
          onRedo={menuActions.onRedo}
          onSave={menuActions.onSaveLocalVault}
          onExport={menuActions.onExport}
          onOpenSettings={menuActions.onOpenSettings}
          onZoomFit={menuActions.onZoomFit}
        />
      ) : (
        <>
          <TopMenuBar
            hasDoc={Boolean(doc && !showLandingHub)}
            isOnLanding={showLandingHub || !doc}
            mobileStudioOpen={mobileStudioOpen}
            canUndo={Boolean(doc && doc.historyIndex > 0)}
            canRedo={Boolean(doc && doc.historyIndex < doc.history.length - 1)}
            hasSelection={Boolean(doc?.selection)}
            colorMode={doc?.colorMode || 'rgb'}
            bitDepth={doc?.bitDepth || 8}
            gamutWarning={Boolean(doc?.gamutWarning)}
            showGrid={showGrid}
            showRulers={showRulers}
            showTimeline={showTimeline}
            openWindows={{
              color: !hiddenPanels.color,
              adjustments: !hiddenPanels.adjustments,
              layers: !hiddenPanels.layers,
              history: railDrawer === 'history',
            }}
            actions={menuActions}
          />

          {/* Paint.NET-style command bar */}
          <div className="ps-commandbar">
            {([
              ['note_add', 'New (Ctrl+N)', menuActions.onNew, false],
              ['folder_open', 'Open (Ctrl+O)', menuActions.onOpenFile, false],
              ['save', 'Save (Ctrl+S)', menuActions.onSaveLocalVault, !doc || showLandingHub],
              ['sep'],
              ['content_copy', 'Copy (Ctrl+C)', menuActions.onCopy, !doc || showLandingHub],
              ['content_paste', 'Paste (Ctrl+V)', menuActions.onPaste, false],
              ['sep'],
              ['undo', 'Undo (Ctrl+Z)', menuActions.onUndo, !doc || showLandingHub || doc.historyIndex <= 0],
              ['redo', 'Redo (Ctrl+Y)', menuActions.onRedo, !doc || showLandingHub || doc.historyIndex >= doc.history.length - 1],
              ['sep'],
              ['zoom_out', 'Zoom out', menuActions.onZoomOut, !doc || showLandingHub],
              ['zoom_in', 'Zoom in', menuActions.onZoomIn, !doc || showLandingHub],
              ['fit_screen', 'Fit to window (Ctrl+0)', menuActions.onZoomFit, !doc || showLandingHub],
              ['sep'],
              ['grid_on', 'Toggle pixel grid', menuActions.onToggleGrid, !doc || showLandingHub],
              ['straighten', 'Toggle rulers (Ctrl+R)', menuActions.onToggleRulers, !doc || showLandingHub],
            ] as Array<[string, string?, (() => void)?, boolean?]>).map((b, i) =>
              b[0] === 'sep' ? (
                <span key={i} className="ps-cmd-sep" />
              ) : (
                <button key={i} type="button" className="ps-cmd-btn" title={b[1]} disabled={b[3]} onClick={b[2]}>
                  <GoogleIcon name={b[0]} size={18} />
                </button>
              )
            )}
          </div>
        </>
      )}

      {/* 2. Tool Options Bar (shown on Desktop or on Mobile when editing a document) */}
      {(!isMobileView || (doc && !showLandingHub)) && (
        <ToolOptionsBar
          activeTool={activeTool}
          settings={toolSettings}
          primaryColor={primaryColor}
          onChangePrimaryColor={setPrimaryColor}
          onChange={(patch) => setToolSettings((s) => ({ ...s, ...patch }))}
          onAlignLayer={handleAlignLayer}
          onStartFreeTransform={handleStartFreeTransform}
          hasSelection={Boolean(doc?.selection)}
          onOpenSelectAndMask={() => doc?.selection && setShowSelectAndMask(true)}
          onDeselect={menuActions.onDeselect}
          onInvertSelection={menuActions.onInvertSelection}
          onContentAwareFill={handleContentAwareFill}
          onOpenBrushSettings={() => { setRailDrawer('brush'); bringWindowToFront('drawer'); }}
          onOpenCloneSource={() => { setRailDrawer('clone'); bringWindowToFront('drawer'); }}
        />
      )}

      {/* 3. Main Studio Workspace */}
      <div className="ps-workspace">
        {!isMobileView && (
          <Toolbox
            activeTool={activeTool}
            slotSelections={slotSelections}
            onSelectTool={handleSelectTool}
            onHoverTool={setHoveredTool}
            primaryColor={primaryColor}
            secondaryColor={secondaryColor}
            onSwapColors={() => { setPrimaryColor(secondaryColor); setSecondaryColor(primaryColor); }}
            onResetColors={() => { setPrimaryColor('#000000'); setSecondaryColor('#ffffff'); }}
            onClickSwatch={setActiveColorSlot}
            quickMaskMode={Boolean(doc?.quickMaskMode)}
            onToggleQuickMask={menuActions.onToggleQuickMask}
          />
        )}

        {/* Dynamic Left Dock (desktop) */}
        {!isMobileView && leftDockedIds.length > 0 && (
          <div className="ps-left-dock" data-dock-zone="left">
            {leftDockedIds.map((id) => renderStudioModule(id))}
          </div>
        )}

        {/* Center Stage: Landing Hub + Local Saved Media OR Active Document Canvas */}
        <div className="ps-center-col" data-tour="canvas-stage">
          {doc && !showLandingHub ? (
            <>
              <DocumentTabs
                documents={documents}
                activeDocId={doc.id}
                onSelect={(id) => { setActiveFilter(null); setActiveTransform(null); setLayerStylesBackup(null); setActiveDocId(id); }}
                onClose={(id) => {
                  const rem = documents.filter((d) => d.id !== id);
                  setActiveFilter(null);
                  setActiveTransform(null);
                  setLayerStylesBackup(null);
                  setDocuments(rem);
                  if (rem.length === 0) {
                    setActiveDocId('');
                    setShowLandingHub(true);
                  } else if (activeDocId === id) {
                    setActiveDocId(rem[0].id);
                  }
                }}
                onNew={() => setShowNewModal(true)}
              />

              <CanvasWorkspace
                doc={doc}
                activeTool={activeTool}
                toolSettings={toolSettings}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                showGrid={showGrid}
                showRulers={showRulers}
                spacePanning={spacePanning}
                animatedAnts={settings.animatedMarchingAnts}
                previewLayerId={activeFilter ? activeLayer?.id : undefined}
                previewCanvas={filterPreviewCanvas}
                filterSplitEnabled={Boolean(activeFilter?.splitEnabled && !activeFilter?.holdingCompare)}
                activeTransform={activeTransform}
                editTextLayerIdRequest={editTextReq}
                onUpdateTransform={setActiveTransform}
                onCommitTransform={handleCommitTransform}
                onCancelTransform={() => setActiveTransform(null)}
                onUpdateZoomPan={(zoom, panX, panY) => updateDoc((d) => ({ ...d, zoom, panX, panY }))}
                onCommitChange={(label, changedId) => updateDoc((d) => commitHistory(d, label, changedId))}
                onSelectLayerById={(id) => updateDoc((d) => ({ ...d, activeLayerId: id, editingMask: false }))}
                onSetSelection={(sel, label) => updateDoc((d) => (label ? commitHistory({ ...d, selection: sel }, label) : { ...d, selection: sel }))}
                onPickColor={(hex, slot) => { if (slot === 'primary') setPrimaryColor(hex); else setSecondaryColor(hex); }}
                onApplyCrop={(rect: Rect) => { updateDoc((d) => cropDocumentLayers(d, rect)); handleSelectTool('move'); }}
                onAddSlice={(rect: Rect) => { updateDoc((d) => ({ ...d, slices: [...d.slices, { id: genId('sl'), name: `slice_${d.slices.length + 1}`, ...rect }] })); notify('Added slice.'); }}
                onCommitTextLayer={handleCommitTextLayer}
                onSyncTextSettings={(td) => {
                  setPrimaryColor(td.color);
                  setToolSettings((s) => ({
                    ...s, textFont: td.font, textSize: td.size, textBold: td.bold, textItalic: td.italic,
                    textUnderline: Boolean(td.underline), textAllCaps: Boolean(td.allCaps), textAlign: td.align,
                    textLeading: td.leading ?? 1.22, textTracking: td.tracking ?? 0, textOutlineWidth: td.outlineWidth,
                    textOutlineColor: td.outlineColor, textBlur: td.blur ?? 0, textGlossy: td.glossy ?? 0,
                    textShadow: td.shadow,
                    textShadowColor: td.shadowColor || '#000000',
                    textShadowOpacity: td.shadowOpacity ?? 65,
                    textShadowBlur: td.shadowBlur ?? 10,
                    textShadowOffsetX: td.shadowOffsetX ?? 4,
                    textShadowOffsetY: td.shadowOffsetY ?? 5,
                    textWarp: td.warp || 'none', textWarpBend: td.warpBend ?? 35,
                  }));
                }}
                onCreateVectorShape={handleCreateVectorShape}
                onUpdatePaths={(paths: VectorPath[], activePathId: string | null) => updateDoc((d) => ({ ...d, paths, activePathId }))}
                onCanvasContextMenu={openCanvasContextMenu}
                onCursorMove={handleCursorMoveDirect}
                onNotify={notify}
                viewportSizeRef={viewportSizeRef}
              />

              {showTimeline && (
                <TimelinePanel
                  doc={doc}
                  onSelectFrame={applyTimelineFrameToDoc}
                  onAddFrame={() => updateDoc((d) => {
                    const vis: Record<string, boolean> = {}, ops: Record<string, number> = {};
                    d.layers.forEach((l) => { vis[l.id] = l.visible; ops[l.id] = l.opacity; });
                    return { ...d, timelineFrames: [...d.timelineFrames, { id: genId('frame'), delayMs: 250, layerVisibility: vis, layerOpacity: ops }], activeFrameIndex: d.timelineFrames.length };
                  })}
                  onDuplicateFrame={() => updateDoc((d) => {
                    const cur = d.timelineFrames[d.activeFrameIndex]; if (!cur) return d;
                    const dup = { ...cur, id: genId('frame'), layerVisibility: { ...cur.layerVisibility }, layerOpacity: { ...cur.layerOpacity } };
                    const next = [...d.timelineFrames]; next.splice(d.activeFrameIndex + 1, 0, dup);
                    return { ...d, timelineFrames: next, activeFrameIndex: d.activeFrameIndex + 1 };
                  })}
                  onTweenFrames={() => {
                    updateDoc((d) => {
                      if (d.timelineFrames.length < 2) return d;
                      const idx = Math.max(1, d.activeFrameIndex), a = d.timelineFrames[idx - 1], b = d.timelineFrames[idx];
                      const tweens = [0.25, 0.5, 0.75].map((t) => {
                        const ops: Record<string, number> = {}, vis: Record<string, boolean> = {};
                        d.layers.forEach((l) => {
                          const oa = a.layerVisibility[l.id] ? (a.layerOpacity[l.id] ?? 100) : 0;
                          const ob = b.layerVisibility[l.id] ? (b.layerOpacity[l.id] ?? 100) : 0;
                          ops[l.id] = Math.round(oa + (ob - oa) * t); vis[l.id] = ops[l.id] > 0;
                        });
                        return { id: genId('frame'), delayMs: 120, layerVisibility: vis, layerOpacity: ops };
                      });
                      const next = [...d.timelineFrames]; next.splice(idx, 0, ...tweens);
                      return { ...d, timelineFrames: next };
                    });
                    notify('Added 3 Tween frames.');
                  }}
                  onDeleteFrame={(idx) => updateDoc((d) => (d.timelineFrames.length <= 1 ? d : { ...d, timelineFrames: d.timelineFrames.filter((_, i) => i !== idx), activeFrameIndex: Math.min(d.activeFrameIndex, d.timelineFrames.length - 2) }))}
                  onChangeDelay={(idx, ms) => updateDoc((d) => ({ ...d, timelineFrames: d.timelineFrames.map((f, i) => (i === idx ? { ...f, delayMs: ms } : f)) }))}
                  onExportGif={handleExportAnimatedGif}
                  onExportWebm={handleExportWebm}
                  onClose={() => setShowTimeline(false)}
                />
              )}
            </>
          ) : (
            <LandingHub
              savedMedia={savedMedia}
              isLoadingMedia={isLoadingMedia}
              defaultWidth={settings.defaultDocWidth}
              defaultHeight={settings.defaultDocHeight}
              showLauncherWin={showLauncherWin && !showOnboarding}
              onToggleLauncherWin={setShowLauncherWin}
              onCreateProject={(name, w, h, bg) => {
                openOrCreateDoc(createNewDocument(name, w, h, bg ?? 'transparent'));
                setShowLauncherWin(false);
                setShowLandingHub(false);
              }}
              onOpenFile={() => fileInputRef.current?.click()}
              onPasteClipboard={() => { setShowLauncherWin(false); setShowLandingHub(false); handlePasteAction(); }}
              onOpenSample={() => { openOrCreateDoc(createSampleDocument()); setShowLauncherWin(false); setShowLandingHub(false); }}
              onOpenTutorial={() => setShowTutorialModal(true)}
              onOpenSettings={() => setShowSettingsModal(true)}
              onOpenSavedProject={async (id) => {
                const showTimer = window.setTimeout(() => {
                  setFileProgress({ title: 'Opening Saved Project', status: 'Restoring layers…', progress: 45 });
                }, 90);
                try {
                  const loaded = await loadDocumentFromVault(id);
                  if (loaded) {
                    openOrCreateDoc(loaded);
                    setShowLandingHub(false);
                    notify(`Opened "${loaded.name}"`);
                  }
                } finally {
                  window.clearTimeout(showTimer);
                  setFileProgress(null);
                }
              }}
              onDuplicateSavedProject={async (id) => {
                await duplicateInVault(id);
                await refreshSavedMedia();
                notify('Duplicated saved project.');
              }}
              onDeleteSavedProject={async (id) => {
                await deleteFromVault(id);
                await refreshSavedMedia();
                notify('Deleted saved project.');
              }}
            />
          )}

          {/* Dynamic Bottom Dock (appears whenever you drag & stick any module to the bottom edge!) */}
          {bottomDockedIds.length > 0 && (
            <div className="ps-bottom-dock" data-dock-zone="bottom">
              {bottomDockedIds.map((id) => renderStudioModule(id, true))}
            </div>
          )}

          {/* Paint.NET-style Material 3 Status Bar (Desktop) */}
          {!isMobileView && (
          <div className="ps-status-bar">
            <div className="ps-status-left">
              {doc && !showLandingHub ? (
                settings.showToolTips ? (
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <strong>{activeToolMeta.name}</strong> — {activeToolMeta.tip}
                  </span>
                ) : (
                  <span>{doc.colorMode.toUpperCase()} {doc.bitDepth}-bit</span>
                )
              ) : (
                <span>{savedMedia.length} saved {savedMedia.length === 1 ? 'project' : 'projects'}</span>
              )}
            </div>
            {doc && !showLandingHub && (
              <div className="ps-status-right">
                <span className="ps-status-chip" title="Canvas dimensions">
                  <GoogleIcon name="aspect_ratio" size={14} />
                  {doc.width} × {doc.height}
                </span>
                <span className="ps-status-chip" style={{ minWidth: 72, justifyContent: 'flex-end' }} ref={cursorReadoutRef} />
                <span className="ps-status-chip">px</span>
                <button className="ps-zoom-box" onClick={menuActions.onZoomReset} title="Reset to 100% (Ctrl+1)">
                  {Math.round(doc.zoom * 100)}%
                </button>
                <div className="ps-status-zoom-wrap" title="Zoom level">
                  <button className="ps-status-zoom-btn" onClick={menuActions.onZoomOut} title="Zoom out (Ctrl+-)">
                    <GoogleIcon name="remove" size={14} />
                  </button>
                  <input
                    type="range"
                    className="ps-status-zoom-slider"
                    min={10}
                    max={800}
                    value={Math.round(clamp(doc.zoom * 100, 10, 800))}
                    onChange={(e) => {
                      const z = clamp(Number(e.target.value) / 100, 0.05, 32);
                      updateDoc((d) => ({ ...d, zoom: z }));
                    }}
                  />
                  <button className="ps-status-zoom-btn" onClick={menuActions.onZoomIn} title="Zoom in (Ctrl++)">
                    <GoogleIcon name="add" size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
          )}
        </div>

        {/* Right Icon Rail + Dynamic Right Dock + Floating Modules (Desktop Mode) */}
        {!isMobileView && (
          <>
            <div className="ps-icon-rail" data-tour="rail-icons">
              <button className={`ps-rail-btn ${railDrawer === 'history' ? 'active' : ''}`} onClick={() => { setRailDrawer((c) => (c === 'history' ? null : 'history')); bringWindowToFront('drawer'); }} title="History"><GoogleIcon name="history" size={18} /></button>
              <button className={`ps-rail-btn ${railDrawer === 'brush' ? 'active' : ''}`} onClick={() => { setRailDrawer((c) => (c === 'brush' ? null : 'brush')); bringWindowToFront('drawer'); }} title="Brush Settings & Presets"><GoogleIcon name="brush" size={18} /></button>
              <button className={`ps-rail-btn ${railDrawer === 'character' ? 'active' : ''}`} onClick={() => { setRailDrawer((c) => (c === 'character' ? null : 'character')); bringWindowToFront('drawer'); }} title="Character & Warp Text"><GoogleIcon name="title" size={18} /></button>
              <button className={`ps-rail-btn ${railDrawer === 'clone' ? 'active' : ''}`} onClick={() => { setRailDrawer((c) => (c === 'clone' ? null : 'clone')); bringWindowToFront('drawer'); }} title="Clone Source"><GoogleIcon name="content_copy" size={17} /></button>
              <button className={`ps-rail-btn ${railDrawer === 'actions' ? 'active' : ''}`} onClick={() => { setRailDrawer((c) => (c === 'actions' ? null : 'actions')); bringWindowToFront('drawer'); }} title="Actions & Automation"><GoogleIcon name="play_arrow" size={18} /></button>
              <button className={`ps-rail-btn ${middleTab === 'properties' ? 'active' : ''}`} onClick={() => setMiddleTab('properties')} title="Properties"><GoogleIcon name="tune" size={17} /></button>
              <button className={`ps-rail-btn ${showTimeline ? 'active' : ''}`} onClick={() => setShowTimeline((v) => !v)} title="Timeline (GIF/Video)"><GoogleIcon name="movie" size={18} /></button>
            </div>

            {rightDockedIds.length > 0 && (
              <div className="ps-right-dock" data-tour="right-dock" data-dock-zone="right">
                {rightDockedIds.map((id) => renderStudioModule(id))}
              </div>
            )}

            {floatingIds.map((id) => renderStudioModule(id))}

            {hoverDock && hoverDock.line && (
              <div
                className="px-dock-insert-line"
                style={{ left: hoverDock.line.left, top: hoverDock.line.top, width: hoverDock.line.width, height: hoverDock.line.height }}
              />
            )}
            {hoverDock && !hoverDock.line && (
              <div className={`px-dock-drop-preview is-${hoverDock.zone}`}>
                <GoogleIcon name={hoverDock.zone === 'left' ? 'dock_to_left' : hoverDock.zone === 'bottom' ? 'dock_to_bottom' : 'dock_to_right'} size={22} />
                <span>Drop to dock on {hoverDock.zone}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Material Design 3 Mobile / Tablet Bottom Navigation Bar & Modal Bottom Sheets */}
      {isMobileView && (
        <>
          <MobileBottomNavBar
            activeSheet={mobileSheet}
            hasDoc={Boolean(doc && !showLandingHub)}
            onToggleSheet={(s) => setMobileSheet((cur) => (cur === s ? null : s))}
          />

          <MobileBottomSheet
            open={mobileSheet === 'tools'}
            title="Tools"
            icon="brush"
            onClose={() => setMobileSheet(null)}
          >
            <MobileToolsSheetContent
              activeTool={activeTool}
              onSelectTool={handleSelectTool}
              onClose={() => setMobileSheet(null)}
            />
          </MobileBottomSheet>

          <MobileBottomSheet
            open={mobileSheet === 'colors'}
            title="Colors & Swatches"
            icon="palette"
            onClose={() => setMobileSheet(null)}
          >
            <ColorPanel
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              activeSlot={activeColorSlot}
              onChangeActiveSlot={setActiveColorSlot}
              onChangePrimary={setPrimaryColor}
              onChangeSecondary={setSecondaryColor}
              activeTab={colorTab}
              onChangeTab={setColorTab}
            />
          </MobileBottomSheet>

          <MobileBottomSheet
            open={mobileSheet === 'layers'}
            title="Layers, Channels & Paths"
            icon="layers"
            onClose={() => setMobileSheet(null)}
          >
            {doc && (
              <LayersPanel
                activeTab={layersTab}
                onChangeTab={setLayersTab}
                doc={doc}
                onSelectLayer={(id, editMask = false) => updateDoc((d) => ({ ...d, activeLayerId: id, editingMask: editMask }))}
                onAddLayer={handleAddLayer}
                onAddGroup={handleAddGroup}
                onAddQuickAdjustmentMenu={() => { setMobileSheet('effects'); }}
                onDeleteLayer={handleDeleteLayer}
                onToggleVisibility={(id) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)) }, 'Toggle Visibility', id))}
                onToggleGroupExpand={(id) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, groupExpanded: l.groupExpanded === false ? true : false } : l)) }))}
                onToggleLockMode={(id, mode) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => { if (l.id !== id) return l; if (mode === 'all') { const na = !l.locked; return { ...l, locked: na, locks: { transparent: na, pixels: na, position: na, all: na } }; } const locks = { ...l.locks, [mode]: !l.locks[mode] }; return { ...l, locks, locked: locks.pixels && locks.position && locks.transparent }; }) }))}
                onChangeOpacity={(id, opacity) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => (l.id === id ? { ...l, opacity } : l)) }))}
                onCommitOpacity={() => updateDoc((d) => commitHistory(d, 'Layer Opacity / Fill', d.activeLayerId))}
                onChangeFillOpacity={(id, fillOpacity) => updateDoc((d) => ({ ...d, revision: d.revision + 1, dirty: true, layers: d.layers.map((l) => (l.id === id ? { ...l, fillOpacity } : l)) }))}
                onChangeBlendMode={(id, blendMode: BlendMode) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, blendMode } : l)) }, `Blend: ${blendMode}`, id))}
                onToggleClippingMask={(id) => updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, clippingMask: !l.clippingMask } : l)) }, 'Clipping Mask', id))}
                onCycleColorTag={(id) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, colorTag: COLOR_TAG_ORDER[(COLOR_TAG_ORDER.indexOf(l.colorTag) + 1) % COLOR_TAG_ORDER.length] } : l)) }))}
                onRenameLayer={(id, name) => updateDoc((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, name } : l)) }))}
                onMoveLayer={(id, dir) => updateDoc((d) => { const idx = d.layers.findIndex((l) => l.id === id); const t = dir === 'up' ? idx + 1 : idx - 1; if (idx < 0 || t < 0 || t >= d.layers.length) return d; const next = [...d.layers]; const [it] = next.splice(idx, 1); next.splice(t, 0, it); return commitHistory({ ...d, layers: next }, 'Reorder Layers'); })}
                onToggleMask={handleToggleMask}
                onOpenLayerStyles={() => { setMobileSheet(null); menuActions.onOpenLayerStyles(); }}
                onToggleChannel={(ch) => updateDoc((d) => (ch === 'rgb' ? { ...d, channelVis: { r: true, g: true, b: true }, revision: d.revision + 1 } : { ...d, channelVis: { ...d.channelVis, [ch]: !d.channelVis[ch] }, revision: d.revision + 1 }))}
                onLoadChannelSelection={(ch) => updateDoc((d) => commitHistory({ ...d, selection: channelToSelectionMask(ch === 'alpha' && activeLayer ? activeLayer.canvas : flattenDocumentToCanvas(d), ch) }, `Channel Select (${ch})`))}
                onSelectPath={(id) => updateDoc((d) => ({ ...d, activePathId: id }))}
                onStrokePath={(id) => { const p = doc.paths.find((x) => x.id === id); if (!p || !activeLayer || activeLayer.locked) return; renderPathOntoCanvas(activeLayer.canvas.getContext('2d')!, p, 'stroke', primaryColor, toolSettings.brushSize); updateDoc((d) => commitHistory(d, 'Stroke Path', activeLayer.id)); }}
                onFillPath={(id) => { const p = doc.paths.find((x) => x.id === id); if (!p || !activeLayer || activeLayer.locked) return; renderPathOntoCanvas(activeLayer.canvas.getContext('2d')!, p, 'fill', primaryColor); updateDoc((d) => commitHistory(d, 'Fill Path', activeLayer.id)); }}
                onPathToSelection={(id) => { const p = doc.paths.find((x) => x.id === id); if (!p) return; updateDoc((d) => commitHistory({ ...d, selection: pathToSelectionMask(p, d.width, d.height) }, 'Path to Selection')); }}
                onDeletePath={(id) => updateDoc((d) => ({ ...d, paths: d.paths.filter((x) => x.id !== id), activePathId: d.activePathId === id ? null : d.activePathId }))}
                onLayerContextMenu={openLayerContextMenu}
                onEditTextLayer={(id) => { setMobileSheet(null); triggerEditTextLayer(id); }}
              />
            )}
          </MobileBottomSheet>

          <MobileBottomSheet
            open={mobileSheet === 'effects'}
            title="Effects & Plugin Packs"
            icon="auto_fix_high"
            onClose={() => setMobileSheet(null)}
          >
            <MobileEffectsSheetContent
              onOpenFilter={menuActions.onOpenFilter}
              onOpenCameraRaw={menuActions.onOpenCameraRaw}
              onOpenLiquify={menuActions.onOpenLiquify}
              onClose={() => setMobileSheet(null)}
            />
          </MobileBottomSheet>

          <MobileBottomSheet
            open={mobileSheet === 'more'}
            title="Studio Menu"
            icon="menu"
            onClose={() => setMobileSheet(null)}
          >
            <div className="m3-mobile-tools-grid">
              {([
                ['note_add', 'New Canvas', menuActions.onNew],
                ['folder_open', 'Open File', menuActions.onOpenFile],
                ['add_photo_alternate', 'Add Layer Image', menuActions.onOpenAsLayer],
                ['transform', 'Free Transform', menuActions.onStartFreeTransform],
                ['photo_size_select_large', 'Image Size', menuActions.onResizeImage],
                ['aspect_ratio', 'Canvas Size', menuActions.onCanvasSize],
                ['select_all', 'Select All', menuActions.onSelectAll],
                ['deselect', 'Deselect', menuActions.onDeselect],
                ['grid_on', showGrid ? 'Hide Grid' : 'Show Grid', menuActions.onToggleGrid],
                ['straighten', showRulers ? 'Hide Rulers' : 'Show Rulers', menuActions.onToggleRulers],
                ['search', 'Quick Search', menuActions.onOpenQuickSearch],
                ['school', 'Tutorial Guide', menuActions.onOpenTutorial],
                ['tune', 'UI Scale & Settings', menuActions.onOpenSettings],
                ['info', 'About PixlEdit', menuActions.onOpenAbout],
              ] as Array<[string, string, () => void]>).map(([icon, label, action]) => (
                <button
                  key={label}
                  type="button"
                  className="m3-mobile-tool-card"
                  onClick={() => {
                    setMobileSheet(null);
                    action();
                  }}
                >
                  <GoogleIcon name={icon} size={22} color="var(--m3-primary)" />
                  <span className="m3-mobile-tool-name">{label}</span>
                </button>
              ))}
            </div>
          </MobileBottomSheet>
        </>
      )}

      {/* ================== RIGHT-CLICK CONTEXT MENU ================== */}
      {ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={ctxMenu.items} customTop={ctxMenu.customTop} onClose={() => setCtxMenu(null)} />}

      {/* ================== MODALS & CODE-SPLIT LAZY STUDIOS (with open/close fade!) ================== */}
      <WindowTransition open={Boolean(activeFilter && activeLayer && doc)}>
        {activeFilter && activeLayer && doc && (
          <FilterDialog
            filterId={activeFilter.id}
            params={activeFilter.params}
            sourceCanvas={activeLayer.canvas}
            splitEnabled={activeFilter.splitEnabled}
            holdingCompare={activeFilter.holdingCompare}
            onChangeParams={(params) => setActiveFilter((f) => (f ? { ...f, params } : null))}
            onReset={() => setActiveFilter((f) => (f ? { ...f, params: getDefaultFilterParams(f.id) } : null))}
            onToggleSplit={() => setActiveFilter((f) => (f ? { ...f, splitEnabled: !f.splitEnabled } : null))}
            onSetHoldingCompare={(holdingCompare) => setActiveFilter((f) => (f ? { ...f, holdingCompare } : null))}
            onApply={() => {
              const filterName = FILTER_DEFINITIONS[activeFilter.id].name;
              if (activeLayer.type === 'smart') {
                updateDoc((d) => commitHistory({ ...d, layers: d.layers.map((l) => { if (l.id !== activeLayer.id) return l; const copy = { ...l, smartFilters: [...(l.smartFilters || []), { id: genId('sf'), filterId: activeFilter.id, name: filterName, enabled: true, params: { ...activeFilter.params } }] }; renderSmartObjectLayer(copy); return copy; }) }, `Smart Filter: ${filterName}`, activeLayer.id));
              } else {
                const finalC = renderFilterPreview(activeLayer.canvas, activeFilter.id, activeFilter.params, doc.selection);
                activeLayer.canvas.getContext('2d')!.clearRect(0, 0, doc.width, doc.height);
                activeLayer.canvas.getContext('2d')!.drawImage(finalC, 0, 0);
                updateDoc((d) => commitHistory(d, filterName, activeLayer.id));
              }
              recordStep({ type: 'filter', label: filterName, payload: { filterId: activeFilter.id, params: activeFilter.params } });
              setActiveFilter(null);
            }}
            onCancel={() => setActiveFilter(null)}
          />
        )}
      </WindowTransition>

      <Suspense fallback={null}>
        <WindowTransition open={Boolean(layerStylesBackup && activeLayer)}>
          {layerStylesBackup && activeLayer && (
            <LazyLayerStylesModal
              styles={activeLayer.styles}
              onChange={(nextStyles) => updateDoc((d) => ({ ...d, revision: d.revision + 1, layers: d.layers.map((l) => (l.id === activeLayer.id ? { ...l, styles: nextStyles } : l)) }))}
              onCommit={() => { setLayerStylesBackup(null); updateDoc((d) => commitHistory(d, 'Layer Styles (fx)', activeLayer.id)); }}
              onCancel={() => { const b = layerStylesBackup; setLayerStylesBackup(null); updateDoc((d) => ({ ...d, revision: d.revision + 1, layers: d.layers.map((l) => (l.id === activeLayer.id ? { ...l, styles: b } : l)) })); }}
            />
          )}
        </WindowTransition>

        <WindowTransition open={Boolean(showCameraRaw && activeLayer && doc)}>
          {showCameraRaw && activeLayer && doc && (
            <LazyCameraRawModal
              sourceCanvas={activeLayer.canvas}
              onApply={(res) => { activeLayer.canvas.getContext('2d')!.clearRect(0, 0, doc.width, doc.height); activeLayer.canvas.getContext('2d')!.drawImage(res, 0, 0); updateDoc((d) => commitHistory(d, 'Camera Raw', activeLayer.id)); setShowCameraRaw(false); }}
              onClose={() => setShowCameraRaw(false)}
            />
          )}
        </WindowTransition>

        <WindowTransition open={Boolean(showLiquify && activeLayer && doc)}>
          {showLiquify && activeLayer && doc && (
            <LazyLiquifyModal
              sourceCanvas={activeLayer.canvas}
              onApply={(res) => { activeLayer.canvas.getContext('2d')!.clearRect(0, 0, doc.width, doc.height); activeLayer.canvas.getContext('2d')!.drawImage(res, 0, 0); updateDoc((d) => commitHistory(d, 'Liquify', activeLayer.id)); setShowLiquify(false); }}
              onClose={() => setShowLiquify(false)}
            />
          )}
        </WindowTransition>

        <WindowTransition open={Boolean(showSelectAndMask && doc?.selection)}>
          {showSelectAndMask && doc?.selection && (
            <LazySelectAndMaskModal
              sourceCanvas={flattenDocumentToCanvas(doc)}
              selection={doc.selection}
              onApply={(next) => { updateDoc((d) => commitHistory({ ...d, selection: next }, 'Select and Mask')); setShowSelectAndMask(false); }}
              onClose={() => setShowSelectAndMask(false)}
            />
          )}
        </WindowTransition>

        <WindowTransition open={Boolean(showColorRange && doc)}>
          {showColorRange && doc && (
            <LazyColorRangeModal
              sourceCanvas={flattenDocumentToCanvas(doc)}
              defaultColor={primaryColor}
              onApply={(sel) => { updateDoc((d) => commitHistory({ ...d, selection: sel }, 'Color Range')); setShowColorRange(false); }}
              onClose={() => setShowColorRange(false)}
            />
          )}
        </WindowTransition>

        <WindowTransition open={showTutorialModal}>
          <LazyTutorialModal onStartLesson={handleStartTutorialLesson} onClose={() => setShowTutorialModal(false)} />
        </WindowTransition>

        <WindowTransition open={Boolean(showSaveForWebModal && doc)}>
          {showSaveForWebModal && doc && <LazySaveForWebModal doc={doc} onClose={() => setShowSaveForWebModal(false)} />}
        </WindowTransition>

        <WindowTransition open={showBatchModal}>
          <LazyBatchProcessorModal actions={actionsList} onClose={() => setShowBatchModal(false)} onNotify={notify} />
        </WindowTransition>

        <WindowTransition open={Boolean(showCsvModal && doc)}>
          {showCsvModal && doc && (
            <LazyCsvTemplateModal
              doc={doc}
              onRunCsv={async (layerName, values) => {
                const target = doc.layers.find((l) => l.name === layerName && l.textData);
                if (!target || !target.textData) return;
                const orig = target.textData.text;
                for (let i = 0; i < values.length; i++) {
                  renderTextToLayer(target, { ...target.textData, text: values[i] });
                  const blob = await new Promise<Blob | null>((r) => flattenDocumentToCanvas(doc).toBlob(r, 'image/png'));
                  if (blob) triggerDownload(blob, `${values[i].replace(/[^a-z0-9_-]/gi, '_')}_${i + 1}.png`);
                }
                renderTextToLayer(target, { ...target.textData, text: orig });
                updateDoc((d) => ({ ...d, revision: d.revision + 1 }));
                notify(`Exported ${values.length} variants!`);
              }}
              onClose={() => setShowCsvModal(false)}
            />
          )}
        </WindowTransition>

        <WindowTransition open={showScriptModal}>
          <LazyScriptRunnerModal onRunScript={handleRunJsMacro} onClose={() => setShowScriptModal(false)} />
        </WindowTransition>

        <WindowTransition open={showQuickSearch}>
          <LazyQuickSearchModal
            onSelectTool={handleSelectTool}
            onSelectFilter={(id) => menuActions.onOpenFilter(id)}
            onOpenCameraRaw={() => doc && setShowCameraRaw(true)}
            onOpenLiquify={() => doc && setShowLiquify(true)}
            onOpenTutorial={() => setShowTutorialModal(true)}
            onClose={() => setShowQuickSearch(false)}
          />
        </WindowTransition>

        <WindowTransition open={showSettingsModal}>
          <LazySettingsModal
            settings={settings}
            ramEstimateMB={doc ? estimateDocRamMB(doc) : 0}
            historyCount={doc ? doc.history.length : 0}
            onChange={setSettings}
            onPurgeHistory={() => {
              if (!doc) return;
              updateDoc((d) => {
                const cur = snapshotDocument(d, 'History Purged');
                return { ...d, history: [cur], historyIndex: 0 };
              });
              notify('Purged undo history. RAM freed.');
            }}
            onResetWindows={menuActions.onResetWindowLayout}
            onClose={() => setShowSettingsModal(false)}
          />
        </WindowTransition>
      </Suspense>

      <WindowTransition open={Boolean(coachState)}>
        {coachState && (
          <TutorialCoachCard
            lesson={coachState.lesson}
            stepIdx={coachState.stepIdx}
            onPrevStep={() => setCoachState((c) => (c ? { ...c, stepIdx: Math.max(0, c.stepIdx - 1) } : null))}
            onNextStep={() => setCoachState((c) => (c ? { ...c, stepIdx: Math.min(c.lesson.steps.length - 1, c.stepIdx + 1) } : null))}
            onNextLesson={() => {
              const nextIdx = coachState.lesson.number;
              if (nextIdx < TUTORIAL_LESSONS.length) handleStartTutorialLesson(TUTORIAL_LESSONS[nextIdx]);
              else { setCoachState(null); notify('Completed all 8 PixlEdit lessons!'); }
            }}
            onClose={() => setCoachState(null)}
          />
        )}
      </WindowTransition>

      <WindowTransition open={showNewModal}>
        <NewImageModal
          defaultWidth={settings.defaultDocWidth}
          defaultHeight={settings.defaultDocHeight}
          onCreate={(name, w, h, bg) => { openOrCreateDoc(createNewDocument(name, w, h, bg)); setShowLandingHub(false); setShowNewModal(false); }}
          onClose={() => setShowNewModal(false)}
        />
      </WindowTransition>
      <WindowTransition open={Boolean(showExportModal && doc)}>
        {showExportModal && doc && <ExportModal doc={doc} onSaved={() => { updateDoc((d) => ({ ...d, dirty: false })); notify('Exported!'); }} onClose={() => setShowExportModal(false)} />}
      </WindowTransition>
      <WindowTransition open={Boolean(showResizeModal && doc)}>
        {showResizeModal && doc && <ResizeImageModal width={doc.width} height={doc.height} onApply={(w, h, interp) => { updateDoc((d) => resizeDocumentImage(d, w, h, interp)); setShowResizeModal(false); }} onClose={() => setShowResizeModal(false)} />}
      </WindowTransition>
      <WindowTransition open={Boolean(showCanvasSizeModal && doc)}>
        {showCanvasSizeModal && doc && <CanvasSizeModal width={doc.width} height={doc.height} onApply={(w, h, a: AnchorPos) => { updateDoc((d) => resizeDocumentCanvas(d, w, h, a)); setShowCanvasSizeModal(false); }} onClose={() => setShowCanvasSizeModal(false)} />}
      </WindowTransition>
      <WindowTransition open={showShortcutsModal}>
        <ShortcutsModal onClose={() => setShowShortcutsModal(false)} />
      </WindowTransition>
      <WindowTransition open={showAboutModal}>
        <AboutModal onClose={() => setShowAboutModal(false)} onOpenTutorial={() => setShowTutorialModal(true)} />
      </WindowTransition>

      <WindowTransition open={showHomeConfirm}>
        {(() => {
          const unsavedList = documents.filter((d) => d.dirty);
          const targetCount = Math.max(1, unsavedList.length);
          const targetNames = unsavedList.length > 0 ? unsavedList.map((d) => d.name).join(', ') : doc?.name || 'Untitled';
          return (
            <div className="ps-modal-backdrop" onClick={() => !savingBeforeHome && setShowHomeConfirm(false)}>
              <div className="ps-modal" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
                <div className="ps-modal-header">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <GoogleIcon name="warning" size={20} filled color="var(--m3-primary)" />
                    <span>Unsaved {targetCount > 1 ? 'projects' : 'project'}</span>
                  </span>
                  <button
                    className="ps-icon-btn"
                    disabled={savingBeforeHome}
                    onClick={() => setShowHomeConfirm(false)}
                    title="Cancel"
                  >
                    <GoogleIcon name="close" size={18} />
                  </button>
                </div>
                <div className="ps-modal-body" style={{ padding: '18px 20px', gap: 10 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    Would you like to save or discard {targetCount > 1 ? 'these projects' : 'this project'}?
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', lineHeight: 1.5 }}>
                    You have unsaved changes in <strong style={{ color: 'var(--ps-text)' }}>{targetNames}</strong>. Returning to Home will close {documents.length > 1 ? 'all open projects' : 'your open project'}.
                  </div>
                </div>
                <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
                  <button
                    className="ps-btn"
                    disabled={savingBeforeHome}
                    onClick={() => setShowHomeConfirm(false)}
                  >
                    Cancel
                  </button>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="ps-btn danger"
                      disabled={savingBeforeHome}
                      onClick={discardAllAndGoHome}
                    >
                      <GoogleIcon name="delete_forever" size={17} />
                      {documents.length > 1 ? 'Discard all' : 'Discard project'}
                    </button>
                    <button
                      className="ps-btn primary"
                      disabled={savingBeforeHome}
                      onClick={handleSaveAndGoHome}
                    >
                      <GoogleIcon name="save" size={17} />
                      {savingBeforeHome ? 'Saving…' : 'Save & go Home'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </WindowTransition>

      {isDraggingFile && (
        <div style={{ position: 'fixed', inset: 12, border: '3px dashed var(--m3-primary)', borderRadius: 22, background: 'rgba(11, 14, 20, 0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500, pointerEvents: 'none', fontSize: 16, fontWeight: 700, color: 'var(--m3-primary)' }}>
          Drop PNG, JPG, WebP, SVG, PSD, or PXE to open in PixlEdit
        </div>
      )}

      {toast && (
        <div className="win-surface" style={{ position: 'fixed', bottom: 38, left: '50%', transform: 'translateX(-50%)', padding: '8px 18px', fontSize: 12.5, fontWeight: 600, zIndex: 450, pointerEvents: 'none', borderColor: 'var(--m3-primary)', borderRadius: 9999 }}>
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
