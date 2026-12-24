import React, { useRef, useState } from 'react';
import { SavedMediaSummary } from '../engine/localVault';
import { GoogleIcon } from './GoogleIcon';
import { MediaGridSkeleton, ThumbnailWithSkeleton } from './Skeleton';
import { WindowTransition } from './WindowTransition';

interface LandingHubProps {
  savedMedia: SavedMediaSummary[];
  isLoadingMedia: boolean;
  defaultWidth: number;
  defaultHeight: number;
  showLauncherWin: boolean;
  onToggleLauncherWin: (open: boolean) => void;
  onCreateProject: (name: string, width: number, height: number, bg: string | null) => void;
  onOpenFile: () => void;
  onPasteClipboard: () => void;
  onOpenSample: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenSavedProject: (id: string) => void;
  onDuplicateSavedProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
}

const PRESETS = [
  { id: '1080p', label: 'Widescreen (1920 × 1080)', w: 1920, h: 1080 },
  { id: '720p', label: 'HD (1280 × 720)', w: 1280, h: 720 },
  { id: 'square', label: 'Square (1080 × 1080)', w: 1080, h: 1080 },
  { id: 'portrait', label: 'Portrait (1080 × 1350)', w: 1080, h: 1350 },
  { id: 'vertical', label: 'Vertical (1080 × 1920)', w: 1080, h: 1920 },
  { id: 'icon', label: 'Icon (512 × 512)', w: 512, h: 512 },
];

const VISUAL_STARTERS = [
  { id: 'widescreen', title: 'Widescreen', dims: '1920 × 1080', w: 1920, h: 1080, fw: 66, fh: 37 },
  { id: 'square', title: 'Square', dims: '1080 × 1080', w: 1080, h: 1080, fw: 42, fh: 42 },
  { id: 'portrait', title: 'Portrait', dims: '1080 × 1350', w: 1080, h: 1350, fw: 36, fh: 45 },
  { id: 'vertical', title: 'Vertical', dims: '1080 × 1920', w: 1080, h: 1920, fw: 28, fh: 50 },
];

