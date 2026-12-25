import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clamp, hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../engine/color';
import { TextWarpStyle } from '../types/editor';
import { GoogleIcon } from './GoogleIcon';

const QUICK_COLORS = [
  '#ffffff', '#e2e8f0', '#94a3b8', '#334155', '#0f172a', '#000000',
  '#ef4444', '#f97316', '#facc15', '#4ade80', '#22d3ee', '#3b82f6',
  '#8b5cf6', '#ec4899', '#fb7185', '#fbbf24', '#34d399', '#60a5fa',
];

const PICKER_W = 216;
const PICKER_H = 128;

function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(cleaned)) return `#${cleaned.toLowerCase()}`;
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    const [r, g, b] = cleaned.split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

interface ColorSwatchPillProps {
  color: string;
  label?: string;
  title?: string;
  onChange: (hex: string) => void;
}

/**
 * Cohesive Material Design 3 Color Swatch Pill + Portaled 2D HSV Picker Popover.
 * Portaled to `document.body` so it NEVER clips inside toolbars or nested popovers,
 * and includes a real live 2D Saturation/Brightness field + Hue bar + Swatches + Hex input!
 */
export const ColorSwatchPill: React.FC<ColorSwatchPillProps> = ({
  color,
  label,
  title,
  onChange,
}) => {
  const safeHex = normalizeHex(color) || '#000000';
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 16, top: 88 });
  const [hexDraft, setHexDraft] = useState(safeHex.toUpperCase());
  const [hsv, setHsv] = useState(() => {
    const rgb = hexToRgb(safeHex);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const fieldRef = useRef<HTMLCanvasElement | null>(null);
  const hueRef = useRef<HTMLCanvasElement | null>(null);
  const dragFieldRef = useRef(false);
  const dragHueRef = useRef(false);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;

  // Keep local HSV + Hex text synced whenever external color changes
  useEffect(() => {
    setHexDraft(safeHex.toUpperCase());
    const rgb = hexToRgb(safeHex);
    const next = rgbToHsv(rgb.r, rgb.g, rgb.b);
    setHsv((prev) => ({
      h: next.s < 0.001 ? prev.h : next.h,
      s: next.s,
      v: next.v,
    }));
  }, [safeHex]);

  // Draw 2D Saturation/Value square + Hue strip whenever open or HSV changes
  useEffect(() => {
    if (!open) return;
    const fc = fieldRef.current;
    if (fc) {
      const ctx = fc.getContext('2d');
      if (ctx) {
        const pure = hsvToRgb(hsv.h, 1, 1);
        ctx.fillStyle = `rgb(${pure.r}, ${pure.g}, ${pure.b})`;
        ctx.fillRect(0, 0, PICKER_W, PICKER_H);

        const whiteG = ctx.createLinearGradient(0, 0, PICKER_W, 0);
        whiteG.addColorStop(0, '#ffffff');
        whiteG.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = whiteG;
        ctx.fillRect(0, 0, PICKER_W, PICKER_H);

        const blackG = ctx.createLinearGradient(0, 0, 0, PICKER_H);
        blackG.addColorStop(0, 'rgba(0,0,0,0)');
        blackG.addColorStop(1, '#000000');
        ctx.fillStyle = blackG;
        ctx.fillRect(0, 0, PICKER_W, PICKER_H);

        const cx = clamp(hsv.s, 0, 1) * PICKER_W;
        const cy = (1 - clamp(hsv.v, 0, 1)) * PICKER_H;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#000000';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }

    const hc = hueRef.current;
    if (hc) {
      const ctx = hc.getContext('2d');
      if (ctx) {
        const g = ctx.createLinearGradient(0, 0, PICKER_W, 0);
        for (let i = 0; i <= 6; i++) {
          const rgb = hsvToRgb(i * 60, 1, 1);
          g.addColorStop(i / 6, `rgb(${rgb.r},${rgb.g},${rgb.b})`);
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, PICKER_W, 14);

        const hx = clamp(hsv.h / 360, 0, 1) * PICKER_W;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(clamp(hx - 4, 0, PICKER_W - 8), 0.5, 8, 13, 3);
        ctx.fill();
        ctx.stroke();
      }
    }
  }, [open, hsv]);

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

  const emitHsv = (h: number, s: number, v: number) => {
    setHsv({ h, s, v });
    const rgb = hsvToRgb(h, s, v);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setHexDraft(hex.toUpperCase());
    onChange(hex);
  };

  const pickField = (clientX: number, clientY: number) => {
    const fc = fieldRef.current;
    if (!fc) return;
    const r = fc.getBoundingClientRect();
    const s = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    const v = clamp(1 - (clientY - r.top) / Math.max(1, r.height), 0, 1);
    emitHsv(hsvRef.current.h, s, v);
  };

  const pickHue = (clientX: number) => {
    const hc = hueRef.current;
    if (!hc) return;
    const r = hc.getBoundingClientRect();
    const h = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1) * 359.5;
    emitHsv(h, hsvRef.current.s, hsvRef.current.v);
  };

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const w = 244;
      const h = 326;
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
      const preferBelow = r.bottom + 6 + h <= window.innerHeight - 8;
      const top = preferBelow ? r.bottom + 6 : Math.max(44, r.top - h - 6);
      setPos({ left, top: Math.min(window.innerHeight - h - 8, Math.max(44, top)) });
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
        title={title || `Color: ${safeHex.toUpperCase()}`}
      >
        <span className="px-color-dot" style={{ background: safeHex }} />
        {label && <span>{label}</span>}
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            data-m3-popover="color"
            className="ps-dropdown"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: pos.left,
              top: pos.top,
              width: 244,
              padding: 12,
              zIndex: 620,
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ps-text)' }}>
                {title || 'Pick color'}
              </span>
              <button
                type="button"
                className="ps-icon-btn"
                style={{ width: 22, height: 22 }}
                onClick={() => setOpen(false)}
                title="Close color picker"
              >
                <GoogleIcon name="close" size={14} />
              </button>
            </div>

            {/* Live 2D Saturation / Brightness Field */}
            <canvas
              ref={fieldRef}
              width={PICKER_W}
              height={PICKER_H}
              style={{
                width: '100%',
                height: PICKER_H,
                borderRadius: 10,
                border: '1px solid var(--m3-outline)',
                cursor: 'crosshair',
                display: 'block',
                touchAction: 'none',
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                dragFieldRef.current = true;
                pickField(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (dragFieldRef.current) pickField(e.clientX, e.clientY);
              }}
              onPointerUp={() => { dragFieldRef.current = false; }}
              onPointerCancel={() => { dragFieldRef.current = false; }}
            />

            {/* Horizontal Rainbow Hue Bar */}
            <canvas
              ref={hueRef}
              width={PICKER_W}
              height={14}
              style={{
                width: '100%',
                height: 14,
                borderRadius: 999,
                border: '1px solid var(--m3-outline)',
                cursor: 'ew-resize',
                display: 'block',
                touchAction: 'none',
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                dragHueRef.current = true;
                pickHue(e.clientX);
              }}
              onPointerMove={(e) => {
                if (dragHueRef.current) pickHue(e.clientX);
              }}
              onPointerUp={() => { dragHueRef.current = false; }}
              onPointerCancel={() => { dragHueRef.current = false; }}
            />

            {/* Quick Swatches */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
              {QUICK_COLORS.map((hex) => {
                const active = safeHex.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChange(hex)}
                    title={hex.toUpperCase()}
                    style={{
                      height: 22,
                      borderRadius: 7,
                      background: hex,
                      border: active ? '2px solid var(--m3-primary)' : '1px solid var(--m3-outline)',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  />
                );
              })}
            </div>

            {/* Hex Input + Current Preview Swatch */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, paddingTop: 5, borderTop: '1px solid var(--m3-outline-variant)' }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  background: safeHex,
                  border: '1px solid var(--m3-outline)',
                  flexShrink: 0,
                }}
              />
              <input
                type="text"
                className="ps-input"
                style={{ flex: 1, height: 28, fontSize: 12.5, textTransform: 'uppercase' }}
                value={hexDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setHexDraft(val);
                  const parsed = normalizeHex(val);
                  if (parsed) onChange(parsed);
                }}
                onBlur={() => setHexDraft(safeHex.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = normalizeHex(hexDraft);
                    if (parsed) onChange(parsed);
                    setOpen(false);
                  }
                }}
                placeholder="#FFFFFF"
              />
            </div>
          </div>,
          document.body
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
  shadowColor: string;
  shadowOpacity: number;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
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
  { id: 'glossy', label: 'Glossy', apply: { outlineWidth: 2, outlineColor: '#000000', blur: 0, glossy: 88, shadow: true, shadowColor: '#000000', shadowOpacity: 70, shadowBlur: 12, shadowOffsetX: 3, shadowOffsetY: 5 } },
  { id: 'sticker', label: 'Sticker', apply: { outlineWidth: 8, outlineColor: '#ffffff', blur: 0, glossy: 0, shadow: true, shadowColor: '#000000', shadowOpacity: 60, shadowBlur: 14, shadowOffsetX: 0, shadowOffsetY: 6 } },
  { id: 'neon', label: 'Neon glow', apply: { outlineWidth: 1, outlineColor: '#ffffff', blur: 0, glossy: 0, shadow: true, shadowColor: '#22d3ee', shadowOpacity: 95, shadowBlur: 22, shadowOffsetX: 0, shadowOffsetY: 0 } },
];

