import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns2,
  Download,
  Eye,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { clamp } from '../engine/color';
import { cloneCanvas, flattenDocumentToCanvas } from '../engine/compositor';
import { applyWebQuantizeDither, loadImageFileToCanvas, triggerDownload } from '../engine/fileIO';
import {
  CameraRawParams,
  DEFAULT_CAMERA_RAW,
  FILTER_DEFINITIONS,
  FilterId,
  computeRGBHistogram,
  renderCameraRaw,
  renderFilterPreview,
} from '../engine/filters';
import { createColorRangeSelection, refineSelectionMask } from '../engine/selection';
import {
  DocumentState,
  EditorAction,
  LayerStyles,
  PatternKind,
  SelectionMask,
  TOOL_META,
  ToolId,
} from '../types/editor';

/* ============================================================================
   1. INTERACTIVE STEP-BY-STEP TUTORIAL HUB + FLOATING LIVE COACH
   ============================================================================ */
import { TUTORIAL_LESSONS, TutorialLesson } from './TutorialData';
import { GoogleIcon } from './GoogleIcon';
import { Skeleton } from './Skeleton';

interface TutorialModalProps {
  onStartLesson: (lesson: TutorialLesson) => void;
  onClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ onStartLesson, onClose }) => {
  const [selectedId, setSelectedId] = useState(TUTORIAL_LESSONS[0].id);
  const active = TUTORIAL_LESSONS.find((l) => l.id === selectedId) || TUTORIAL_LESSONS[0];

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 780, maxHeight: '88vh' }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <GoogleIcon name="school" size={18} filled color="var(--m3-primary)" />
            PixlEdit Interactive Tutorial &amp; Complete Guide
          </span>
          <button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button>
        </div>

        <div
          style={{
            padding: '10px 16px',
            background: 'var(--m3-surface-low)',
            borderBottom: '1px solid var(--m3-outline-variant)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12.5,
            color: 'var(--ps-text)',
          }}
        >
          <GoogleIcon name="info" size={18} filled color="var(--m3-primary)" style={{ flexShrink: 0 }} />
          <span>
            PixlEdit is a 100% free, local browser image editor with zero accounts, zero ads, and zero AI editing bloat.
          </span>
        </div>

        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {/* Left Lesson List */}
          <div style={{ width: 255, background: 'var(--m3-surface-low)', borderRight: '1px solid var(--m3-outline-variant)', overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {TUTORIAL_LESSONS.map((lesson) => (
              <button
                key={lesson.id}
                onClick={() => setSelectedId(lesson.id)}
                style={{
                  textAlign: 'left',
                  padding: '9px 11px',
                  border: '1px solid',
                  borderColor: lesson.id === active.id ? 'var(--m3-primary)' : 'transparent',
                  background: lesson.id === active.id ? 'var(--m3-primary-container)' : 'transparent',
                  color: lesson.id === active.id ? 'var(--m3-on-primary-container)' : 'var(--ps-text)',
                  borderRadius: 12,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--m3-primary)', fontWeight: 600 }}>
                  Lesson {lesson.number} ({lesson.badge})
                </div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{lesson.title}</div>
              </button>
            ))}
          </div>

          {/* Right Lesson Content */}
          <div style={{ flex: 1, padding: 18, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--m3-primary)' }}>
                Lesson {active.number} of {TUTORIAL_LESSONS.length}
              </span>
              <h3 style={{ margin: '4px 0 6px', fontSize: 18, color: 'var(--ps-text)' }}>{active.title}</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ps-text-dim)', lineHeight: 1.5 }}>{active.summary}</p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {active.steps.map((st, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    gap: 10,
                    padding: '10px 12px',
                    background: 'var(--m3-surface-high)',
                    border: '1px solid var(--m3-outline-variant)',
                    borderRadius: 14,
                    lineHeight: 1.45,
                    fontSize: 12.5,
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: 'var(--m3-primary)',
                      color: 'var(--m3-on-primary)',
                      fontWeight: 700,
                      fontSize: 11.5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span>{st.text}</span>
                </div>
              ))}
            </div>

            <div
              style={{
                padding: '10px 14px',
                background: 'var(--m3-primary-container)',
                border: '1px solid var(--m3-primary-border)',
                color: 'var(--m3-on-primary-container)',
                borderRadius: 14,
                fontSize: 12.5,
                lineHeight: 1.45,
              }}
            >
              <strong>Pro Tip:</strong> {active.proTip}
            </div>
          </div>
        </div>

        <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="ps-btn"
              disabled={active.number <= 1}
              onClick={() => setSelectedId(TUTORIAL_LESSONS[active.number - 2].id)}
            >
              <ChevronLeft size={13} /> Previous
            </button>
            <button
              className="ps-btn"
              disabled={active.number >= TUTORIAL_LESSONS.length}
              onClick={() => setSelectedId(TUTORIAL_LESSONS[active.number].id)}
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="ps-btn" onClick={onClose}>Close</button>
            <button
              className="ps-btn primary"
              onClick={() => {
                onStartLesson(active);
                onClose();
              }}
            >
              <Sparkles size={13} />
              {active.actionLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* Floating Non-Blocking Interactive Walkthrough Coach Card */
export const TutorialCoachCard: React.FC<{
  lesson: TutorialLesson;
  stepIdx: number;
  onNextStep: () => void;
  onPrevStep: () => void;
  onNextLesson: () => void;
  onClose: () => void;
}> = ({ lesson, stepIdx, onNextStep, onPrevStep, onNextLesson, onClose }) => (
  <div className="ps-coach-card">
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#2680eb', color: '#fff', fontSize: 11, fontWeight: 600 }}>
      <span>Guided Walkthrough · Lesson {lesson.number}: {lesson.title}</span>
      <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 0 }}>
        <X size={13} />
      </button>
    </div>
    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 10.5, color: '#93c5fd', fontWeight: 600 }}>
        STEP {stepIdx + 1} OF {lesson.steps.length}
      </div>
      <div style={{ fontSize: 12, color: '#f0f0f0', lineHeight: 1.5 }}>{lesson.steps[stepIdx]?.text}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
        <button className="ps-btn" disabled={stepIdx === 0} onClick={onPrevStep} style={{ padding: '3px 8px' }}>
          <ChevronLeft size={12} /> Back
        </button>
        {stepIdx < lesson.steps.length - 1 ? (
          <button className="ps-btn primary" onClick={onNextStep} style={{ padding: '3px 10px' }}>
            Next Step <ChevronRight size={12} />
          </button>
        ) : (
          <button className="ps-btn primary" onClick={onNextLesson} style={{ padding: '3px 10px' }}>
            {lesson.number < TUTORIAL_LESSONS.length ? 'Next Lesson →' : 'Finish Tutorial ✓'}
          </button>
        )}
      </div>
    </div>
  </div>
);

/* ============================================================================
   2. FULL LAYER STYLES (fx) & BLEND IF MODAL (Live Interactive!)
   ============================================================================ */