export const LandingHub: React.FC<LandingHubProps> = ({
  savedMedia,
  isLoadingMedia,
  defaultWidth,
  defaultHeight,
  showLauncherWin,
  onToggleLauncherWin,
  onCreateProject,
  onOpenFile,
  onPasteClipboard,
  onOpenSample,
  onOpenTutorial,
  onOpenSettings,
  onOpenSavedProject,
  onDuplicateSavedProject,
  onDeleteSavedProject,
}) => {
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<SavedMediaSummary | null>(null);

  const [winPos, setWinPos] = useState(() => ({
    x: Math.max(24, Math.round((window.innerWidth - 460) * 0.5)),
    y: 96,
  }));
  const [collapsed, setCollapsed] = useState(false);
  const [docName, setDocName] = useState('Untitled project');
  const [width, setWidth] = useState(defaultWidth);
  const [height, setHeight] = useState(defaultHeight);
  const [bgChoice, setBgChoice] = useState<'white' | 'transparent' | 'black'>('white');
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  const onTitleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: winPos.x, oy: winPos.y };
  };
  const onTitleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    setWinPos({
      x: Math.max(8, Math.min(window.innerWidth - 180, Math.round(d.ox + (e.clientX - d.sx)))),
      y: Math.max(46, Math.min(window.innerHeight - 60, Math.round(d.oy + (e.clientY - d.sy)))),
    });
  };
  const onTitleUp = () => { dragRef.current = null; };

  const filteredMedia = savedMedia.filter((m) =>
    m.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const totalVaultKB = savedMedia.reduce((acc, m) => acc + m.byteSize, 0) / 1024;
  const vaultSizeText = totalVaultKB >= 1024
    ? `${(totalVaultKB / 1024).toFixed(1)} MB`
    : `${totalVaultKB.toFixed(0)} KB`;

  return (
    <div className="px-landing-hub">
      <div className="px-home-inner">
        {/* Direct, restrained studio header: one primary CTA + quiet text utilities */}
        <header className="px-home-header">
          <div>
            <h1 className="px-home-title">PixlEdit</h1>
            <p className="px-home-subtitle">
              Local layer editor in beta. Features may be buggy while we refine the studio, so save with Ctrl+S or export important work regularly.
            </p>
          </div>

          <div className="px-home-header-actions">
            <button className="px-home-link-btn" onClick={onOpenFile}>
              <GoogleIcon name="folder_open" size={18} /> Open file
            </button>
            <button className="px-home-link-btn" onClick={onPasteClipboard}>
              <GoogleIcon name="content_paste" size={18} /> Paste image
            </button>
            <button className="px-home-link-btn" onClick={onOpenSample}>
              <GoogleIcon name="landscape" size={18} /> Sample
            </button>
            <button
              className="ps-btn primary"
              style={{ padding: '9px 20px', fontSize: 14 }}
              onClick={() => onToggleLauncherWin(true)}
            >
              <GoogleIcon name="add" size={18} /> New canvas
            </button>
          </div>
        </header>

        {/* Memorable visual centerpiece: true aspect-ratio canvas starters */}
        <section>
          <div className="px-home-section-head">
            <h2 className="px-home-section-title">Start a canvas</h2>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="px-home-link-btn" style={{ fontSize: 13, padding: '6px 10px' }} onClick={onOpenTutorial}>
                <GoogleIcon name="school" size={17} /> Guided tour
              </button>
              <button className="px-home-link-btn" style={{ fontSize: 13, padding: '6px 10px' }} onClick={onOpenSettings}>
                <GoogleIcon name="tune" size={17} /> Settings
              </button>
            </div>
          </div>

          <div className="px-starter-grid">
            {VISUAL_STARTERS.map((st) => (
              <button
                key={st.id}
                type="button"
                className="px-starter-tile"
                onClick={() => onCreateProject(`${st.title} canvas`, st.w, st.h, '#ffffff')}
              >
                <div className="px-starter-frame-stage">
                  <div className="px-starter-frame" style={{ width: st.fw, height: st.fh }} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{st.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 2 }}>{st.dims}</div>
                </div>
              </button>
            ))}

            <button
              type="button"
              className="px-starter-tile"
              style={{ borderStyle: 'dashed' }}
              onClick={() => onToggleLauncherWin(true)}
            >
              <div className="px-starter-frame-stage">
                <GoogleIcon name="tune" size={28} color="var(--m3-primary)" />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Custom size</div>
                <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 2 }}>Any width or background</div>
              </div>
            </button>
          </div>
        </section>

        {/* Saved local media library */}
        <section>
          <div className="px-home-section-head">
            <div>
              <h2 className="px-home-section-title">Saved projects</h2>
              <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 3 }}>
                {isLoadingMedia
                  ? 'Loading local library...'
                  : savedMedia.length === 0
                    ? 'Projects saved with Ctrl+S appear here'
                    : `${savedMedia.length} saved (${vaultSizeText} in browser storage)`}
              </div>
            </div>

            {savedMedia.length > 0 && (
              <div className="px-home-search">
                <GoogleIcon name="search" size={17} color="var(--ps-text-dim)" />
                <input
                  type="text"
                  placeholder="Filter saved projects..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            )}
          </div>

          {isLoadingMedia ? (
            <MediaGridSkeleton count={4} />
          ) : filteredMedia.length === 0 ? (
            <div className="px-empty-vault">
              <GoogleIcon name="perm_media" size={34} color="var(--m3-primary)" />
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {savedMedia.length === 0 ? 'Your local library is empty' : 'No saved projects match that filter'}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ps-text-dim)', maxWidth: '46ch' }}>
                {savedMedia.length === 0
                  ? 'Pick any canvas above or open an image from your computer, then press Ctrl+S to keep a layered copy here.'
                  : 'Clear the search box to see all saved projects.'}
              </p>
            </div>
          ) : (
            <div className="px-media-grid">
              {filteredMedia.map((item) => (
                <article key={item.id} className="px-media-card">
                  <div className="px-media-thumb" onClick={() => onOpenSavedProject(item.id)} title={`Open ${item.name}`}>
                    <ThumbnailWithSkeleton src={item.thumbnailDataUrl} alt={item.name} />
                  </div>
                  <div className="px-media-meta">
                    <div
                      onClick={() => onOpenSavedProject(item.id)}
                      style={{ minWidth: 0, flex: 1, cursor: 'pointer' }}
                    >
                      <div
                        style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                        title={item.name}
                      >
                        {item.name}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 2 }}>
                        {item.width} × {item.height}, {item.layerCount} {item.layerCount === 1 ? 'layer' : 'layers'}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                      <button className="ps-icon-btn" title="Duplicate save" onClick={() => onDuplicateSavedProject(item.id)}>
                        <GoogleIcon name="content_copy" size={17} />
                      </button>
                      <button
                        className="ps-icon-btn"
                        style={{ color: 'var(--ps-danger)' }}
                        title="Delete save"
                        onClick={() => setPendingDelete(item)}
                      >
                        <GoogleIcon name="delete" size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Delete Save Confirmation Dialog */}
      <WindowTransition open={Boolean(pendingDelete)}>
        {pendingDelete && (
          <div className="ps-modal-backdrop" onClick={() => setPendingDelete(null)}>
            <div className="ps-modal" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
              <div className="ps-modal-header">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <GoogleIcon name="delete_forever" size={20} color="var(--ps-danger)" />
                  <span>Delete saved project</span>
                </span>
                <button className="ps-icon-btn" onClick={() => setPendingDelete(null)} title="Cancel">
                  <GoogleIcon name="close" size={18} />
                </button>
              </div>
              <div className="ps-modal-body" style={{ padding: '18px 20px', gap: 14 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div className="px-media-thumb" style={{ width: 84, height: 54, borderRadius: 10, flexShrink: 0 }}>
                    <ThumbnailWithSkeleton src={pendingDelete.thumbnailDataUrl} alt={pendingDelete.name} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pendingDelete.name}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 2 }}>
                      {pendingDelete.width} × {pendingDelete.height}, {pendingDelete.layerCount} layers
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 14, lineHeight: 1.5 }}>
                  <strong>Are you sure you want to delete this save?</strong>
                  <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ps-text-dim)' }}>
                    This permanently removes the project from your local library and cannot be undone.
                  </p>
                </div>
              </div>
              <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
                <button className="ps-btn" onClick={() => setPendingDelete(null)}>
                  Cancel
                </button>
                <button
                  className="ps-btn danger"
                  onClick={() => {
                    const id = pendingDelete.id;
                    setPendingDelete(null);
                    onDeleteSavedProject(id);
                  }}
                >
                  <GoogleIcon name="delete" size={16} /> Delete save
                </button>
              </div>
            </div>
          </div>
        )}
      </WindowTransition>

      {/* Draggable Create Canvas Window */}
      <WindowTransition open={showLauncherWin}>
        <div className="px-draggable-dialog" style={{ left: winPos.x, top: winPos.y, width: 460 }}>
          <div
            className="win-titlebar"
            onPointerDown={onTitleDown}
            onPointerMove={onTitleMove}
            onPointerUp={onTitleUp}
            title="Drag title bar to move window"
          >
            <div className="win-titlebar-left">
              <span className="win-title-label">
                <GoogleIcon name="add_circle" size={18} filled color="var(--m3-primary)" />
                <span>Create canvas</span>
              </span>
            </div>
            <div className="win-caption-btns">
              <button className="win-cap-btn" onClick={() => setCollapsed((c) => !c)} title={collapsed ? 'Expand' : 'Collapse'}>
                <GoogleIcon name={collapsed ? 'expand_more' : 'remove'} size={17} />
              </button>
              <button className="win-cap-btn close" onClick={() => onToggleLauncherWin(false)} title="Close">
                <GoogleIcon name="close" size={17} />
              </button>
            </div>
          </div>

          {!collapsed && (
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                Project name
                <input type="text" className="ps-input" value={docName} onChange={(e) => setDocName(e.target.value)} />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                Canvas preset
                <select
                  className="ps-select"
                  value={PRESETS.find((p) => p.w === width && p.h === height)?.id || 'custom'}
                  onChange={(e) => {
                    const found = PRESETS.find((p) => p.id === e.target.value);
                    if (found) {
                      setWidth(found.w);
                      setHeight(found.h);
                    }
                  }}
                >
                  <option value="custom">Custom size ({width} × {height})</option>
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                  Width (px)
                  <input type="number" className="ps-input" min={16} max={8192} value={width} onChange={(e) => setWidth(Math.max(16, Number(e.target.value) || 800))} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                  Height (px)
                  <input type="number" className="ps-input" min={16} max={8192} value={height} onChange={(e) => setHeight(Math.max(16, Number(e.target.value) || 600))} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
                  Background
                  <select className="ps-select" value={bgChoice} onChange={(e) => setBgChoice(e.target.value as 'white' | 'transparent' | 'black')}>
                    <option value="white">White</option>
                    <option value="transparent">Transparent</option>
                    <option value="black">Black</option>
                  </select>
                </label>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6 }}>
                <button className="ps-btn" onClick={() => onToggleLauncherWin(false)}>
                  Cancel
                </button>
                <button
                  className="ps-btn primary"
                  onClick={() =>
                    onCreateProject(
                      docName.trim() || 'Untitled project',
                      width,
                      height,
                      bgChoice === 'transparent' ? null : bgChoice === 'black' ? '#000000' : '#ffffff'
                    )
                  }
                >
                  <GoogleIcon name="add" size={17} /> Create canvas
                </button>
              </div>
            </div>
          )}
        </div>
      </WindowTransition>
    </div>
  );
};
