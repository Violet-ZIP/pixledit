import React, { useEffect, useMemo, useState } from 'react';
import { AnchorPos } from '../engine/compositor';
import { ExportFormat, exportDocumentBlob, triggerDownload } from '../engine/fileIO';
import {
  FILTER_DEFINITIONS,
  FilterId,
  computeLuminanceHistogram,
} from '../engine/filters';
import { DocumentState, TOOL_META } from '../types/editor';
import { getRustWasmStats } from '../engine/rustWasm';
import { GoogleIcon, M3AppLogo } from './GoogleIcon';
import { Skeleton } from './Skeleton';

/* ============================================================================
   1. Floating Filter / Adjustment Live Preview Dialog (with Levels Histogram & Curves Preview)
   ============================================================================ */
interface FilterDialogProps {
  filterId: FilterId;
  params: Record<string, number | string | boolean>;
  sourceCanvas: HTMLCanvasElement;
  splitEnabled: boolean;
  holdingCompare: boolean;
  onChangeParams: (next: Record<string, number | string | boolean>) => void;
  onReset: () => void;
  onToggleSplit: () => void;
  onSetHoldingCompare: (holding: boolean) => void;
  onApply: () => void;
  onCancel: () => void;
}

export const FilterDialog: React.FC<FilterDialogProps> = ({
  filterId,
  params,
  sourceCanvas,
  splitEnabled,
  holdingCompare,
  onChangeParams,
  onReset,
  onToggleSplit,
  onSetHoldingCompare,
  onApply,
  onCancel,
}) => {
  const def = FILTER_DEFINITIONS[filterId];

  const histogram = useMemo(() => {
    if (filterId !== 'levels' && filterId !== 'curves') return null;
    return computeLuminanceHistogram(sourceCanvas);
  }, [filterId, sourceCanvas]);

  const maxBin = useMemo(() => (histogram ? Math.max(1, ...histogram) : 1), [histogram]);

  return (
    <div className="ps-floating-dialog">
      <div className="ps-modal-header">
        <span>{def.name}</span>
        <button className="ps-icon-btn" onClick={onCancel}><GoogleIcon name="close" size={16} /></button>
      </div>

      <div className="ps-modal-body" style={{ padding: 14, gap: 10 }}>
        <div style={{ fontSize: 12, color: 'var(--ps-text-dim)', lineHeight: 1.45 }}>{def.description}</div>

        {/* Histogram / Interactive Curves SVG */}
        {histogram && (
          <div style={{ height: 78, background: 'var(--m3-surface)', border: '1px solid var(--m3-outline-variant)', borderRadius: 12, position: 'relative', display: 'flex', alignItems: 'flex-end', padding: '6px 4px 0', overflow: 'hidden' }}>
            {histogram.filter((_, idx) => idx % 2 === 0).map((val, idx) => (
              <div key={idx} style={{ flex: 1, height: `${Math.max(2, (val / maxBin) * 100)}%`, background: 'var(--ps-text-dim)', opacity: 0.45 }} />
            ))}
            {filterId === 'curves' && (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                <polyline
                  fill="none"
                  stroke="var(--m3-primary)"
                  strokeWidth="2.5"
                  points={[
                    `0,${100 - (Number(params.p0 ?? 0) / 255) * 100}`,
                    `25,${100 - (Number(params.p1 ?? 64) / 255) * 100}`,
                    `50,${100 - (Number(params.p2 ?? 128) / 255) * 100}`,
                    `75,${100 - (Number(params.p3 ?? 192) / 255) * 100}`,
                    `100,${100 - (Number(params.p4 ?? 255) / 255) * 100}`,
                  ].join(' ')}
                />
              </svg>
            )}
          </div>
        )}

        {def.params.map((p) => {
          const val = params[p.key];
          if (p.type === 'slider') {
            return (
              <div key={p.key} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
                  <span>{p.label}</span>
                  <span>{Number(val)}{p.unit || ''}</span>
                </div>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step ?? 1}
                  value={Number(val)}
                  onChange={(e) => onChangeParams({ ...params, [p.key]: Number(e.target.value) })}
                />
              </div>
            );
          }
          if (p.type === 'select' && p.options) {
            return (
              <div key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 10.5 }}>{p.label}</span>
                <select className="ps-select" value={String(val)} onChange={(e) => onChangeParams({ ...params, [p.key]: e.target.value })}>
                  {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            );
          }
          if (p.type === 'color') {
            return (
              <div key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11 }}>{p.label}</span>
                <input type="color" value={String(val)} onChange={(e) => onChangeParams({ ...params, [p.key]: e.target.value })} />
              </div>
            );
          }
          if (p.type === 'text') {
            return (
              <div key={p.key} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ fontSize: 11, color: 'var(--ps-text-dim)' }}>{p.label}</span>
                <input
                  type="text"
                  className="ps-input"
                  value={String(val ?? '')}
                  onChange={(e) => onChangeParams({ ...params, [p.key]: e.target.value })}
                />
              </div>
            );
          }
          return (
            <label key={p.key} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, cursor: 'pointer' }}>
              <input type="checkbox" checked={Boolean(val)} onChange={(e) => onChangeParams({ ...params, [p.key]: e.target.checked })} />
              {p.label}
            </label>
          );
        })}

        <div style={{ display: 'flex', gap: 6, paddingTop: 4 }}>
          <button className={`ps-btn ${splitEnabled ? 'primary' : ''}`} style={{ flex: 1, fontSize: 11.5 }} onClick={onToggleSplit}>
            <GoogleIcon name="compare" size={15} /> Split View
          </button>
          <button
            className={`ps-btn ${holdingCompare ? 'primary' : ''}`}
            style={{ flex: 1, fontSize: 11.5 }}
            onPointerDown={() => onSetHoldingCompare(true)}
            onPointerUp={() => onSetHoldingCompare(false)}
            onPointerLeave={() => onSetHoldingCompare(false)}
          >
            <GoogleIcon name="visibility" size={15} /> Hold Original
          </button>
        </div>
      </div>

      <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
        <button className="ps-btn" onClick={onReset}><GoogleIcon name="restart_alt" size={15} /> Reset</button>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="ps-btn" onClick={onCancel}>Cancel</button>
          <button className="ps-btn primary" onClick={onApply}><GoogleIcon name="check" size={15} /> OK</button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. New Document Dialog
   ============================================================================ */
