import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FontCategory,
  FontEntry,
  deleteCustomFont,
  detectInstalledSystemFonts,
  ensureFontLoaded,
  formatFontFamily,
  getAllAvailableFonts,
  getCachedCustomFonts,
  getFontDisplayName,
  importCustomFontFiles,
  scanAllLocalPcFonts,
  subscribeCustomFonts,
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
  { id: 'custom', label: 'My Fonts' },
  { id: 'installed', label: 'PC' },
  { id: 'display', label: 'Display' },
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'script', label: 'Script' },
  { id: 'retro', label: 'Pixel' },
  { id: 'mono', label: 'Mono' },
];

export const FontPicker: React.FC<FontPickerProps> = ({ value, onChange, compact = false }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | FontCategory>('all');
  const [localFonts, setLocalFonts] = useState<FontEntry[]>(() => detectInstalledSystemFonts());
  const [customFonts, setCustomFonts] = useState<FontEntry[]>(() => getCachedCustomFonts());
  const [scanning, setScanning] = useState(false);
  const [scannedAll, setScannedAll] = useState(false);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [popPos, setPopPos] = useState<{ left: number; top: number }>({ left: 16, top: 88 });

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => subscribeCustomFonts(() => setCustomFonts(getCachedCustomFonts())), []);

  const allFonts = useMemo(() => getAllAvailableFonts(localFonts), [localFonts, customFonts]);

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
      const width = Math.min(350, window.innerWidth - 20);
      const left = Math.max(10, Math.min(window.innerWidth - width - 10, r.left));
      const top = Math.min(window.innerHeight - 420, r.bottom + 6);
      setPopPos({ left, top: Math.max(44, top) });
      setImportErr(null);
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
      // user cancelled permission prompt
    } finally {
      setScanning(false);
    }
  };

  const handleUploadFonts = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setImportErr(null);
    try {
      const imported = await importCustomFontFiles(files);
      if (imported.length > 0) {
        onChange(imported[0].family);
        setCat('custom');
      }
    } catch {
      setImportErr('Could not load font file. Use .ttf, .otf, .woff, or .woff2.');
    } finally {
      e.target.value = '';
    }
  };

  const currentLabel = getFontDisplayName(value);

  return (
    <>
      <input
        ref={uploadRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
        multiple
        style={{ display: 'none' }}
        onChange={handleUploadFonts}
      />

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
          gap: 5,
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
        <GoogleIcon name="expand_more" size={18} />
      </button>

      {open && (
        <div
          ref={popRef}
          className="ps-dropdown"
          style={{
            position: 'fixed',
            left: popPos.left,
            top: popPos.top,
            width: Math.min(350, window.innerWidth - 20),
            maxHeight: 430,
            padding: 8,
            zIndex: 480,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            overflow: 'hidden',
          }}
        >
          {/* Search + Import Custom Font (.ttf/.otf/.woff2) + Scan All PC */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                background: 'var(--m3-surface)',
                border: '1px solid var(--m3-outline)',
                borderRadius: 10,
                padding: '0 8px',
              }}
            >
              <GoogleIcon name="search" size={17} color="var(--ps-text-dim)" />
              <input
                autoFocus
                type="text"
                placeholder="Search or type font..."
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
                  padding: '5px 0',
                  width: '100%',
                  fontSize: 13,
                }}
              />
            </div>
            <button
              type="button"
              className="ps-btn primary"
              style={{ padding: '5px 9px', fontSize: 12 }}
              onClick={() => uploadRef.current?.click()}
              title="Import custom .ttf, .otf, .woff, or .woff2 font into local browser storage"
            >
              <GoogleIcon name="upload_file" size={16} />
              Add
            </button>
            {supportsLocalFontAccessApi() && !scannedAll && (
              <button
                type="button"
                className="ps-btn tonal"
                style={{ padding: '5px 8px', fontSize: 12 }}
                disabled={scanning}
                onClick={handleScanAllPcFonts}
                title="Scan all fonts installed on your computer"
              >
                <GoogleIcon name="computer" size={16} />
              </button>
            )}
          </div>

          {importErr && (
            <div style={{ fontSize: 11.5, color: 'var(--ps-danger)', padding: '2px 4px' }}>{importErr}</div>
          )}

          {/* Category Tabs */}
          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {CAT_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`ps-panel-tab ${cat === t.id ? 'active' : ''}`}
                style={{ padding: '2px 8px', fontSize: 11.5 }}
                onClick={() => setCat(t.id)}
              >
                {t.label}
                {t.id === 'custom' && customFonts.length > 0 ? ` (${customFonts.length})` : ''}
                {t.id === 'installed' ? ` (${localFonts.length})` : ''}
              </button>
            ))}
          </div>

          {/* Font List */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 150, maxHeight: 250, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {cat === 'custom' && customFonts.length === 0 && (
              <div style={{ padding: '16px 10px', textAlign: 'center', color: 'var(--ps-text-dim)', fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <span>No custom fonts saved yet. Import `.ttf`, `.otf`, `.woff`, or `.woff2` files — they stay saved locally in your browser.</span>
                <button type="button" className="ps-btn tonal" onClick={() => uploadRef.current?.click()}>
                  <GoogleIcon name="upload_file" size={16} /> Import Custom Font
                </button>
              </div>
            )}

            {filtered.map((f) => {
              const isSelected = getFontDisplayName(value).toLowerCase() === f.name.toLowerCase();
              return (
                <div
                  key={`${f.category}-${f.customId || f.name}`}
                  style={{ display: 'flex', alignItems: 'center', gap: 3 }}
                >
                  <button
                    type="button"
                    className="ps-dropdown-item"
                    onMouseEnter={() => {
                      if (f.googleFont) ensureFontLoaded(f);
                    }}
                    onClick={() => handleSelect(f)}
                    style={{
                      flex: 1,
                      background: isSelected ? 'var(--m3-primary-container)' : undefined,
                      color: isSelected ? 'var(--m3-on-primary-container)' : undefined,
                      padding: '5px 8px',
                    }}
                  >
                    <span style={{ fontFamily: f.family, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.name}
                    </span>
                    <span className="ps-shortcut" style={{ flexShrink: 0 }}>
                      {f.isCustom ? 'Saved' : f.isLocal ? 'PC' : f.category}
                    </span>
                  </button>
                  {f.isCustom && f.customId && (
                    <button
                      type="button"
                      className="ps-icon-btn"
                      style={{ width: 26, height: 26 }}
                      title={`Delete custom font "${f.name}" from browser storage`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCustomFont(f.customId!);
                      }}
                    >
                      <GoogleIcon name="delete" size={15} color="var(--ps-danger)" />
                    </button>
                  )}
                </div>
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

          <div style={{ fontSize: 11.5, color: 'var(--ps-text-dim)', display: 'flex', justifyContent: 'space-between', paddingTop: 3, borderTop: '1px solid var(--m3-outline-variant)' }}>
            <span>{filtered.length} shown · {customFonts.length} custom saved</span>
            <span>{localFonts.length} PC</span>
          </div>
        </div>
      )}
    </>
  );
};
