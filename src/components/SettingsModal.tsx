import React, { useRef, useState } from 'react';
import { ACCENT_THEMES, AppSettings, DEFAULT_APP_SETTINGS } from '../types/settings';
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

/**
 * Draggable Material Design 3 Dark Settings Window.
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
  const [tab, setTab] = useState<'color' | 'performance' | 'defaults'>('color');
  const [collapsed, setCollapsed] = useState(false);
  const [pos, setPos] = useState(() => ({
    x: Math.max(24, Math.round((window.innerWidth - 550) * 0.5)),
    y: Math.max(48, Math.round((window.innerHeight - 460) * 0.34)),
  }));
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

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
      y: Math.max(46, Math.min(window.innerHeight - 50, Math.round(d.oy + (e.clientY - d.sy)))),
    });
  };
  const onTitleUp = () => { dragRef.current = null; };

  return (
    <div className="px-draggable-dialog" style={{ left: pos.x, top: pos.y, width: 550 }}>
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
          <div style={{ display: 'flex', background: 'var(--m3-surface-low)', borderBottom: '1px solid var(--m3-outline-variant)', padding: '6px 12px', gap: 6 }}>
            <button className={`ps-panel-tab ${tab === 'color' ? 'active' : ''}`} onClick={() => setTab('color')}>
              <GoogleIcon name="palette" size={16} /> Appearance
            </button>
            <button className={`ps-panel-tab ${tab === 'performance' ? 'active' : ''}`} onClick={() => setTab('performance')}>
              <GoogleIcon name="speed" size={16} /> Performance
            </button>
            <button className={`ps-panel-tab ${tab === 'defaults' ? 'active' : ''}`} onClick={() => setTab('defaults')}>
              <GoogleIcon name="dashboard_customize" size={16} /> Defaults
            </button>
          </div>

          <div className="ps-modal-body" style={{ maxHeight: '62vh', gap: 14, padding: '18px 20px' }}>
            {tab === 'color' && (
              <>
                <div style={{ fontSize: 14, fontWeight: 700 }}>Material You dark color</div>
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
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: t.primary,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#0b0e14',
                          }}
                        >
                          {active && <GoogleIcon name="check" size={16} />}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{t.name}</span>
                      </button>
                    );
                  })}
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settings.enableShadows}
                    onChange={(e) => patch({ enableShadows: e.target.checked })}
                  />
                  <span>Enable shadows and card elevation</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settings.enableSmoothTransitions}
                    onChange={(e) => patch({ enableSmoothTransitions: e.target.checked })}
                  />
                  <span>Enable subtle hover and button transitions</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--m3-outline-variant)' }}>
                  <span style={{ fontSize: 13 }}>Transparency checkerboard size</span>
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
                  <span style={{ fontSize: 13 }}>Dock all floating studio panels back to sidebar</span>
                  <button className="ps-btn" onClick={onResetWindows}>
                    <GoogleIcon name="restart_alt" size={16} /> Reset layout
                  </button>
                </div>
              </>
            )}

            {tab === 'performance' && (
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settings.fastFilterPreview}
                    onChange={(e) => patch({ fastFilterPreview: e.target.checked })}
                  />
                  <span>Fast half-resolution live filter previews (full quality on apply)</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settings.animatedMarchingAnts}
                    onChange={(e) => patch({ animatedMarchingAnts: e.target.checked })}
                  />
                  <span>Animate selection marching ants</span>
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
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

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: 'var(--m3-surface-high)', borderRadius: 14 }}>
                  <div style={{ fontSize: 13 }}>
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
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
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
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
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

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settings.showToolTips}
                    onChange={(e) => patch({ showToolTips: e.target.checked })}
                  />
                  <span>Show helpful tool hints in status bar</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={settings.showRulersDefault}
                    onChange={(e) => patch({ showRulersDefault: e.target.checked })}
                  />
                  <span>Show rulers on canvas by default</span>
                </label>
              </>
            )}
          </div>

          <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
            <button className="ps-btn" onClick={() => onChange({ ...DEFAULT_APP_SETTINGS })}>
              Reset defaults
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
