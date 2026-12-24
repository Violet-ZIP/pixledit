import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { GoogleIcon } from './GoogleIcon';

export type DockSide = 'left' | 'right' | 'bottom';

export interface DockHover {
  zone: DockSide;
  index: number;
  line: { left: number; top: number; width: number; height: number } | null;
}

export interface FloatingWinRect {
  floating: boolean;
  dockZone: DockSide;
  order: number;
  collapsed: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

export interface SnapRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DraggableWindowProps {
  id: string;
  title: string;
  icon?: React.ReactNode;
  headerTabs?: React.ReactNode;
  state: FloatingWinRect;
  snapTargets?: SnapRect[];
  onChangeState: (next: FloatingWinRect) => void;
  onDragHoverDock?: (hover: DockHover | null) => void;
  onDropDock?: (id: string, zone: DockSide, index: number) => void;
  onBringToFront: () => void;
  onClose?: () => void;
  dockedStyle?: React.CSSProperties;
  tourId?: string;
  minWidth?: number;
  minHeight?: number;
  children: React.ReactNode;
}

const EDGE_SNAP_DIST = 16;
const WIN_SNAP_DIST = 14;
const WIN_GAP = 6;

/**
 * Paint.NET-inspired Magnetic Draggable & Dockable Studio Module:
 * - Drag any docked module out to float freely anywhere on screen.
 * - Magnetically snaps to all 4 workspace edges AND to other floating modules (edge-to-edge + alignment!).
 * - Drag near the Left, Right, or Bottom edge of the workspace to highlight & dock into that side!
 * - Hold Alt while dragging to bypass magnetic snapping for pixel-free placement.
 */
export const DraggableWindow: React.FC<DraggableWindowProps> = ({
  id,
  title,
  icon,
  headerTabs,
  state,
  snapTargets = [],
  onChangeState,
  onDragHoverDock,
  onDropDock,
  onBringToFront,
  onClose,
  dockedStyle,
  tourId,
  minWidth = 220,
  minHeight = 140,
  children,
}) => {
  const winRef = useRef<HTMLDivElement | null>(null);
  const hoverDockRef = useRef<DockHover | null>(null);
  const dragOriginRef = useRef<{
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    initW: number;
    initH: number;
    wasFloating: boolean;
  } | null>(null);

  // Finds the dock under the pointer (anywhere inside it) and the exact slot between modules to insert at.
  const detectDockTarget = (cx: number, cy: number): DockHover | null => {
    const docks = Array.from(document.querySelectorAll<HTMLElement>('[data-dock-zone]'));
    for (const el of docks) {
      const r = el.getBoundingClientRect();
      if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) continue;
      const zone = el.dataset.dockZone as DockSide;
      const horizontal = zone === 'bottom';
      const mods = Array.from(el.children).filter((c) => c.classList.contains('win-module')) as HTMLElement[];
      let index = mods.length;
      for (let i = 0; i < mods.length; i++) {
        const mr = mods[i].getBoundingClientRect();
        const mid = horizontal ? mr.left + mr.width / 2 : mr.top + mr.height / 2;
        if ((horizontal ? cx : cy) < mid) { index = i; break; }
      }
      let pos: number;
      if (mods.length === 0) pos = horizontal ? r.left + 6 : r.top + 6;
      else if (index < mods.length) {
        const mr = mods[index].getBoundingClientRect();
        pos = horizontal ? mr.left : mr.top;
      } else {
        const mr = mods[mods.length - 1].getBoundingClientRect();
        pos = horizontal ? mr.right : mr.bottom;
      }
      const line = horizontal
        ? { left: pos - 2, top: r.top + 4, width: 4, height: r.height - 8 }
        : { left: r.left + 4, top: pos - 2, width: r.width - 8, height: 4 };
      return { zone, index, line };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (cx <= 86 && cy > 82 && cy < vh - 56) return { zone: 'left', index: 9999, line: null };
    if (cx >= vw - 76 && cy > 82 && cy < vh - 56) return { zone: 'right', index: 9999, line: null };
    if (cy >= vh - 68 && cx > 90 && cx < vw - 90) return { zone: 'bottom', index: 9999, line: null };
    return null;
  };

  const applyMagneticSnap = (rawX: number, rawY: number, w: number, h: number, skipSnap: boolean) => {
    const minLeft = 56;
    const minTop = 92;
    const maxLeft = Math.max(minLeft, window.innerWidth - w - 8);
    const maxTop = Math.max(minTop, window.innerHeight - h - 38);

    let x = Math.max(4, Math.min(window.innerWidth - 90, rawX));
    let y = Math.max(48, Math.min(window.innerHeight - 44, rawY));

    if (skipSnap) return { x: Math.round(x), y: Math.round(y) };

    // 1. Snap magnetically to workspace edges (Paint.NET corner/edge sticking!)
    if (Math.abs(x - minLeft) <= EDGE_SNAP_DIST) x = minLeft;
    else if (Math.abs(x - maxLeft) <= EDGE_SNAP_DIST) x = maxLeft;

    if (Math.abs(y - minTop) <= EDGE_SNAP_DIST) y = minTop;
    else if (Math.abs(y - maxTop) <= EDGE_SNAP_DIST) y = maxTop;

    // 2. Snap magnetically to other floating windows (edge-to-edge + top/left/bottom/right alignment!)
    for (const other of snapTargets) {
      if (other.id === id) continue;
      const oRight = other.x + other.w;
      const oBottom = other.y + other.h;
      const vertOverlap = y < oBottom + 24 && y + h > other.y - 24;
      const horizOverlap = x < oRight + 24 && x + w > other.x - 24;

      if (vertOverlap) {
        if (Math.abs(x - (oRight + WIN_GAP)) <= WIN_SNAP_DIST) x = oRight + WIN_GAP;
        else if (Math.abs(x + w - (other.x - WIN_GAP)) <= WIN_SNAP_DIST) x = other.x - WIN_GAP - w;
        else if (Math.abs(x - other.x) <= WIN_SNAP_DIST) x = other.x;
        else if (Math.abs(x + w - oRight) <= WIN_SNAP_DIST) x = oRight - w;
      }
      if (horizOverlap) {
        if (Math.abs(y - (oBottom + WIN_GAP)) <= WIN_SNAP_DIST) y = oBottom + WIN_GAP;
        else if (Math.abs(y + h - (other.y - WIN_GAP)) <= WIN_SNAP_DIST) y = other.y - WIN_GAP - h;
        else if (Math.abs(y - other.y) <= WIN_SNAP_DIST) y = other.y;
        else if (Math.abs(y + h - oBottom) <= WIN_SNAP_DIST) y = oBottom - h;
      }
    }

    return { x: Math.round(x), y: Math.round(y) };
  };

  const startTitleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('select')) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    onBringToFront();