/**
 * Material Design 3 Text Effects Popover (portaled cleanly to document.body):
 * Presets + Outline + Glossy + Blur + Full Drop Shadow controls (Color, Opacity, Blur, X/Y Offset) + Warp.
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
      // Keep Text Effects open while using a portaled ColorSwatchPill popover!
      if (target.closest('[data-m3-popover="color"]')) return;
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
      const w = 336;
      setPos({
        left: Math.max(8, Math.min(window.innerWidth - w - 8, r.left)),
        top: Math.max(44, Math.min(window.innerHeight - 460, r.bottom + 6)),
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
        style={{ padding: '4px 11px', height: 28, fontSize: 12.5 }}
        onClick={toggle}
        title="Text effects: Outline, Glossy, Blur, Drop Shadow, Warp"
      >
        <GoogleIcon name="auto_awesome" size={15} filled={hasEffect} />
        Effects
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            data-m3-popover="text-effects"
            className="ps-dropdown"
            style={{
              position: 'fixed',
              left: pos.left,
              top: pos.top,
              width: 336,
              maxHeight: '80vh',
              overflowY: 'auto',
              padding: 12,
              zIndex: 560,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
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
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {STYLE_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  className="ps-panel-tab"
                  style={{ background: 'var(--m3-surface-container)', padding: '3px 9px', fontSize: 12 }}
                  onClick={() => onChange(pr.apply)}
                >
                  {pr.label}
                </button>
              ))}
            </div>

            {/* Outline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <span>Outline</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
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

            {/* Full Customizable Drop Shadow */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                padding: '8px 10px',
                borderRadius: 12,
                background: 'var(--m3-surface-container)',
                border: '1px solid var(--m3-outline-variant)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={values.shadow}
                    onChange={(e) => onChange({ shadow: e.target.checked })}
                  />
                  Drop shadow
                </label>
                <ColorSwatchPill
                  color={values.shadowColor}
                  title="Shadow color"
                  onChange={(shadowColor) => onChange({ shadowColor, shadow: true })}
                />
              </div>

              {values.shadow && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                        <span>Opacity</span>
                        <span style={{ color: 'var(--ps-text-dim)' }}>{values.shadowOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={values.shadowOpacity}
                        onChange={(e) => onChange({ shadowOpacity: Number(e.target.value) })}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                        <span>Blur</span>
                        <span style={{ color: 'var(--ps-text-dim)' }}>{values.shadowBlur}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={50}
                        value={values.shadowBlur}
                        onChange={(e) => onChange({ shadowBlur: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                        <span>Offset X</span>
                        <span style={{ color: 'var(--ps-text-dim)' }}>{values.shadowOffsetX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-60}
                        max={60}
                        value={values.shadowOffsetX}
                        onChange={(e) => onChange({ shadowOffsetX: Number(e.target.value) })}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                        <span>Offset Y</span>
                        <span style={{ color: 'var(--ps-text-dim)' }}>{values.shadowOffsetY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-60}
                        max={60}
                        value={values.shadowOffsetY}
                        onChange={(e) => onChange({ shadowOffsetY: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Warp */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12.5 }}>Text warp</span>
              <select
                className="ps-select"
                style={{ height: 28, fontSize: 12 }}
                value={values.warp}
                onChange={(e) => onChange({ warp: e.target.value as TextWarpStyle })}
              >
                <option value="none">None</option>
                <option value="arc">Arc</option>
                <option value="arch">Arch</option>
                <option value="bulge">Bulge</option>
                <option value="wave">Wave</option>
                <option value="flag">Flag</option>
                <option value="rise">Rise</option>
                <option value="fish">Fish</option>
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
          </div>,
          document.body
        )}
    </>
  );
};
