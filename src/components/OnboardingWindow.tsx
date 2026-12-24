import React, { useRef, useState } from 'react';
import { ACCENT_THEMES, AccentThemeId } from '../types/settings';
import { GoogleIcon, M3AppLogo } from './GoogleIcon';

interface OnboardingWindowProps {
  accentTheme: AccentThemeId;
  onChangeAccent: (id: AccentThemeId) => void;
  onFinish: (openTutorial?: boolean) => void;
}

/**
 * Clean 2-Step Material Design 3 Onboarding (cookie `used_before` gated).
 * - Step 1: Welcome + Pick Material You dark color accent (updates live!)
 * - Step 2: Handy shortcuts + Start Guided Tour or Start Creating
 */
export const OnboardingWindow: React.FC<OnboardingWindowProps> = ({
  accentTheme,
  onChangeAccent,
  onFinish,
}) => {
  const [step, setStep] = useState(0);
  const [pos, setPos] = useState(() => ({
    x: Math.max(20, Math.round((window.innerWidth - 550) * 0.5)),
    y: Math.max(48, Math.round((window.innerHeight - 400) * 0.36)),
  }));
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - 180, Math.round(d.ox + (e.clientX - d.sx)))),
      y: Math.max(46, Math.min(window.innerHeight - 60, Math.round(d.oy + (e.clientY - d.sy)))),
    });
  };
  const onUp = () => { dragRef.current = null; };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 520,
        background: 'rgba(6, 8, 12, 0.72)',
      }}
    >
      <div
        className="px-draggable-dialog"
        style={{ left: pos.x, top: pos.y, width: 550 }}
      >
        <div
          className="win-titlebar"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onLostPointerCapture={onUp}
          title="Drag to move window"
        >
          <div className="win-titlebar-left">
            <span className="win-title-label">
              <M3AppLogo size={22} />
              <span>Welcome to PixlEdit</span>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingRight: 10 }}>
            {[0, 1].map((i) => (
              <span
                key={i}
                style={{
                  width: step === i ? 22 : 8,
                  height: 8,
                  borderRadius: 9999,
                  background: step === i ? 'var(--m3-primary)' : 'var(--m3-outline)',
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ padding: '24px 26px', minHeight: 260, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {step === 0 && (
            <div key="s0" className="m3-step-enter" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <M3AppLogo size={54} />
                <div>
                  <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                    Pick your color theme
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ps-text-dim)', marginTop: 4 }}>
                    Fast, local image editing with zero ads or accounts. Choose an accent color to tint your workspace live.
                  </div>
                </div>
              </div>

              <div className="px-m3-color-grid">
                {ACCENT_THEMES.map((t) => {
                  const active = accentTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      className={`px-m3-color-pill ${active ? 'active' : ''}`}
                      onClick={() => onChangeAccent(t.id)}
                    >
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          background: t.primary,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          color: '#0b0e14',
                        }}
                      >
                        {active && <GoogleIcon name="check" size={17} />}
                      </span>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div key="s1" className="m3-step-enter" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    background: 'var(--m3-primary-container)',
                    color: 'var(--m3-on-primary-container)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <GoogleIcon name="rocket_launch" size={26} filled />
                </div>
                <div>
                  <div style={{ fontSize: 21, fontWeight: 700 }}>Ready to create</div>
                  <div style={{ fontSize: 13, color: 'var(--ps-text-dim)' }}>
                    Handy shortcuts to remember:
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {[
                  { icon: 'save', text: 'Press Ctrl+S anytime to save projects into your local Saved Projects gallery.' },
                  { icon: 'mouse', text: 'Right-click the canvas for instant Brush Size, Hardness, and Selection controls.' },
                  { icon: 'school', text: 'Press F1 anytime for the guided tour that blurs the rest and highlights each tool.' },
                ].map((tip) => (
                  <div
                    key={tip.icon}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      padding: '10px 14px',
                      borderRadius: 14,
                      background: 'var(--m3-surface-high)',
                      fontSize: 13,
                    }}
                  >
                    <GoogleIcon name={tip.icon} size={20} color="var(--m3-primary)" />
                    <span>{tip.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="ps-modal-footer" style={{ justifyContent: 'space-between' }}>
          <div>
            {step > 0 ? (
              <button className="ps-btn" onClick={() => setStep(0)}>
                <GoogleIcon name="arrow_back" size={17} /> Back
              </button>
            ) : (
              <button className="ps-btn" onClick={() => onFinish(false)}>
                Skip
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {step === 0 ? (
              <button className="ps-btn primary" onClick={() => setStep(1)}>
                Continue <GoogleIcon name="arrow_forward" size={17} />
              </button>
            ) : (
              <>
                <button className="ps-btn tonal" onClick={() => onFinish(true)}>
                  <GoogleIcon name="school" size={17} /> Start guided tour
                </button>
                <button className="ps-btn primary" onClick={() => onFinish(false)}>
                  <GoogleIcon name="check" size={17} /> Start creating
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
