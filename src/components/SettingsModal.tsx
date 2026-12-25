import React, { useEffect, useRef, useState } from 'react';
import {
  FontEntry,
  deleteCustomFont,
  getCachedCustomFonts,
  importCustomFontFiles,
  subscribeCustomFonts,
} from '../engine/fonts';
import { ACCENT_THEMES, AppSettings, DEFAULT_APP_SETTINGS, LayoutMode } from '../types/settings';
import { GoogleIcon } from './GoogleIcon';

interface SettingsModalProps {
  settings: AppSettings;
  ramEstimateMB: number;
  historyCount: number;
  onChange: (next: AppSettings) => void;
  onPurgeHistory: () => void;
  onResetWindows: () => void;
  onClose: () => void;
}

const SCALE_PRESETS = [0.85, 1.0, 1.1, 1.25];

/**
 * Draggable Material Design 3 Dark Settings Window
 * (Appearance & UI Scale, Custom Fonts, Performance, Defaults).
 */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  ramEstimateMB,
  historyCount,
  onChange,
  onPurgeHistory,
  onResetWindows,
  onClose,
}) => {
  const [tab, setTab] = useState<'color' | 'fonts' | 'performance' | 'defaults'>('color');
  const [collapsed, setCollapsed] = useState(false);
  const [customFonts, setCustomFonts] = useState<FontEntry[]>(() => getCachedCustomFonts());
  const [fontMsg, setFontMsg] = useState<string | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const [pos, setPos] = useState(() => ({
    x: Math.max(16, Math.round((window.innerWidth - 540) * 0.5)),
    y: Math.max(44, Math.round((window.innerHeight - 480) * 0.3)),
  }));
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  useEffect(() => subscribeCustomFonts(() => setCustomFonts(getCachedCustomFonts())), []);

  const patch = (p: Partial<AppSettings>) => onChange({ ...settings, ...p });

  const onTitleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const onTitleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - 180, Math.round(d.ox + (e.clientX - d.sx)))),
      y: Math.max(40, Math.min(window.innerHeight - 48, Math.round(d.oy + (e.clientY - d.sy)))),
    });
  };
  const onTitleUp = () => { dragRef.current = null; };

  const handleImportFonts = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFontMsg(null);
    try {
      const added = await importCustomFontFiles(files);
      setFontMsg(`Saved ${added.length} custom ${added.length === 1 ? 'font' : 'fonts'} locally!`);
    } catch {
      setFontMsg('Could not import font. Please use .ttf, .otf, .woff, or .woff2 files.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="px-draggable-dialog" style={{ left: pos.x, top: pos.y, width: 540 }}>
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
        multiple
        style={{ display: 'none' }}
        onChange={handleImportFonts}
      />

      <div
        className="win-titlebar"
        onPointerDown={onTitleDown}
        onPointerMove={onTitleMove}
        onPointerUp={onTitleUp}
        onPointerCancel={onTitleUp}
        onLostPointerCapture={onTitleUp}
        title="Drag title bar to move Settings window"
      >
        <div className="win-titlebar-left">
          <span className="win-title-label">
            <GoogleIcon name="tune" size={18} color="var(--m3-primary)" />
            <span>Settings</span>
          </span>
        </div>
        <div className="win-caption-btns">
          <button className="win-cap-btn" onClick={() => setCollapsed((c) => !c)} title={collapsed ? 'Restore' : 'Collapse'}>
            <GoogleIcon name={collapsed ? 'expand_more' : 'remove'} size={17} />
          </button>
          <button className="win-cap-btn close" onClick={onClose} title="Close">
            <GoogleIcon name="close" size={17} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <div style={{ display: 'flex', background: 'var(--m3-surface-low)', borderBottom: '1px solid var(--m3-outline-variant)', padding: '4px 8px', gap: 4, flexWrap: 'wrap' }}>
            <button className={`ps-panel-tab ${tab === 'color' ? 'active' : ''}`} onClick={() => setTab('color')}>
              <GoogleIcon name="palette" size={16} /> Appearance
            </button>
            <button className={`ps-panel-tab ${tab === 'fonts' ? 'active' : ''}`} onClick={() => setTab('fonts')}>
              <GoogleIcon name="font_download" size={16} /> Custom Fonts ({customFonts.length})
            </button>
            <button className={`ps-panel-tab ${tab === 'performance' ? 'active' : ''}`} onClick={() => setTab('performance')}>
              <GoogleIcon name="speed" size={16} /> Performance
            </button>
            <button className={`ps-panel-tab ${tab === 'defaults' ? 'active' : ''}`} onClick={() => setTab('defaults')}>
              <GoogleIcon name="dashboard_customize" size={16} /> Defaults
            </button>
          </div>

          <div className="ps-modal-body" style={{ maxHeight: '64vh', gap: 11, padding: '12px 14px' }}>
            {tab === 'color' && (
              <>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>Material You dark color</div>
                <div className="px-m3-color-grid">
                  {ACCENT_THEMES.map((t) => {
                    const active = settings.accentTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        className={`px-m3-color-pill ${active ? 'active' : ''}`}
                        onClick={() => patch({ accentTheme: t.id })}
                      >
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            background: t.primary,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#0b0e14',
                          }}
                        >
                          {active && <GoogleIcon name="check" size={15} />}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: 12.5 }}>{t.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Customizable UI Scaling (80% - 135%) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '9px 11px', background: 'var(--m3-surface-high)', borderRadius: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>Interface UI Scale</span>
                    <strong style={{ color: 'var(--m3-primary)' }}>{Math.round(settings.uiScale * 100)}%</strong>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={135}
                    step={5}
                    value={Math.round(settings.uiScale * 100)}
                    onChange={(e) => patch({ uiScale: Number(e.target.value) / 100 })}
                  />
                  <div style={{ display: 'flex', gap: 5 }}>
                    {SCALE_PRESETS.map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        className={`ps-btn ${Math.abs(settings.uiScale - sc) < 0.01 ? 'primary' : ''}`}
                        style={{ flex: 1, padding: '3px 6px', fontSize: 12 }}
                        onClick={() => patch({ uiScale: sc })}
                      >
                        {Math.round(sc * 100)}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layout Mode: Auto / Desktop / Mobile View */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span>Layout View (Phones / Tablets)</span>
                  <div className="m3-segmented">
                    {(['auto', 'desktop', 'mobile'] as LayoutMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`m3-seg-btn ${settings.layoutMode === mode ? 'active' : ''}`}
                        onClick={() => patch({ layoutMode: mode })}
                      >
                        {mode === 'auto' ? 'Auto' : mode === 'desktop' ? 'Desktop' : 'Mobile'}
                      </button>
                    ))}
                  </div>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.enableShadows}
                    onChange={(e) => patch({ enableShadows: e.target.checked })}
                  />
                  <span>Enable Material 3 shadows and elevation</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.enableSmoothTransitions}
                    onChange={(e) => patch({ enableSmoothTransitions: e.target.checked })}
                  />
                  <span>Enable subtle state transitions</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--m3-outline-variant)' }}>
                  <span>Transparency checkerboard size</span>
                  <select
                    className="ps-select"
                    value={settings.checkerSize}
                    onChange={(e) => patch({ checkerSize: e.target.value as AppSettings['checkerSize'] })}
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Dock all floating studio panels back to sidebar</span>
                  <button className="ps-btn" onClick={onResetWindows}>
                    <GoogleIcon name="restart_alt" size={16} /> Reset layout
                  </button>
                </div>
              </>
            )}

            {tab === 'fonts' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>Local Custom Fonts</div>
                    <div style={{ fontSize: 12, color: 'var(--ps-text-dim)' }}>
                      Upload `.ttf`, `.otf`, `.woff`, or `.woff2` fonts. Saved permanently in browser storage.
                    </div>
                  </div>
                  <button type="button" className="ps-btn primary" onClick={() => fontInputRef.current?.click()}>
                    <GoogleIcon name="upload_file" size={16} /> Import Font
                  </button>
                </div>

                {fontMsg && (
                  <div style={{ padding: '7px 10px', borderRadius: 10, background: 'var(--m3-primary-container)', color: 'var(--m3-on-primary-container)', fontSize: 12 }}>
                    {fontMsg}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 240, overflowY: 'auto' }}>
                  {customFonts.length === 0 ? (
                    <div style={{ padding: 20, textAlign: 'center', background: 'var(--m3-surface-high)', borderRadius: 12, color: 'var(--ps-text-dim)', fontSize: 12.5 }}>
                      No custom fonts imported yet. Click <strong>Import Font</strong> above (or <strong>Add</strong> in the Text Tool font picker).
                    </div>
                  ) : (
                    customFonts.map((f) => (
                      <div
                        key={f.customId || f.name}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '7px 10px',
                          borderRadius: 10,
                          background: 'var(--m3-surface-high)',
                          border: '1px solid var(--m3-outline-variant)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: f.family, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.name}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--ps-text-dim)' }}>Saved locally in browser</div>
                        </div>
                        {f.customId && (
                          <button
                            type="button"
                            className="ps-icon-btn"
                            title="Delete custom font"
                            onClick={() => deleteCustomFont(f.customId!)}
                          >
                            <GoogleIcon name="delete" size={17} color="var(--ps-danger)" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {tab === 'performance' && (
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.fastFilterPreview}
                    onChange={(e) => patch({ fastFilterPreview: e.target.checked })}
                  />
                  <span>Fast half-resolution live filter previews (full quality on apply)</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.animatedMarchingAnts}
                    onChange={(e) => patch({ animatedMarchingAnts: e.target.checked })}
                  />
                  <span>Animate selection marching ants</span>
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Max undo history states</span>
                    <strong>{settings.maxHistoryStates}</strong>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={40}
                    value={settings.maxHistoryStates}
                    onChange={(e) => patch({ maxHistoryStates: Number(e.target.value) })}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--m3-surface-high)', borderRadius: 12 }}>
                  <div>
                    Canvas and history RAM: <strong>{ramEstimateMB.toFixed(1)} MB</strong> ({historyCount} states)
                  </div>
                  <button className="ps-btn danger" onClick={onPurgeHistory}>
                    <GoogleIcon name="delete_sweep" size={17} /> Purge RAM
                  </button>
                </div>
              </>
            )}

            {tab === 'defaults' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    Default new width (px)
                    <input
                      type="number"
                      className="ps-input"
                      min={64}
                      max={8192}
                      value={settings.defaultDocWidth}
                      onChange={(e) => patch({ defaultDocWidth: Math.min(8192, Math.max(64, Number(e.target.value) || 1280)) })}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    Default new height (px)
                    <input
                      type="number"
                      className="ps-input"
                      min={64}
                      max={8192}
                      value={settings.defaultDocHeight}
                      onChange={(e) => patch({ defaultDocHeight: Math.min(8192, Math.max(64, Number(e.target.value) || 720)) })}
                    />
                  </label>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.showRulersDefault}
                    onChange={(e) => patch({ showRulersDefault: e.target.checked })}
                  />
                  <span>Show pixel rulers by default</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.showToolTips}
                    onChange={(e) => patch({ showToolTips: e.target.checked })}
                  />
                  <span>Show tool hints in bottom status bar</span>
                </label>
              </>
            )}
          </div>

          <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
            <button className="ps-btn" onClick={() => onChange({ ...DEFAULT_APP_SETTINGS })}>
              Restore defaults
            </button>
            <button className="ps-btn primary" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      )}
    </div>
  );
};
