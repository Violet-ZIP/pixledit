import React, { useEffect, useState } from 'react';
import { GoogleIcon } from './GoogleIcon';

export interface TutorialStep {
  text: string;
  targetSelector?: string;
  targetLabel?: string;
}

export interface TutorialLesson {
  id: string;
  number: number;
  title: string;
  badge: string;
  summary: string;
  actionLabel: string;
  steps: TutorialStep[];
  proTip: string;
}

export const TUTORIAL_LESSONS: TutorialLesson[] = [
  {
    id: 'tour',
    number: 1,
    title: 'Studio Workspace & Draggable Windows',
    badge: 'Beginner, 1 min',
    summary: 'Learn the 4 zones of PixlEdit: Left Tools, Top Options, Draggable Panels, and Canvas Navigation.',
    actionLabel: 'Load Practice Landscape & Start',
    steps: [
      {
        text: 'Left Toolbar: Right-click or hold any tool with a corner triangle to reveal hidden sub-tools.',
        targetSelector: '[data-tour="toolbox"]',
        targetLabel: 'Tools Panel',
      },
      {
        text: 'Top Options Bar: Every active tool shows its live size, hardness, symmetry, and alignment controls right here.',
        targetSelector: '[data-tour="options-bar"]',
        targetLabel: 'Tool Options',
      },
      {
        text: 'Draggable Panels: Grab any panel titlebar (Color, Adjustments, Layers) to float and move it anywhere, or click its dock button to snap back.',
        targetSelector: '[data-tour="right-dock"]',
        targetLabel: 'Draggable Studio Panels',
      },
      {
        text: 'Canvas & Quick Save: Scroll to zoom, Space + Drag to pan, right-click the canvas for quick Brush controls, and press Ctrl+S to save locally.',
        targetSelector: '[data-tour="save-btn"]',
        targetLabel: 'Save Locally (Ctrl+S)',
      },
    ],
    proTip: 'Press Ctrl+, (or click Settings) anytime to switch your Material You color theme or tune performance settings.',
  },
  {
    id: 'layers',
    number: 2,
    title: 'Non-Destructive Layers, Groups & Blend Modes',
    badge: 'Core Skill',
    summary: 'Stack pixel, vector shape, type, fill, adjustment, and Smart Object layers without ruining your original image.',
    actionLabel: 'Inspect Practice Layers',
    steps: [
      {
        text: 'Layers Panel: Click the eye icon beside any layer to hide/reveal it, or drag layers to reorder.',
        targetSelector: '[data-tour="layers-panel"]',
        targetLabel: 'Layers Panel',
      },
      {
        text: 'Blend Modes & Opacity: Try Multiply (darkens), Screen (brightens), Overlay (contrast), or Color (tints) right inside the Layers header.',
        targetSelector: '[data-tour="layers-panel"]',
        targetLabel: 'Blend Mode & Opacity',
      },
      {
        text: 'Right-click any layer to Duplicate, Convert to Smart Object, add a Clipping Mask (Ctrl+Alt+G), or open Layer Styles (fx).',
        targetSelector: '[data-tour="layers-panel"]',
        targetLabel: 'Right-Click Layer Actions',
      },
    ],
    proTip: 'Convert a layer to a Smart Object before applying filters so every filter stays toggleable in Properties!',
  },
  {
    id: 'masks',
    number: 3,
    title: 'Layer Masks & Quick Mask ("White Reveals, Black Conceals")',
    badge: 'Game Changer',
    summary: 'Hide parts of a layer non-destructively and refine edges anytime without permanent erasing.',
    actionLabel: 'Activate Brush & Try Masking',
    steps: [
      {
        text: 'Click the Layer Mask button at the bottom of the Layers panel to attach a white mask.',
        targetSelector: '[data-tour="layers-panel"]',
        targetLabel: 'Add Layer Mask',
      },
      {
        text: 'Select the Brush tool (B) in the Toolbox, set Black to hide and White (press X) to paint it right back.',
        targetSelector: '[data-tour="toolbox"]',
        targetLabel: 'Brush Tool (B)',
      },
      {
        text: 'Open the Properties tab in the middle panel to adjust Mask Density and Mask Feather live.',
        targetSelector: '[data-tour="adjustments-panel"]',
        targetLabel: 'Mask Properties',
      },
    ],
    proTip: 'Press Q anytime to toggle Quick Mask Mode — paint red over areas to refine your selection, then press Q again!',
  },
  {
    id: 'selections',
    number: 4,
    title: 'Precision Selections & Clean Cutouts',
    badge: 'Essential',
    summary: 'Isolate any subject using Marquee, Magnetic Lasso, Quick Selection, Magic Wand, Color Range, Pen Paths, and Select & Mask.',
    actionLabel: 'Activate Quick Selection Tool (W)',
    steps: [
      {
        text: 'Right-click the Wand icon in the Toolbox to pick Quick Selection, Magic Wand, or Selection Brush.',
        targetSelector: '[data-tour="toolbox"]',
        targetLabel: 'Selection Tools',
      },
      {
        text: 'Use the Select menu at the top for Color Range, Focus Area, Feather, Expand, or Select & Mask.',
        targetSelector: '[data-tour="top-menu"]',
        targetLabel: 'Select Menu',
      },
      {
        text: 'Right-click inside an active selection on the canvas to run algorithmic Content-Aware Fill (Shift+F5) or Select & Mask.',
        targetSelector: '[data-tour="canvas-stage"]',
        targetLabel: 'Canvas Selection',
      },
    ],
    proTip: 'Use the Pen tool (P) for razor-sharp cutouts, then convert the path to a selection from the Paths tab!',
  },
  {
    id: 'adjustments',
    number: 5,
    title: 'Color Grading, Adjustment Layers & Camera Raw',
    badge: 'Photo Pro',
    summary: 'Grade colors non-destructively with live Adjustment Layers or the full Camera Raw Filter studio.',
    actionLabel: 'Open Camera Raw Filter Studio',
    steps: [
      {
        text: 'Click any icon in the Adjustments panel to add a live Curves, Levels, Vibrance, 3D LUT, or Clarity/Dehaze layer.',
        targetSelector: '[data-tour="adjustments-panel"]',
        targetLabel: 'Adjustments Panel',
      },
      {
        text: 'Press Ctrl+Shift+A anytime for full Camera Raw grading with a live RGB Histogram.',
        targetSelector: '[data-tour="top-menu"]',
        targetLabel: 'Filter → Camera Raw',
      },
      {
        text: 'Pick and save colors from the Color & Swatches panel at the top right.',
        targetSelector: '[data-tour="color-panel"]',
        targetLabel: 'Color & Swatches',
      },
    ],
    proTip: 'Fast Half-Res Live Filter Preview is enabled by default so sliders stay silky smooth on slow PCs, then renders full quality on OK!',
  },
  {
    id: 'retouch',
    number: 6,
    title: 'Retouching, Spot Healing & Clone Stamp',
    badge: 'Photo Cleanup',
    summary: 'Remove blemishes, dust, red-eye, and unwanted objects cleanly using classic algorithmic tools.',
    actionLabel: 'Activate Spot Healing Brush (J)',
    steps: [
      {
        text: 'Spot Healing Brush (J) in the Toolbox blends dust and blemishes seamlessly from surrounding pixels.',
        targetSelector: '[data-tour="toolbox"]',
        targetLabel: 'Spot Heal & Clone',
      },
      {
        text: 'Right-click the canvas while painting to adjust Brush Size & Hardness without moving your cursor away.',
        targetSelector: '[data-tour="canvas-stage"]',
        targetLabel: 'Right-Click Canvas',
      },
      {
        text: 'Open the Clone Source drawer on the right icon rail to scale, rotate, or flip cloned textures.',
        targetSelector: '[data-tour="rail-icons"]',
        targetLabel: 'Studio Drawers Rail',
      },
    ],
    proTip: 'Try Filter → Frequency Separation to split Color (Low) and Texture (High) layers in 1 click!',
  },
  {
    id: 'paint-vector-type',
    number: 7,
    title: 'Symmetry Painting, Layer Styles (fx) & Editable Text',
    badge: 'Creative',
    summary: 'Paint mandalas with Symmetry guides, build 3D Layer Styles, and edit/warp live Typography anytime.',
    actionLabel: 'Enable Mandala Symmetry Brush',
    steps: [
      {
        text: 'Pick "Mandala" or "Vertical" from the Symmetry dropdown in the Top Options Bar for live mirrored strokes.',
        targetSelector: '[data-tour="options-bar"]',
        targetLabel: 'Symmetry Controls',
      },
      {
        text: 'Type Tool (T): Click canvas to add text; double-click ANY existing text layer on canvas to edit or reposition it live!',
        targetSelector: '[data-tour="canvas-stage"]',
        targetLabel: 'Live Editable Text',
      },
      {
        text: 'Click "fx" in the Layers panel to stack Drop Shadow, Glow, Stroke, Bevel & Emboss, and Blend If.',
        targetSelector: '[data-tour="layers-panel"]',
        targetLabel: 'Layer Styles (fx)',
      },
    ],
    proTip: 'Click the Styles tab next to Adjustments for 1-click Neon Glow, Gold Foil, and Sticker presets!',
  },
  {
    id: 'liquify-timeline-export',
    number: 8,
    title: 'Liquify, Animated GIF Timeline, Actions & Export',
    badge: 'Power User',
    summary: 'Sculpt in Liquify, build looping Animated GIFs, automate with Actions, and save/export your work.',
    actionLabel: 'Open Timeline Panel',
    steps: [
      {
        text: 'Click the Timeline film icon on the right rail to animate layer frames and export looping Animated GIFs.',
        targetSelector: '[data-tour="rail-icons"]',
        targetLabel: 'Timeline & Actions Rail',
      },
      {
        text: 'Click Save (Ctrl+S) to store layered projects locally in your Home library, or Export (Ctrl+Shift+S) to download PNG/JPG/PSD.',
        targetSelector: '[data-tour="save-btn"]',
        targetLabel: 'Save & Export',
      },
      {
        text: 'Open Settings (Ctrl+,) anytime to switch Material You colors, check RAM usage, or purge Undo History.',
        targetSelector: '[data-tour="settings-btn"]',
        targetLabel: 'Settings (Ctrl+,)',
      },
    ],
    proTip: 'Click Home in the top left anytime to view, search, duplicate, or reopen all your locally saved projects!',
  },
];

