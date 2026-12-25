import React from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  Bold,
  Italic,
  Sparkles,
  Underline,
} from 'lucide-react';
import {
  GradientKind,
  PatternKind,
  ShapeKind,
  SymmetryMode,
  TOOL_META,
  ToolId,
  ToolSettings,
} from '../types/editor';
import { getToolIcon } from './Toolbox';
import { FontPicker } from './FontPicker';
import { ColorSwatchPill, TextEffectsPopover } from './TextStyleControls';

interface ToolOptionsBarProps {
  activeTool: ToolId;
  settings: ToolSettings;
  primaryColor: string;
  onChangePrimaryColor: (hex: string) => void;
  onChange: (patch: Partial<ToolSettings>) => void;
  onAlignLayer: (dir: 'left' | 'cx' | 'right' | 'top' | 'cy' | 'bottom') => void;
  onStartFreeTransform: () => void;
  hasSelection: boolean;
  onOpenSelectAndMask: () => void;
  onDeselect: () => void;
  onInvertSelection: () => void;
  onContentAwareFill: () => void;
  onOpenBrushSettings: () => void;
  onOpenCloneSource: () => void;
}

export const ToolOptionsBar: React.FC<ToolOptionsBarProps> = ({
  activeTool,
  settings,
  primaryColor,
  onChangePrimaryColor,
  onChange,
  onAlignLayer,
  onStartFreeTransform,
  hasSelection,
  onOpenSelectAndMask,
  onDeselect,
  onInvertSelection,
  onContentAwareFill,
  onOpenBrushSettings,
  onOpenCloneSource,
}) => {
  const meta = TOOL_META[activeTool];

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    key: keyof ToolSettings,
    unit = '',
    width = 66
  ) => (
    <div className="ps-opt-group">
      <span className="ps-opt-label">{label}:</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange({ [key]: Number(e.target.value) })}
        style={{ width }}
      />
      <span style={{ fontSize: 10.5, minWidth: 28, fontVariantNumeric: 'tabular-nums' }}>
        {value}{unit}
      </span>
    </div>
  );

  const selectionModeButtons = (
    <div className="ps-opt-group">
      {(
        [
          { m: 'replace', l: 'New' },
          { m: 'add', l: 'Add' },
          { m: 'subtract', l: 'Sub' },
          { m: 'intersect', l: 'Int' },
        ] as const
      ).map((x) => (
        <button
          key={x.m}
          className={`ps-btn ${settings.selectionMode === x.m ? 'primary' : ''}`}
          style={{ padding: '1px 6px', fontSize: 10.5, height: 21 }}
          onClick={() => onChange({ selectionMode: x.m })}
        >
          {x.l}
        </button>
      ))}
    </div>
  );

  return (
    <div className="ps-options-bar" data-tour="options-bar">
      {/* Active Tool Icon Badge (exact PS top-left options bar) */}
      <div className="ps-opt-group" title={meta.name}>
        {getToolIcon(activeTool, 14)}
      </div>
      <div className="ps-opt-sep" />

      {/* MOVE TOOL (Matches reference screenshot: Auto-Select, Show Transform Controls, Align Icons!) */}
      {activeTool === 'move' && (
        <>
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.autoSelectLayer}
              onChange={(e) => onChange({ autoSelectLayer: e.target.checked })}
            />
            <span>Auto-Select:</span>
          </label>
          <select className="ps-select" defaultValue="layer" style={{ width: 68 }}>
            <option value="layer">Layer</option>
            <option value="group">Group</option>
          </select>
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.showTransformControls}
              onChange={(e) => {
                onChange({ showTransformControls: e.target.checked });
                if (e.target.checked) onStartFreeTransform();
              }}
            />
            <span>Show Transform Controls</span>
          </label>
          <div className="ps-opt-sep" />
          {/* Align Icons matching PS screenshot */}
          <div className="ps-opt-group" style={{ gap: 2 }}>
            <button className="ps-icon-btn" onClick={() => onAlignLayer('top')} title="Align Top Edges">
              <AlignStartHorizontal size={13} />
            </button>
            <button className="ps-icon-btn" onClick={() => onAlignLayer('cy')} title="Align Vertical Centers">
              <AlignCenterHorizontal size={13} />
            </button>
            <button className="ps-icon-btn" onClick={() => onAlignLayer('bottom')} title="Align Bottom Edges">
              <AlignEndHorizontal size={13} />
            </button>
            <div className="ps-opt-sep" style={{ margin: '0 2px' }} />
            <button className="ps-icon-btn" onClick={() => onAlignLayer('left')} title="Align Left Edges">
              <AlignStartVertical size={13} />
            </button>
            <button className="ps-icon-btn" onClick={() => onAlignLayer('cx')} title="Align Horizontal Centers">
              <AlignCenterVertical size={13} />
            </button>
            <button className="ps-icon-btn" onClick={() => onAlignLayer('right')} title="Align Right Edges">
              <AlignEndVertical size={13} />
            </button>
          </div>
          <div className="ps-opt-sep" />
          <button className="ps-btn" style={{ height: 22, fontSize: 10.5 }} onClick={onStartFreeTransform}>
            Free Transform (Ctrl+T)
          </button>
        </>
      )}

      {/* SELECTION TOOLS */}
      {(activeTool === 'rect-select' ||
        activeTool === 'ellipse-select' ||
        activeTool === 'row-select' ||
        activeTool === 'col-select' ||
        activeTool === 'lasso' ||
        activeTool === 'poly-lasso' ||
        activeTool === 'magnetic-lasso' ||
        activeTool === 'magic-wand' ||
        activeTool === 'quick-select' ||
        activeTool === 'select-brush') && (
        <>
          {selectionModeButtons}
          <div className="ps-opt-sep" />
          {(activeTool === 'magic-wand' || activeTool === 'quick-select') && (
            <>
              {slider('Tolerance', settings.wandTolerance, 0, 200, 'wandTolerance', '', 56)}
              <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.wandContiguous}
                  onChange={(e) => onChange({ wandContiguous: e.target.checked })}
                />
                <span>Contiguous</span>
              </label>
            </>
          )}
          {(activeTool === 'quick-select' || activeTool === 'select-brush') &&
            slider('Brush', settings.quickSelectSize, 6, 150, 'quickSelectSize', 'px', 56)}
          {slider('Feather', settings.selectionFeather, 0, 40, 'selectionFeather', 'px', 50)}
          <div className="ps-opt-sep" />
          <button
            className="ps-btn"
            style={{ height: 22, fontSize: 10.5 }}
            disabled={!hasSelection}
            onClick={onOpenSelectAndMask}
          >
            Select and Mask…
          </button>
          {hasSelection && (
            <>
              <button className="ps-btn" style={{ height: 22, fontSize: 10.5 }} onClick={onContentAwareFill}>
                Content-Aware Fill
              </button>
              <button className="ps-btn" style={{ height: 22, fontSize: 10.5 }} onClick={onInvertSelection}>
                Invert
              </button>
              <button className="ps-btn" style={{ height: 22, fontSize: 10.5 }} onClick={onDeselect}>
                Deselect
              </button>
            </>
          )}
        </>
      )}

      {/* CROP & SLICE */}
      {activeTool === 'crop' && (
        <>
          <select
            className="ps-select"
            value={settings.cropAspect}
            onChange={(e) => onChange({ cropAspect: e.target.value as ToolSettings['cropAspect'] })}
          >
            <option value="free">Ratio: Unconstrained</option>
            <option value="1:1">1 : 1 (Square)</option>
            <option value="16:9">16 : 9 (Widescreen)</option>
            <option value="4:3">4 : 3</option>
            <option value="3:2">3 : 2 (DSLR)</option>
            <option value="4:5">4 : 5 (Portrait)</option>
            <option value="9:16">9 : 16 (Vertical)</option>
          </select>
          <select
            className="ps-select"
            value={settings.cropOverlay}
            onChange={(e) => onChange({ cropOverlay: e.target.value as ToolSettings['cropOverlay'] })}
          >
            <option value="thirds">Rule of Thirds</option>
            <option value="golden">Golden Ratio</option>
            <option value="grid">Grid</option>
            <option value="diagonal">Diagonal</option>
            <option value="none">No Overlay</option>
          </select>
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.cropDeletePixels}
              onChange={(e) => onChange({ cropDeletePixels: e.target.checked })}
            />
            <span>Delete Cropped Pixels</span>
          </label>
        </>
      )}

      {activeTool === 'slice' && (
        <span className="ps-opt-label">Drag rectangular export slices across your artwork, then use File &gt; Export &gt; Export Slices.</span>
      )}

      {/* BRUSH / PENCIL / COLOR REPLACE / MIXER */}
      {(activeTool === 'brush' ||
        activeTool === 'pencil' ||
        activeTool === 'color-replace' ||
        activeTool === 'mixer-brush' ||
        activeTool === 'history-brush') && (
        <>
          {slider(
            'Size',
            activeTool === 'pencil' ? settings.pencilSize : settings.brushSize,
            1,
            250,
            activeTool === 'pencil' ? 'pencilSize' : 'brushSize',
            'px'
          )}
          {activeTool !== 'pencil' && slider('Hardness', settings.brushHardness, 0, 100, 'brushHardness', '%', 54)}
          {slider('Opacity', settings.brushOpacity, 1, 100, 'brushOpacity', '%', 54)}
          {activeTool === 'brush' && slider('Flow', settings.brushFlow, 5, 100, 'brushFlow', '%', 50)}
          {activeTool === 'brush' && (
            <>
              <div className="ps-opt-group">
                <span className="ps-opt-label">Smoothing:</span>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={settings.brushDynamics.smoothing}
                  onChange={(e) =>
                    onChange({ brushDynamics: { ...settings.brushDynamics, smoothing: Number(e.target.value) } })
                  }
                  style={{ width: 50 }}
                />
                <span style={{ fontSize: 10.5 }}>{settings.brushDynamics.smoothing}%</span>
              </div>
              <div className="ps-opt-sep" />
              <div className="ps-opt-group" title="Live Symmetry Painting Guide">
                <Sparkles size={13} style={{ color: settings.symmetryMode !== 'off' ? 'var(--m3-primary)' : 'var(--ps-text-dim)' }} />
                <select
                  className="ps-select"
                  value={settings.symmetryMode}
                  onChange={(e) => onChange({ symmetryMode: e.target.value as SymmetryMode })}
                >
                  <option value="off">Symmetry: Off</option>
                  <option value="vertical">Vertical</option>
                  <option value="horizontal">Horizontal</option>
                  <option value="dual">Dual Axis</option>
                  <option value="diagonal">Diagonal</option>
                  <option value="wavy">Wavy</option>
                  <option value="circle">Circle (4-Way)</option>
                  <option value="spiral">Spiral</option>
                  <option value="parallel">Parallel Lines</option>
                  <option value="radial">Radial</option>
                  <option value="mandala">Mandala</option>
                </select>
                {(settings.symmetryMode === 'radial' ||
                  settings.symmetryMode === 'mandala' ||
                  settings.symmetryMode === 'spiral') && (
                  <input
                    type="number"
                    className="ps-input"
                    min={3}
                    max={12}
                    value={settings.symmetryCount}
                    onChange={(e) => onChange({ symmetryCount: Math.max(3, Math.min(12, Number(e.target.value))) })}
                    style={{ width: 42 }}
                    title="Symmetry Segments"
                  />
                )}
              </div>
              <button className="ps-btn" style={{ height: 22, fontSize: 10.5 }} onClick={onOpenBrushSettings}>
                Brush Settings…
              </button>
            </>
          )}
        </>
      )}

      {/* ERASER TOOLS */}
      {(activeTool === 'eraser' || activeTool === 'bg-eraser' || activeTool === 'magic-eraser') && (
        <>
          {activeTool !== 'magic-eraser' && slider('Size', settings.eraserSize, 1, 250, 'eraserSize', 'px')}
          {activeTool === 'eraser' && slider('Hardness', settings.eraserHardness, 0, 100, 'eraserHardness', '%', 54)}
          {activeTool === 'eraser' && slider('Opacity', settings.eraserOpacity, 1, 100, 'eraserOpacity', '%', 54)}
          {(activeTool === 'bg-eraser' || activeTool === 'magic-eraser') &&
            slider('Tolerance', settings.bgEraserTolerance, 1, 180, 'bgEraserTolerance', '', 62)}
          {activeTool === 'magic-eraser' && (
            <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.wandContiguous}
                onChange={(e) => onChange({ wandContiguous: e.target.checked })}
              />
              <span>Contiguous</span>
            </label>
          )}
        </>
      )}

      {/* CLONE & HEALING TOOLS */}
      {activeTool === 'clone' && (
        <>
          {slider('Size', settings.cloneSize, 4, 200, 'cloneSize', 'px')}
          {slider('Hardness', settings.cloneHardness, 0, 100, 'cloneHardness', '%', 54)}
          {slider('Opacity', settings.cloneOpacity, 1, 100, 'cloneOpacity', '%', 54)}
          <button className="ps-btn" style={{ height: 22, fontSize: 10.5 }} onClick={onOpenCloneSource}>
            Clone Source…
          </button>
        </>
      )}

      {(activeTool === 'spot-heal' || activeTool === 'heal' || activeTool === 'red-eye') && (
        <>
          {slider('Size', settings.healSize, 4, 180, 'healSize', 'px')}
          {activeTool === 'heal' && <span className="ps-opt-label">Alt+Click to pick clean texture source, then paint over flaw</span>}
          {activeTool === 'spot-heal' && <span className="ps-opt-label">Algorithmic patch healing (zero AI) — dab over blemishes</span>}
          {activeTool === 'red-eye' && <span className="ps-opt-label">Click directly on red flash pupils</span>}
        </>
      )}

      {(activeTool === 'patch' || activeTool === 'content-move') && (
        <span className="ps-opt-label">{meta.tip}</span>
      )}

      {/* BLUR / SHARPEN / SMUDGE / DODGE / BURN / SPONGE */}
      {(activeTool === 'blur-brush' ||
        activeTool === 'sharpen-brush' ||
        activeTool === 'smudge' ||
        activeTool === 'dodge' ||
        activeTool === 'burn' ||
        activeTool === 'sponge') && (
        <>
          {slider('Size', settings.retouchSize, 6, 200, 'retouchSize', 'px')}
          {slider('Strength', settings.retouchStrength, 5, 100, 'retouchStrength', '%', 62)}
          {activeTool === 'sponge' && (
            <select
              className="ps-select"
              value={settings.spongeMode}
              onChange={(e) => onChange({ spongeMode: e.target.value as 'saturate' | 'desaturate' })}
            >
              <option value="saturate">Mode: Saturate</option>
              <option value="desaturate">Mode: Desaturate</option>
            </select>
          )}
        </>
      )}

      {/* PAINT BUCKET */}
      {activeTool === 'fill' && (
        <>
          <select
            className="ps-select"
            value={settings.fillMode}
            onChange={(e) => onChange({ fillMode: e.target.value as 'foreground' | 'pattern' })}
          >
            <option value="foreground">Foreground</option>
            <option value="pattern">Pattern</option>
          </select>
          {settings.fillMode === 'pattern' && (
            <select
              className="ps-select"
              value={settings.fillPattern}
              onChange={(e) => onChange({ fillPattern: e.target.value as PatternKind })}
            >
              <option value="stripes">Stripes</option>
              <option value="checker">Checker</option>
              <option value="dots">Dots</option>
              <option value="grid">Grid</option>
              <option value="crosshatch">Crosshatch</option>
              <option value="brick">Brick</option>
            </select>
          )}
          {slider('Tolerance', settings.fillTolerance, 0, 200, 'fillTolerance', '', 56)}
          {slider('Opacity', settings.fillOpacity, 1, 100, 'fillOpacity', '%', 52)}
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.fillContiguous}
              onChange={(e) => onChange({ fillContiguous: e.target.checked })}
            />
            <span>Contiguous</span>
          </label>
        </>
      )}

      {/* GRADIENT */}
      {activeTool === 'gradient' && (
        <>
          <select
            className="ps-select"
            value={settings.gradientKind}
            onChange={(e) => onChange({ gradientKind: e.target.value as GradientKind })}
          >
            <option value="linear">Linear</option>
            <option value="radial">Radial</option>
            <option value="angle">Angle</option>
            <option value="reflected">Reflected</option>
            <option value="diamond">Diamond</option>
          </select>
          <select
            className="ps-select"
            value={settings.gradientColorMode}
            onChange={(e) => onChange({ gradientColorMode: e.target.value as 'fg-bg' | 'fg-transparent' })}
          >
            <option value="fg-bg">FG → BG</option>
            <option value="fg-transparent">FG → Transparent</option>
          </select>
          {slider('Opacity', settings.gradientOpacity, 1, 100, 'gradientOpacity', '%', 56)}
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.gradientReverse}
              onChange={(e) => onChange({ gradientReverse: e.target.checked })}
            />
            <span>Reverse</span>
          </label>
        </>
      )}

      {/* SHAPES & LINE */}
      {activeTool === 'shape' && (
        <>
          <select
            className="ps-select"
            value={settings.shapeKind}
            onChange={(e) => onChange({ shapeKind: e.target.value as ShapeKind })}
          >
            <option value="rect">Rectangle</option>
            <option value="rounded-rect">Rounded Rectangle</option>
            <option value="ellipse">Ellipse</option>
            <option value="triangle">Triangle</option>
            <option value="polygon">Polygon</option>
            <option value="star">Star</option>
            <option value="heart">Heart</option>
            <option value="arrow-right">Arrow Block</option>
            <option value="speech-bubble">Speech Bubble</option>
            <option value="shield">Shield</option>
          </select>
          <select
            className="ps-select"
            value={settings.shapeStyle}
            onChange={(e) => onChange({ shapeStyle: e.target.value as ToolSettings['shapeStyle'] })}
          >
            <option value="both">Fill + Stroke</option>
            <option value="fill">Fill Only</option>
            <option value="stroke">Stroke Only</option>
          </select>
          {slider('Stroke', settings.shapeStrokeWidth, 1, 35, 'shapeStrokeWidth', 'px', 50)}
          {settings.shapeKind === 'rounded-rect' &&
            slider('Radius', settings.shapeCornerRadius, 0, 120, 'shapeCornerRadius', 'px', 50)}
          {(settings.shapeKind === 'polygon' || settings.shapeKind === 'star') &&
            slider('Sides', settings.shapeSides, 3, 12, 'shapeSides', '', 46)}
        </>
      )}

      {activeTool === 'line' && (
        <>
          {slider('Weight', settings.lineWidth, 1, 60, 'lineWidth', 'px', 60)}
          <select
            className="ps-select"
            value={settings.lineStyle}
            onChange={(e) => onChange({ lineStyle: e.target.value as ToolSettings['lineStyle'] })}
          >
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="dotted">Dotted</option>
          </select>
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={settings.lineArrowEnd} onChange={(e) => onChange({ lineArrowEnd: e.target.checked })} />
            <span>End Arrow</span>
          </label>
          <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={settings.lineArrowStart} onChange={(e) => onChange({ lineArrowStart: e.target.checked })} />
            <span>Start Arrow</span>
          </label>
        </>
      )}

      {/* TYPOGRAPHY — Clean Material 3 Font, Color, Size, Format, and Effects Popover */}
      {(activeTool === 'text' || activeTool === 'vertical-text' || activeTool === 'text-mask') && (
        <>
          <FontPicker
            compact
            value={settings.textFont}
            onChange={(textFont) => onChange({ textFont })}
          />
          <ColorSwatchPill
            color={primaryColor}
            label="Color"
            title="Text fill color"
            onChange={onChangePrimaryColor}
          />
          {slider('Size', settings.textSize, 10, 220, 'textSize', 'px', 64)}
          <div className="ps-opt-sep" />
          <div className="ps-opt-group" style={{ gap: 2 }}>
            <button className={`ps-icon-btn ${settings.textBold ? 'active' : ''}`} onClick={() => onChange({ textBold: !settings.textBold })} title="Bold"><Bold size={14} /></button>
            <button className={`ps-icon-btn ${settings.textItalic ? 'active' : ''}`} onClick={() => onChange({ textItalic: !settings.textItalic })} title="Italic"><Italic size={14} /></button>
            <button className={`ps-icon-btn ${settings.textUnderline ? 'active' : ''}`} onClick={() => onChange({ textUnderline: !settings.textUnderline })} title="Underline"><Underline size={14} /></button>
          </div>
          <div className="ps-opt-group" style={{ gap: 2 }}>
            <button className={`ps-icon-btn ${settings.textAlign === 'left' ? 'active' : ''}`} onClick={() => onChange({ textAlign: 'left' })} title="Align left"><AlignLeft size={14} /></button>
            <button className={`ps-icon-btn ${settings.textAlign === 'center' ? 'active' : ''}`} onClick={() => onChange({ textAlign: 'center' })} title="Align center"><AlignCenter size={14} /></button>
            <button className={`ps-icon-btn ${settings.textAlign === 'right' ? 'active' : ''}`} onClick={() => onChange({ textAlign: 'right' })} title="Align right"><AlignRight size={14} /></button>
          </div>
          <div className="ps-opt-sep" />
          <TextEffectsPopover
            values={{
              outlineWidth: settings.textOutlineWidth,
              outlineColor: settings.textOutlineColor,
              blur: settings.textBlur,
              glossy: settings.textGlossy,
              shadow: settings.textShadow,
              shadowColor: settings.textShadowColor,
              shadowOpacity: settings.textShadowOpacity,
              shadowBlur: settings.textShadowBlur,
              shadowOffsetX: settings.textShadowOffsetX,
              shadowOffsetY: settings.textShadowOffsetY,
              warp: settings.textWarp,
              warpBend: settings.textWarpBend,
            }}
            onChange={(patch) =>
              onChange({
                ...(patch.outlineWidth !== undefined ? { textOutlineWidth: patch.outlineWidth } : {}),
                ...(patch.outlineColor !== undefined ? { textOutlineColor: patch.outlineColor } : {}),
                ...(patch.blur !== undefined ? { textBlur: patch.blur } : {}),
                ...(patch.glossy !== undefined ? { textGlossy: patch.glossy } : {}),
                ...(patch.shadow !== undefined ? { textShadow: patch.shadow } : {}),
                ...(patch.shadowColor !== undefined ? { textShadowColor: patch.shadowColor } : {}),
                ...(patch.shadowOpacity !== undefined ? { textShadowOpacity: patch.shadowOpacity } : {}),
                ...(patch.shadowBlur !== undefined ? { textShadowBlur: patch.shadowBlur } : {}),
                ...(patch.shadowOffsetX !== undefined ? { textShadowOffsetX: patch.shadowOffsetX } : {}),
                ...(patch.shadowOffsetY !== undefined ? { textShadowOffsetY: patch.shadowOffsetY } : {}),
                ...(patch.warp !== undefined ? { textWarp: patch.warp } : {}),
                ...(patch.warpBend !== undefined ? { textWarpBend: patch.warpBend } : {}),
              })
            }
          />
        </>
      )}

      {/* PEN / PATH / EYEDROPPER / HAND / ZOOM */}
      {(activeTool === 'pen' || activeTool === 'curvature-pen' || activeTool === 'freeform-pen' || activeTool === 'path-select') && (
        <span className="ps-opt-label">{meta.tip}</span>
      )}

      {activeTool === 'eyedropper' && (
        <label className="ps-opt-group" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.eyedropperSampleAll}
            onChange={(e) => onChange({ eyedropperSampleAll: e.target.checked })}
          />
          <span>Sample: All Layers</span>
        </label>
      )}

      {(activeTool === 'hand' || activeTool === 'zoom') && (
        <span className="ps-opt-label">{meta.tip}</span>
      )}
    </div>
  );
};
