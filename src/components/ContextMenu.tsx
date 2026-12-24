import React, { useEffect, useRef } from 'react';

export interface ContextMenuItem {
  type?: 'item' | 'sep' | 'header';
  label?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  onClick?: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  customTop?: React.ReactNode;
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  items,
  customTop,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Clamp neatly inside viewport
  const clampedLeft = Math.min(x, Math.max(8, window.innerWidth - 236));
  const clampedTop = Math.min(y, Math.max(8, window.innerHeight - Math.min(420, items.length * 26 + (customTop ? 90 : 20))));

  return (
    <div
      ref={menuRef}
      className="ps-context-menu win-surface"
      style={{ left: clampedLeft, top: clampedTop }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {customTop && <div className="ps-ctx-custom">{customTop}</div>}
      {items.map((it, idx) => {
        if (it.type === 'sep') return <div key={idx} className="ps-dropdown-sep" />;
        if (it.type === 'header') {
          return (
            <div key={idx} className="ps-dropdown-section">
              {it.label}
            </div>
          );
        }
        return (
          <button
            key={idx}
            className="ps-dropdown-item"
            disabled={it.disabled}
            style={{ color: it.danger ? '#f87171' : undefined }}
            onClick={() => {
              it.onClick?.();
              onClose();
            }}
          >
            <span>
              {it.checked ? '✓ ' : ''}
              {it.label}
            </span>
            {it.shortcut && <span className="ps-shortcut">{it.shortcut}</span>}
          </button>
        );
      })}
    </div>
  );
};