interface LayerStylesModalProps {
  styles: LayerStyles;
  onChange: (next: LayerStyles) => void;
  onCommit: () => void;
  onCancel: () => void;
}

type StyleTab =
  | 'blendIf'
  | 'bevelEmboss'
  | 'stroke'
  | 'innerShadow'
  | 'innerGlow'
  | 'satin'
  | 'colorOverlay'
  | 'gradientOverlay'
  | 'patternOverlay'
  | 'outerGlow'
  | 'dropShadow';

export const LayerStylesModal: React.FC<LayerStylesModalProps> = ({
  styles,
  onChange,
  onCommit,
  onCancel,
}) => {
  const [tab, setTab] = useState<StyleTab>('dropShadow');

  const tabs: { id: StyleTab; label: string; toggleKey?: keyof LayerStyles }[] = [
    { id: 'blendIf', label: 'Blending Options (Blend If)' },
    { id: 'bevelEmboss', label: 'Bevel & Emboss', toggleKey: 'bevelEmboss' },
    { id: 'stroke', label: 'Stroke', toggleKey: 'stroke' },
    { id: 'innerShadow', label: 'Inner Shadow', toggleKey: 'innerShadow' },
    { id: 'innerGlow', label: 'Inner Glow', toggleKey: 'innerGlow' },
    { id: 'satin', label: 'Satin', toggleKey: 'satin' },
    { id: 'colorOverlay', label: 'Color Overlay', toggleKey: 'colorOverlay' },
    { id: 'gradientOverlay', label: 'Gradient Overlay', toggleKey: 'gradientOverlay' },
    { id: 'patternOverlay', label: 'Pattern Overlay', toggleKey: 'patternOverlay' },
    { id: 'outerGlow', label: 'Outer Glow', toggleKey: 'outerGlow' },
    { id: 'dropShadow', label: 'Drop Shadow', toggleKey: 'dropShadow' },
  ];

  const slider = (label: string, val: number, min: number, max: number, onSet: (v: number) => void, unit = '') => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
        <span>{label}</span>
        <span>{val}{unit}</span>
      </div>
      <input type="range" min={min} max={max} value={val} onChange={(e) => onSet(Number(e.target.value))} />
    </div>
  );

  return (
    <div className="ps-floating-dialog" style={{ width: 510, right: 295, top: 68 }}>
      <div className="ps-modal-header">
        <span>Layer styles and Blend If</span>
        <button className="ps-icon-btn" onClick={onCancel}><X size={13} /></button>
      </div>

      <div style={{ display: 'flex', height: 340 }}>
        {/* Left FX Checklist (Exact Photoshop Layer Style sidebar!) */}
        <div style={{ width: 185, background: 'var(--m3-surface-low)', borderRight: '1px solid var(--m3-outline-variant)', overflowY: 'auto', padding: 6 }}>
          {tabs.map((t) => {
            const sub = t.toggleKey ? (styles[t.toggleKey] as { enabled: boolean }) : null;
            return (
              <div
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 8px',
                  background: tab === t.id ? 'var(--m3-primary-container)' : 'transparent',
                  color: tab === t.id ? 'var(--m3-on-primary-container)' : 'var(--ps-text)',
                  borderRadius: 10,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                {sub ? (
                  <input
                    type="checkbox"
                    checked={sub.enabled}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onChange({
                        ...styles,
                        [t.toggleKey!]: { ...sub, enabled: e.target.checked },
                      })
                    }
                  />
                ) : (
                  <span style={{ width: 13 }} />
                )}
                <span>{t.label}</span>
              </div>
            );
          })}
        </div>

        {/* Right Controls */}
        <div style={{ flex: 1, padding: 12, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9 }}>
          {tab === 'blendIf' && (
            <>
              <div style={{ fontSize: 11, color: '#bbb' }}>
                Blend layers seamlessly by luminosity range (split feather softens transitions):
              </div>
              <strong>This Layer</strong>
              {slider('Hide Shadows Below', styles.blendIf.thisMin, 0, 254, (v) => onChange({ ...styles, blendIf: { ...styles.blendIf, thisMin: v } }))}
              {slider('Hide Highlights Above', styles.blendIf.thisMax, 1, 255, (v) => onChange({ ...styles, blendIf: { ...styles.blendIf, thisMax: v } }))}
              {slider('Soft Split Feather', styles.blendIf.thisFeather, 0, 80, (v) => onChange({ ...styles, blendIf: { ...styles.blendIf, thisFeather: v } }))}
              <strong>Underlying Layer</strong>
              {slider('Reveal Under Shadows Below', styles.blendIf.underMin, 0, 254, (v) => onChange({ ...styles, blendIf: { ...styles.blendIf, underMin: v } }))}
              {slider('Reveal Under Highlights Above', styles.blendIf.underMax, 1, 255, (v) => onChange({ ...styles, blendIf: { ...styles.blendIf, underMax: v } }))}
              {slider('Soft Split Feather', styles.blendIf.underFeather, 0, 80, (v) => onChange({ ...styles, blendIf: { ...styles.blendIf, underFeather: v } }))}
            </>
          )}

          {tab === 'dropShadow' && (
            <>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={styles.dropShadow.enabled} onChange={(e) => onChange({ ...styles, dropShadow: { ...styles.dropShadow, enabled: e.target.checked } })} />
                Enable Drop Shadow
              </label>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Shadow Color</span>
                <input type="color" value={styles.dropShadow.color} onChange={(e) => onChange({ ...styles, dropShadow: { ...styles.dropShadow, color: e.target.value, enabled: true } })} />
              </div>
              {slider('Opacity', styles.dropShadow.opacity, 0, 100, (v) => onChange({ ...styles, dropShadow: { ...styles.dropShadow, opacity: v, enabled: true } }), '%')}
              {slider('Global Light Angle', styles.globalLightAngle, 0, 360, (v) => onChange({ ...styles, globalLightAngle: v, dropShadow: { ...styles.dropShadow, angle: v, enabled: true } }), '°')}
              {slider('Distance', styles.dropShadow.distance, 0, 80, (v) => onChange({ ...styles, dropShadow: { ...styles.dropShadow, distance: v, enabled: true } }), 'px')}
              {slider('Blur Size', styles.dropShadow.blur, 0, 60, (v) => onChange({ ...styles, dropShadow: { ...styles.dropShadow, blur: v, enabled: true } }), 'px')}
            </>
          )}

          {tab === 'outerGlow' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Glow Color</span>
                <input type="color" value={styles.outerGlow.color} onChange={(e) => onChange({ ...styles, outerGlow: { ...styles.outerGlow, color: e.target.value, enabled: true } })} />
              </div>
              {slider('Opacity', styles.outerGlow.opacity, 0, 100, (v) => onChange({ ...styles, outerGlow: { ...styles.outerGlow, opacity: v, enabled: true } }), '%')}
              {slider('Size', styles.outerGlow.size, 1, 60, (v) => onChange({ ...styles, outerGlow: { ...styles.outerGlow, size: v, enabled: true } }), 'px')}
            </>
          )}

          {tab === 'stroke' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Stroke Color</span>
                <input type="color" value={styles.stroke.color} onChange={(e) => onChange({ ...styles, stroke: { ...styles.stroke, color: e.target.value, enabled: true } })} />
              </div>
              <select className="ps-select" value={styles.stroke.position} onChange={(e) => onChange({ ...styles, stroke: { ...styles.stroke, position: e.target.value as LayerStyles['stroke']['position'], enabled: true } })}>
                <option value="outside">Position: Outside</option>
                <option value="inside">Position: Inside</option>
                <option value="center">Position: Center</option>
              </select>
              {slider('Size', styles.stroke.size, 1, 32, (v) => onChange({ ...styles, stroke: { ...styles.stroke, size: v, enabled: true } }), 'px')}
              {slider('Opacity', styles.stroke.opacity, 0, 100, (v) => onChange({ ...styles, stroke: { ...styles.stroke, opacity: v, enabled: true } }), '%')}
            </>
          )}

          {tab === 'innerShadow' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Color</span>
                <input type="color" value={styles.innerShadow.color} onChange={(e) => onChange({ ...styles, innerShadow: { ...styles.innerShadow, color: e.target.value, enabled: true } })} />
              </div>
              {slider('Opacity', styles.innerShadow.opacity, 0, 100, (v) => onChange({ ...styles, innerShadow: { ...styles.innerShadow, opacity: v, enabled: true } }), '%')}
              {slider('Angle', styles.innerShadow.angle, 0, 360, (v) => onChange({ ...styles, innerShadow: { ...styles.innerShadow, angle: v, enabled: true } }), '°')}
              {slider('Distance', styles.innerShadow.distance, 0, 50, (v) => onChange({ ...styles, innerShadow: { ...styles.innerShadow, distance: v, enabled: true } }), 'px')}
              {slider('Blur', styles.innerShadow.blur, 0, 40, (v) => onChange({ ...styles, innerShadow: { ...styles.innerShadow, blur: v, enabled: true } }), 'px')}
            </>
          )}

          {tab === 'innerGlow' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Color</span>
                <input type="color" value={styles.innerGlow.color} onChange={(e) => onChange({ ...styles, innerGlow: { ...styles.innerGlow, color: e.target.value, enabled: true } })} />
              </div>
              {slider('Opacity', styles.innerGlow.opacity, 0, 100, (v) => onChange({ ...styles, innerGlow: { ...styles.innerGlow, opacity: v, enabled: true } }), '%')}
              {slider('Size', styles.innerGlow.size, 1, 45, (v) => onChange({ ...styles, innerGlow: { ...styles.innerGlow, size: v, enabled: true } }), 'px')}
            </>
          )}

          {tab === 'bevelEmboss' && (
            <>
              {slider('Depth', styles.bevelEmboss.depth, 1, 100, (v) => onChange({ ...styles, bevelEmboss: { ...styles.bevelEmboss, depth: v, enabled: true } }), '%')}
              {slider('Size', styles.bevelEmboss.size, 1, 30, (v) => onChange({ ...styles, bevelEmboss: { ...styles.bevelEmboss, size: v, enabled: true } }), 'px')}
              {slider('Angle', styles.bevelEmboss.angle, 0, 360, (v) => onChange({ ...styles, bevelEmboss: { ...styles.bevelEmboss, angle: v, enabled: true } }), '°')}
              {slider('Highlight Opacity', styles.bevelEmboss.highlightOpacity, 0, 100, (v) => onChange({ ...styles, bevelEmboss: { ...styles.bevelEmboss, highlightOpacity: v, enabled: true } }), '%')}
              {slider('Shadow Opacity', styles.bevelEmboss.shadowOpacity, 0, 100, (v) => onChange({ ...styles, bevelEmboss: { ...styles.bevelEmboss, shadowOpacity: v, enabled: true } }), '%')}
            </>
          )}

          {tab === 'satin' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Color</span>
                <input type="color" value={styles.satin.color} onChange={(e) => onChange({ ...styles, satin: { ...styles.satin, color: e.target.value, enabled: true } })} />
              </div>
              {slider('Opacity', styles.satin.opacity, 0, 100, (v) => onChange({ ...styles, satin: { ...styles.satin, opacity: v, enabled: true } }), '%')}
              {slider('Distance', styles.satin.distance, 1, 40, (v) => onChange({ ...styles, satin: { ...styles.satin, distance: v, enabled: true } }), 'px')}
              {slider('Size', styles.satin.size, 1, 40, (v) => onChange({ ...styles, satin: { ...styles.satin, size: v, enabled: true } }), 'px')}
            </>
          )}

          {tab === 'colorOverlay' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Overlay Color</span>
                <input type="color" value={styles.colorOverlay.color} onChange={(e) => onChange({ ...styles, colorOverlay: { ...styles.colorOverlay, color: e.target.value, enabled: true } })} />
              </div>
              {slider('Opacity', styles.colorOverlay.opacity, 0, 100, (v) => onChange({ ...styles, colorOverlay: { ...styles.colorOverlay, opacity: v, enabled: true } }), '%')}
            </>
          )}

          {tab === 'gradientOverlay' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Start / End Colors</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="color" value={styles.gradientOverlay.color1} onChange={(e) => onChange({ ...styles, gradientOverlay: { ...styles.gradientOverlay, color1: e.target.value, enabled: true } })} />
                  <input type="color" value={styles.gradientOverlay.color2} onChange={(e) => onChange({ ...styles, gradientOverlay: { ...styles.gradientOverlay, color2: e.target.value, enabled: true } })} />
                </div>
              </div>
              {slider('Angle', styles.gradientOverlay.angle, 0, 360, (v) => onChange({ ...styles, gradientOverlay: { ...styles.gradientOverlay, angle: v, enabled: true } }), '°')}
              {slider('Opacity', styles.gradientOverlay.opacity, 0, 100, (v) => onChange({ ...styles, gradientOverlay: { ...styles.gradientOverlay, opacity: v, enabled: true } }), '%')}
            </>
          )}

          {tab === 'patternOverlay' && (
            <>
              <select className="ps-select" value={styles.patternOverlay.pattern} onChange={(e) => onChange({ ...styles, patternOverlay: { ...styles.patternOverlay, pattern: e.target.value as PatternKind, enabled: true } })}>
                <option value="stripes">Diagonal Stripes</option>
                <option value="checker">Checkerboard</option>
                <option value="dots">Dots</option>
                <option value="grid">Grid</option>
                <option value="crosshatch">Crosshatch</option>
                <option value="brick">Brick</option>
              </select>
              {slider('Scale', styles.patternOverlay.scale, 40, 240, (v) => onChange({ ...styles, patternOverlay: { ...styles.patternOverlay, scale: v, enabled: true } }), '%')}
              {slider('Opacity', styles.patternOverlay.opacity, 0, 100, (v) => onChange({ ...styles, patternOverlay: { ...styles.patternOverlay, opacity: v, enabled: true } }), '%')}
            </>
          )}
        </div>
      </div>

      <div className="ps-modal-footer">
        <button className="ps-btn" onClick={onCancel}>Cancel</button>
        <button className="ps-btn primary" onClick={onCommit}><Check size={13} /> OK</button>
      </div>
    </div>
  );
};

