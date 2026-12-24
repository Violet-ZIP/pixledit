import React, { useEffect, useRef, useState } from 'react';
import { bootRustWasmEngine, WasmBootStats } from '../engine/rustWasm';
import { listSavedMedia, SavedMediaSummary } from '../engine/localVault';
import { hasUsedBeforeCookie, loadAppSettings } from '../types/settings';
import { GoogleIcon, M3AppLogo } from './GoogleIcon';

export interface BootResult {
  wasm: WasmBootStats;
  savedMedia: SavedMediaSummary[];
  isFirstTimeEver: boolean;
}

interface SplashScreenProps {
  onLoaded: (result: BootResult) => void;
}

/**
 * Seamless Material 3 Dark boot loader:
 * - Covers the viewport immediately with the exact saved dark surface (zero color flash).
 * - On fast loads (< 160ms), fades smoothly straight into the workspace with ZERO jarring splash card flash.
 * - On first-ever launch or heavier loads (>= 160ms), smoothly shows the loading card, holds it calmly
 *   for at least 480ms once shown so it never flashes, and fades out seamlessly without a jarring "Ready" blink.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onLoaded }) => {
  const isFirstEver = !hasUsedBeforeCookie();
  const [showCard, setShowCard] = useState<boolean>(isFirstEver);
  const [progress, setProgress] = useState<number>(12);
  const [status, setStatus] = useState<string>('Loading color settings…');
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  useEffect(() => {
    let cancelled = false;
    let cardShownAt = isFirstEver ? performance.now() : 0;

    const revealTimer = isFirstEver
      ? 0
      : window.setTimeout(() => {
          if (!cancelled) {
            cardShownAt = performance.now();
            setShowCard(true);
          }
        }, 160);

    const runBoot = async () => {
      // 1. Apply saved color theme & visual preferences behind the solid surface backdrop
      const savedSettings = loadAppSettings();
      const root = document.documentElement;
      root.setAttribute('data-accent', savedSettings.accentTheme);
      root.setAttribute('data-shadows', String(savedSettings.enableShadows));
      root.setAttribute('data-transitions', String(savedSettings.enableSmoothTransitions));
      root.setAttribute('data-checker', savedSettings.checkerSize);
      setProgress(24);

      // 2. Boot image engine
      let wasmStats: WasmBootStats;
      try {
        setStatus('Loading image engine…');
        wasmStats = await bootRustWasmEngine((stage, pct) => {
          if (cancelled) return;
          setStatus(stage);
          setProgress(24 + Math.round(pct * 0.42));
        });
      } catch {
        wasmStats = {
          loaded: false,
          version: 0,
          binaryBytes: 0,
          blendModesReady: 27,
          fetchMs: 0,
          compileMs: 0,
          initMs: 0,
        };
      }
      if (cancelled) return;

      // 3. Load local saved media library
      setStatus('Loading saved projects…');
      setProgress(70);
      const savedMedia = await listSavedMedia();
      if (cancelled) return;

      if (savedMedia.length > 0) {
        if (savedMedia.length >= 6 && !cardShownAt) {
          cardShownAt = performance.now();
          setShowCard(true);
        }
        for (let i = 0; i < savedMedia.length; i++) {
          if (cancelled) return;
          setStatus(`Loading projects (${i + 1} / ${savedMedia.length})…`);
          setProgress(70 + Math.round(((i + 1) / savedMedia.length) * 28));
          const img = new Image();
          img.src = savedMedia[i].thumbnailDataUrl;
          try {
            if (img.decode) await img.decode();
          } catch {
            // ignore broken thumbnail
          }
        }
      } else if (isFirstEver) {
        setStatus('Preparing workspace…');
        setProgress(94);
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      }

      if (cancelled) return;
      if (revealTimer) window.clearTimeout(revealTimer);
      setProgress(100);

      // If the splash card was shown, ensure it stays calm for at least 520ms total so it NEVER flashes!
      // If it loaded in < 160ms and the card never appeared, finish immediately with zero splash flash!
      const elapsedSinceCard = cardShownAt ? performance.now() - cardShownAt : 0;
      const minHoldRemaining = cardShownAt ? Math.max(0, 520 - elapsedSinceCard) : 0;

      const finish = () => {
        if (!cancelled) {
          onLoadedRef.current({ wasm: wasmStats, savedMedia, isFirstTimeEver: isFirstEver });
        }
      };

      if (minHoldRemaining > 0) {
        finishTimer = window.setTimeout(finish, Math.round(minHoldRemaining));
      } else {
        finish();
      }
    };

    let finishTimer = 0;
    runBoot();
    return () => {
      cancelled = true;
      if (revealTimer) window.clearTimeout(revealTimer);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [isFirstEver]);

  return (
    <div className="px-gimp-splash-backdrop">
      {showCard && (
        <div className="px-gimp-splash px-splash-card-fade">
          <div className="px-gimp-splash-art">
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <M3AppLogo size={50} />
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.05 }}>
                  PixlEdit
                </div>
                <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>
                  Local image studio
                </div>
              </div>
            </div>

            <div style={{ fontSize: 13, opacity: 0.8 }}>
              Fast, free, and 100% local in your browser
            </div>
          </div>

          <div style={{ padding: '18px 24px 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--ps-text)' }}>
              <span>{status}</span>
              <span style={{ color: 'var(--ps-text-dim)', fontVariantNumeric: 'tabular-nums' }}>{progress}%</span>
            </div>
            <div className="px-m3-progress-track">
              <div className="px-m3-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface FileProgressOverlayProps {
  title: string;
  status: string;
  progress: number;
}

/**
 * Clean Material 3 progress bar popup when loading heavy/4K images or large projects.
 */
export const FileProgressOverlay: React.FC<FileProgressOverlayProps> = ({ title, status, progress }) => (
  <div className="px-file-progress-backdrop">
    <div className="px-file-progress-box">
      <div className="win-titlebar" style={{ cursor: 'default' }}>
        <div className="win-titlebar-left">
          <span className="win-title-label">
            <GoogleIcon name="folder_open" size={16} color="var(--m3-primary)" />
            <span>{title}</span>
          </span>
        </div>
      </div>
      <div style={{ padding: '20px 22px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400 }}>{status}</span>
          <span style={{ color: 'var(--ps-text-dim)', fontVariantNumeric: 'tabular-nums' }}>{Math.round(progress)}%</span>
        </div>
        <div className="px-m3-progress-track">
          <div className="px-m3-progress-fill" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      </div>
    </div>
  </div>
);
