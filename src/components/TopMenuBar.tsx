import React, { useEffect, useRef, useState } from 'react';
import { FilterId } from '../engine/filters';
import { AdjustmentKind, BitDepth, ColorMode } from '../types/editor';
import { GoogleIcon, M3AppLogo } from './GoogleIcon';

export interface MenuActions {
  onGoHome: () => void;
  onToggleMobileStudio: () => void;
  onSaveLocalVault: () => void;
  onNew: () => void;
  onOpenFile: () => void;
  onOpenAsLayer: () => void;
  onOpenSample: () => void;
  onExport: () => void;
  onSaveForWeb: () => void;
  onQuickSavePsd: () => void;
  onQuickSavePxe: () => void;
  onGenerateAssets: () => void;
  onExportSlices: () => void;
  onOpenBatch: () => void;
  onOpenCsv: () => void;
  onOpenScript: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onCopyMerged: () => void;
  onPaste: () => void;
  onContentAwareFill: () => void;
  onFillWithPrimary: () => void;
  onClearSelectionArea: () => void;
  onStartFreeTransform: () => void;
  onResizeImage: () => void;
  onCanvasSize: () => void;
  onCropToSelection: () => void;
  onTrimTransparent: () => void;
  onTransformDoc: (op: 'flip-h' | 'flip-v' | 'rot-90-cw' | 'rot-90-ccw' | 'rot-180') => void;
  onSetColorMode: (mode: ColorMode) => void;
  onSetBitDepth: (bits: BitDepth) => void;
  onToggleGamutWarning: () => void;
  onAddLayer: () => void;
  onAddGroup: () => void;
  onAddArtboard: () => void;
  onAddFillLayer: (fillType: 'solid' | 'gradient' | 'pattern') => void;
  onAddAdjustmentLayer: (kind: AdjustmentKind) => void;
  onConvertSmartObject: () => void;
  onDuplicateLayer: () => void;
  onDeleteLayer: () => void;
  onToggleClippingMask: () => void;
  onToggleMask: () => void;
  onOpenLayerStyles: () => void;
  onRasterizeLayer: () => void;
  onMergeDown: () => void;
  onFlattenAll: () => void;
  onFlipLayer: (axis: 'h' | 'v') => void;
  onImageStack: (mode: 'mean' | 'median' | 'max' | 'min') => void;
  onFrequencySeparation: () => void;
  onOpenFilter: (id: FilterId) => void;
  onOpenCameraRaw: () => void;
  onOpenLiquify: () => void;
  onInstantAdj: (kind: 'grayscale' | 'sepia' | 'invert' | 'auto-level' | 'auto-contrast' | 'equalize') => void;
  onSelectAll: () => void;
  onDeselect: () => void;
  onInvertSelection: () => void;
  onOpenColorRange: () => void;
  onFocusAreaSelect: () => void;
  onOpenSelectAndMask: () => void;
  onSelectBorder: () => void;
  onToggleQuickMask: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onZoomReset: () => void;
  onToggleGrid: () => void;
  onToggleRulers: () => void;
  onToggleTimeline: () => void;
  onOpenRailDrawer: (drawer: 'history' | 'brush' | 'character' | 'clone' | 'actions') => void;
  onOpenTutorial: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
  onOpenQuickSearch: () => void;
  onOpenSettings: () => void;
  onResetWindowLayout: () => void;
  onToggleStudioWindow?: (win: 'color' | 'adjustments' | 'layers' | 'history') => void;
}

