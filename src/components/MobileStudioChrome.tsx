import React, { useMemo, useState } from 'react';
import { FILTER_DEFINITIONS, FilterId } from '../engine/filters';
import { DocumentState, TOOL_META, TOOL_SLOTS, ToolId } from '../types/editor';
import { GoogleIcon, M3AppLogo } from './GoogleIcon';

export type MobileSheetId = 'tools' | 'layers' | 'colors' | 'effects' | 'more' | null;

interface MobileTopAppBarProps {
  doc: DocumentState | null;
  isOnLanding: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onGoHome: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onExport: () => void;
  onOpenSettings: () => void;
  onZoomFit: () => void;
}

export const MobileTopAppBar: React.FC<MobileTopAppBarProps> = ({
  doc,
  isOnLanding,
  canUndo,
  canRedo,
  onGoHome,
  onUndo,
  onRedo,
  onSave,
  onExport,
  onOpenSettings,
  onZoomFit,
}) => (
  <header className="m3-mobile-topbar">
    <div className="m3-mobile-topbar-left">
      <button
        type="button"
        className={`m3-mobile-icon-btn ${isOnLanding ? 'active' : ''}`}
        onClick={onGoHome}
        title="Home & Saved Projects"
      >
        <GoogleIcon name="home" size={20} filled={isOnLanding} />
      </button>
      {doc && !isOnLanding ? (
        <button
          type="button"
          className="m3-mobile-doc-pill"
          onClick={onZoomFit}
          title="Tap to fit canvas to screen"
        >
          <span className="m3-mobile-doc-name">{doc.dirty ? '*' : ''}{doc.name}</span>
          <span className="m3-mobile-doc-zoom">{Math.round(doc.zoom * 100)}%</span>
        </button>
      ) : (
        <div className="ps-brand" style={{ marginRight: 0 }}>
          <M3AppLogo size={24} />
          <span>PixlEdit</span>
        </div>
      )}
    </div>

    <div className="m3-mobile-topbar-right">
      {doc && !isOnLanding && (
        <>
          <button type="button" className="m3-mobile-icon-btn" disabled={!canUndo} onClick={onUndo} title="Undo">
            <GoogleIcon name="undo" size={20} />
          </button>
          <button type="button" className="m3-mobile-icon-btn" disabled={!canRedo} onClick={onRedo} title="Redo">
            <GoogleIcon name="redo" size={20} />
          </button>
          <button type="button" className="m3-mobile-icon-btn" onClick={onSave} title="Save locally">
            <GoogleIcon name="save" size={20} />
          </button>
          <button type="button" className="m3-mobile-icon-btn" onClick={onExport} title="Export">
            <GoogleIcon name="download" size={20} />
          </button>
        </>
      )}
      <button type="button" className="m3-mobile-icon-btn" onClick={onOpenSettings} title="Settings & UI Scale">
        <GoogleIcon name="settings" size={20} />
      </button>
    </div>
  </header>
);

interface MobileBottomNavBarProps {
  activeSheet: MobileSheetId;
  hasDoc: boolean;
  onToggleSheet: (sheet: Exclude<MobileSheetId, null>) => void;
}

const NAV_ITEMS: Array<{ id: Exclude<MobileSheetId, null>; label: string; icon: string }> = [
  { id: 'tools', label: 'Tools', icon: 'brush' },
  { id: 'layers', label: 'Layers', icon: 'layers' },
  { id: 'colors', label: 'Colors', icon: 'palette' },
  { id: 'effects', label: 'Effects', icon: 'auto_fix_high' },
  { id: 'more', label: 'More', icon: 'menu' },
];

