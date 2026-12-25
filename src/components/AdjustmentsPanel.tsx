import React from 'react';
import {
  Activity,
  BarChart2,
  Camera,
  Contrast,
  Droplets,
  Eclipse,
  Film,
  Grid3X3,
  Layers,
  Menu,
  Palette,
  Scale,
  Sliders,
  Sparkles,
  Sun,
  SunDim,
  SwatchBook,
  Wand,
} from 'lucide-react';
import { FILTER_DEFINITIONS } from '../engine/filters';
import { LAYER_STYLE_PRESETS } from '../engine/layerStyles';
import { FontPicker } from './FontPicker';
import { ColorSwatchPill } from './TextStyleControls';
import {
  AdjustmentKind,
  DocumentState,
  FillLayerData,
  Layer,
  LayerStyles,
  PatternKind,
  TextWarpStyle,
  VectorShapeData,
} from '../types/editor';

const ADJUSTMENT_GRID: { kind: AdjustmentKind; label: string; icon: React.ReactNode }[] = [
  { kind: 'brightness-contrast', label: 'Brightness / Contrast', icon: <Sun size={14} /> },
  { kind: 'levels', label: 'Levels', icon: <BarChart2 size={14} /> },
  { kind: 'curves', label: 'Curves', icon: <Activity size={14} /> },
  { kind: 'exposure', label: 'Exposure', icon: <SunDim size={14} /> },
  { kind: 'vibrance', label: 'Vibrance', icon: <Sparkles size={14} /> },
  { kind: 'hue-saturation', label: 'Hue / Saturation', icon: <Palette size={14} /> },
  { kind: 'color-balance', label: 'Color Balance', icon: <Scale size={14} /> },
  { kind: 'black-white', label: 'Black & White', icon: <Contrast size={14} /> },
  { kind: 'photo-filter', label: 'Photo Filter', icon: <Camera size={14} /> },
  { kind: 'channel-mixer', label: 'Channel Mixer', icon: <Sliders size={14} /> },
  { kind: 'color-lookup', label: 'Color Lookup (3D LUT)', icon: <Grid3X3 size={14} /> },
  { kind: 'invert', label: 'Invert', icon: <Eclipse size={14} /> },
  { kind: 'posterize', label: 'Posterize', icon: <Layers size={14} /> },
  { kind: 'threshold', label: 'Threshold', icon: <Contrast size={14} style={{ transform: 'rotate(180deg)' }} /> },
  { kind: 'gradient-map', label: 'Gradient Map', icon: <SwatchBook size={14} /> },
  { kind: 'selective-color', label: 'Selective Color', icon: <Droplets size={14} /> },
  { kind: 'shadows-highlights', label: 'Shadows / Highlights', icon: <SunDim size={14} /> },
  { kind: 'clarity-dehaze', label: 'Clarity & Dehaze', icon: <Wand size={14} /> },
  { kind: 'grain', label: 'Film Grain', icon: <Film size={14} /> },
  { kind: 'relight', label: 'Relight (Directional Light)', icon: <Sun size={14} /> },
];

interface AdjustmentsPanelProps {
  doc: DocumentState;
  activeTab: 'adjustments' | 'styles' | 'properties';
  onChangeTab: (tab: 'adjustments' | 'styles' | 'properties') => void;
  onAddAdjustmentLayer: (kind: AdjustmentKind) => void;
  onUpdateAdjustmentParams: (layerId: string, params: Record<string, number | string | boolean>) => void;
  onUpdateFillLayer: (layerId: string, fillData: FillLayerData) => void;
  onUpdateVectorShape: (layerId: string, data: VectorShapeData) => void;
  onUpdateMaskProps: (layerId: string, density: number, feather: number) => void;
  onUpdateTextData: (layerId: string, patch: Partial<NonNullable<Layer['textData']>>) => void;
  onEditTextOnCanvas: (layerId: string) => void;
  onToggleSmartFilter: (layerId: string, sfId: string) => void;
  onApplyStylePreset: (patch: Partial<LayerStyles>) => void;
  onOpenLayerStylesModal: () => void;
  hideHeader?: boolean;
}

