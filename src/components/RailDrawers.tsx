import React, { useState } from 'react';
import {
  Brush,
  Circle,
  Code2,
  FolderSync,
  History,
  Play,
  Plus,
  Redo2,
  Square,
  Stamp,
  Table,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import {
  BUILTIN_BRUSH_PRESETS,
  BrushPreset,
  DocumentState,
  EditorAction,
  TextWarpStyle,
  ToolSettings,
} from '../types/editor';
import { ColorSwatchPill } from './TextStyleControls';

export type RailDrawerId = null | 'history' | 'brush' | 'character' | 'clone' | 'actions';

interface RailDrawersProps {
  activeDrawer: RailDrawerId;
  onClose: () => void;
  doc: DocumentState;
  toolSettings: ToolSettings;
  onChangeToolSettings: (patch: Partial<ToolSettings>) => void;
  customPresets: BrushPreset[];
  onSaveBrushPreset: (name: string) => void;
  onApplyBrushPreset: (preset: BrushPreset) => void;
  onJumpHistory: (idx: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  actions: EditorAction[];
  isRecording: boolean;
  recordingStepsCount: number;
  onStartRecord: () => void;
  onStopRecord: (name: string) => void;
  onPlayAction: (action: EditorAction) => void;
  onDeleteAction: (id: string) => void;
  onOpenBatchModal: () => void;
  onOpenCsvModal: () => void;
  onOpenScriptModal: () => void;
  hideHeader?: boolean;
}

export const RailDrawers: React.FC<RailDrawersProps> = ({
  activeDrawer,
  onClose,
  doc,
  toolSettings,
  onChangeToolSettings,
  customPresets,
  onSaveBrushPreset,
  onApplyBrushPreset,
  onJumpHistory,
  onUndo,
  onRedo,
  actions,
  isRecording,
  recordingStepsCount,
  onStartRecord,
  onStopRecord,
  onPlayAction,
  onDeleteAction,
  onOpenBatchModal,
  onOpenCsvModal,
  onOpenScriptModal,
  hideHeader = false,
}) => {
  const [presetName, setPresetName] = useState('My Custom Brush');
  const [actionName, setActionName] = useState('My Action');

  if (!activeDrawer) return null;

  const dyn = toolSettings.brushDynamics;
  const setDyn = (patch: Partial<typeof dyn>) =>
    onChangeToolSettings({ brushDynamics: { ...dyn, ...patch } });

  const clone = toolSettings.cloneSource;
  const setClone = (patch: Partial<typeof clone>) =>
    onChangeToolSettings({ cloneSource: { ...clone, ...patch } });

  const titleMap: Record<Exclude<RailDrawerId, null>, { label: string; icon: React.ReactNode }> = {
    history: { label: 'History', icon: <History size={12} /> },
    brush: { label: 'Brush Settings & Presets', icon: <Brush size={12} /> },
    character: { label: 'Character & Typography', icon: <Type size={12} /> },
    clone: { label: 'Clone Source', icon: <Stamp size={12} /> },
    actions: { label: 'Actions & Automation', icon: <Play size={12} /> },
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {!hideHeader && (
        <div className="ps-panel-tabs" style={{ paddingRight: 4 }}>
          <div className="ps-panel-tab active" style={{ gap: 5 }}>
            {titleMap[activeDrawer].icon}
            {titleMap[activeDrawer].label}
          </div>
          <button className="ps-icon-btn" onClick={onClose} title="Close Drawer">
            <X size={12} />
          </button>
        </div>
      )}

      {/* 1. HISTORY */}
      {activeDrawer === 'history' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ display: 'flex', gap: 6, padding: 8, borderBottom: '1px solid var(--m3-outline-variant)' }}>
            <button className="ps-btn" style={{ flex: 1 }} onClick={onUndo} disabled={doc.historyIndex <= 0}>
              <Undo2 size={13} /> Undo
            </button>
            <button className="ps-btn" style={{ flex: 1 }} onClick={onRedo} disabled={doc.historyIndex >= doc.history.length - 1}>
              <Redo2 size={13} /> Redo
            </button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', background: 'var(--m3-surface-low)', padding: '4px' }}>
            {doc.history.map((h, idx) => (
              <button
                key={h.id}
                onClick={() => onJumpHistory(idx)}
                style={{
                  width: '100%',
                  border: 'none',
                  borderRadius: 10,
                  marginBottom: 2,
                  background: idx === doc.historyIndex ? 'var(--m3-primary-container)' : 'transparent',
                  color: idx === doc.historyIndex ? 'var(--m3-on-primary-container)' : idx > doc.historyIndex ? 'var(--ps-text-dim)' : 'var(--ps-text)',
                  padding: '7px 10px',
                  fontSize: 12,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>{idx + 1}. {h.label}</span>
                {idx === doc.historyIndex && <span style={{ fontSize: 11, color: 'var(--m3-primary)', fontWeight: 600 }}>Current</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2. BRUSH SETTINGS & PRESETS */}
      {activeDrawer === 'brush' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--m3-primary)' }}>Brush Presets</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[...BUILTIN_BRUSH_PRESETS, ...customPresets].map((pr) => (
              <button
                key={pr.id}
                className="ps-btn"
                style={{ justifyContent: 'space-between', fontSize: 11.5 }}
                onClick={() => onApplyBrushPreset(pr)}
              >
                <span>{pr.name}</span>
                <span style={{ color: 'var(--ps-text-dim)', fontSize: 11 }}>{pr.size}px, {pr.hardness}%</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="ps-input"
              style={{ flex: 1 }}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
            />
            <button className="ps-btn primary" style={{ padding: '4px 10px' }} onClick={() => onSaveBrushPreset(presetName)} title="Save Current Brush Preset">
              <Plus size={14} />
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--m3-outline-variant)', paddingTop: 9, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--m3-primary)' }}>Brush Tip &amp; Dynamics</div>
            {(
              [
                ['Spacing', 'spacing', 5, 180, '%'],
                ['Roundness', 'roundness', 10, 100, '%'],
                ['Angle', 'angle', 0, 360, '°'],
                ['Size Jitter', 'sizeJitter', 0, 100, '%'],
                ['Angle Jitter', 'angleJitter', 0, 100, '%'],
                ['Scattering', 'scatter', 0, 200, '%'],
                ['Hue Jitter', 'hueJitter', 0, 100, '%'],
                ['Opacity Jitter', 'opacityJitter', 0, 100, '%'],
                ['Pulled Smoothing', 'smoothing', 0, 90, '%'],
              ] as const
            ).map(([label, key, min, max, unit]) => (
              <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                  <span>{label}</span>
                  <span>{dyn[key]}{unit}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={dyn[key]}
                  onChange={(e) => setDyn({ [key]: Number(e.target.value) })}
                />
              </div>
            ))}

            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, cursor: 'pointer' }}>
              <input type="checkbox" checked={dyn.wetEdges} onChange={(e) => setDyn({ wetEdges: e.target.checked })} />
              Wet Edges (Watercolor rim)
            </label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, cursor: 'pointer' }}>
              <input type="checkbox" checked={dyn.noise} onChange={(e) => setDyn({ noise: e.target.checked })} />
              Grain / Noise Texture
            </label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, cursor: 'pointer' }}>
              <input type="checkbox" checked={dyn.pressureSize} onChange={(e) => setDyn({ pressureSize: e.target.checked })} />
              Stylus Pressure → Size
            </label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, cursor: 'pointer' }}>
              <input type="checkbox" checked={dyn.pressureOpacity} onChange={(e) => setDyn({ pressureOpacity: e.target.checked })} />
              Stylus Pressure → Opacity
            </label>
          </div>
        </div>
      )}

      {/* 3. CHARACTER & PARAGRAPH */}
      {activeDrawer === 'character' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 9, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Leading (Line Height)</span>
            <span>{toolSettings.textLeading.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.8}
            max={2.4}
            step={0.05}
            value={toolSettings.textLeading}
            onChange={(e) => onChangeToolSettings({ textLeading: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Tracking (Letter Spacing)</span>
            <span>{toolSettings.textTracking}px</span>
          </div>
          <input
            type="range"
            min={-10}
            max={40}
            value={toolSettings.textTracking}
            onChange={(e) => onChangeToolSettings({ textTracking: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Horizontal Scale</span>
            <span>{toolSettings.textScaleX}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={200}
            value={toolSettings.textScaleX}
            onChange={(e) => onChangeToolSettings({ textScaleX: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Vertical Scale</span>
            <span>{toolSettings.textScaleY}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={200}
            value={toolSettings.textScaleY}
            onChange={(e) => onChangeToolSettings({ textScaleY: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Baseline Shift</span>
            <span>{toolSettings.textBaselineShift}px</span>
          </div>
          <input
            type="range"
            min={-40}
            max={40}
            value={toolSettings.textBaselineShift}
            onChange={(e) => onChangeToolSettings({ textBaselineShift: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
            <span>Outline</span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span style={{ color: 'var(--ps-text-dim)' }}>{toolSettings.textOutlineWidth}px</span>
              <ColorSwatchPill
                color={toolSettings.textOutlineColor}
                title="Outline color"
                onChange={(textOutlineColor) =>
                  onChangeToolSettings({
                    textOutlineColor,
                    textOutlineWidth: Math.max(2, toolSettings.textOutlineWidth),
                  })
                }
              />
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={24}
            value={toolSettings.textOutlineWidth}
            onChange={(e) => onChangeToolSettings({ textOutlineWidth: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span>Text Blur</span>
            <span>{toolSettings.textBlur}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={24}
            value={toolSettings.textBlur}
            onChange={(e) => onChangeToolSettings({ textBlur: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span>Glossiness</span>
            <span>{toolSettings.textGlossy}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={toolSettings.textGlossy}
            onChange={(e) => onChangeToolSettings({ textGlossy: Number(e.target.value) })}
          />

          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={toolSettings.textAllCaps} onChange={(e) => onChangeToolSettings({ textAllCaps: e.target.checked })} />
            All Caps (TT)
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={toolSettings.textShadow} onChange={(e) => onChangeToolSettings({ textShadow: e.target.checked })} />
            Drop Shadow
          </label>

          <div style={{ borderTop: '1px solid var(--m3-outline-variant)', paddingTop: 9, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 11 }}>Warp Text</span>
            <select
              className="ps-select"
              value={toolSettings.textWarp}
              onChange={(e) => onChangeToolSettings({ textWarp: e.target.value as TextWarpStyle })}
            >
              <option value="none">None</option>
              <option value="arc">Arc</option>
              <option value="arc-lower">Arc Lower</option>
              <option value="arc-upper">Arc Upper</option>
              <option value="arch">Arch</option>
              <option value="bulge">Bulge</option>
              <option value="wave">Wave</option>
              <option value="flag">Flag</option>
              <option value="rise">Rise</option>
              <option value="fish">Fish</option>
            </select>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
              <span>Bend</span>
              <span>{toolSettings.textWarpBend}%</span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={toolSettings.textWarpBend}
              onChange={(e) => onChangeToolSettings({ textWarpBend: Number(e.target.value) })}
            />
          </div>
        </div>
      )}

      {/* 4. CLONE SOURCE */}
      {activeDrawer === 'clone' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ fontSize: 12, color: 'var(--ps-text-dim)', lineHeight: 1.45 }}>
            Hold <strong style={{ color: 'var(--ps-text)' }}>Alt + Click</strong> with Clone Stamp (S) to pick a source point, then transform the cloned stamp below:
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Scale</span>
            <span>{clone.scale}%</span>
          </div>
          <input type="range" min={25} max={300} value={clone.scale} onChange={(e) => setClone({ scale: Number(e.target.value) })} />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
            <span>Rotation</span>
            <span>{clone.rotation}°</span>
          </div>
          <input type="range" min={-180} max={180} value={clone.rotation} onChange={(e) => setClone({ rotation: Number(e.target.value) })} />

          <div style={{ display: 'flex', gap: 6 }}>
            <button className={`ps-btn ${clone.flipH ? 'primary' : ''}`} style={{ flex: 1 }} onClick={() => setClone({ flipH: !clone.flipH })}>
              Flip H
            </button>
            <button className={`ps-btn ${clone.flipV ? 'primary' : ''}`} style={{ flex: 1 }} onClick={() => setClone({ flipV: !clone.flipV })}>
              Flip V
            </button>
          </div>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, cursor: 'pointer' }}>
            <input type="checkbox" checked={clone.sampleAll} onChange={(e) => setClone({ sampleAll: e.target.checked })} />
            Sample All Layers
          </label>
          <button
            className="ps-btn"
            onClick={() => setClone({ scale: 100, rotation: 0, flipH: false, flipV: false })}
          >
            Reset Transform
          </button>
        </div>
      )}

      {/* 5. ACTIONS & AUTOMATION */}
      {activeDrawer === 'actions' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, padding: 10, background: 'var(--m3-surface-high)', borderRadius: 14, border: '1px solid var(--m3-outline-variant)' }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>Record New Action Macro</div>
            <input
              className="ps-input"
              value={actionName}
              onChange={(e) => setActionName(e.target.value)}
              placeholder="Action name…"
            />
            {!isRecording ? (
              <button className="ps-btn danger" onClick={onStartRecord}>
                <Circle size={10} fill="currentColor" /> Start Recording
              </button>
            ) : (
              <button className="ps-btn primary" onClick={() => onStopRecord(actionName.trim() || 'Recorded Action')}>
                <Square size={10} fill="currentColor" /> Stop &amp; Save ({recordingStepsCount} steps)
              </button>
            )}
          </div>

          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--m3-primary)' }}>Saved Actions (1-Click Play)</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {actions.map((act) => (
              <div
                key={act.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '7px 10px',
                  background: 'var(--m3-surface-high)',
                  border: '1px solid var(--m3-outline-variant)',
                  borderRadius: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{act.name}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--ps-text-dim)' }}>{act.steps.length} step{act.steps.length !== 1 ? 's' : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button className="ps-icon-btn" onClick={() => onPlayAction(act)} title="Play Action">
                    <Play size={13} />
                  </button>
                  <button className="ps-icon-btn" onClick={() => onDeleteAction(act.id)} title="Delete Action">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--m3-outline-variant)', paddingTop: 9, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--m3-primary)' }}>Automation &amp; Scripting</div>
            <button className="ps-btn" onClick={onOpenBatchModal}>
              <FolderSync size={12} /> Batch Image Processor…
            </button>
            <button className="ps-btn" onClick={onOpenCsvModal}>
              <Table size={12} /> CSV Data-Driven Templates…
            </button>
            <button className="ps-btn" onClick={onOpenScriptModal}>
              <Code2 size={12} /> Run JavaScript Macro…
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
