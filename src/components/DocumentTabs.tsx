import React, { useEffect, useRef } from 'react';
import { DocumentState } from '../types/editor';
import { GoogleIcon } from './GoogleIcon';

interface DocumentTabsProps {
  documents: DocumentState[];
  activeDocId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
}

const DocThumb: React.FC<{ doc: DocumentState }> = ({ doc }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const scale = Math.min(c.width / Math.max(1, doc.width), c.height / Math.max(1, doc.height));
    const dw = Math.max(1, doc.width * scale);
    const dh = Math.max(1, doc.height * scale);
    const dx = (c.width - dw) / 2;
    const dy = (c.height - dh) / 2;
    for (const l of doc.layers) {
      if (!l.visible || l.type === 'group' || l.type === 'adjustment') continue;
      ctx.save();
      ctx.globalAlpha = l.opacity / 100;
      ctx.drawImage(l.canvas, dx, dy, dw, dh);
      ctx.restore();
    }
  }, [doc, doc.revision, doc.width, doc.height]);

  return <canvas ref={ref} width={56} height={44} className="ps-doc-thumb-canvas" />;
};

export const DocumentTabs: React.FC<DocumentTabsProps> = ({
  documents,
  activeDocId,
  onSelect,
  onClose,
  onNew,
}) => {
  return (
    <div className="ps-doc-tabs">
      {documents.map((d) => {
        const active = d.id === activeDocId;
        const pct = Math.round(d.zoom * 100);
        return (
          <div
            key={d.id}
            className={`ps-doc-tab ${active ? 'active' : ''}`}
            onClick={() => onSelect(d.id)}
            title={`${d.name} — ${d.width} × ${d.height} px (${d.colorMode.toUpperCase()} ${d.bitDepth}-bit)`}
          >
            <DocThumb doc={d} />
            <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {d.dirty ? '*' : ''}
              {d.name}
            </span>
            <span style={{ fontSize: 11, opacity: 0.72 }}>{pct}%</span>
            <button
              className="ps-doc-tab-close"
              onClick={(e) => {
                e.stopPropagation();
                onClose(d.id);
              }}
              title="Close Document"
            >
              <GoogleIcon name="close" size={14} />
            </button>
          </div>
        );
      })}
      <button
        className="ps-icon-btn"
        style={{ height: 30, width: 30, marginLeft: 2 }}
        onClick={onNew}
        title="New Document (Ctrl+N)"
      >
        <GoogleIcon name="add" size={18} />
      </button>
    </div>
  );
};