export const MobileBottomNavBar: React.FC<MobileBottomNavBarProps> = ({
  activeSheet,
  hasDoc,
  onToggleSheet,
}) => {
  if (!hasDoc) return null;
  return (
    <nav className="m3-mobile-navbar" aria-label="Studio navigation">
      {NAV_ITEMS.map((item) => {
        const active = activeSheet === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`m3-nav-item ${active ? 'active' : ''}`}
            onClick={() => onToggleSheet(item.id)}
          >
            <span className="m3-nav-indicator">
              <GoogleIcon name={item.icon} size={20} filled={active} />
            </span>
            <span className="m3-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

interface MobileBottomSheetProps {
  open: boolean;
  title: string;
  icon: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  open,
  title,
  icon,
  onClose,
  children,
}) => {
  if (!open) return null;
  return (
    <div className="m3-sheet-scrim" onClick={onClose}>
      <div className="m3-bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="m3-sheet-handle-row" onClick={onClose}>
          <span className="m3-sheet-handle" />
        </div>
        <div className="m3-sheet-header">
          <span className="m3-sheet-title">
            <GoogleIcon name={icon} size={20} color="var(--m3-primary)" filled />
            {title}
          </span>
          <button type="button" className="m3-mobile-icon-btn" onClick={onClose} title="Close">
            <GoogleIcon name="close" size={20} />
          </button>
        </div>
        <div className="m3-sheet-body">{children}</div>
      </div>
    </div>
  );
};

const TOOL_ICON_MAP: Partial<Record<ToolId, string>> = {
  move: 'open_with',
  'rect-select': 'select_all',
  'ellipse-select': 'radio_button_unchecked',
  lasso: 'gesture',
  'poly-lasso': 'polyline',
  'magnetic-lasso': 'route',
  'quick-select': 'auto_fix_high',
  'magic-wand': 'auto_fix_normal',
  'select-brush': 'brush',
  crop: 'crop',
  slice: 'grid_view',
  eyedropper: 'colorize',
  'spot-heal': 'healing',
  heal: 'healing',
  patch: 'band_aid',
  'content-move': 'drive_file_move',
  'red-eye': 'visibility_off',
  brush: 'brush',
  pencil: 'edit',
  'color-replace': 'format_color_fill',
  'mixer-brush': 'water_drop',
  clone: 'content_copy',
  'history-brush': 'history',
  eraser: 'ink_eraser',
  'bg-eraser': 'auto_fix_off',
  'magic-eraser': 'cleaning_services',
  gradient: 'gradient',
  fill: 'format_color_fill',
  'blur-brush': 'blur_on',
  'sharpen-brush': 'details',
  smudge: 'touch_app',
  dodge: 'wb_sunny',
  burn: 'dark_mode',
  sponge: 'opacity',
  pen: 'draw',
  'freeform-pen': 'gesture',
  text: 'title',
  'vertical-text': 'text_rotation_down',
  'text-mask': 'text_fields',
  'path-select': 'near_me',
  shape: 'shapes',
  line: 'horizontal_rule',
  hand: 'pan_tool',
  zoom: 'zoom_in',
};

export const MobileToolsSheetContent: React.FC<{
  activeTool: ToolId;
  onSelectTool: (id: ToolId) => void;
  onClose: () => void;
}> = ({ activeTool, onSelectTool, onClose }) => {
  const allTools = useMemo(() => TOOL_SLOTS.flatMap((slot) => slot.tools), []);
  return (
    <div className="m3-mobile-tools-grid">
      {allTools.map((id) => {
        const meta = TOOL_META[id];
        if (!meta) return null;
        const active = activeTool === id;
        return (
          <button
            key={id}
            type="button"
            className={`m3-mobile-tool-card ${active ? 'active' : ''}`}
            onClick={() => {
              onSelectTool(id);
              onClose();
            }}
          >
            <GoogleIcon name={TOOL_ICON_MAP[id] || 'build'} size={22} filled={active} />
            <span className="m3-mobile-tool-name">{meta.name}</span>
          </button>
        );
      })}
    </div>
  );
};

export const MobileEffectsSheetContent: React.FC<{
  onOpenFilter: (id: FilterId) => void;
  onOpenCameraRaw: () => void;
  onOpenLiquify: () => void;
  onClose: () => void;
}> = ({ onOpenFilter, onOpenCameraRaw, onOpenLiquify, onClose }) => {
  const [group, setGroup] = useState<'pyrochild' | 'boltbait' | 'adjustments' | 'classic'>('pyrochild');
  const [search, setSearch] = useState('');

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const defs = Object.values(FILTER_DEFINITIONS);
    return defs.filter((d) => {
      if (q) return d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q);
      if (group === 'pyrochild') return d.pack === 'pyrochild';
      if (group === 'boltbait') return d.pack === 'boltbait';
      if (group === 'adjustments') return d.category === 'adjustments';
      return !d.pack && d.category !== 'adjustments';
    });
  }, [group, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          className="ps-btn tonal"
          style={{ flex: 1 }}
          onClick={() => { onOpenCameraRaw(); onClose(); }}
        >
          <GoogleIcon name="tune" size={17} /> Camera Raw
        </button>
        <button
          type="button"
          className="ps-btn tonal"
          style={{ flex: 1 }}
          onClick={() => { onOpenLiquify(); onClose(); }}
        >
          <GoogleIcon name="waves" size={17} /> Liquify
        </button>
      </div>

      <input
        type="text"
        className="ps-input"
        placeholder="Search effects, Pyrochild, BoltBait…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {!search.trim() && (
        <div className="m3-segmented" style={{ width: '100%' }}>
          {([
            ['pyrochild', 'Pyrochild'],
            ['boltbait', 'BoltBait'],
            ['adjustments', 'Adjust'],
            ['classic', 'Classic'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`m3-seg-btn ${group === id ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => setGroup(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.map((def) => (
          <button
            key={def.id}
            type="button"
            className="m3-sheet-list-item"
            onClick={() => {
              onOpenFilter(def.id);
              onClose();
            }}
          >
            <div style={{ minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>{def.name}</div>
              <div style={{ fontSize: 12, color: 'var(--ps-text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {def.description}
              </div>
            </div>
            <GoogleIcon name="chevron_right" size={18} color="var(--ps-text-dim)" />
          </button>
        ))}
      </div>
    </div>
  );
};