export const AdjustmentsPanel: React.FC<AdjustmentsPanelProps> = ({
  doc,
  activeTab,
  onChangeTab,
  onAddAdjustmentLayer,
  onUpdateAdjustmentParams,
  onUpdateFillLayer,
  onUpdateVectorShape,
  onUpdateMaskProps,
  onUpdateTextData,
  onEditTextOnCanvas,
  onToggleSmartFilter,
  onApplyStylePreset,
  onOpenLayerStylesModal,
  hideHeader = false,
}) => {
  const activeLayer: Layer | undefined = doc.layers.find((l) => l.id === doc.activeLayerId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {!hideHeader && (
        <div className="ps-panel-tabs">
          <div className="ps-panel-tab-list">
            <button className={`ps-panel-tab ${activeTab === 'adjustments' ? 'active' : ''}`} onClick={() => onChangeTab('adjustments')}>Adjustments</button>
            <button className={`ps-panel-tab ${activeTab === 'properties' ? 'active' : ''}`} onClick={() => onChangeTab('properties')}>Properties</button>
            <button className={`ps-panel-tab ${activeTab === 'styles' ? 'active' : ''}`} onClick={() => onChangeTab('styles')}>Styles</button>
          </div>
          <span className="ps-panel-menu-icon"><Menu size={12} /></span>
        </div>
      )}

      {/* TAB 1: Exact Photoshop Adjustments Icon Grid ("Add an adjustment") */}
      {activeTab === 'adjustments' && (
        <div style={{ overflowY: 'auto' }}>
          <div style={{ padding: '8px 12px 2px', fontSize: 12, color: 'var(--ps-text-dim)' }}>
            Add an adjustment
          </div>
          <div className="ps-adj-grid">
            {ADJUSTMENT_GRID.map((item) => (
              <button
                key={item.kind}
                className="ps-adj-icon-btn"
                onClick={() => {
                  onAddAdjustmentLayer(item.kind);
                  onChangeTab('properties');
                }}
                title={`Add Non-Destructive ${item.label} Adjustment Layer`}
              >
                {item.icon}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Live Context-Aware Properties Inspector */}
      {activeTab === 'properties' && (
        <div style={{ padding: 10, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9 }}>
          {!activeLayer && <div style={{ color: 'var(--ps-text-dim)' }}>Select a layer to inspect properties.</div>}

          {/* A. Live Non-Destructive Adjustment Layer Editor */}
          {activeLayer?.type === 'adjustment' && activeLayer.adjustmentData && (() => {
            const def = FILTER_DEFINITIONS[activeLayer.adjustmentData.kind];
            const params = activeLayer.adjustmentData.params;
            return (
              <>
                <div style={{ fontWeight: 700, color: 'var(--m3-primary)', fontSize: 12.5 }}>{def.name} (Live Layer)</div>
                {def.params.map((p) => {
                  const val = params[p.key];
                  if (p.type === 'slider') {
                    return (
                      <div key={p.key} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--ps-text-dim)' }}>
                          <span>{p.label}</span>
                          <span style={{ color: 'var(--ps-text)' }}>{Number(val)}{p.unit || ''}</span>
                        </div>
                        <input
                          type="range"
                          min={p.min}
                          max={p.max}
                          step={p.step ?? 1}
                          value={Number(val)}
                          onChange={(e) =>
                            onUpdateAdjustmentParams(activeLayer.id, { ...params, [p.key]: Number(e.target.value) })
                          }
                        />
                      </div>
                    );
                  }
                  if (p.type === 'select' && p.options) {
                    return (
                      <div key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 10.5 }}>{p.label}</span>
                        <select
                          className="ps-select"
                          value={String(val)}
                          onChange={(e) =>
                            onUpdateAdjustmentParams(activeLayer.id, { ...params, [p.key]: e.target.value })
                          }
                        >
                          {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                    );
                  }
                  if (p.type === 'color') {
                    return (
                      <div key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 10.5 }}>{p.label}</span>
                        <input
                          type="color"
                          value={String(val)}
                          onChange={(e) =>
                            onUpdateAdjustmentParams(activeLayer.id, { ...params, [p.key]: e.target.value })
                          }
                          style={{ width: 28, height: 22, padding: 0, border: '1px solid var(--m3-outline)', borderRadius: 6 }}
                        />
                      </div>
                    );
                  }
                  return (
                    <label key={p.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          onUpdateAdjustmentParams(activeLayer.id, { ...params, [p.key]: e.target.checked })
                        }
                      />
                      {p.label}
                    </label>
                  );
                })}
              </>
            );
          })()}

          {/* B. Fill Layer Editor (Solid / Gradient / Pattern) */}
          {activeLayer?.type === 'fill' && activeLayer.fillData && (
            <>
              <div style={{ fontWeight: 600, fontSize: 11.5 }}>Fill Layer ({activeLayer.fillData.fillType})</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Color 1</span>
                <input
                  type="color"
                  value={activeLayer.fillData.color}
                  onChange={(e) => onUpdateFillLayer(activeLayer.id, { ...activeLayer.fillData!, color: e.target.value })}
                />
              </div>
              {activeLayer.fillData.fillType !== 'solid' && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Color 2</span>
                  <input
                    type="color"
                    value={activeLayer.fillData.color2}
                    onChange={(e) => onUpdateFillLayer(activeLayer.id, { ...activeLayer.fillData!, color2: e.target.value })}
                  />
                </div>
              )}
              {activeLayer.fillData.fillType === 'gradient' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                    <span>Angle</span>
                    <span>{activeLayer.fillData.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={activeLayer.fillData.angle}
                    onChange={(e) => onUpdateFillLayer(activeLayer.id, { ...activeLayer.fillData!, angle: Number(e.target.value) })}
                  />
                </div>
              )}
              {activeLayer.fillData.fillType === 'pattern' && (
                <>
                  <select
                    className="ps-select"
                    value={activeLayer.fillData.pattern}
                    onChange={(e) =>
                      onUpdateFillLayer(activeLayer.id, { ...activeLayer.fillData!, pattern: e.target.value as PatternKind })
                    }
                  >
                    <option value="stripes">Diagonal Stripes</option>
                    <option value="checker">Checkerboard</option>
                    <option value="dots">Polka Dots</option>
                    <option value="grid">Precision Grid</option>
                    <option value="crosshatch">Crosshatch</option>
                    <option value="brick">Brickwork</option>
                  </select>
                  <input
                    type="range"
                    min={40}
                    max={250}
                    value={activeLayer.fillData.patternScale}
                    onChange={(e) =>
                      onUpdateFillLayer(activeLayer.id, { ...activeLayer.fillData!, patternScale: Number(e.target.value) })
                    }
                  />
                </>
              )}
            </>
          )}

          {/* C. Vector Shape Live Properties */}
          {activeLayer?.type === 'vector' && activeLayer.vectorData && (
            <>
              <div style={{ fontWeight: 600, fontSize: 11.5 }}>Vector Shape ({activeLayer.vectorData.kind})</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Fill / Stroke</span>
                <div style={{ display: 'flex', gap: 5 }}>
                  <input
                    type="color"
                    value={activeLayer.vectorData.fillColor}
                    onChange={(e) => onUpdateVectorShape(activeLayer.id, { ...activeLayer.vectorData!, fillColor: e.target.value })}
                    title="Fill Color"
                  />
                  <input
                    type="color"
                    value={activeLayer.vectorData.strokeColor}
                    onChange={(e) => onUpdateVectorShape(activeLayer.id, { ...activeLayer.vectorData!, strokeColor: e.target.value })}
                    title="Stroke Color"
                  />
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                  <span>Corner Radius</span>
                  <span>{activeLayer.vectorData.cornerRadius}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={120}
                  value={activeLayer.vectorData.cornerRadius}
                  onChange={(e) =>
                    onUpdateVectorShape(activeLayer.id, { ...activeLayer.vectorData!, cornerRadius: Number(e.target.value) })
                  }
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                  <span>Stroke Width</span>
                  <span>{activeLayer.vectorData.strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={activeLayer.vectorData.strokeWidth}
                  onChange={(e) =>
                    onUpdateVectorShape(activeLayer.id, { ...activeLayer.vectorData!, strokeWidth: Number(e.target.value) })
                  }
                />
              </div>
            </>
          )}

          {/* D. Clean Material 3 Live Text Layer Properties Editor */}
          {activeLayer?.type === 'text' && activeLayer.textData && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>Text layer</strong>
                <button className="ps-btn tonal" style={{ padding: '4px 11px', fontSize: 12 }} onClick={() => onEditTextOnCanvas(activeLayer.id)}>
                  Edit on canvas
                </button>
              </div>
              <textarea
                rows={2}
                className="ps-input"
                style={{ height: 'auto', padding: '7px 9px', fontFamily: 'inherit' }}
                value={activeLayer.textData.text}
                onChange={(e) => onUpdateTextData(activeLayer.id, { text: e.target.value })}
                placeholder="Edit text content directly..."
              />

              <FontPicker
                value={activeLayer.textData.font}
                onChange={(font) => onUpdateTextData(activeLayer.id, { font })}
              />

              {/* Quick 1-click presets */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {[
                  { label: 'Plain', patch: { outlineWidth: 0, blur: 0, glossy: 0, shadow: false, warp: 'none' as TextWarpStyle } },
                  { label: 'Outline', patch: { outlineWidth: 4, outlineColor: '#000000', blur: 0, glossy: 0 } },
                  { label: 'Glossy', patch: { outlineWidth: 2, outlineColor: '#000000', blur: 0, glossy: 88, shadow: true } },
                  { label: 'Sticker', patch: { outlineWidth: 8, outlineColor: '#ffffff', blur: 0, glossy: 0, shadow: true } },
                  { label: 'Soft blur', patch: { outlineWidth: 0, blur: 4, glossy: 0, shadow: true } },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    className="ps-panel-tab"
                    style={{ background: 'var(--m3-surface-high)', padding: '3px 9px', fontSize: 11.5 }}
                    onClick={() => onUpdateTextData(activeLayer.id, pr.patch)}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>

              {/* Fill Color + Size */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12.5 }}>Text color</span>
                <ColorSwatchPill
                  color={activeLayer.textData.color}
                  label={activeLayer.textData.color.toUpperCase()}
                  title="Text fill color"
                  onChange={(color) => onUpdateTextData(activeLayer.id, { color })}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <span>Size</span>
                  <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.size}px</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={220}
                  value={activeLayer.textData.size}
                  onChange={(e) => onUpdateTextData(activeLayer.id, { size: Number(e.target.value) })}
                />
              </div>

              {/* Outline */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingTop: 6, borderTop: '1px solid var(--m3-outline-variant)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                  <span>Outline</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.outlineWidth ?? 0}px</span>
                    <ColorSwatchPill
                      color={activeLayer.textData.outlineColor || '#000000'}
                      title="Outline color"
                      onChange={(outlineColor) =>
                        onUpdateTextData(activeLayer.id, {
                          outlineColor,
                          outlineWidth: Math.max(2, activeLayer.textData!.outlineWidth ?? 0),
                        })
                      }
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={activeLayer.textData.outlineWidth ?? 0}
                  onChange={(e) => onUpdateTextData(activeLayer.id, { outlineWidth: Number(e.target.value) })}
                />
              </div>

              {/* Glossy Shine */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <span>Glossy shine</span>
                  <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.glossy ?? 0}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activeLayer.textData.glossy ?? 0}
                  onChange={(e) => onUpdateTextData(activeLayer.id, { glossy: Number(e.target.value) })}
                />
              </div>

              {/* Blur */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <span>Blur</span>
                  <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.blur ?? 0}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={activeLayer.textData.blur ?? 0}
                  onChange={(e) => onUpdateTextData(activeLayer.id, { blur: Number(e.target.value) })}
                />
              </div>

              {/* Full Customizable Drop Shadow */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  padding: '8px 9px',
                  borderRadius: 10,
                  background: 'var(--m3-surface-high)',
                  border: '1px solid var(--m3-outline-variant)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(activeLayer.textData.shadow)}
                      onChange={(e) => onUpdateTextData(activeLayer.id, { shadow: e.target.checked })}
                    />
                    Drop shadow
                  </label>
                  <ColorSwatchPill
                    color={activeLayer.textData.shadowColor || '#000000'}
                    title="Shadow color"
                    onChange={(shadowColor) => onUpdateTextData(activeLayer.id, { shadowColor, shadow: true })}
                  />
                </div>
                {activeLayer.textData.shadow && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                          <span>Opacity</span>
                          <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.shadowOpacity ?? 65}%</span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          value={activeLayer.textData.shadowOpacity ?? 65}
                          onChange={(e) => onUpdateTextData(activeLayer.id, { shadowOpacity: Number(e.target.value) })}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                          <span>Blur</span>
                          <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.shadowBlur ?? 10}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={50}
                          value={activeLayer.textData.shadowBlur ?? 10}
                          onChange={(e) => onUpdateTextData(activeLayer.id, { shadowBlur: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                          <span>Offset X</span>
                          <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.shadowOffsetX ?? 4}px</span>
                        </div>
                        <input
                          type="range"
                          min={-60}
                          max={60}
                          value={activeLayer.textData.shadowOffsetX ?? 4}
                          onChange={(e) => onUpdateTextData(activeLayer.id, { shadowOffsetX: Number(e.target.value) })}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                          <span>Offset Y</span>
                          <span style={{ color: 'var(--ps-text-dim)' }}>{activeLayer.textData.shadowOffsetY ?? 5}px</span>
                        </div>
                        <input
                          type="range"
                          min={-60}
                          max={60}
                          value={activeLayer.textData.shadowOffsetY ?? 5}
                          onChange={(e) => onUpdateTextData(activeLayer.id, { shadowOffsetY: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
              <select
                className="ps-select"
                value={activeLayer.textData.warp || 'none'}
                onChange={(e) =>
                  onUpdateTextData(activeLayer.id, {
                    warp: e.target.value as TextWarpStyle,
                    warpBend: activeLayer.textData!.warpBend ?? 35,
                  })
                }
              >
                <option value="none">Warp: None</option>
                <option value="arc">Warp: Arc</option>
                <option value="arc-lower">Warp: Arc Lower</option>
                <option value="arc-upper">Warp: Arc Upper</option>
                <option value="arch">Warp: Arch</option>
                <option value="bulge">Warp: Bulge</option>
                <option value="wave">Warp: Wave</option>
                <option value="flag">Warp: Flag</option>
                <option value="rise">Warp: Rise</option>
                <option value="fish">Warp: Fish</option>
              </select>
              {activeLayer.textData.warp && activeLayer.textData.warp !== 'none' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                    <span>Warp Bend</span>
                    <span>{activeLayer.textData.warpBend ?? 35}%</span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={activeLayer.textData.warpBend ?? 35}
                    onChange={(e) => onUpdateTextData(activeLayer.id, { warpBend: Number(e.target.value) })}
                  />
                </div>
              )}
            </>
          )}

          {/* E. Smart Object Non-Destructive Smart Filters List */}
          {activeLayer?.type === 'smart' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontWeight: 600, fontSize: 11.5 }}>Smart Object Filters</div>
              {(!activeLayer.smartFilters || activeLayer.smartFilters.length === 0) ? (
                <div style={{ fontSize: 11.5, color: 'var(--ps-text-dim)' }}>
                  Apply any Filter from the Filter menu to attach a non-destructive Smart Filter here!
                </div>
              ) : (
                activeLayer.smartFilters.map((sf) => (
                  <label key={sf.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                    <input
                      type="checkbox"
                      checked={sf.enabled}
                      onChange={() => onToggleSmartFilter(activeLayer.id, sf.id)}
                    />
                    {sf.name}
                  </label>
                ))
              )}
            </div>
          )}

          {/* F. Mask Properties (Density & Feather!) */}
          {activeLayer?.mask && (
            <div style={{ borderTop: '1px solid var(--m3-outline-variant)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontWeight: 600, fontSize: 11 }}>Layer Mask Properties</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                <span>Density</span>
                <span>{activeLayer.maskDensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={activeLayer.maskDensity}
                onChange={(e) => onUpdateMaskProps(activeLayer.id, Number(e.target.value), activeLayer.maskFeather)}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                <span>Feather</span>
                <span>{activeLayer.maskFeather}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={35}
                value={activeLayer.maskFeather}
                onChange={(e) => onUpdateMaskProps(activeLayer.id, activeLayer.maskDensity, Number(e.target.value))}
              />
            </div>
          )}

          {/* Default info for standard raster layer without mask */}
          {activeLayer?.type === 'raster' && !activeLayer.mask && (
            <div style={{ fontSize: 12, color: 'var(--ps-text-dim)', lineHeight: 1.5 }}>
              <div><strong style={{ color: 'var(--ps-text)' }}>Pixel Layer:</strong> {activeLayer.name}</div>
              <div>Document: {doc.width} × {doc.height} px ({doc.colorMode.toUpperCase()}/{doc.bitDepth})</div>
              <button className="ps-btn" style={{ marginTop: 8 }} onClick={onOpenLayerStylesModal}>
                Open Layer Styles (fx) &amp; Blend If…
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Layer Style Presets */}
      {activeTab === 'styles' && (
        <div style={{ padding: 10, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {LAYER_STYLE_PRESETS.map((pr) => (
              <button
                key={pr.id}
                onClick={() => onApplyStylePreset(pr.apply())}
                title={`Apply "${pr.name}" Layer Style`}
                style={{
                  height: 40,
                  borderRadius: 10,
                  border: '1px solid var(--m3-outline)',
                  background: pr.previewBg,
                  color: '#111',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  textShadow: '0 1px 2px rgba(255,255,255,0.7)',
                }}
              >
                {pr.name}
              </button>
            ))}
          </div>
          <button className="ps-btn" onClick={onOpenLayerStylesModal}>
            Customize Layer Styles (fx) &amp; Blend If…
          </button>
        </div>
      )}
    </div>
  );
};
