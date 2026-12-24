import React, { useEffect, useState } from 'react';
import { Copy, Film, Pause, Play, Plus, Sparkles, Trash2, Video, X } from 'lucide-react';
import { DocumentState } from '../types/editor';

interface TimelinePanelProps {
  doc: DocumentState;
  onSelectFrame: (index: number) => void;
  onAddFrame: () => void;
  onDuplicateFrame: () => void;
  onTweenFrames: () => void;
  onDeleteFrame: (index: number) => void;
  onChangeDelay: (index: number, ms: number) => void;
  onExportGif: () => void;
  onExportWebm: () => void;
  onClose: () => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  doc,
  onSelectFrame,
  onAddFrame,
  onDuplicateFrame,
  onTweenFrames,
  onDeleteFrame,
  onChangeDelay,
  onExportGif,
  onExportWebm,
  onClose,
}) => {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || doc.timelineFrames.length <= 1) return;
    const current = doc.timelineFrames[doc.activeFrameIndex] || doc.timelineFrames[0];
    const timer = window.setTimeout(() => {
      onSelectFrame((doc.activeFrameIndex + 1) % doc.timelineFrames.length);
    }, Math.max(40, current.delayMs));
    return () => clearTimeout(timer);
  }, [playing, doc.activeFrameIndex, doc.timelineFrames, onSelectFrame]);

  return (
    <div className="ps-timeline-dock">
      <div className="ps-panel-tabs" style={{ paddingRight: 6 }}>
        <div className="ps-panel-tab active" style={{ gap: 5 }}>
          <Film size={12} />
          Timeline (Frame Animation)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            className={`ps-btn ${playing ? 'primary' : ''}`}
            style={{ height: 20, padding: '0 8px', fontSize: 10.5 }}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={11} /> : <Play size={11} />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button className="ps-btn" style={{ height: 20, padding: '0 7px', fontSize: 10.5 }} onClick={onAddFrame} title="Capture current layer visibility as a new frame">
            <Plus size={11} /> Frame
          </button>
          <button className="ps-btn" style={{ height: 20, padding: '0 7px', fontSize: 10.5 }} onClick={onDuplicateFrame} title="Duplicate active frame">
            <Copy size={11} /> Dup
          </button>
          <button className="ps-btn" style={{ height: 20, padding: '0 7px', fontSize: 10.5 }} onClick={onTweenFrames} disabled={doc.timelineFrames.length < 2} title="Generate smooth transition frames between previous & current frame">
            <Sparkles size={11} /> Tween
          </button>
          <div className="ps-opt-sep" style={{ height: 14 }} />
          <button className="ps-btn primary" style={{ height: 20, padding: '0 8px', fontSize: 10.5 }} onClick={onExportGif}>
            Export Animated GIF
          </button>
          <button className="ps-btn" style={{ height: 20, padding: '0 8px', fontSize: 10.5 }} onClick={onExportWebm}>
            <Video size={11} /> Export WebM
          </button>
          <button className="ps-icon-btn" onClick={onClose} title="Hide Timeline">
            <X size={12} />
          </button>
        </div>
      </div>

      {/* Frames Filmstrip */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 12px',
          overflowX: 'auto',
          background: 'var(--m3-surface-low)',
        }}
      >
        {doc.timelineFrames.map((frame, idx) => {
          const active = idx === doc.activeFrameIndex;
          const visibleCount = Object.values(frame.layerVisibility).filter(Boolean).length;
          return (
            <div
              key={frame.id}
              onClick={() => onSelectFrame(idx)}
              style={{
                width: 96,
                flexShrink: 0,
                background: active ? 'var(--m3-primary-container)' : 'var(--m3-surface-container)',
                border: active ? '2px solid var(--m3-primary)' : '1px solid var(--m3-outline-variant)',
                borderRadius: 12,
                padding: 6,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                <strong>#{idx + 1}</strong>
                {doc.timelineFrames.length > 1 && (
                  <button
                    className="ps-icon-btn"
                    style={{ width: 18, height: 18 }}
                    onClick={(e) => { e.stopPropagation(); onDeleteFrame(idx); }}
                    title="Delete Frame"
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
              <div
                style={{
                  height: 30,
                  background: 'var(--m3-surface)',
                  borderRadius: 7,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 10.5,
                  color: 'var(--ps-text-dim)',
                }}
              >
                {visibleCount} layers
              </div>
              <select
                className="ps-select"
                style={{ height: 22, fontSize: 10.5, padding: '0 6px' }}
                value={frame.delayMs}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onChangeDelay(idx, Number(e.target.value))}
              >
                <option value={80}>0.08s</option>
                <option value={150}>0.15s</option>
                <option value={250}>0.25s</option>
                <option value={500}>0.50s</option>
                <option value={1000}>1.00s</option>
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
};
