import React, { useEffect, useRef, useState } from 'react';

interface WindowTransitionProps {
  open: boolean;
  durationMs?: number;
  animateEnter?: boolean;
  children: React.ReactNode;
}

/**
 * Fade-in on open and fade-out on close. The closing snapshot stays mounted briefly,
 * and `is-closing` applies on the exact close frame (no interactive ghost frame).
 */
export const WindowTransition: React.FC<WindowTransitionProps> = ({
  open,
  durationMs = 155,
  animateEnter = true,
  children,
}) => {
  const [rendered, setRendered] = useState(open);
  const snapshotRef = useRef<React.ReactNode>(open ? children : null);

  if (open) snapshotRef.current = children;

  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    const reduced =
      document.documentElement.getAttribute('data-transitions') === 'false' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      snapshotRef.current = null;
      setRendered(false);
      return;
    }
    const timer = window.setTimeout(() => {
      snapshotRef.current = null;
      setRendered(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, durationMs]);

  const isClosing = !open && rendered;
  if (!open && !rendered) return null;
  if (!open && !snapshotRef.current) return null;

  const cls = isClosing
    ? 'px-win-transition is-closing'
    : animateEnter
      ? 'px-win-transition is-opening'
      : 'px-win-transition';

  return <div className={cls}>{open ? children : snapshotRef.current}</div>;
};