/* ============================================================================
   3. CAMERA RAW FILTER STUDIO (Full RGB Histogram + Grading + Split Compare!)
   ============================================================================ */
interface CameraRawModalProps {
  sourceCanvas: HTMLCanvasElement;
  onApply: (result: HTMLCanvasElement) => void;
  onClose: () => void;
}

export const CameraRawModal: React.FC<CameraRawModalProps> = ({ sourceCanvas, onApply, onClose }) => {
  const [params, setParams] = useState<CameraRawParams>(DEFAULT_CAMERA_RAW);
  const [showBefore, setShowBefore] = useState(false);
  const [splitMode, setSplitMode] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  // Downscaled preview source for silky-smooth real-time grading
  const previewSource = useMemo(() => {
    const scale = Math.min(1, 720 / Math.max(sourceCanvas.width, sourceCanvas.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sourceCanvas.width * scale));
    c.height = Math.max(1, Math.round(sourceCanvas.height * scale));
    c.getContext('2d')!.drawImage(sourceCanvas, 0, 0, c.width, c.height);
    return c;
  }, [sourceCanvas]);

  const gradedPreview = useMemo(() => renderCameraRaw(previewSource, params), [previewSource, params]);
  const hist = useMemo(() => computeRGBHistogram(gradedPreview), [gradedPreview]);
  const maxHist = useMemo(() => Math.max(1, ...hist.r, ...hist.g, ...hist.b), [hist]);

  useEffect(() => {
    const c = previewRef.current;
    if (!c) return;
    c.width = previewSource.width;
    c.height = previewSource.height;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (showBefore) {
      ctx.drawImage(previewSource, 0, 0);
    } else if (splitMode) {
      const half = Math.round(c.width / 2);
      ctx.drawImage(previewSource, 0, 0, half, c.height, 0, 0, half, c.height);
      ctx.drawImage(gradedPreview, half, 0, c.width - half, c.height, half, 0, c.width - half, c.height);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(half, 0); ctx.lineTo(half, c.height); ctx.stroke();
    } else {
      ctx.drawImage(gradedPreview, 0, 0);
    }
  }, [previewSource, gradedPreview, showBefore, splitMode]);

  const sl = (label: string, key: keyof CameraRawParams, min: number, max: number, step = 1) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5 }}>
        <span>{label}</span>
        <span>{params[key]}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={params[key]}
        onChange={(e) => setParams((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
      />
    </div>
  );

  return (
    <div className="ps-modal-backdrop">
      <div className="ps-modal" style={{ width: 960, height: '86vh' }}>
        <div className="ps-modal-header">
          <span>Camera Raw Filter Studio</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className={`ps-btn ${splitMode ? 'primary' : ''}`} onClick={() => setSplitMode((v) => !v)}>
              <Columns2 size={12} /> Before/After Split
            </button>
            <button
              className={`ps-btn ${showBefore ? 'primary' : ''}`}
              onPointerDown={() => setShowBefore(true)}
              onPointerUp={() => setShowBefore(false)}
              onPointerLeave={() => setShowBefore(false)}
            >
              <Eye size={12} /> Hold Original
            </button>
            <button className="ps-icon-btn" onClick={onClose}><X size={14} /></button>
          </div>
        </div>

        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          {/* Left Canvas Preview */}
          <div style={{ flex: 1, background: 'var(--ps-canvas-well)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, overflow: 'hidden' }}>
            <canvas ref={previewRef} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', boxShadow: 'var(--win-shadow)', borderRadius: 6 }} />
          </div>

          {/* Right ACR Controls */}
          <div style={{ width: 296, background: 'var(--m3-surface-low)', borderLeft: '1px solid var(--m3-outline-variant)', overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Live RGB Histogram */}
            <div style={{ height: 70, background: 'var(--m3-surface)', border: '1px solid var(--m3-outline-variant)', borderRadius: 12, display: 'flex', alignItems: 'flex-end', padding: '4px 3px 0', position: 'relative', overflow: 'hidden' }}>
              {hist.lum.filter((_, idx) => idx % 4 === 0).map((_, idx) => {
                const i = idx * 4;
                return (
                  <div key={idx} style={{ flex: 1, height: '100%', position: 'relative' }}>
                    <div style={{ position: 'absolute', bottom: 0, insetInline: 0, height: `${(hist.r[i] / maxHist) * 100}%`, background: 'rgba(239,68,68,0.45)' }} />
                    <div style={{ position: 'absolute', bottom: 0, insetInline: 0, height: `${(hist.g[i] / maxHist) * 100}%`, background: 'rgba(34,197,94,0.45)' }} />
                    <div style={{ position: 'absolute', bottom: 0, insetInline: 0, height: `${(hist.b[i] / maxHist) * 100}%`, background: 'rgba(59,130,246,0.45)' }} />
                  </div>
                );
              })}
            </div>

            <strong style={{ fontSize: 12, color: 'var(--m3-primary)' }}>Basic Tone &amp; White Balance</strong>
            {sl('Temperature', 'temperature', -100, 100)}
            {sl('Tint', 'tint', -100, 100)}
            {sl('Exposure (EV)', 'exposure', -3, 3, 0.05)}
            {sl('Contrast', 'contrast', -100, 100)}
            {sl('Highlights', 'highlights', -100, 100)}
            {sl('Shadows', 'shadows', -100, 100)}
            {sl('Whites', 'whites', -100, 100)}
            {sl('Blacks', 'blacks', -100, 100)}

            <strong style={{ fontSize: 12, color: 'var(--m3-primary)', marginTop: 4 }}>Presence &amp; Detail</strong>
            {sl('Clarity', 'clarity', -100, 100)}
            {sl('Dehaze', 'dehaze', -100, 100)}
            {sl('Vibrance', 'vibrance', -100, 100)}
            {sl('Saturation', 'saturation', -100, 100)}

            <strong style={{ fontSize: 12, color: 'var(--m3-primary)', marginTop: 4 }}>Color Grading (Split Tone)</strong>
            {sl('Shadow Hue', 'shadowHue', 0, 360)}
            {sl('Shadow Tint', 'shadowSat', 0, 100)}
            {sl('Highlight Hue', 'highlightHue', 0, 360)}
            {sl('Highlight Tint', 'highlightSat', 0, 100)}

            <strong style={{ fontSize: 12, color: 'var(--m3-primary)', marginTop: 4 }}>Optics &amp; Effects</strong>
            {sl('Vignette', 'vignette', -100, 100)}
            {sl('Film Grain', 'grain', 0, 100)}
            {sl('Chromatic Aberration', 'chromatic', 0, 14)}
          </div>
        </div>

        <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
          <button className="ps-btn" onClick={() => setParams(DEFAULT_CAMERA_RAW)}><RotateCcw size={12} /> Reset</button>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="ps-btn" onClick={onClose}>Cancel</button>
            <button className="ps-btn primary" onClick={() => onApply(renderCameraRaw(sourceCanvas, params))}>
              <Check size={13} /> Apply Camera Raw
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. LIQUIFY WARP STUDIO (Forward Warp, Twirl, Pucker, Bloat, Reconstruct, Freeze!)
   ============================================================================ */
type LiquifyTool = 'warp' | 'twirl-cw' | 'twirl-ccw' | 'pucker' | 'bloat' | 'reconstruct' | 'freeze' | 'thaw';

export const LiquifyModal: React.FC<{
  sourceCanvas: HTMLCanvasElement;
  onApply: (result: HTMLCanvasElement) => void;
  onClose: () => void;
}> = ({ sourceCanvas, onApply, onClose }) => {
  const [tool, setTool] = useState<LiquifyTool>('warp');
  const [size, setSize] = useState(90);
  const [strength, setStrength] = useState(45);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const workRef = useRef<HTMLCanvasElement | null>(null);
  const freezeRef = useRef<Uint8Array | null>(null);
  const draggingRef = useRef(false);
  const lastRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    workRef.current = cloneCanvas(sourceCanvas);
    freezeRef.current = new Uint8Array(sourceCanvas.width * sourceCanvas.height);
    const c = canvasRef.current;
    if (c) {
      c.width = sourceCanvas.width;
      c.height = sourceCanvas.height;
      c.getContext('2d')!.drawImage(workRef.current, 0, 0);
    }
  }, [sourceCanvas]);

  const redraw = () => {
    const c = canvasRef.current, w = workRef.current, fz = freezeRef.current;
    if (!c || !w || !fz) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(w, 0, 0);
    // Overlay red freeze mask if any pixels frozen
    const img = ctx.getImageData(0, 0, c.width, c.height);
    let hasFreeze = false;
    for (let i = 0; i < fz.length; i++) {
      if (fz[i] > 0) {
        hasFreeze = true;
        const p = i * 4;
        img.data[p] = Math.min(255, img.data[p] + 95);
        img.data[p + 1] = Math.round(img.data[p + 1] * 0.65);
        img.data[p + 2] = Math.round(img.data[p + 2] * 0.65);
      }
    }
    if (hasFreeze) ctx.putImageData(img, 0, 0);
  };

  const applyLiquifyAt = (cx: number, cy: number, dx: number, dy: number) => {
    const work = workRef.current, fz = freezeRef.current;
    if (!work || !fz) return;
    const w = work.width, h = work.height;
    const r = Math.max(8, size / 2);
    const bx = clamp(Math.floor(cx - r), 0, w - 1);
    const by = clamp(Math.floor(cy - r), 0, h - 1);
    const bw = clamp(Math.ceil(cx + r), 0, w) - bx;
    const bh = clamp(Math.ceil(cy + r), 0, h) - by;
    if (bw < 2 || bh < 2) return;

    if (tool === 'freeze' || tool === 'thaw') {
      for (let y = by; y < by + bh; y++) {
        for (let x = bx; x < bx + bw; x++) {
          if (Math.hypot(x - cx, y - cy) <= r) fz[y * w + x] = tool === 'freeze' ? 1 : 0;
        }
      }
      redraw();
      return;
    }

    const ctx = work.getContext('2d', { willReadFrequently: true })!;
    const srcImg = ctx.getImageData(bx, by, bw, bh);
    const origImg =
      tool === 'reconstruct'
        ? sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(bx, by, bw, bh)
        : null;
    const src = srcImg.data;
    const dst = new Uint8ClampedArray(src);
    const str = clamp(strength, 5, 100) / 100;

    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const gx = bx + x, gy = by + y;
        if (fz[gy * w + gx]) continue;
        const rx = gx - cx, ry = gy - cy;
        const dist = Math.hypot(rx, ry);
        if (dist >= r) continue;
        const fall = Math.pow(1 - dist / r, 1.8) * str;
        const p = (y * bw + x) * 4;

        if (tool === 'reconstruct' && origImg) {
          dst[p] = Math.round(src[p] + (origImg.data[p] - src[p]) * fall);
          dst[p + 1] = Math.round(src[p + 1] + (origImg.data[p + 1] - src[p + 1]) * fall);
          dst[p + 2] = Math.round(src[p + 2] + (origImg.data[p + 2] - src[p + 2]) * fall);
          dst[p + 3] = Math.round(src[p + 3] + (origImg.data[p + 3] - src[p + 3]) * fall);
          continue;
        }

        let sx = x, sy = y;
        if (tool === 'warp') {
          sx = x - dx * fall * 0.9;
          sy = y - dy * fall * 0.9;
        } else if (tool === 'twirl-cw' || tool === 'twirl-ccw') {
          const ang = (tool === 'twirl-cw' ? 1 : -1) * fall * 0.35;
          const c = Math.cos(ang), s = Math.sin(ang);
          sx = (cx - bx) + rx * c - ry * s;
          sy = (cy - by) + rx * s + ry * c;
        } else if (tool === 'pucker') {
          sx = x + rx * fall * 0.25;
          sy = y + ry * fall * 0.25;
        } else if (tool === 'bloat') {
          sx = x - rx * fall * 0.25;
          sy = y - ry * fall * 0.25;
        }

        const ix = clamp(Math.round(sx), 0, bw - 1);
        const iy = clamp(Math.round(sy), 0, bh - 1);
        const sp = (iy * bw + ix) * 4;
        dst[p] = src[sp]; dst[p + 1] = src[sp + 1]; dst[p + 2] = src[sp + 2]; dst[p + 3] = src[sp + 3];
      }
    }
    ctx.putImageData(new ImageData(dst, bw, bh), bx, by);
    redraw();
  };

  const toLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * sourceCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * sourceCanvas.height,
    };
  };

  return (
    <div className="ps-modal-backdrop">
      <div className="ps-modal" style={{ width: 960, height: '86vh' }}>
        <div className="ps-modal-header">
          <span>Liquify Studio</span>
          <button className="ps-icon-btn" onClick={onClose}><X size={14} /></button>
        </div>
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          {/* Left Liquify Tools */}
          <div style={{ width: 162, background: 'var(--m3-surface-low)', borderRight: '1px solid var(--m3-outline-variant)', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(
              [
                ['warp', 'Forward Warp'],
                ['twirl-cw', 'Twirl Clockwise'],
                ['twirl-ccw', 'Twirl CCW'],
                ['pucker', 'Pucker (Shrink)'],
                ['bloat', 'Bloat (Expand)'],
                ['reconstruct', 'Reconstruct'],
                ['freeze', 'Freeze Mask'],
                ['thaw', 'Thaw Mask'],
              ] as [LiquifyTool, string][]
            ).map(([id, label]) => (
              <button key={id} className={`ps-btn ${tool === id ? 'primary' : ''}`} style={{ justifyContent: 'flex-start', fontSize: 11 }} onClick={() => setTool(id)}>
                {label}
              </button>
            ))}

            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 10.5 }}>Brush Size: {size}px</div>
              <input type="range" min={16} max={260} value={size} onChange={(e) => setSize(Number(e.target.value))} />
              <div style={{ fontSize: 10.5 }}>Pressure: {strength}%</div>
              <input type="range" min={5} max={100} value={strength} onChange={(e) => setStrength(Number(e.target.value))} />
            </div>
          </div>

          <div style={{ flex: 1, background: 'var(--ps-canvas-well)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, overflow: 'hidden' }}>
            <canvas
              ref={canvasRef}
              style={{ maxWidth: '100%', maxHeight: '100%', cursor: 'crosshair', boxShadow: 'var(--win-shadow)', borderRadius: 6 }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingRef.current = true;
                const p = toLocal(e);
                lastRef.current = p;
                applyLiquifyAt(p.x, p.y, 0, 0);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                const p = toLocal(e);
                applyLiquifyAt(p.x, p.y, p.x - lastRef.current.x, p.y - lastRef.current.y);
                lastRef.current = p;
              }}
              onPointerUp={() => { draggingRef.current = false; }}
            />
          </div>
        </div>
        <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            className="ps-btn"
            onClick={() => {
              workRef.current = cloneCanvas(sourceCanvas);
              freezeRef.current?.fill(0);
              redraw();
            }}
          >
            <RotateCcw size={12} /> Restore All
          </button>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="ps-btn" onClick={onClose}>Cancel</button>
            <button className="ps-btn primary" onClick={() => workRef.current && onApply(cloneCanvas(workRef.current))}>
              <Check size={13} /> OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. SELECT & MASK + COLOR RANGE WORKSPACES
   ============================================================================ */
export const SelectAndMaskModal: React.FC<{
  sourceCanvas: HTMLCanvasElement;
  selection: SelectionMask;
  onApply: (next: SelectionMask | null) => void;
  onClose: () => void;
}> = ({ sourceCanvas, selection, onApply, onClose }) => {
  const [smooth, setSmooth] = useState(0);
  const [feather, setFeather] = useState(2);
  const [contrast, setContrast] = useState(0);
  const [shiftEdge, setShiftEdge] = useState(0);
  const [viewMode, setViewMode] = useState<'overlay' | 'black' | 'white' | 'mask'>('overlay');
  const prevRef = useRef<HTMLCanvasElement | null>(null);

  const refined = useMemo(
    () => refineSelectionMask(selection, { smooth, feather, contrast, shiftEdge }),
    [selection, smooth, feather, contrast, shiftEdge]
  );

  useEffect(() => {
    const c = prevRef.current;
    if (!c) return;
    c.width = sourceCanvas.width;
    c.height = sourceCanvas.height;
    const ctx = c.getContext('2d')!;
    const srcPx = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
    const out = ctx.createImageData(c.width, c.height);
    const m = refined?.data;

    for (let i = 0; i < c.width * c.height; i++) {
      const mv = m ? m[i] / 255 : 0;
      const p = i * 4;
      if (viewMode === 'mask') {
        out.data[p] = out.data[p + 1] = out.data[p + 2] = Math.round(mv * 255);
        out.data[p + 3] = 255;
      } else if (viewMode === 'black') {
        out.data[p] = Math.round(srcPx[p] * mv);
        out.data[p + 1] = Math.round(srcPx[p + 1] * mv);
        out.data[p + 2] = Math.round(srcPx[p + 2] * mv);
        out.data[p + 3] = 255;
      } else if (viewMode === 'white') {
        out.data[p] = Math.round(srcPx[p] * mv + 255 * (1 - mv));
        out.data[p + 1] = Math.round(srcPx[p + 1] * mv + 255 * (1 - mv));
        out.data[p + 2] = Math.round(srcPx[p + 2] * mv + 255 * (1 - mv));
        out.data[p + 3] = 255;
      } else {
        // Rubylith red overlay over unselected areas
        const inv = (1 - mv) * 0.55;
        out.data[p] = Math.round(srcPx[p] * (1 - inv) + 230 * inv);
        out.data[p + 1] = Math.round(srcPx[p + 1] * (1 - inv) + 30 * inv);
        out.data[p + 2] = Math.round(srcPx[p + 2] * (1 - inv) + 30 * inv);
        out.data[p + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  }, [sourceCanvas, refined, viewMode]);

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 780, height: '80vh' }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>Select and Mask Workspace</span>
          <button className="ps-icon-btn" onClick={onClose}><X size={14} /></button>
        </div>
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          <div style={{ flex: 1, background: 'var(--ps-canvas-well)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
            <canvas ref={prevRef} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          </div>
          <div style={{ width: 256, background: 'var(--m3-surface-low)', borderLeft: '1px solid var(--m3-outline-variant)', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 11 }}>View Mode</label>
            <select className="ps-select" value={viewMode} onChange={(e) => setViewMode(e.target.value as typeof viewMode)}>
              <option value="overlay">Overlay (Rubylith Red)</option>
              <option value="black">On Black</option>
              <option value="white">On White</option>
              <option value="mask">Black &amp; White Mask</option>
            </select>
            <div style={{ fontSize: 10.5 }}>Smooth: {smooth}px</div>
            <input type="range" min={0} max={24} value={smooth} onChange={(e) => setSmooth(Number(e.target.value))} />
            <div style={{ fontSize: 10.5 }}>Feather: {feather}px</div>
            <input type="range" min={0} max={40} value={feather} onChange={(e) => setFeather(Number(e.target.value))} />
            <div style={{ fontSize: 10.5 }}>Contrast: {contrast}%</div>
            <input type="range" min={0} max={100} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} />
            <div style={{ fontSize: 10.5 }}>Shift Edge: {shiftEdge}%</div>
            <input type="range" min={-100} max={100} value={shiftEdge} onChange={(e) => setShiftEdge(Number(e.target.value))} />
          </div>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" onClick={() => onApply(refined)}><Check size={13} /> OK</button>
        </div>
      </div>
    </div>
  );
};

export const ColorRangeModal: React.FC<{
  sourceCanvas: HTMLCanvasElement;
  defaultColor: string;
  onApply: (sel: SelectionMask | null) => void;
  onClose: () => void;
}> = ({ sourceCanvas, defaultColor, onApply, onClose }) => {
  const [mode, setMode] = useState<'sampled' | 'skin-tones' | 'highlights' | 'midtones' | 'shadows'>('sampled');
  const [color, setColor] = useState(defaultColor);
  const [fuzziness, setFuzziness] = useState(48);
  const prevRef = useRef<HTMLCanvasElement | null>(null);

  const mask = useMemo(() => createColorRangeSelection(sourceCanvas, mode, color, fuzziness), [sourceCanvas, mode, color, fuzziness]);

  useEffect(() => {
    const c = prevRef.current;
    if (!c) return;
    c.width = sourceCanvas.width;
    c.height = sourceCanvas.height;
    const ctx = c.getContext('2d')!;
    const out = ctx.createImageData(c.width, c.height);
    for (let i = 0; i < c.width * c.height; i++) {
      const v = mask ? mask.data[i] : 0;
      out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v;
      out.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
  }, [sourceCanvas, mask]);

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>Color Range Selection</span>
          <button className="ps-icon-btn" onClick={onClose}><X size={13} /></button>
        </div>
        <div className="ps-modal-body">
          <select className="ps-select" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="sampled">Sampled Color</option>
            <option value="skin-tones">Skin Tones Detection</option>
            <option value="highlights">Highlights</option>
            <option value="midtones">Midtones</option>
            <option value="shadows">Shadows</option>
          </select>
          {mode === 'sampled' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Target Color</span>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
            <span>Fuzziness</span><span>{fuzziness}</span>
          </div>
          <input type="range" min={5} max={180} value={fuzziness} onChange={(e) => setFuzziness(Number(e.target.value))} />
          <div style={{ height: 185, background: 'var(--ps-canvas-well)', border: '1px solid var(--m3-outline-variant)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <canvas ref={prevRef} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          </div>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" onClick={() => onApply(mask)}>Create Selection</button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. SAVE FOR WEB (LEGACY) — Quantized Color Table + Floyd-Steinberg Dither
   ============================================================================ */
export const SaveForWebModal: React.FC<{ doc: DocumentState; onClose: () => void }> = ({ doc, onClose }) => {
  const [colors, setColors] = useState(64);
  const [dither, setDither] = useState(true);
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [quality, setQuality] = useState(78);
  const [sizeStr, setSizeStr] = useState<string | null>(null);
  const origRef = useRef<HTMLCanvasElement | null>(null);
  const optRef = useRef<HTMLCanvasElement | null>(null);

  const flat = useMemo(() => flattenDocumentToCanvas(doc), [doc]);
  const optimized = useMemo(
    () => (format === 'png' ? applyWebQuantizeDither(flat, colors, dither) : flat),
    [flat, colors, dither, format]
  );

  useEffect(() => {
    if (origRef.current) { origRef.current.width = flat.width; origRef.current.height = flat.height; origRef.current.getContext('2d')!.drawImage(flat, 0, 0); }
    if (optRef.current) { optRef.current.width = optimized.width; optRef.current.height = optimized.height; optRef.current.getContext('2d')!.drawImage(optimized, 0, 0); }
    setSizeStr(null);
    const mime = format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
    optimized.toBlob((b) => {
      if (!b) return;
      const kb = b.size / 1024;
      setSizeStr(kb > 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(1)} KB`);
    }, mime, quality / 100);
  }, [flat, optimized, format, quality]);

  const handleSave = () => {
    const mime = format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
    optimized.toBlob((b) => {
      if (b) triggerDownload(b, `${doc.name.replace(/\.[^.]+$/, '')}_web.${format === 'jpeg' ? 'jpg' : format}`);
      onClose();
    }, mime, quality / 100);
  };

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 820, height: '80vh' }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>Save for Web (2-Up optimizer)</span>
          <button className="ps-icon-btn" onClick={onClose}><X size={14} /></button>
        </div>
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: 12, background: 'var(--ps-canvas-well)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0 }}>
              <span style={{ fontSize: 11.5, color: 'var(--ps-text-dim)' }}>Original ({doc.width}×{doc.height})</span>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <canvas ref={origRef} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0 }}>
              <span style={{ fontSize: 11.5, color: 'var(--m3-primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Optimized · {sizeStr ? sizeStr : <Skeleton width={52} height={12} radius={6} />}
              </span>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <canvas ref={optRef} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
            </div>
          </div>
          <div style={{ width: 236, background: 'var(--m3-surface-low)', borderLeft: '1px solid var(--m3-outline-variant)', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label>Preset Format</label>
            <select className="ps-select" value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
              <option value="png">PNG-8 (Quantized Palette)</option>
              <option value="jpeg">JPEG</option>
              <option value="webp">WebP</option>
            </select>
            {format === 'png' ? (
              <>
                <div style={{ fontSize: 10.5 }}>Color Table: {colors} colors</div>
                <input type="range" min={8} max={256} step={8} value={colors} onChange={(e) => setColors(Number(e.target.value))} />
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
                  <input type="checkbox" checked={dither} onChange={(e) => setDither(e.target.checked)} />
                  Floyd-Steinberg Dither
                </label>
              </>
            ) : (
              <>
                <div style={{ fontSize: 10.5 }}>Quality: {quality}%</div>
                <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
              </>
            )}
          </div>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" onClick={handleSave}><Download size={13} /> Save Optimized</button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   7. BATCH PROCESSOR, CSV DATA-DRIVEN TEMPLATES, JS SCRIPT RUNNER & QUICK SEARCH
   ============================================================================ */
export const BatchProcessorModal: React.FC<{
  actions: EditorAction[];
  onClose: () => void;
  onNotify: (m: string) => void;
}> = ({ actions, onClose, onNotify }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [selectedActionId, setSelectedActionId] = useState<string>(actions[0]?.id || '');
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('jpeg');
  const [maxWidth, setMaxWidth] = useState(1920);
  const [running, setRunning] = useState(false);

  const runBatch = async () => {
    if (files.length === 0) return;
    setRunning(true);
    const act = actions.find((a) => a.id === selectedActionId);
    for (const file of files) {
      let c = await loadImageFileToCanvas(file);
      if (maxWidth > 0 && c.width > maxWidth) {
        const s = maxWidth / c.width;
        const resized = document.createElement('canvas');
        resized.width = maxWidth; resized.height = Math.max(1, Math.round(c.height * s));
        resized.getContext('2d')!.drawImage(c, 0, 0, resized.width, resized.height);
        c = resized;
      }
      if (act) {
        for (const step of act.steps) {
          if (step.type === 'filter' && step.payload.filterId) {
            c = renderFilterPreview(c, step.payload.filterId as FilterId, (step.payload.params as Record<string, number | string | boolean>) || {}, null);
          }
        }
      }
      const mime = format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, mime, 0.9));
      if (blob) triggerDownload(blob, `${file.name.replace(/\.[^.]+$/, '')}_batch.${format === 'jpeg' ? 'jpg' : format}`);
    }
    setRunning(false);
    onNotify(`Batch processed ${files.length} image(s)!`);
    onClose();
  };

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 450 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>Batch Image Processor</span>
          <button className="ps-icon-btn" onClick={onClose}><X size={13} /></button>
        </div>
        <div className="ps-modal-body">
          <div style={{ fontSize: 11, color: '#bbb' }}>Select multiple images to resize, run an Action macro, and batch export automatically:</div>
          <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} />
          <div style={{ fontSize: 11 }}>{files.length} file(s) selected</div>
          <label>Apply Action Macro</label>
          <select className="ps-select" value={selectedActionId} onChange={(e) => setSelectedActionId(e.target.value)}>
            <option value="">None (Resize / Convert Only)</option>
            {actions.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.steps.length} steps)</option>)}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: 10.5 }}>Max Width (0 = keep)</label>
              <input type="number" className="ps-input" style={{ width: '100%' }} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: 10.5 }}>Output Format</label>
              <select className="ps-select" style={{ width: '100%' }} value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
                <option value="jpeg">JPEG</option>
                <option value="png">PNG</option>
                <option value="webp">WebP</option>
              </select>
            </div>
          </div>
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" disabled={files.length === 0 || running} onClick={runBatch}>
            <Play size={12} /> {running ? 'Processing…' : `Run Batch (${files.length})`}
          </button>
        </div>
      </div>
    </div>
  );
};

export const CsvTemplateModal: React.FC<{
  doc: DocumentState;
  onRunCsv: (layerName: string, values: string[]) => void;
  onClose: () => void;
}> = ({ doc, onRunCsv, onClose }) => {
  const textLayers = doc.layers.filter((l) => l.type === 'text');
  const [targetName, setTargetName] = useState(textLayers[0]?.name || '');
  const [csvText, setCsvText] = useState('Summer Sale\nWinter Drop\nNew Collection');

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span>Data-Driven Graphics (CSV Variables)</span>
          <button className="ps-icon-btn" onClick={onClose}><X size={13} /></button>
        </div>
        <div className="ps-modal-body">
          <div style={{ fontSize: 11, color: '#bbb' }}>
            Automatically swap any Type layer with each line below and download one PNG per row:
          </div>
          {textLayers.length === 0 ? (
            <div style={{ color: '#fbbf24' }}>Add at least one Type (Text) layer to your document first!</div>
          ) : (
            <>
              <select className="ps-select" value={targetName} onChange={(e) => setTargetName(e.target.value)}>
                {textLayers.map((l) => <option key={l.id} value={l.name}>Text Layer: {l.name}</option>)}
              </select>
              <textarea
                rows={5}
                className="ps-input"
                style={{ height: 'auto', fontFamily: 'monospace', padding: 8 }}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
            </>
          )}
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button
            className="ps-btn primary"
            disabled={textLayers.length === 0}
            onClick={() => {
              const vals = csvText.split('\n').map((s) => s.trim()).filter(Boolean);
              if (vals.length > 0) onRunCsv(targetName, vals);
              onClose();
            }}
          >
            Export {csvText.split('\n').filter((s) => s.trim()).length} Variants
          </button>
        </div>
      </div>
    </div>
  );
};

export const ScriptRunnerModal: React.FC<{
  onRunScript: (code: string) => void;
  onClose: () => void;
}> = ({ onRunScript, onClose }) => {
  const [code, setCode] = useState(
`// PixlEdit JavaScript Macro API:
// api.addAdjustment('vibrance', { vibrance: 35, saturation: 10 });
// api.applyFilter('vignette', { strength: 45, radius: 55 });
// api.notify('Macro complete!');

api.addAdjustment('clarity-dehaze', { clarity: 30, dehaze: 15 });
api.addAdjustment('color-lookup', { lut: 'warm-film', intensity: 65 });
api.notify('Applied Cinematic Warm Grade via JS Script!');`
  );

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="ps-modal-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Code2 size={13} /> PixlEdit JavaScript Macro Runner
          </span>
          <button className="ps-icon-btn" onClick={onClose}><X size={13} /></button>
        </div>
        <div className="ps-modal-body">
          <textarea
            rows={10}
            className="ps-input"
            style={{ height: 'auto', fontFamily: 'monospace', fontSize: 12, padding: 10, background: 'var(--m3-surface)' }}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <div className="ps-modal-footer">
          <button className="ps-btn" onClick={onClose}>Cancel</button>
          <button className="ps-btn primary" onClick={() => { onRunScript(code); onClose(); }}>
            <Play size={12} /> Run Script
          </button>
        </div>
      </div>
    </div>
  );
};

export const QuickSearchModal: React.FC<{
  onSelectTool: (id: ToolId) => void;
  onSelectFilter: (id: FilterId) => void;
  onOpenCameraRaw: () => void;
  onOpenLiquify: () => void;
  onOpenTutorial: () => void;
  onClose: () => void;
}> = ({ onSelectTool, onSelectFilter, onOpenCameraRaw, onOpenLiquify, onOpenTutorial, onClose }) => {
  const [q, setQ] = useState('');
  const ql = q.trim().toLowerCase();

  const items = useMemo(() => {
    const out: { label: string; kind: string; run: () => void }[] = [
      { label: 'Interactive Step-by-Step Tutorial', kind: 'Guide', run: onOpenTutorial },
      { label: 'Camera Raw Filter Studio', kind: 'Filter', run: onOpenCameraRaw },
      { label: 'Liquify Warp Studio', kind: 'Filter', run: onOpenLiquify },
      ...Object.values(TOOL_META).map((t) => ({
        label: `${t.name} (${t.shortcut})`,
        kind: 'Tool',
        run: () => onSelectTool(t.id),
      })),
      ...Object.values(FILTER_DEFINITIONS).map((f) => ({
        label: f.name,
        kind: f.category === 'adjustments' ? 'Adjustment' : 'Filter',
        run: () => onSelectFilter(f.id),
      })),
    ];
    if (!ql) return out.slice(0, 14);
    return out.filter((i) => i.label.toLowerCase().includes(ql) || i.kind.toLowerCase().includes(ql)).slice(0, 16);
  }, [ql, onSelectTool, onSelectFilter, onOpenCameraRaw, onOpenLiquify, onOpenTutorial]);

  return (
    <div className="ps-modal-backdrop" onClick={onClose}>
      <div className="ps-modal" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--m3-surface-high)', borderBottom: '1px solid var(--m3-outline-variant)' }}>
          <GoogleIcon name="search" size={19} color="var(--m3-primary)" />
          <input
            autoFocus
            className="ps-input"
            style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 13.5 }}
            placeholder="Search any tool, filter, adjustment, or tutorial…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && items[0]) { items[0].run(); onClose(); }
            }}
          />
          <button className="ps-icon-btn" onClick={onClose}><GoogleIcon name="close" size={17} /></button>
        </div>
        <div style={{ maxHeight: 340, overflowY: 'auto', padding: 4 }}>
          {items.map((it, idx) => (
            <button
              key={idx}
              className="ps-dropdown-item"
              onClick={() => { it.run(); onClose(); }}
            >
              <span>{it.label}</span>
              <span className="ps-shortcut">{it.kind}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