    const rect = winRef.current?.getBoundingClientRect();
    const initX = state.floating ? state.x : rect ? rect.left : 200;
    const initY = state.floating ? state.y : rect ? rect.top : 100;
    const initW = state.floating ? state.w : rect ? Math.max(minWidth, Math.min(360, Math.round(rect.width))) : 284;
    const initH = state.floating ? state.h : rect ? Math.max(minHeight, Math.min(440, Math.round(rect.height))) : 280;

    dragOriginRef.current = {
      mode: 'move',
      startX: e.clientX,
      startY: e.clientY,
      initX,
      initY,
      initW,
      initH,
      wasFloating: state.floating,
    };
  };

  const startResizeDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onBringToFront();
    dragOriginRef.current = {
      mode: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      initX: state.x,
      initY: state.y,
      initW: state.w,
      initH: state.h,
      wasFloating: true,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragOriginRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;

    if (d.mode === 'move') {
      if (!d.wasFloating) {
        if (Math.hypot(dx, dy) < 8) return;
        d.wasFloating = true;
      }

      const curH = state.collapsed ? 42 : d.initH;
      const snapped = applyMagneticSnap(d.initX + dx, d.initY + dy, d.initW, curH, e.altKey);

      const dockCandidate = e.altKey ? null : detectDockTarget(e.clientX, e.clientY);
      const prevKey = hoverDockRef.current ? `${hoverDockRef.current.zone}:${hoverDockRef.current.index}` : '';
      const nextKey = dockCandidate ? `${dockCandidate.zone}:${dockCandidate.index}` : '';
      if (prevKey !== nextKey) {
        hoverDockRef.current = dockCandidate;
        onDragHoverDock?.(dockCandidate);
      }

      onChangeState({
        ...state,
        floating: true,
        x: snapped.x,
        y: snapped.y,
        w: d.initW,
        h: d.initH,
      });
    } else {
      const nw = Math.max(minWidth, Math.min(window.innerWidth - d.initX - 8, Math.round(d.initW + dx)));
      const nh = Math.max(minHeight, Math.min(window.innerHeight - d.initY - 8, Math.round(d.initH + dy)));
      onChangeState({ ...state, w: nw, h: nh });
    }
  };

  const onPointerUp = () => {
    const d = dragOriginRef.current;
    dragOriginRef.current = null;
    const dropDock = hoverDockRef.current;
    hoverDockRef.current = null;
    onDragHoverDock?.(null);

    if (d?.mode === 'move' && d.wasFloating && dropDock) {
      if (onDropDock) onDropDock(id, dropDock.zone, dropDock.index);
      else onChangeState({ ...state, floating: false, dockZone: dropDock.zone, collapsed: false });
    }
  };

  const toggleFloat = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onBringToFront();
    if (state.floating) {
      onChangeState({ ...state, floating: false, collapsed: false });
    } else {
      const rect = winRef.current?.getBoundingClientRect();
      const fw = rect ? Math.max(minWidth, Math.min(360, Math.round(rect.width))) : 292;
      const fh = rect ? Math.max(minHeight, Math.min(window.innerHeight - 130, Math.round(rect.height))) : 280;
      const fx = rect
        ? Math.max(64, Math.min(window.innerWidth - fw - 16, Math.round(rect.left + (state.dockZone === 'left' ? 48 : -48))))
        : Math.max(64, window.innerWidth - fw - 340);
      const fy = rect
        ? Math.max(96, Math.min(window.innerHeight - fh - 42, Math.round(rect.top)))
        : 100;
      onChangeState({
        ...state,
        floating: true,
        collapsed: false,
        x: fx,
        y: fy,
        w: fw,
        h: fh,
      });
    }
  };

  const style: React.CSSProperties = state.floating
    ? {
        position: 'fixed',
        left: state.x,
        top: state.y,
        width: state.w,
        height: state.collapsed ? 'auto' : state.h,
        zIndex: state.z,
      }
    : {
        ...dockedStyle,
        height: state.collapsed ? 'auto' : dockedStyle?.height,
        flex: state.collapsed ? '0 0 auto' : dockedStyle?.flex,
      };

  const windowEl = (
    <div
      ref={winRef}
      className={`win-module ${state.floating ? 'is-floating' : 'is-docked'}`}
      data-tour={tourId}
      style={style}
      onMouseDown={onBringToFront}
    >
      {/* Material 3 Title Bar */}
      <div
        className="win-titlebar"
        onPointerDown={startTitleDrag}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        title="Drag to stick to any edge, snap to other windows, or dock Left / Right / Bottom (hold Alt for free drag)"
      >
        <div className="win-titlebar-left">
          {headerTabs ? (
            headerTabs
          ) : (
            <span className="win-title-label">
              {icon}
              <span>{title}</span>
            </span>
          )}
        </div>

        {/* Material 3 Google Icons Caption Controls */}
        <div className="win-caption-btns">
          <button
            type="button"
            className="win-cap-btn"
            onClick={(e) => {
              e.stopPropagation();
              onChangeState({ ...state, collapsed: !state.collapsed });
            }}
            title={state.collapsed ? 'Restore window' : 'Collapse window'}
          >
            <GoogleIcon name={state.collapsed ? 'expand_more' : 'remove'} size={15} />
          </button>
          <button
            type="button"
            className="win-cap-btn"
            onClick={toggleFloat}
            title={state.floating ? `Snap back to ${state.dockZone} dock` : 'Pop out as floating window'}
          >
            <GoogleIcon name={state.floating ? 'dock_to_right' : 'open_in_new'} size={14} />
          </button>
          {onClose && (
            <button
              type="button"
              className="win-cap-btn close"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="Close"
            >
              <GoogleIcon name="close" size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Window Content */}
      {!state.collapsed && <div className="win-body">{children}</div>}

      {/* Bottom-Right Resize Grip for Floating Windows */}
      {state.floating && !state.collapsed && (
        <div
          className="win-resize-grip"
          onPointerDown={startResizeDrag}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          title="Drag to resize window"
        />
      )}
    </div>
  );

  return state.floating ? createPortal(windowEl, document.body) : windowEl;
};
