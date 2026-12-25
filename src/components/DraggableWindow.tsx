import React, { useEffect, useRef, useState } from 'react';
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

const EDGE_SNAP_DIST = 14;
const WIN_SNAP_DIST = 12;
const WIN_GAP = 6;
const DRAG_THRESHOLD_PX = 5;

/**
 * Smooth 60fps Material Design 3 Draggable, Reorderable & Dockable Studio Module:
 * - Zero React re-renders during drag/resize (direct GPU transform / DOM updates, single commit on drop).
 * - Uses window-level pointer listeners so capture NEVER drops across portal or dock transitions.
 * - Dragging a docked module keeps the dock stable while showing a smooth floating preview ghost:
 *   drop on any dock slot to reorder/move Left/Right/Bottom, or drop over the canvas to float!
 * - Hold Alt while dragging a floating window to bypass magnetic edge/window snapping.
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
  const [draggingDocked, setDraggingDocked] = useState(false);
  const [draggingFloating, setDraggingFloating] = useState(false);

  // Keep latest props in a ref so window-level drag listeners never read stale closures
  const propsRef = useRef({
    id,
    title,
    state,
    snapTargets,
    onChangeState,
    onDragHoverDock,
    onDropDock,
    minWidth,
    minHeight,
  });
  propsRef.current = {
    id,
    title,
    state,
    snapTargets,
    onChangeState,
    onDragHoverDock,
    onDropDock,
    minWidth,
    minHeight,
  };

  // Cleanup active window listeners if component unmounts mid-drag
  const cleanupDragRef = useRef<(() => void) | null>(null);
  useEffect(() => () => { cleanupDragRef.current?.(); }, []);

  // Detects dock target & exact insertion slot between OTHER modules (excluding this dragged id)
  const detectDockTarget = (cx: number, cy: number, selfId: string): DockHover | null => {
    const docks = Array.from(document.querySelectorAll<HTMLElement>('[data-dock-zone]'));
    for (const el of docks) {
      const r = el.getBoundingClientRect();
      // Slight generous horizontal/vertical tolerance around existing docks
      if (cx < r.left - 8 || cx > r.right + 8 || cy < r.top - 8 || cy > r.bottom + 8) continue;
      const zone = el.dataset.dockZone as DockSide;
      const horizontal = zone === 'bottom';
      const mods = Array.from(el.children).filter(
        (c) => c.classList.contains('win-module') && (c as HTMLElement).dataset.winId !== selfId
      ) as HTMLElement[];

      let index = mods.length;
      for (let i = 0; i < mods.length; i++) {
        const mr = mods[i].getBoundingClientRect();
        const mid = horizontal ? mr.left + mr.width / 2 : mr.top + mr.height / 2;
        if ((horizontal ? cx : cy) < mid) {
          index = i;
          break;
        }
      }

      let pos: number;
      if (mods.length === 0) {
        pos = horizontal ? r.left + 8 : r.top + 8;
      } else if (index < mods.length) {
        const mr = mods[index].getBoundingClientRect();
        pos = horizontal ? mr.left : mr.top;
      } else {
        const mr = mods[mods.length - 1].getBoundingClientRect();
        pos = horizontal ? mr.right : mr.bottom;
      }

      const line = horizontal
        ? { left: Math.round(pos - 2), top: Math.round(r.top + 6), width: 4, height: Math.max(16, Math.round(r.height - 12)) }
        : { left: Math.round(r.left + 6), top: Math.round(pos - 2), width: Math.max(16, Math.round(r.width - 12)), height: 4 };
      return { zone, index, line };
    }

    // Empty edge drop zones (create Left / Right / Bottom dock on demand)
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (cx <= 118 && cy > 84 && cy < vh - 56) return { zone: 'left', index: 9999, line: null };
    if (cx >= vw - 56 && cy > 84 && cy < vh - 56) return { zone: 'right', index: 9999, line: null };
    if (cy >= vh - 64 && cx > 100 && cx < vw - 100) return { zone: 'bottom', index: 9999, line: null };
    return null;
  };

  const applyMagneticSnap = (rawX: number, rawY: number, w: number, h: number, skipSnap: boolean) => {
    const { id: selfId, snapTargets: targets } = propsRef.current;
    const minLeft = 92;
    const minTop = 80;
    const maxLeft = Math.max(minLeft, window.innerWidth - w - 8);
    const maxTop = Math.max(minTop, window.innerHeight - h - 34);

    let x = Math.max(4, Math.min(window.innerWidth - 96, rawX));
    let y = Math.max(40, Math.min(window.innerHeight - 40, rawY));

    if (skipSnap) return { x: Math.round(x), y: Math.round(y) };

    if (Math.abs(x - minLeft) <= EDGE_SNAP_DIST) x = minLeft;
    else if (Math.abs(x - maxLeft) <= EDGE_SNAP_DIST) x = maxLeft;

    if (Math.abs(y - minTop) <= EDGE_SNAP_DIST) y = minTop;
    else if (Math.abs(y - maxTop) <= EDGE_SNAP_DIST) y = maxTop;

    for (const other of targets) {
      if (other.id === selfId) continue;
      const oRight = other.x + other.w;
      const oBottom = other.y + other.h;
      const vertOverlap = y < oBottom + 20 && y + h > other.y - 20;
      const horizOverlap = x < oRight + 20 && x + w > other.x - 20;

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

    e.preventDefault();
    onBringToFront();
    cleanupDragRef.current?.();

    const curState = propsRef.current.state;
    const rect = winRef.current?.getBoundingClientRect();
    const initX = curState.floating ? curState.x : rect ? rect.left : 200;
    const initY = curState.floating ? curState.y : rect ? rect.top : 100;
    const initW = curState.floating
      ? curState.w
      : rect
        ? Math.max(minWidth, Math.min(360, Math.round(rect.width)))
        : 282;
    const initH = curState.floating
      ? curState.h
      : rect
        ? Math.max(minHeight, Math.min(440, Math.round(rect.height)))
        : 280;

    const startX = e.clientX;
    const startY = e.clientY;
    const isFloatingStart = curState.floating;
    let activated = false;
    let lastX = initX;
    let lastY = initY;
    let lastHover: DockHover | null = null;
    let lastHoverKey = '';
    let ghostEl: HTMLDivElement | null = null;

    const createGhost = (x: number, y: number) => {
      const el = document.createElement('div');
      el.className = 'px-drag-ghost';
      el.style.width = `${initW}px`;
      el.style.height = `${Math.min(initH, 160)}px`;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const bar = document.createElement('div');
      bar.className = 'px-drag-ghost-bar';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = propsRef.current.title;
      const hintSpan = document.createElement('span');
      hintSpan.className = 'px-drag-ghost-hint';
      hintSpan.textContent = 'Drop to dock or float';
      bar.append(titleSpan, hintSpan);
      el.appendChild(bar);
      document.body.appendChild(el);
      return el;
    };

    const setHoverIfChanged = (next: DockHover | null) => {
      const key = next
        ? `${next.zone}:${next.index}:${next.line ? `${next.line.left},${next.line.top}` : 'zone'}`
        : '';
      if (key !== lastHoverKey) {
        lastHoverKey = key;
        lastHover = next;
        propsRef.current.onDragHoverDock?.(next);
      }
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (!activated) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        activated = true;
        document.body.classList.add('px-dragging-module');
        if (isFloatingStart) {
          setDraggingFloating(true);
        } else {
          setDraggingDocked(true);
          ghostEl = createGhost(initX + dx, initY + dy);
        }
      }

      const curH = propsRef.current.state.collapsed ? 36 : initH;
      const snapped = applyMagneticSnap(initX + dx, initY + dy, initW, curH, ev.altKey);
      lastX = snapped.x;
      lastY = snapped.y;

      if (isFloatingStart && winRef.current) {
        // Direct GPU-smooth DOM update — ZERO React re-renders while moving!
        winRef.current.style.transform = `translate3d(${lastX - initX}px, ${lastY - initY}px, 0)`;
      } else if (ghostEl) {
        ghostEl.style.transform = `translate3d(${lastX}px, ${lastY}px, 0)`;
      }

      const dockCandidate = ev.altKey ? null : detectDockTarget(ev.clientX, ev.clientY, propsRef.current.id);
      if (ghostEl) {
        const hint = ghostEl.querySelector('.px-drag-ghost-hint');
        if (hint) {
          hint.textContent = dockCandidate ? `Dock to ${dockCandidate.zone}` : 'Release to float';
        }
      }
      setHoverIfChanged(dockCandidate);
    };

    const finish = (commit: boolean) => {
      cleanup();
      if (!activated) return;

      if (isFloatingStart && winRef.current) {
        winRef.current.style.transform = '';
      }

      if (!commit) return;

      const { id: selfId, state: latestState, onDropDock: dropCb, onChangeState: changeCb } = propsRef.current;
      if (lastHover) {
        if (dropCb) dropCb(selfId, lastHover.zone, lastHover.index);
        else changeCb({ ...latestState, floating: false, dockZone: lastHover.zone, collapsed: false });
      } else {
        changeCb({
          ...latestState,
          floating: true,
          x: lastX,
          y: lastY,
          w: initW,
          h: initH,
        });
      }
    };

    const onUp = () => finish(true);
    const onCancel = () => finish(false);

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      document.body.classList.remove('px-dragging-module');
      if (ghostEl) {
        ghostEl.remove();
        ghostEl = null;
      }
      setDraggingDocked(false);
      setDraggingFloating(false);
      if (lastHoverKey !== '') {
        lastHoverKey = '';
        propsRef.current.onDragHoverDock?.(null);
      }
      cleanupDragRef.current = null;
    };

    cleanupDragRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
  };

  const startResizeDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    onBringToFront();
    cleanupDragRef.current?.();

    const cur = propsRef.current.state;
    const startX = e.clientX;
    const startY = e.clientY;
    const initW = cur.w;
    const initH = cur.h;
    const initX = cur.x;
    const initY = cur.y;
    let nextW = initW;
    let nextH = initH;

    document.body.classList.add('px-dragging-module');

    const onMove = (ev: PointerEvent) => {
      const { minWidth: mnW, minHeight: mnH } = propsRef.current;
      nextW = Math.max(mnW, Math.min(window.innerWidth - initX - 8, Math.round(initW + (ev.clientX - startX))));
      nextH = Math.max(mnH, Math.min(window.innerHeight - initY - 8, Math.round(initH + (ev.clientY - startY))));
      if (winRef.current) {
        winRef.current.style.width = `${nextW}px`;
        winRef.current.style.height = `${nextH}px`;
      }
    };

    const finish = (commit: boolean) => {
      cleanup();
      if (commit && (nextW !== initW || nextH !== initH)) {
        propsRef.current.onChangeState({ ...propsRef.current.state, w: nextW, h: nextH });
      }
    };

    const onUp = () => finish(true);
    const onCancel = () => finish(false);

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      document.body.classList.remove('px-dragging-module');
      cleanupDragRef.current = null;
    };

    cleanupDragRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
  };

  const toggleFloat = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onBringToFront();
    if (state.floating) {
      onChangeState({ ...state, floating: false, collapsed: false });
    } else {
      const rect = winRef.current?.getBoundingClientRect();
      const fw = rect ? Math.max(minWidth, Math.min(360, Math.round(rect.width))) : 286;
      const fh = rect ? Math.max(minHeight, Math.min(window.innerHeight - 130, Math.round(rect.height))) : 280;
      const fx = rect
        ? Math.max(92, Math.min(window.innerWidth - fw - 16, Math.round(rect.left + (state.dockZone === 'left' ? 48 : -48))))
        : Math.max(92, window.innerWidth - fw - 330);
      const fy = rect
        ? Math.max(84, Math.min(window.innerHeight - fh - 40, Math.round(rect.top)))
        : 92;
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
      data-win-id={id}
      className={`win-module ${state.floating ? 'is-floating' : 'is-docked'}${draggingDocked ? ' is-dragging-source' : ''}${draggingFloating ? ' is-dragging-live' : ''}`}
      data-tour={tourId}
      style={style}
      onMouseDown={onBringToFront}
    >
      {/* Material 3 Title Bar */}
      <div
        className="win-titlebar"
        onPointerDown={startTitleDrag}
        title="Drag to reorder in sidebar, move to Left/Right/Bottom dock, or pop out floating (hold Alt for free drag)"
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
          title="Drag to resize window"
        />
      )}
    </div>
  );

  return state.floating ? createPortal(windowEl, document.body) : windowEl;
};
