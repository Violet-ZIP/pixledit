import React, { useEffect, useRef, useState } from 'react';
import {
  Bandage,
  Blend,
  Brush,
  Circle,
  Columns2,
  Crop,
  Droplet,
  Eraser,
  Eye,
  Hand,
  History,
  Lasso,
  Minus,
  MousePointer2,
  Move,
  PaintBucket,
  Pencil,
  PenTool,
  Pipette,
  Rows2,
  Scissors,
  Shapes,
  Sparkles,
  Spline,
  SquareDashed,
  Stamp,
  SunMedium,
  Type,
  Wand2,
  ZoomIn,
} from 'lucide-react';
import { TOOL_META, TOOL_SLOTS, ToolId, ToolMeta } from '../types/editor';

export function getToolIcon(id: ToolId, size = 15): React.ReactNode {
  switch (id) {
    case 'move': return <Move size={size} />;
    case 'rect-select': return <SquareDashed size={size} />;
    case 'ellipse-select': return <Circle size={size - 1} strokeDasharray="3 2" />;
    case 'row-select': return <Rows2 size={size} />;
    case 'col-select': return <Columns2 size={size} />;
    case 'lasso':
    case 'poly-lasso':
    case 'magnetic-lasso': return <Lasso size={size} />;
    case 'quick-select':
    case 'select-brush': return <Sparkles size={size} />;
    case 'magic-wand': return <Wand2 size={size} />;
    case 'crop': return <Crop size={size} />;
    case 'slice': return <Scissors size={size} />;
    case 'eyedropper': return <Pipette size={size} />;
    case 'spot-heal':
    case 'heal':
    case 'patch':
    case 'content-move': return <Bandage size={size} />;
    case 'red-eye': return <Eye size={size} />;
    case 'brush':
    case 'color-replace':
    case 'mixer-brush': return <Brush size={size} />;
    case 'pencil': return <Pencil size={size - 1} />;
    case 'clone': return <Stamp size={size - 1} />;
    case 'history-brush': return <History size={size} />;
    case 'eraser':
    case 'bg-eraser':
    case 'magic-eraser': return <Eraser size={size} />;
    case 'gradient': return <Blend size={size} />;
    case 'fill': return <PaintBucket size={size} />;
    case 'blur-brush':
    case 'sharpen-brush':
    case 'smudge': return <Droplet size={size - 1} />;
    case 'dodge':
    case 'burn':
    case 'sponge': return <SunMedium size={size} />;
    case 'pen':
    case 'freeform-pen': return <PenTool size={size} />;
    case 'curvature-pen': return <Spline size={size} />;
    case 'text':
    case 'vertical-text':
    case 'text-mask': return <Type size={size} />;
    case 'path-select': return <MousePointer2 size={size} />;
    case 'shape': return <Shapes size={size} />;
    case 'line': return <Minus size={size} style={{ transform: 'rotate(-45deg)' }} />;
    case 'hand': return <Hand size={size} />;
    case 'zoom': return <ZoomIn size={size} />;
  }
}

interface ToolboxProps {
  activeTool: ToolId;
  slotSelections: Record<string, ToolId>;
  onSelectTool: (tool: ToolId, slotId?: string) => void;
  onHoverTool: (meta: ToolMeta | null) => void;
  primaryColor: string;
  secondaryColor: string;
  onSwapColors: () => void;
  onResetColors: () => void;
  onClickSwatch: (slot: 'primary' | 'secondary') => void;
  quickMaskMode: boolean;
  onToggleQuickMask: () => void;
}