interface TopMenuBarProps {
  hasDoc: boolean;
  isOnLanding: boolean;
  mobileStudioOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  colorMode: ColorMode;
  bitDepth: BitDepth;
  gamutWarning: boolean;
  showGrid: boolean;
  showRulers: boolean;
  showTimeline: boolean;
  openWindows?: { color: boolean; adjustments: boolean; layers: boolean; history: boolean };
  actions: MenuActions;
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  hasDoc,
  isOnLanding,
  mobileStudioOpen,
  canUndo,
  canRedo,
  hasSelection,
  colorMode,
  bitDepth,
  gamutWarning,
  showGrid,
  showRulers,
  showTimeline,
  openWindows,
  actions,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const run = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const renderMenu = (id: string, label: string, body: React.ReactNode) => (
    <div
      className="ps-menu-trigger"
      onMouseEnter={() => { if (openMenu && openMenu !== id) setOpenMenu(id); }}
    >
      <button
        className={`ps-menu-btn ${openMenu === id ? 'open' : ''}`}
        onClick={() => setOpenMenu((c) => (c === id ? null : id))}
      >
        {label}
      </button>
      {openMenu === id && <div className="ps-dropdown">{body}</div>}
    </div>
  );

  const item = (label: string, onClick: () => void, shortcut?: string, disabled = false) => (
    <button className="ps-dropdown-item" disabled={disabled} onClick={() => run(onClick)}>
      <span>{label}</span>
      {shortcut && <span className="ps-shortcut">{shortcut}</span>}
    </button>
  );