const PRESETS = [
  { label: 'Default HD', w: 1280, h: 720 },
  { label: 'Full HD 1080p', w: 1920, h: 1080 },
  { label: 'Instagram Square', w: 1080, h: 1080 },
  { label: 'Story / Reel', w: 1080, h: 1920 },
  { label: 'Print A4 (150 DPI)', w: 1240, h: 1754 },
  { label: 'UI Icon / Sprite', w: 512, h: 512 },
  { label: 'Pixel Art Canvas', w: 128, h: 128 },
  { label: '4K UHD', w: 3840, h: 2160 },
];

export const NewImageModal: React.FC<{
  defaultWidth?: number;
  defaultHeight?: number;
  onCreate: (name: string, width: number, height: number, bg: string) => void;
  onClose: () => void;
}> = ({ defaultWidth = 1280, defaultHeight = 720, onCreate, onClose }) => {
  const [name, setName] = useState('Untitled-1.psd');
  const [width, setWidth] = useState(defaultWidth);
  const [height, setHeight] = useState(defaultHeight);
  const [bgType, setBgType] = useState<'white' | 'transparent' | 'black' | 'custom'>('white');
  const [customColor, setCustomColor] = useState('#1e293b');

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <form
        className="ps-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          const bg = bgType === 'white' ? '#ffffff' : bgType === 'black' ? '#000000' : bgType === 'transparent' ? 'transparent' : customColor;
          onCreate(name.trim() || 'Untitled-1.psd', Math.max(1, Math.min(8192, width)), Math.max(1, Math.min(8192, height)), bg);
        }}
      >
        <div className="ps-modal-header">
          <span>New Document</span>
          <button type="button" className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button>
        </div>
        <div className="ps-modal-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 12, color: 'var(--ps-text-dim)' }}>Name</label>
            <input className="ps-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 12, color: 'var(--ps-text-dim)' }}>Width (px)</label>
              <input type="number" className="ps-input" min={1} max={8192} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 12, color: 'var(--ps-text-dim)' }}>Height (px)</label>
              <input type="number" className="ps-input" min={1} max={8192} value={height} onChange={(e) => setHeight(Number(e.target.value))} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
            {PRESETS.map((pr) => (
              <button type="button" key={pr.label} className="ps-btn" style={{ justifyContent: 'space-between', fontSize: 11.5 }} onClick={() => { setWidth(pr.w); setHeight(pr.h); }}>
                <span>{pr.label}</span>
                <span style={{ color: 'var(--ps-text-dim)', fontSize: 10.5 }}>{pr.w}×{pr.h}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            {(['white', 'transparent', 'black', 'custom'] as const).map((t) => (
              <button type="button" key={t} className={`ps-btn ${bgType === t ? 'primary' : ''}`} style={{ flex: 1, textTransform: 'capitalize' }} onClick={() => setBgType(t)}>
                {t}
              </button>
            ))}
            {bgType === 'custom' && <input type="color" value={customColor} onChange={(e) => setCustomColor(e.target.value)} />}
          </div>
        </div>
        <div className="ps-modal-footer">
          <button type="button" className="ps-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="ps-btn primary">Create</button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
   3. Export As (Multi-Scale 1x/2x/3x + PNG/JPG/WebP/BMP/SVG/PSD/PXE)
   ============================================================================ */
export const ExportModal: React.FC<{
  doc: DocumentState;
  onSaved: () => void;
  onClose: () => void;
}> = ({ doc, onSaved, onClose }) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(92);
  const [scale, setScale] = useState<number>(1);
  const [jpegBg, setJpegBg] = useState('#ffffff');
  const [fileName, setFileName] = useState(doc.name.replace(/\.[^.]+$/, ''));
  const [estSize, setEstSize] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancel = false;
    setEstSize(null);
    const t = setTimeout(async () => {
      try {
        const { blob } = await exportDocumentBlob(doc, format, quality / 100, jpegBg, scale);
        if (cancel) return;
        const kb = blob.size / 1024;
        setEstSize(kb > 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(1)} KB`);
      } catch {
        if (!cancel) setEstSize('—');
      }
    }, 140);
    return () => { cancel = true; clearTimeout(t); };
  }, [doc, format, quality, jpegBg, scale]);

  const handleExport = async () => {
    setBusy(true);
    try {
      const { blob, ext } = await exportDocumentBlob(doc, format, quality / 100, jpegBg, scale);
      const safe = (fileName.trim() || 'export').replace(/\.[^.]+$/, '');
      const suffix = scale !== 1 && format !== 'psd' && format !== 'pxe' ? `@${scale}x` : '';
      triggerDownload(blob, `${safe}${suffix}.${ext}`);
      onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>Export As</span>
          <button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button>
        </div>
        <div className="ps-modal-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 12, color: 'var(--ps-text-dim)' }}>Filename</label>
            <input className="ps-input" value={fileName} onChange={(e) => setFileName(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {(
              [
                ['png', 'PNG', 'Lossless'],
                ['jpeg', 'JPEG', 'Photo'],
                ['webp', 'WebP', 'Web'],
                ['psd', 'PSD', 'Layered'],
                ['pxe', 'PXE', 'PixlEdit'],
                ['bmp', 'BMP', 'Uncomp'],
                ['svg', 'SVG', 'Wrapper'],
              ] as [ExportFormat, string, string][]
            ).map(([id, title, desc]) => (
              <button key={id} type="button" className={`ps-btn ${format === id ? 'primary' : ''}`} style={{ flexDirection: 'column', padding: '7px 6px', borderRadius: 14, gap: 1 }} onClick={() => setFormat(id)}>
                <strong>{title}</strong>
                <span style={{ fontSize: 10, opacity: 0.8 }}>{desc}</span>
              </button>
            ))}
          </div>

          {format !== 'psd' && format !== 'pxe' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11 }}>Export Scale</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0.5, 1, 2, 3].map((sc) => (
                  <button key={sc} type="button" className={`ps-btn ${scale === sc ? 'primary' : ''}`} style={{ padding: '2px 8px' }} onClick={() => setScale(sc)}>
                    {sc}×
                  </button>
                ))}
              </div>
            </div>
          )}

          {(format === 'jpeg' || format === 'webp') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}><span>Quality</span><span>{quality}%</span></div>
              <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
            </div>
          )}

          {format === 'jpeg' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 10.5 }}>Matte Background</span>
              <input type="color" value={jpegBg} onChange={(e) => setJpegBg(e.target.value)} />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--m3-surface-high)', borderRadius: 14, fontSize: 12 }}>
            <span>{Math.round(doc.width * scale)} × {Math.round(doc.height * scale)} px · {doc.layers.length} layers</span>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Est: {estSize ? estSize : <Skeleton width={54} height={13} radius={6} />}
            </strong>
          </div>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" disabled={busy} onClick={handleExport}>
            <GoogleIcon name="download" size={16} /> {busy ? 'Exporting…' : `Export .${format === 'jpeg' ? 'jpg' : format}`}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. Resize Image & Canvas Size Modals
   ============================================================================ */
export const ResizeImageModal: React.FC<{
  width: number;
  height: number;
  onApply: (w: number, h: number, interp: 'smooth' | 'pixelated') => void;
  onClose: () => void;
}> = ({ width: origW, height: origH, onApply, onClose }) => {
  const [w, setW] = useState(origW);
  const [h, setH] = useState(origH);
  const [lock, setLock] = useState(true);
  const [interp, setInterp] = useState<'smooth' | 'pixelated'>('smooth');
  const ratio = origW / Math.max(1, origH);

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 350 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header"><span>Image Size</span><button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button></div>
        <div className="ps-modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: 10.5 }}>Width (px)</label>
              <input type="number" className="ps-input" style={{ width: '100%' }} value={w} onChange={(e) => { const nw = Math.max(1, Number(e.target.value)); setW(nw); if (lock) setH(Math.max(1, Math.round(nw / ratio))); }} />
            </div>
            <div>
              <label style={{ fontSize: 10.5 }}>Height (px)</label>
              <input type="number" className="ps-input" style={{ width: '100%' }} value={h} onChange={(e) => { const nh = Math.max(1, Number(e.target.value)); setH(nh); if (lock) setW(Math.max(1, Math.round(nh * ratio))); }} />
            </div>
          </div>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /> Constrain Proportions</label>
          <select className="ps-select" value={interp} onChange={(e) => setInterp(e.target.value as 'smooth' | 'pixelated')}>
            <option value="smooth">Bicubic / Preserve Details (Smooth)</option>
            <option value="pixelated">Nearest Neighbor (Hard Edges / Pixel Art)</option>
          </select>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" onClick={() => onApply(w, h, interp)}>OK</button>
        </div>
      </div>
    </div>
  );
};

const ANCHORS: AnchorPos[] = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];

export const CanvasSizeModal: React.FC<{
  width: number;
  height: number;
  onApply: (w: number, h: number, anchor: AnchorPos) => void;
  onClose: () => void;
}> = ({ width: origW, height: origH, onApply, onClose }) => {
  const [w, setW] = useState(origW);
  const [h, setH] = useState(origH);
  const [anchor, setAnchor] = useState<AnchorPos>('mc');

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 350 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header"><span>Canvas Size</span><button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button></div>
        <div className="ps-modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div><label style={{ fontSize: 10.5 }}>Width (px)</label><input type="number" className="ps-input" style={{ width: '100%' }} value={w} onChange={(e) => setW(Math.max(1, Number(e.target.value)))} /></div>
            <div><label style={{ fontSize: 10.5 }}>Height (px)</label><input type="number" className="ps-input" style={{ width: '100%' }} value={h} onChange={(e) => setH(Math.max(1, Number(e.target.value)))} /></div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: 10.5 }}>Anchor</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 32px)', gap: 4 }}>
              {ANCHORS.map((a) => (
                <button key={a} type="button" className={`ps-btn ${anchor === a ? 'primary' : ''}`} style={{ height: 32, padding: 0 }} onClick={() => setAnchor(a)}>
                  {anchor === a ? '●' : '·'}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" onClick={() => onApply(w, h, anchor)}>OK</button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. Keyboard Shortcuts & About (Not Officially Photoshop) Modals
   ============================================================================ */
export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="ps-modal-backdrop" onClick={onClose}>
    <div className="ps-modal" style={{ width: 620 }} onClick={(e) => e.stopPropagation()}>
      <div className="ps-modal-header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><GoogleIcon name="keyboard" size={18} color="var(--m3-primary)" /> Keyboard Shortcuts</span>
        <button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button>
      </div>
      <div className="ps-modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div>
          <strong style={{ fontSize: 12, color: 'var(--m3-primary)' }}>Essential Commands</strong>
          {[
            ['Interactive Tutorial', 'F1'],
            ['Quick Command Search', 'Ctrl+F'],
            ['Undo / Redo', 'Ctrl+Z / Ctrl+Y'],
            ['Free Transform', 'Ctrl+T'],
            ['Camera Raw Filter', 'Ctrl+Shift+A'],
            ['Liquify Studio', 'Ctrl+Shift+X'],
            ['Select & Mask', 'Ctrl+Alt+R'],
            ['Quick Mask Mode', 'Q'],
            ['Content-Aware Fill', 'Shift+F5'],
            ['Swap / Reset Colors', 'X / D'],
            ['Brush Size Smaller/Larger', '[ / ]'],
            ['Pan Canvas Anytime', 'Space + Drag'],
            ['Fit Screen / 100%', 'Ctrl+0 / Ctrl+1'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--m3-outline-variant)', fontSize: 12 }}>
              <span>{k}</span>
              <code style={{ color: 'var(--m3-primary)' }}>{v}</code>
            </div>
          ))}
        </div>
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          <strong style={{ fontSize: 12, color: 'var(--m3-primary)' }}>Tools (Right-click for Sub-Tools)</strong>
          {Object.values(TOOL_META).slice(0, 22).map((t) => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4.5px 0', borderBottom: '1px solid var(--m3-outline-variant)', fontSize: 12 }}>
              <span>{t.name}</span>
              <code style={{ color: 'var(--m3-primary)' }}>{t.shortcut}</code>
            </div>
          ))}
        </div>
      </div>
      <div className="ps-modal-footer"><button className="ps-btn primary" onClick={onClose}>Close</button></div>
    </div>
  </div>
);

export const AboutModal: React.FC<{ onClose: () => void; onOpenTutorial: () => void }> = ({ onClose, onOpenTutorial }) => {
  const wasm = getRustWasmStats();
  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 470 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>About PixlEdit</span>
          <button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button>
        </div>
        <div className="ps-modal-body" style={{ lineHeight: 1.55, fontSize: 13, padding: '18px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <M3AppLogo size={44} />
            <div>
              <strong style={{ fontSize: 18 }}>PixlEdit</strong>
              <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 2 }}>
                Local browser image studio (Beta)
              </div>
            </div>
          </div>

          <div style={{ padding: '14px 16px', background: 'var(--m3-surface-high)', border: '1px solid var(--m3-outline-variant)', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div><strong>Built in Rust:</strong> Core pixel compositing, 27 blend modes, Gaussian blur, and Content-Aware Fill are compiled from Rust to WebAssembly ({wasm.loaded ? `${(wasm.binaryBytes / 1024).toFixed(1)} KB .wasm active` : 'WASM32'}).</div>
            <div><strong>Written 100% with AI:</strong> This software was written 100% with AI, with zero ads, zero accounts, and zero AI image-generation bloat inside the editor.</div>
            <div>
              <strong>Open Source:</strong> PixlEdit is free and open source on GitHub — inspect the code, report issues, or fork it anytime.
            </div>
          </div>

          <a
            href="https://github.com/Violet-ZIP/pixledit"
            target="_blank"
            rel="noopener noreferrer"
            className="ps-btn tonal"
            style={{ textDecoration: 'none', justifyContent: 'center', padding: '9px 14px', width: '100%' }}
          >
            <GoogleIcon name="code" size={16} />
            View Open Source Repo on GitHub
            <GoogleIcon name="open_in_new" size={14} />
          </a>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={() => { onClose(); onOpenTutorial(); }}>Open Tutorial</button>
          <button className="ps-btn primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
};
