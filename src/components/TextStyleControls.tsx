import React, { useEffect, useRef, useState } from 'react';
import { TextWarpStyle } from '../types/editor';
import { GoogleIcon } from './GoogleIcon';

const QUICK_COLORS = [
  '#ffffff', '#e2e8f0', '#94a3b8', '#334155', '#0f172a', '#000000',
  '#ef4444', '#f97316', '#facc15', '#4ade80', '#22d3ee', '#3b82f6',
  '#8b5cf6', '#ec4899', '#fb7185', '#fbbf24', '#34d399', '#60a5fa',
];

interface ColorSwatchPillProps {
  color: string;
  label?: string;
  title?: string;
  onChange: (hex: string) => void;
}

/**
 * Cohesive Material Design 3 Color Swatch Pill + Clean Quick-Pick Popover.
 */
export const ColorSwatchPill: React.FC<ColorSwatchPillProps> = ({
  color,
  label,
  title,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 16, top: 88 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        popRef.current &&
        !popRef.current.contains(e.target as Node) &&
        btnRef.current &&
        !btnRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const w = 248;
      setPos({
        left: Math.max(10, Math.min(window.innerWidth - w - 10, r.left)),
        top: Math.max(48, Math.min(window.innerHeight - 230, r.bottom + 6)),
      });
    }
    setOpen((v) => !v);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`px-color-pill ${open ? 'open' : ''}`}
        onClick={toggle}
        title={title || `Color: ${color.toUpperCase()}`}
      >
        <span className="px-color-dot" style={{ background: color }} />
        {label && <span>{label}</span>}
      </button>

      {open && (
        <div
          ref={popRef}
          className="ps-dropdown"
          style={{
            position: 'fixed',
            left: pos.left,
            top: pos.top,
            width: 248,
            padding: 12,
            zIndex: 510,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ps-text-dim)' }}>
            {title || 'Pick color'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
            {QUICK_COLORS.map((hex) => {
              const active = color.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    onChange(hex);
                    setOpen(false);
                  }}
                  title={hex.toUpperCase()}
                  style={{
                    height: 26,
                    borderRadius: 8,
                    background: hex,
                    border: active ? '2px solid var(--m3-primary)' : '1px solid var(--m3-outline)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 6, borderTop: '1px solid var(--m3-outline-variant)' }}>
            <label
              style={{
                position: 'relative',
                width: 34,
                height: 30,
                borderRadius: 9,
                background: color,
                border: '1px solid var(--m3-outline)',
                cursor: 'pointer',
                flexShrink: 0,
                overflow: 'hidden',
              }}
              title="Open custom color wheel"
            >
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff'}
                onChange={(e) => onChange(e.target.value)}
                style={{ opacity: 0, position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'pointer' }}
              />
            </label>
            <input
              type="text"
              className="ps-input"
              style={{ flex: 1, height: 30, fontSize: 12.5, textTransform: 'uppercase' }}
              value={color}
              onChange={(e) => {
                const v = e.target.value.trim();
                if (/^#[0-9a-f]{0,6}$/i.test(v)) onChange(v);
              }}
              placeholder="#FFFFFF"
            />
          </div>
        </div>
      )}
    </>
  );
};

export interface TextEffectsValues {
  outlineWidth: number;
  outlineColor: string;
  blur: number;
  glossy: number;
  shadow: boolean;
  warp: TextWarpStyle;
  warpBend: number;
}

interface TextEffectsPopoverProps {
  values: TextEffectsValues;
  onChange: (patch: Partial<TextEffectsValues>) => void;
}

const STYLE_PRESETS: { id: string; label: string; apply: Partial<TextEffectsValues> }[] = [
  { id: 'plain', label: 'Plain', apply: { outlineWidth: 0, blur: 0, glossy: 0, shadow: false, warp: 'none' } },
  { id: 'outline', label: 'Outline', apply: { outlineWidth: 4, outlineColor: '#000000', blur: 0, glossy: 0, shadow: false } },
  { id: 'glossy', label: 'Glossy', apply: { outlineWidth: 2, outlineColor: '#000000', blur: 0, glossy: 88, shadow: true } },
  { id: 'sticker', label: 'Sticker', apply: { outlineWidth: 8, outlineColor: '#ffffff', blur: 0, glossy: 0, shadow: true } },
  { id: 'soft', label: 'Soft blur', apply: { outlineWidth: 0, blur: 4, glossy: 0, shadow: true } },
];

/**
 * Material Design 3 Text Effects Popover for the Top Options Bar:
 * Clean presets + roomy Outline, Glossy, Blur, Shadow, and Warp controls.
 */
export const TextEffectsPopover: React.FC<TextEffectsPopoverProps> = ({ values, onChange }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 16, top: 88 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const hasEffect =
    values.outlineWidth > 0 ||
    values.blur > 0 ||
    values.glossy > 0 ||
    values.shadow ||
    values.warp !== 'none';

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // Don't close when interacting with a nested color swatch popover
      if (target.closest('.ps-dropdown')) return;
      if (
        popRef.current &&
        !popRef.current.contains(target) &&
        btnRef.current &&
        !btnRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const w = 328;
      setPos({
        left: Math.max(10, Math.min(window.innerWidth - w - 10, r.left)),
        top: Math.max(48, Math.min(window.innerHeight - 410, r.bottom + 6)),
      });
    }
    setOpen((v) => !v);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`ps-btn ${hasEffect || open ? 'tonal' : ''}`}
        style={{ padding: '4px 12px', height: 28, fontSize: 12.5 }}
        onClick={toggle}
        title="Text effects: Outline, Glossy, Blur, Shadow, Warp"
      >
        <GoogleIcon name="auto_awesome" size={15} filled={hasEffect} />
        Effects
      </button>

      {open && (
        <div
          ref={popRef}
          className="ps-dropdown"
          style={{
            position: 'fixed',
            left: pos.left,
            top: pos.top,
            width: 328,
            padding: 14,
            zIndex: 490,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13.5, fontWeight: 700 }}>Text style &amp; effects</span>
            {hasEffect && (
              <button
                type="button"
                className="ps-menu-btn"
                style={{ padding: '2px 8px', fontSize: 12, color: 'var(--m3-primary)' }}
                onClick={() => onChange({ outlineWidth: 0, blur: 0, glossy: 0, shadow: false, warp: 'none' })}
              >
                Reset
              </button>
            )}
          </div>

          {/* 1-Click Quick Style Presets */}
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {STYLE_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className="ps-panel-tab"
                style={{ background: 'var(--m3-surface-container)', padding: '4px 10px', fontSize: 12 }}
                onClick={() => onChange(pr.apply)}
              >
                {pr.label}
              </button>
            ))}
          </div>

          {/* Outline */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
              <span>Outline</span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--ps-text-dim)' }}>{values.outlineWidth}px</span>
                <ColorSwatchPill
                  color={values.outlineColor}
                  title="Outline color"
                  onChange={(outlineColor) => onChange({ outlineColor, outlineWidth: Math.max(2, values.outlineWidth) })}
                />
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={values.outlineWidth}
              onChange={(e) => onChange({ outlineWidth: Number(e.target.value) })}
            />
          </div>

          {/* Glossiness */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>Glossy shine</span>
              <span style={{ color: 'var(--ps-text-dim)' }}>{values.glossy}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={values.glossy}
              onChange={(e) => onChange({ glossy: Number(e.target.value) })}
            />
          </div>

          {/* Blur */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>Blur</span>
              <span style={{ color: 'var(--ps-text-dim)' }}>{values.blur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={values.blur}
              onChange={(e) => onChange({ blur: Number(e.target.value) })}
            />
          </div>

          {/* Shadow + Warp */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4, borderTop: '1px solid var(--m3-outline-variant)' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={values.shadow}
                onChange={(e) => onChange({ shadow: e.target.checked })}
              />
              Drop shadow
            </label>

            <select
              className="ps-select"
              style={{ height: 28, fontSize: 12 }}
              value={values.warp}
              onChange={(e) => onChange({ warp: e.target.value as TextWarpStyle })}
            >
              <option value="none">Warp: None</option>
              <option value="arc">Warp: Arc</option>
              <option value="arch">Warp: Arch</option>
              <option value="bulge">Warp: Bulge</option>
              <option value="wave">Warp: Wave</option>
              <option value="flag">Warp: Flag</option>
              <option value="rise">Warp: Rise</option>
              <option value="fish">Warp: Fish</option>
            </select>
          </div>

          {values.warp !== 'none' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>Warp bend</span>
                <span style={{ color: 'var(--ps-text-dim)' }}>{values.warpBend}%</span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                value={values.warpBend}
                onChange={(e) => onChange({ warpBend: Number(e.target.value) })}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
};