  return (
    <div className="ps-menubar" ref={barRef} data-tour="top-menu">
      <div className="ps-menubar-left">
        <div className="ps-brand" title="PixlEdit">
          <M3AppLogo size={24} />
          <span>PixlEdit</span>
        </div>

        <button
          className={`ps-menu-btn ${isOnLanding ? 'open' : ''}`}
          onClick={actions.onGoHome}
          title="Home and saved projects"
          data-tour="home-btn"
        >
          <GoogleIcon name="home" size={17} filled={isOnLanding} /> Home
        </button>

        {renderMenu(
          'file',
          'File',
          <>
            {item('New Project…', actions.onNew, 'Ctrl+N')}
            {item('Open (Image / PSD / PXE)…', actions.onOpenFile, 'Ctrl+O')}
            {item('Place Embedded (as Layer)…', actions.onOpenAsLayer)}
            {item('Open Interactive Practice Project', actions.onOpenSample)}
            <div className="ps-dropdown-sep" />
            {item('Save to Local Media Library', actions.onSaveLocalVault, 'Ctrl+S', !hasDoc)}
            {item('Export As (PNG, JPG, PSD, PXE, SVG)…', actions.onExport, 'Ctrl+Shift+S', !hasDoc)}
            {item('Save for Web (Legacy Quantize/Dither)…', actions.onSaveForWeb, 'Ctrl+Alt+Shift+S', !hasDoc)}
            {item('Save Layered PSD (.psd)…', actions.onQuickSavePsd, undefined, !hasDoc)}
            {item('Save PixlEdit Project (.pxe)…', actions.onQuickSavePxe, undefined, !hasDoc)}
            {item('Generate Image Assets (from named layers)', actions.onGenerateAssets, undefined, !hasDoc)}
            {item('Export Defined Slices', actions.onExportSlices, undefined, !hasDoc)}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Automate &amp; Scripts</div>
            {item('Batch Image Processor…', actions.onOpenBatch)}
            {item('Data-Driven Graphics (CSV Templates)…', actions.onOpenCsv, undefined, !hasDoc)}
            {item('Run JavaScript Macro…', actions.onOpenScript, undefined, !hasDoc)}
          </>
        )}

        {renderMenu(
          'edit',
          'Edit',
          <>
            {item('Undo', actions.onUndo, 'Ctrl+Z', !canUndo)}
            {item('Redo', actions.onRedo, 'Ctrl+Y', !canRedo)}
            <div className="ps-dropdown-sep" />
            {item('Copy', actions.onCopy, 'Ctrl+C')}
            {item('Copy Merged', actions.onCopyMerged, 'Ctrl+Shift+C')}
            {item('Paste', actions.onPaste, 'Ctrl+V')}
            <div className="ps-dropdown-sep" />
            {item('Content-Aware Fill (Algorithmic)', actions.onContentAwareFill, 'Shift+F5', !hasSelection)}
            {item('Fill with Foreground Color', actions.onFillWithPrimary, 'Alt+Backspace')}
            {item('Clear / Delete Selection', actions.onClearSelectionArea, 'Del')}
            <div className="ps-dropdown-sep" />
            {item('Free Transform (Scale / Rotate / Skew / Warp)', actions.onStartFreeTransform, 'Ctrl+T', !hasDoc)}
            <div className="ps-dropdown-sep" />
            {item('Preferences / Performance Settings…', actions.onOpenSettings, 'Ctrl+,')}
          </>
        )}

        {renderMenu(
          'image',
          'Image',
          <>
            <div className="ps-dropdown-section">Mode &amp; Color Management</div>
            {item(`${colorMode === 'rgb' ? '✓ ' : ''}RGB Color`, () => actions.onSetColorMode('rgb'))}
            {item(`${colorMode === 'cmyk' ? '✓ ' : ''}CMYK Soft Proof`, () => actions.onSetColorMode('cmyk'))}
            {item(`${colorMode === 'grayscale' ? '✓ ' : ''}Grayscale`, () => actions.onSetColorMode('grayscale'))}
            {item(`${colorMode === 'lab' ? '✓ ' : ''}Lab Color`, () => actions.onSetColorMode('lab'))}
            {item(`${colorMode === 'indexed' ? '✓ ' : ''}Indexed Color`, () => actions.onSetColorMode('indexed'))}
            {item(`${colorMode === 'duotone' ? '✓ ' : ''}Duotone`, () => actions.onSetColorMode('duotone'))}
            {item(`${colorMode === 'bitmap' ? '✓ ' : ''}Bitmap (1-Bit)`, () => actions.onSetColorMode('bitmap'))}
            <div className="ps-dropdown-sep" />
            {item(`${bitDepth === 8 ? '✓ ' : ''}8 Bits/Channel`, () => actions.onSetBitDepth(8))}
            {item(`${bitDepth === 16 ? '✓ ' : ''}16 Bits/Channel`, () => actions.onSetBitDepth(16))}
            {item(`${bitDepth === 32 ? '✓ ' : ''}32 Bits/Channel (HDR)`, () => actions.onSetBitDepth(32))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Adjustments (Destructive)</div>
            {item('Brightness / Contrast…', () => actions.onOpenFilter('brightness-contrast'))}
            {item('Levels…', () => actions.onOpenFilter('levels'), 'Ctrl+L')}
            {item('Curves…', () => actions.onOpenFilter('curves'), 'Ctrl+M')}
            {item('Exposure…', () => actions.onOpenFilter('exposure'))}
            {item('Vibrance…', () => actions.onOpenFilter('vibrance'))}
            {item('Hue / Saturation…', () => actions.onOpenFilter('hue-saturation'), 'Ctrl+U')}
            {item('Color Balance…', () => actions.onOpenFilter('color-balance'), 'Ctrl+B')}
            {item('Black & White Mixer…', () => actions.onOpenFilter('black-white'))}
            {item('Photo Filter…', () => actions.onOpenFilter('photo-filter'))}
            {item('Channel Mixer…', () => actions.onOpenFilter('channel-mixer'))}
            {item('Color Lookup (3D LUTs)…', () => actions.onOpenFilter('color-lookup'))}
            {item('Shadows / Highlights…', () => actions.onOpenFilter('shadows-highlights'))}
            {item('HDR Toning…', () => actions.onOpenFilter('hdr-toning'))}
            {item('Replace Color…', () => actions.onOpenFilter('replace-color'))}
            {item('Gradient Map…', () => actions.onOpenFilter('gradient-map'))}
            {item('Selective Color…', () => actions.onOpenFilter('selective-color'))}
            {item('Clarity & Dehaze…', () => actions.onOpenFilter('clarity-dehaze'))}
            {item('Relight…', () => actions.onOpenFilter('relight'))}
            {item('Invert', () => actions.onInstantAdj('invert'), 'Ctrl+I')}
            {item('Posterize…', () => actions.onOpenFilter('posterize'))}
            {item('Threshold…', () => actions.onOpenFilter('threshold'))}
            {item('Equalize', () => actions.onInstantAdj('equalize'))}
            {item('Auto Tone / Auto-Level', () => actions.onInstantAdj('auto-level'), 'Ctrl+Shift+L')}
            {item('Auto Contrast', () => actions.onInstantAdj('auto-contrast'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">BoltBait Adjustments Pack</div>
            {item('Black and White+…', () => actions.onOpenFilter('bb-bw-plus'))}
            {item('Combined Adjustments…', () => actions.onOpenFilter('bb-combined-adj'))}
            {item('Transparency…', () => actions.onOpenFilter('bb-transparency'))}
            <div className="ps-dropdown-sep" />
            {item('Image Size…', actions.onResizeImage, 'Ctrl+Alt+I')}
            {item('Canvas Size…', actions.onCanvasSize, 'Ctrl+Alt+C')}
            {item('Crop to Selection', actions.onCropToSelection, undefined, !hasSelection)}
            {item('Trim Transparent Pixels', actions.onTrimTransparent)}
            {item('Rotate 90° Clockwise', () => actions.onTransformDoc('rot-90-cw'))}
            {item('Rotate 90° Counter-Clockwise', () => actions.onTransformDoc('rot-90-ccw'))}
            {item('Rotate 180°', () => actions.onTransformDoc('rot-180'))}
            {item('Flip Canvas Horizontal', () => actions.onTransformDoc('flip-h'))}
            {item('Flip Canvas Vertical', () => actions.onTransformDoc('flip-v'))}
          </>
        )}

        {renderMenu(
          'layer',
          'Layer',
          <>
            {item('New Layer', actions.onAddLayer, 'Ctrl+Shift+N')}
            {item('New Group (Folder)', actions.onAddGroup, 'Ctrl+G')}
            {item('New Artboard Frame', actions.onAddArtboard)}
            {item('Duplicate Layer', actions.onDuplicateLayer, 'Ctrl+J')}
            {item('Delete Layer', actions.onDeleteLayer)}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">New Fill Layer</div>
            {item('Solid Color Fill Layer', () => actions.onAddFillLayer('solid'))}
            {item('Gradient Fill Layer', () => actions.onAddFillLayer('gradient'))}
            {item('Pattern Fill Layer', () => actions.onAddFillLayer('pattern'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Smart Objects &amp; Styles</div>
            {item('Convert to Smart Object', actions.onConvertSmartObject)}
            {item('Layer Style (fx) & Blend If…', actions.onOpenLayerStyles)}
            {item('Add / Remove Layer Mask', actions.onToggleMask)}
            {item('Create / Release Clipping Mask', actions.onToggleClippingMask, 'Ctrl+Alt+G')}
            {item('Rasterize Active Layer', actions.onRasterizeLayer)}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Image Stacks (Multi-Layer)</div>
            {item('Stack Mode: Median (Remove Crowds/Noise)', () => actions.onImageStack('median'))}
            {item('Stack Mode: Mean (Average)', () => actions.onImageStack('mean'))}
            {item('Stack Mode: Maximum (Star Trails)', () => actions.onImageStack('max'))}
            {item('Stack Mode: Minimum', () => actions.onImageStack('min'))}
            <div className="ps-dropdown-sep" />
            {item('Flip Layer Horizontal', () => actions.onFlipLayer('h'))}
            {item('Flip Layer Vertical', () => actions.onFlipLayer('v'))}
            {item('Merge Down', actions.onMergeDown, 'Ctrl+E')}
            {item('Flatten Image', actions.onFlattenAll, 'Ctrl+Shift+F')}
          </>
        )}

        {renderMenu(
          'type',
          'Type',
          <>
            {item('Open Character & Warp Text Panel', () => actions.onOpenRailDrawer('character'))}
            {item('Rasterize Type Layer', actions.onRasterizeLayer)}
          </>
        )}

        {renderMenu(
          'select',
          'Select',
          <>
            {item('All', actions.onSelectAll, 'Ctrl+A')}
            {item('Deselect', actions.onDeselect, 'Ctrl+D', !hasSelection)}
            {item('Inverse', actions.onInvertSelection, 'Ctrl+Shift+I')}
            <div className="ps-dropdown-sep" />
            {item('Color Range (Skin Tones / Fuzziness)…', actions.onOpenColorRange)}
            {item('Focus Area (Sharpness Selection)', actions.onFocusAreaSelect)}
            {item('Select and Mask Workspace…', actions.onOpenSelectAndMask, 'Ctrl+Alt+R', !hasSelection)}
            {item('Modify: Border (8px)', actions.onSelectBorder, undefined, !hasSelection)}
            <div className="ps-dropdown-sep" />
            {item('Toggle Quick Mask Mode', actions.onToggleQuickMask, 'Q')}
          </>
        )}

        {renderMenu(
          'filter',
          'Effects',
          <>
            {item('Camera Raw Studio…', actions.onOpenCameraRaw, 'Ctrl+Shift+A')}
            {item('Liquify Studio (Pyrochild / Warp)…', actions.onOpenLiquify, 'Ctrl+Shift+X')}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Pyrochild Plugin Pack</div>
            {item('Outline Object…', () => actions.onOpenFilter('pyro-outline'))}
            {item('Jitter…', () => actions.onOpenFilter('pyro-jitter'))}
            {item('Film…', () => actions.onOpenFilter('pyro-film'))}
            {item('Splatter…', () => actions.onOpenFilter('pyro-splatter'))}
            {item('Pixelate+…', () => actions.onOpenFilter('pyro-pixelate-plus'))}
            {item("Borders 'N Shapes…", () => actions.onOpenFilter('pyro-borders-shapes'))}
            {item('Gradient Bars…', () => actions.onOpenFilter('pyro-gradient-bars'))}
            {item('Gradient Blocks…', () => actions.onOpenFilter('pyro-gradient-blocks'))}
            {item('Twist+…', () => actions.onOpenFilter('pyro-twist'))}
            {item('Stitch…', () => actions.onOpenFilter('pyro-stitch'))}
            {item('Random Shape Fill…', () => actions.onOpenFilter('pyro-random-shape-fill'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">BoltBait: Object &amp; Artistic</div>
            {item('Dream (Artistic)…', () => actions.onOpenFilter('bb-dream'))}
            {item('Bevel Object…', () => actions.onOpenFilter('bb-bevel-object'))}
            {item('Feather Object…', () => actions.onOpenFilter('bb-feather-object'))}
            {item('Inner Shadow (Object)…', () => actions.onOpenFilter('bb-inner-shadow'))}
            {item('Switch Alpha to Gray…', () => actions.onOpenFilter('bb-alpha-to-gray'))}
            {item('Switch Gray to Alpha…', () => actions.onOpenFilter('bb-gray-to-alpha'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">BoltBait: Photo, Render &amp; Selection</div>
            {item('Vignette+…', () => actions.onOpenFilter('bb-vignette-plus'))}
            {item('Remove Dust…', () => actions.onOpenFilter('bb-remove-dust'))}
            {item('Meme Maker…', () => actions.onOpenFilter('bb-meme-maker'))}
            {item('Level Horizon…', () => actions.onOpenFilter('bb-level-horizon'))}
            {item('Render Flames…', () => actions.onOpenFilter('bb-flames'))}
            {item('Calendar Creator…', () => actions.onOpenFilter('bb-calendar'))}
            {item('Bevel Selection…', () => actions.onOpenFilter('bb-bevel-selection'))}
            {item('Feather / Blur Selection Edge…', () => actions.onOpenFilter('bb-feather-selection'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Blur Gallery</div>
            {item('Gaussian Blur…', () => actions.onOpenFilter('gaussian-blur'))}
            {item('Motion Blur…', () => actions.onOpenFilter('motion-blur'))}
            {item('Radial / Spin Blur…', () => actions.onOpenFilter('radial-blur'))}
            {item('Tilt-Shift Blur…', () => actions.onOpenFilter('tilt-shift'))}
            {item('Iris / Field Blur…', () => actions.onOpenFilter('iris-blur'))}
            {item('Surface Blur (Skin Smooth)…', () => actions.onOpenFilter('surface-blur'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Sharpen &amp; Retouch</div>
            {item('Unsharp Mask / Smart Sharpen…', () => actions.onOpenFilter('sharpen'))}
            {item('High Pass…', () => actions.onOpenFilter('high-pass'))}
            {item('Frequency Separation (2-Layer Setup)', actions.onFrequencySeparation)}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Distort</div>
            {item('Pinch / Punch…', () => actions.onOpenFilter('pinch'))}
            {item('Spherize…', () => actions.onOpenFilter('spherize'))}
            {item('Twirl…', () => actions.onOpenFilter('twirl'))}
            {item('Ripple…', () => actions.onOpenFilter('ripple'))}
            {item('Wave…', () => actions.onOpenFilter('wave'))}
            {item('Polar Coordinates (Tiny Planet)…', () => actions.onOpenFilter('polar-coords'))}
            {item('Shear…', () => actions.onOpenFilter('shear'))}
            {item('ZigZag…', () => actions.onOpenFilter('zigzag'))}
            <div className="ps-dropdown-sep" />
            <div className="ps-dropdown-section">Noise, Stylize &amp; Render</div>
            {item('Add Noise…', () => actions.onOpenFilter('noise'))}
            {item('Median / Dust & Scratches…', () => actions.onOpenFilter('median'))}
            {item('Reduce Noise…', () => actions.onOpenFilter('reduce-noise'))}
            {item('Oil Paint (Kuwahara)…', () => actions.onOpenFilter('oil-paint'))}
            {item('Color Halftone…', () => actions.onOpenFilter('halftone'))}
            {item('Mosaic / Pixelate…', () => actions.onOpenFilter('pixelate'))}
            {item('Crystallize…', () => actions.onOpenFilter('crystallize'))}
            {item('Render Clouds…', () => actions.onOpenFilter('clouds'))}
            {item('Render Fibers…', () => actions.onOpenFilter('fibers'))}
            {item('Render Lens Flare…', () => actions.onOpenFilter('lens-flare'))}
            {item('Emboss…', () => actions.onOpenFilter('emboss'))}
            {item('Wind Streaks…', () => actions.onOpenFilter('wind'))}
            {item('Find Edges…', () => actions.onOpenFilter('edge-detect'))}
            {item('Chromatic Aberration…', () => actions.onOpenFilter('chromatic'))}
            {item('Lens Vignette…', () => actions.onOpenFilter('vignette'))}
            {item('Diffuse Glow…', () => actions.onOpenFilter('glow'))}
            {item('Chroma Key / Remove Solid Color…', () => actions.onOpenFilter('chroma-key'))}
          </>
        )}

        {renderMenu(
          'view',
          'View',
          <>
            {item(`${gamutWarning ? '✓ ' : ''}CMYK Gamut Warning`, actions.onToggleGamutWarning, 'Ctrl+Shift+Y')}
            <div className="ps-dropdown-sep" />
            {item('Zoom In', actions.onZoomIn, 'Ctrl++')}
            {item('Zoom Out', actions.onZoomOut, 'Ctrl+-')}
            {item('Fit on Screen', actions.onZoomFit, 'Ctrl+0')}
            {item('100% Actual Pixels', actions.onZoomReset, 'Ctrl+1')}
            <div className="ps-dropdown-sep" />
            {item(`${showRulers ? '✓ ' : ''}Rulers`, actions.onToggleRulers, 'Ctrl+R')}
            {item(`${showGrid ? '✓ ' : ''}Pixel Grid`, actions.onToggleGrid)}
          </>
        )}

        {renderMenu(
          'window',
          'Window',
          <>
            {item(`${showTimeline ? '✓ ' : ''}Timeline (Frame Animation & GIF)`, actions.onToggleTimeline)}
            <div className="ps-dropdown-sep" />
            {item('History', () => actions.onOpenRailDrawer('history'))}
            {item('Brush Settings & Presets', () => actions.onOpenRailDrawer('brush'))}
            {item('Character & Typography', () => actions.onOpenRailDrawer('character'))}
            {item('Clone Source', () => actions.onOpenRailDrawer('clone'))}
            {item('Actions & Automation', () => actions.onOpenRailDrawer('actions'))}
            <div className="ps-dropdown-sep" />
            {item('Reset All Draggable Windows to Dock', actions.onResetWindowLayout)}
          </>
        )}

        {renderMenu(
          'help',
          'Help',
          <>
            {item('Interactive Step-by-Step Tutorial…', actions.onOpenTutorial, 'F1')}
            {item('Quick Command & Tool Finder…', actions.onOpenQuickSearch, 'Ctrl+F')}
            {item('Keyboard Shortcuts Cheat Sheet…', actions.onOpenShortcuts, '?')}
            <div className="ps-dropdown-sep" />
            {item('About PixlEdit', actions.onOpenAbout)}
          </>
        )}
      </div>

      {/* Material 3 Right Controls + Paint.NET-style Studio Window Toggles */}
      <div className="ps-menubar-right">
        {openWindows && actions.onToggleStudioWindow && (
          <div className="ps-win-toggles" title="Toggle Studio Windows">
            <button
              className={`ps-win-toggle-btn ${openWindows.history ? 'active' : ''}`}
              onClick={() => actions.onToggleStudioWindow!('history')}
              title="Toggle History window"
            >
              <GoogleIcon name="history" size={16} />
            </button>
            <button
              className={`ps-win-toggle-btn ${openWindows.layers ? 'active' : ''}`}
              onClick={() => actions.onToggleStudioWindow!('layers')}
              title="Toggle Layers window"
            >
              <GoogleIcon name="layers" size={16} />
            </button>
            <button
              className={`ps-win-toggle-btn ${openWindows.color ? 'active' : ''}`}
              onClick={() => actions.onToggleStudioWindow!('color')}
              title="Toggle Colors window"
            >
              <GoogleIcon name="palette" size={16} />
            </button>
            <button
              className={`ps-win-toggle-btn ${openWindows.adjustments ? 'active' : ''}`}
              onClick={() => actions.onToggleStudioWindow!('adjustments')}
              title="Toggle Adjustments & Properties window"
            >
              <GoogleIcon name="tune" size={16} />
            </button>
          </div>
        )}

        <button
          className={`ps-btn mobile-studio-toggle ${mobileStudioOpen ? 'primary' : 'tonal'}`}
          style={{ padding: '5px 12px' }}
          onClick={actions.onToggleMobileStudio}
          title="Toggle layers and color studio panels"
        >
          <GoogleIcon name="layers" size={16} />
          Panels
        </button>

        <button className="ps-btn tonal" style={{ padding: '5px 13px' }} onClick={actions.onOpenTutorial} title="Interactive guided tutorial (F1)">
          <GoogleIcon name="school" size={16} filled />
          Guide
        </button>

        <button className="ps-icon-btn" data-tour="save-btn" disabled={!hasDoc} onClick={actions.onSaveLocalVault} title="Save locally (Ctrl+S)">
          <GoogleIcon name="save" size={18} />
        </button>
        <button className="ps-icon-btn" onClick={actions.onOpenQuickSearch} title="Search tools and filters (Ctrl+F)">
          <GoogleIcon name="search" size={18} />
        </button>
        <button className="ps-icon-btn" data-tour="settings-btn" onClick={actions.onOpenSettings} title="Settings and color theme (Ctrl+,)">
          <GoogleIcon name="settings" size={18} />
        </button>
        <button className="ps-icon-btn" disabled={!hasDoc} onClick={actions.onExport} title="Export image, PSD, or PXE (Ctrl+Shift+S)">
          <GoogleIcon name="download" size={18} />
        </button>
      </div>
    </div>
  );
};