export const Toolbox: React.FC<ToolboxProps> = ({
  activeTool,
  slotSelections,
  onSelectTool,
  onHoverTool,
  primaryColor,
  secondaryColor,
  onSwapColors,
  onResetColors,
  onClickSwatch,
  quickMaskMode,
  onToggleQuickMask,
}) => {
  const [flyout, setFlyout] = useState<{ slotId: string; top: number; left: number } | null>(null);
  const holdTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const close = () => setFlyout(null);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const openFlyout = (slotId: string, rect: DOMRect) => {
    setFlyout({
      slotId,
      top: Math.min(window.innerHeight - 200, rect.top),
      left: rect.right + 2,
    });
  };

  return (
    <div className="ps-toolbox" data-tour="toolbox">
      <div className="ps-toolbox-top-grip" title="Tools (Right-click or hold any tool with a corner triangle for sub-tools)">
        »
      </div>

      <div className="ps-tools-list">
        {TOOL_SLOTS.map((slot) => {
          const shownTool = slotSelections[slot.slotId] || slot.tools[0];
          const isGroupActive = slot.tools.includes(activeTool);
          const displayTool = isGroupActive ? activeTool : shownTool;
          const meta = TOOL_META[displayTool];
          const hasSubTools = slot.tools.length > 1;

          return (
            <button
              key={slot.slotId}
              className={`ps-tool-btn ${isGroupActive ? 'active' : ''}`}
              onClick={() => onSelectTool(displayTool, slot.slotId)}
              onContextMenu={(e) => {
                if (!hasSubTools) return;
                e.preventDefault();
                openFlyout(slot.slotId, e.currentTarget.getBoundingClientRect());
              }}
              onMouseDown={(e) => {
                if (!hasSubTools || e.button !== 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                holdTimerRef.current = window.setTimeout(() => openFlyout(slot.slotId, rect), 320);
              }}
              onMouseUp={() => {
                if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
              }}
              onMouseLeave={() => {
                if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
                onHoverTool(null);
              }}
              onMouseEnter={() => onHoverTool(meta)}
              title={`${meta.name} (${meta.shortcut})${hasSubTools ? ' — Right-click or hold for more tools' : ''}`}
            >
              {getToolIcon(displayTool, 14)}
              {hasSubTools && <span className="ps-tool-triangle" />}
            </button>
          );
        })}
      </div>

      {/* Sub-tool Flyout Popover */}
      {flyout && (() => {
        const slot = TOOL_SLOTS.find((s) => s.slotId === flyout.slotId);
        if (!slot) return null;
        return (
          <div
            className="ps-tool-flyout"
            style={{ top: flyout.top, left: flyout.left }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {slot.tools.map((tid) => {
              const m = TOOL_META[tid];
              return (
                <button
                  key={tid}
                  className={`ps-tool-flyout-item ${activeTool === tid ? 'active' : ''}`}
                  onClick={() => {
                    onSelectTool(tid, slot.slotId);
                    setFlyout(null);
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {getToolIcon(tid, 13)}
                    <span>{m.name}</span>
                  </span>
                  <span className="ps-shortcut">{m.shortcut}</span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* Classic Photoshop FG/BG Swatches + Quick Mask Button */}
      <div className="ps-toolbox-bottom">
        <div className="ps-fgbg-box">
          <button
            className="ps-swap-mini"
            onClick={onSwapColors}
            title="Switch Foreground and Background Colors (X)"
          >
            ⇄
          </button>
          <button
            className="ps-swatch-sq bg"
            style={{ background: secondaryColor }}
            onClick={() => onClickSwatch('secondary')}
            title={`Set Background Color (${secondaryColor.toUpperCase()})`}
          />
          <button
            className="ps-swatch-sq fg"
            style={{ background: primaryColor }}
            onClick={() => onClickSwatch('primary')}
            title={`Set Foreground Color (${primaryColor.toUpperCase()})`}
          />
          <button
            className="ps-reset-mini"
            onClick={onResetColors}
            title="Default Foreground and Background Colors (D)"
          >
            <svg width="10" height="10" viewBox="0 0 10 10">
              <rect x="4" y="4" width="5" height="5" fill="#fff" stroke="#111" strokeWidth="1" />
              <rect x="1" y="1" width="5" height="5" fill="#000" stroke="#fff" strokeWidth="0.8" />
            </svg>
          </button>
        </div>

        {/* Quick Mask Mode Toggle (Q) */}
        <button
          className={`ps-tool-btn ${quickMaskMode ? 'active' : ''}`}
          style={{
            height: 22,
            borderColor: quickMaskMode ? '#ef4444' : undefined,
            color: quickMaskMode ? '#f87171' : undefined,
          }}
          onClick={onToggleQuickMask}
          title="Edit in Quick Mask Mode (Q) — Paint red overlay directly to refine selection"
        >
          <svg width="14" height="12" viewBox="0 0 14 12">
            <rect x="1" y="1" width="12" height="10" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="7" cy="6" r="3" fill={quickMaskMode ? '#ef4444' : 'none'} stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
    </div>
  );
};