export const TutorialCoachCard: React.FC<{
  lesson: TutorialLesson;
  stepIdx: number;
  onNextStep: () => void;
  onPrevStep: () => void;
  onNextLesson: () => void;
  onClose: () => void;
}> = ({ lesson, stepIdx, onNextStep, onPrevStep, onNextLesson, onClose }) => {
  const step = lesson.steps[stepIdx];
  const [spotRect, setSpotRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  useEffect(() => {
    const measure = () => {
      if (!step?.targetSelector) {
        setSpotRect(null);
        return;
      }
      const el = document.querySelector(step.targetSelector);
      if (!el) {
        setSpotRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) {
        setSpotRect(null);
        return;
      }
      setSpotRect({
        top: Math.max(4, Math.round(r.top - 4)),
        left: Math.max(4, Math.round(r.left - 4)),
        width: Math.min(window.innerWidth - 8, Math.round(r.width + 8)),
        height: Math.min(window.innerHeight - 8, Math.round(r.height + 8)),
      });
    };

    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [step]);

  return (
    <>
      {/* 4-Panel Blurred Backdrop Cutout: blurs everything EXCEPT the highlighted control! */}
      {spotRect && (
        <>
          <div
            className="m3-tour-blur-pane"
            style={{ top: 0, left: 0, right: 0, height: spotRect.top }}
          />
          <div
            className="m3-tour-blur-pane"
            style={{ top: spotRect.top + spotRect.height, left: 0, right: 0, bottom: 0 }}
          />
          <div
            className="m3-tour-blur-pane"
            style={{ top: spotRect.top, left: 0, width: spotRect.left, height: spotRect.height }}
          />
          <div
            className="m3-tour-blur-pane"
            style={{ top: spotRect.top, left: spotRect.left + spotRect.width, right: 0, height: spotRect.height }}
          />
          {/* Steady, calm glow directly around the target element (ZERO flashing!) */}
          <div
            className="m3-tour-spotlight"
            style={{
              top: spotRect.top,
              left: spotRect.left,
              width: spotRect.width,
              height: spotRect.height,
            }}
          >
            {step.targetLabel && (() => {
              const placeBelow = spotRect.top < 48;
              const alignRight = spotRect.left > window.innerWidth - 230;
              return (
                <div
                  className="m3-tour-badge"
                  style={{
                    top: placeBelow ? 'calc(100% + 8px)' : 'auto',
                    bottom: placeBelow ? 'auto' : 'calc(100% + 8px)',
                    left: alignRight ? 'auto' : 0,
                    right: alignRight ? 0 : 'auto',
                  }}
                >
                  <GoogleIcon name="ads_click" size={13} />
                  {step.targetLabel}
                </div>
              );
            })()}
          </div>
        </>
      )}

      {/* Calm Material 3 Coach Card */}
      <div className="ps-coach-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            background: 'var(--m3-primary-container)',
            color: 'var(--m3-on-primary-container)',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <GoogleIcon name="school" size={16} filled />
            Lesson {lesson.number}: {lesson.title}
          </span>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', display: 'inline-flex', padding: 2 }}
          >
            <GoogleIcon name="close" size={16} />
          </button>
        </div>

        <div key={`${lesson.id}-${stepIdx}`} className="m3-step-enter" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--m3-primary)', fontWeight: 600 }}>
              Step {stepIdx + 1} of {lesson.steps.length}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              {lesson.steps.map((_, i) => (
                <span
                  key={i}
                  style={{
                    width: i === stepIdx ? 16 : 6,
                    height: 6,
                    borderRadius: 9999,
                    background: i === stepIdx ? 'var(--m3-primary)' : 'var(--m3-outline)',
                    transition: 'width 200ms ease',
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ fontSize: 12.5, color: 'var(--ps-text)', lineHeight: 1.55 }}>{step.text}</div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
            <button className="ps-btn" disabled={stepIdx === 0} onClick={onPrevStep} style={{ padding: '5px 11px' }}>
              <GoogleIcon name="chevron_left" size={16} /> Back
            </button>
            {stepIdx < lesson.steps.length - 1 ? (
              <button className="ps-btn primary" onClick={onNextStep} style={{ padding: '5px 13px' }}>
                Next Step <GoogleIcon name="chevron_right" size={16} />
              </button>
            ) : (
              <button className="ps-btn primary" onClick={onNextLesson} style={{ padding: '5px 13px' }}>
                {lesson.number < TUTORIAL_LESSONS.length ? 'Next Lesson' : 'Finish'}
                <GoogleIcon name={lesson.number < TUTORIAL_LESSONS.length ? 'arrow_forward' : 'check'} size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
