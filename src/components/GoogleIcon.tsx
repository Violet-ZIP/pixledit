import React from 'react';

interface GoogleIconProps {
  name: string;
  size?: number;
  filled?: boolean;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Official Google Material Symbols Rounded icon wrapper (Material Design 3).
 * Slightly larger baseline (+2px) and scales smoothly with `--ui-scale`.
 */
export const GoogleIcon: React.FC<GoogleIconProps> = ({
  name,
  size = 18,
  filled = false,
  color,
  className = '',
  style,
}) => {
  const bumped = size + 2;
  const scaled = `calc(${bumped}px * var(--ui-scale, 1))`;
  return (
    <span
      className={`material-symbols-rounded ${className}`}
      aria-hidden="true"
      style={{
        fontSize: scaled,
        width: scaled,
        height: scaled,
        lineHeight: 1,
        color,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' ${bumped <= 20 ? 20 : 24}`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        userSelect: 'none',
        ...style,
      }}
    >
      {name}
    </span>
  );
};

export const M3AppLogo: React.FC<{ size?: number }> = ({ size = 32 }) => {
  const scaled = `calc(${size}px * var(--ui-scale, 1))`;
  return (
    <div
      style={{
        width: scaled,
        height: scaled,
        borderRadius: Math.round(size * 0.3),
        background: 'var(--m3-primary-container)',
        color: 'var(--m3-on-primary-container)',
        border: '1px solid var(--m3-primary-border)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: `calc(${Math.round(size * 0.44)}px * var(--ui-scale, 1))`,
        letterSpacing: '-0.04em',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      Px
    </div>
  );
};
