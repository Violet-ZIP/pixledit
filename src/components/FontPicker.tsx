import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FontCategory,
  FontEntry,
  detectInstalledSystemFonts,
  ensureFontLoaded,
  formatFontFamily,
  getAllAvailableFonts,
  getFontDisplayName,
  scanAllLocalPcFonts,
  supportsLocalFontAccessApi,
} from '../engine/fonts';
import { GoogleIcon } from './GoogleIcon';

interface FontPickerProps {
  value: string;
  onChange: (fontFamily: string) => void;
  compact?: boolean;
}

const CAT_TABS: { id: 'all' | FontCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'installed', label: 'On this PC' },
  { id: 'display', label: 'Display' },
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'script', label: 'Script' },
  { id: 'retro', label: 'Pixel & Sci-Fi' },
  { id: 'mono', label: 'Mono' },
];

export const FontPicker: React.FC<FontPickerProps> = ({ value, onChange, compact = false }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | FontCategory>('all');
  const [localFonts, setLocalFonts] = useState<FontEntry[]>(() => detectInstalledSystemFonts());
  const [scanning, setScanning] = useState(false);
  const [scannedAll, setScannedAll] = useState(false);
  const [popPos, setPopPos] = useState<{ left: number; top: number }>({ left: 16, top: 88 });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const allFonts = useMemo(() => getAllAvailableFonts(localFonts), [localFonts]);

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

  const toggleOpen = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const width = 340;
      const left = Math.max(10, Math.min(window.innerWidth - width - 10, r.left));
      const top = Math.min(window.innerHeight - 410, r.bottom + 6);
      setPopPos({ left, top: Math.max(48, top) });
    }
    setOpen((v) => !v);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFonts.filter((f) => {
      if (cat !== 'all' && f.category !== cat) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q);
    });
  }, [allFonts, cat, query]);

  const handleSelect = async (entry: FontEntry) => {
    onChange(entry.family);
    setOpen(false);
    await ensureFontLoaded(entry);
    // Re-trigger with exact same value after Google Font finishes loading so canvas text updates crisply
    if (entry.googleFont) {
      onChange(entry.family);
    }
  };

  const handleUseCustom = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    onChange(formatFontFamily(trimmed));
    setOpen(false);
  };

  const handleScanAllPcFonts = async () => {
    setScanning(true);
    try {
      const res = await scanAllLocalPcFonts();
      if (res.fonts.length > 0) {
        setLocalFonts(res.fonts);
        setScannedAll(true);
        setCat('installed');
      }
    } catch {
      // user cancelled permission prompt or API blocked; probed PC fonts still work
    } finally {
      setScanning(false);
    }
  };

  const currentLabel = getFontDisplayName(value);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="ps-select"
        onClick={toggleOpen}
        title={`Font: ${currentLabel} (${allFonts.length} fonts available)`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          width: compact ? 156 : '100%',
          cursor: 'pointer',
          textAlign: 'left',
          paddingRight: 6,
        }}
      >
        <span
          style={{
            fontFamily: value,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {currentLabel}
        </span>
        <GoogleIcon name="expand_more" size={16} />
      </button>

      {open && (
        <div
          ref={popRef}
          className="ps-dropdown"
          style={{
            position: 'fixed',
            left: popPos.left,
            top: popPos.top,
            width: 340,
            maxHeight: 420,
            padding: 10,
            zIndex: 480,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            overflow: 'hidden',
          }}
        >
          {/* Search + Any Custom PC Font Name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--m3-surface)',
                border: '1px solid var(--m3-outline)',
                borderRadius: 10,
                padding: '0 8px',
              }}
            >
              <GoogleIcon name="search" size={16} color="var(--ps-text-dim)" />
              <input
                autoFocus
                type="text"
                placeholder="Search or type any PC font..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (filtered.length > 0) handleSelect(filtered[0]);
                    else handleUseCustom();
                  }
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: '6px 0',
                  width: '100%',
                  fontSize: 13,
                }}
              />
            </div>
            {supportsLocalFontAccessApi() && !scannedAll && (
              <button
                type="button"
                className="ps-btn tonal"
                style={{ padding: '5px 10px', fontSize: 12 }}
                disabled={scanning}
                onClick={handleScanAllPcFonts}
                title="Load every single font installed on your computer"
              >
                <GoogleIcon name="computer" size={15} />
                {scanning ? 'Scanning...' : 'All PC'}
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {CAT_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`ps-panel-tab ${cat === t.id ? 'active' : ''}`}
                style={{ padding: '3px 9px', fontSize: 12 }}
                onClick={() => setCat(t.id)}
              >
                {t.label}
                {t.id === 'installed' ? ` (${localFonts.length})` : ''}
              </button>
            ))}
          </div>

          {/* Font List */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 160, maxHeight: 260, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {filtered.map((f) => {
              const isSelected = getFontDisplayName(value).toLowerCase() === f.name.toLowerCase();
              return (
                <button
                  key={`${f.category}-${f.name}`}
                  type="button"
                  className="ps-dropdown-item"
                  onMouseEnter={() => {
                    if (f.googleFont) ensureFontLoaded(f);
                  }}
                  onClick={() => handleSelect(f)}
                  style={{
                    background: isSelected ? 'var(--m3-primary-container)' : undefined,
                    color: isSelected ? 'var(--m3-on-primary-container)' : undefined,
                    padding: '6px 10px',
                  }}
                >
                  <span style={{ fontFamily: f.family, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.name}
                  </span>
                  <span className="ps-shortcut" style={{ flexShrink: 0 }}>
                    {f.isLocal ? 'PC' : f.category}
                  </span>
                </button>
              );
            })}

            {query.trim() && !filtered.some((f) => f.name.toLowerCase() === query.trim().toLowerCase()) && (
              <button
                type="button"
                className="ps-btn tonal"
                style={{ marginTop: 4, width: '100%' }}
                onClick={handleUseCustom}
              >
                Use PC font &ldquo;{query.trim()}&rdquo;
              </button>
            )}
          </div>

          <div style={{ fontSize: 12, color: 'var(--ps-text-dim)', display: 'flex', justifyContent: 'space-between', paddingTop: 2, borderTop: '1px solid var(--m3-outline-variant)' }}>
            <span>{filtered.length} fonts shown</span>
            <span>{localFonts.length} installed on PC</span>
          </div>
        </div>
      )}
    </>
  );
};
