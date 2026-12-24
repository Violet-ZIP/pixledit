import React, { useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import { CLASSIC_SWATCHES, clamp, hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../engine/color';

interface ColorPanelProps {
  primaryColor: string;
  secondaryColor: string;
  activeSlot: 'primary' | 'secondary';
  onChangeActiveSlot: (slot: 'primary' | 'secondary') => void;
  onChangePrimary: (hex: string) => void;
  onChangeSecondary: (hex: string) => void;
  activeTab: 'color' | 'swatches';
  onChangeTab: (tab: 'color' | 'swatches') => void;
  hideHeader?: boolean;
}

const SWATCH_GROUPS: { label: string; colors: string[] }[] = [
  { label: 'Classic RGB', colors: CLASSIC_SWATCHES },
  {
    label: 'Skin & Portrait Tones',
    colors: ['#fce5d8', '#f5cba7', '#e5b293', '#d49a76', '#ba7e5c', '#9c6445', '#784830', '#522e1d'],
  },
  {
    label: 'Pastel & UI',
    colors: ['#f8fafc', '#cbd5e1', '#93c5fd', '#86efac', '#fde047', '#fdba74', '#fca5a5', '#d8b4fe'],
  },
  {
    label: 'Print / Pantone-Style',
    colors: ['#0057b8', '#e4002b', '#ffd700', '#009639', '#ff6900', '#6d2077', '#00a3e0', '#2d2926'],
  },
];

const FIELD_W = 166;
const FIELD_H = 128;

export const ColorPanel: React.FC<ColorPanelProps> = ({
  primaryColor,
  secondaryColor,
  activeSlot,
  onChangeActiveSlot,
  onChangePrimary,
  onChangeSecondary,
  activeTab: tab,
  onChangeTab: setTab,
  hideHeader = false,
}) => {
  const fieldRef = useRef<HTMLCanvasElement | null>(null);
  const hueRef = useRef<HTMLCanvasElement | null>(null);
  const dragFieldRef = useRef(false);
  const dragHueRef = useRef(false);

  const activeHex = activeSlot === 'primary' ? primaryColor : secondaryColor;
  const setActiveHex = activeSlot === 'primary' ? onChangePrimary : onChangeSecondary;
  const rgb = hexToRgb(activeHex);
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  const [hueHold, setHueHold] = useState(hsv.h);

  useEffect(() => {
    if (hsv.s > 2 && hsv.v > 2) setHueHold(hsv.h);
  }, [hsv.h, hsv.s, hsv.v]);

  // Draw Photoshop 2D Saturation × Brightness Color Field (matches screenshot!)
  useEffect(() => {
    if (tab !== 'color') return;
    const c = fieldRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const pure = hsvToRgb(hueHold, 100, 100);
    ctx.fillStyle = rgbToHex(pure.r, pure.g, pure.b);
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    const wGrad = ctx.createLinearGradient(0, 0, FIELD_W, 0);
    wGrad.addColorStop(0, '#ffffff');
    wGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    const bGrad = ctx.createLinearGradient(0, 0, 0, FIELD_H);
    bGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bGrad.addColorStop(1, '#000000');
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);

    // Picker circle
    const px = (hsv.s / 100) * FIELD_W;
    const py = (1 - hsv.v / 100) * FIELD_H;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }, [tab, hueHold, hsv.s, hsv.v]);

  // Draw Vertical Rainbow Hue Bar (matches screenshot!)
  useEffect(() => {
    if (tab !== 'color') return;
    const c = hueRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD_H);
    grad.addColorStop(0, '#ff0000');
    grad.addColorStop(0.17, '#ff00ff');
    grad.addColorStop(0.33, '#0000ff');
    grad.addColorStop(0.5, '#00ffff');
    grad.addColorStop(0.67, '#00ff00');
    grad.addColorStop(0.83, '#ffff00');
    grad.addColorStop(1, '#ff0000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, FIELD_H);

    const hy = (1 - hueHold / 360) * FIELD_H;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.5, clamp(hy - 2, 0, FIELD_H - 4), 15, 4);
  }, [tab, hueHold]);

  const pickField = (clientX: number, clientY: number) => {
    const rect = fieldRef.current!.getBoundingClientRect();
    const s = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
    const v = clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100);
    const col = hsvToRgb(hueHold, s, v);
    setActiveHex(rgbToHex(col.r, col.g, col.b));
  };

  const pickHue = (clientY: number) => {
    const rect = hueRef.current!.getBoundingClientRect();
    const h = clamp((1 - (clientY - rect.top) / rect.height) * 360, 0, 359);
    setHueHold(h);
    const col = hsvToRgb(h, Math.max(hsv.s, 10), Math.max(hsv.v, 10));
    setActiveHex(rgbToHex(col.r, col.g, col.b));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {!hideHeader && (
        <div className="ps-panel-tabs">
          <div className="ps-panel-tab-list">
            <button className={`ps-panel-tab ${tab === 'color' ? 'active' : ''}`} onClick={() => setTab('color')}>Color</button>
            <button className={`ps-panel-tab ${tab === 'swatches' ? 'active' : ''}`} onClick={() => setTab('swatches')}>Swatches</button>
          </div>
          <span className="ps-panel-menu-icon"><Menu size={12} /></span>
        </div>
      )}

      {tab === 'color' ? (
        <div style={{ padding: '8px 8px 9px', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          {/* Left column: Exact PS Foreground/Background swatch pair + Hex */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 42 }}>
            <div style={{ position: 'relative', width: 34, height: 34 }}>
              <button
                onClick={() => onChangeActiveSlot('secondary')}
                title={`Background Color: ${secondaryColor.toUpperCase()}`}
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: 21,
                  height: 21,
                  background: secondaryColor,
                  border: activeSlot === 'secondary' ? '2px solid var(--m3-primary)' : '1px solid var(--m3-outline)',
                  borderRadius: 6,
                  boxShadow: '0 0 0 1px var(--m3-surface)',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
              <button
                onClick={() => onChangeActiveSlot('primary')}
                title={`Foreground Color: ${primaryColor.toUpperCase()}`}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: 21,
                  height: 21,
                  background: primaryColor,
                  border: activeSlot === 'primary' ? '2px solid var(--m3-primary)' : '1px solid var(--m3-outline)',
                  borderRadius: 6,
                  boxShadow: '0 0 0 1px var(--m3-surface)',
                  cursor: 'pointer',
                  padding: 0,
                  zIndex: 2,
                }}
              />
            </div>

            <div style={{ fontSize: 10.5, color: 'var(--ps-text-dim)', fontFamily: 'monospace', textAlign: 'center', lineHeight: 1.35 }}>
              <div>R {rgb.r}</div>
              <div>G {rgb.g}</div>
              <div>B {rgb.b}</div>
            </div>
          </div>

          {/* Center: 2D Saturation/Brightness Gradient Cube */}
          <canvas
            ref={fieldRef}
            width={FIELD_W}
            height={FIELD_H}
            style={{
              width: FIELD_W,
              height: FIELD_H,
              border: '1px solid var(--m3-outline)',
              borderRadius: 8,
              cursor: 'crosshair',
              display: 'block',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragFieldRef.current = true;
              pickField(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => { if (dragFieldRef.current) pickField(e.clientX, e.clientY); }}
            onPointerUp={() => { dragFieldRef.current = false; }}
            onPointerCancel={() => { dragFieldRef.current = false; }}
          />

          {/* Right: Vertical Rainbow Hue Strip */}
          <canvas
            ref={hueRef}
            width={16}
            height={FIELD_H}
            style={{
              width: 16,
              height: FIELD_H,
              border: '1px solid var(--m3-outline)',
              borderRadius: 8,
              cursor: 'ns-resize',
              display: 'block',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragHueRef.current = true;
              pickHue(e.clientY);
            }}
            onPointerMove={(e) => { if (dragHueRef.current) pickHue(e.clientY); }}
            onPointerUp={() => { dragHueRef.current = false; }}
            onPointerCancel={() => { dragHueRef.current = false; }}
          />
        </div>
      ) : (
        <div style={{ padding: 8, maxHeight: 145, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7 }}>
          {SWATCH_GROUPS.map((g) => (
            <div key={g.label}>
              <div style={{ fontSize: 11, color: 'var(--ps-text-dim)', marginBottom: 4 }}>{g.label}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4 }}>
                {g.colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => onChangePrimary(c)}
                    onContextMenu={(e) => { e.preventDefault(); onChangeSecondary(c); }}
                    title={`${c.toUpperCase()} (Left: FG, Right: BG)`}
                    style={{
                      height: 18,
                      background: c,
                      border: '1px solid var(--m3-outline)',
                      borderRadius: 5,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
