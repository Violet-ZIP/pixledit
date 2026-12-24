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
 * Official Google Material Symbols Rounded icon wrapper.
 * Renders crisp Material Design 3 vector icons from Google Fonts.
 */
export const GoogleIcon: React.FC<GoogleIconProps> = ({
  name,
  size = 18,
  filled = false,
  color,
  className = '',
  style,
}) => (
  <span
    className={`material-symbols-rounded ${className}`}
    aria-hidden="true"
    style={{
      fontSize: size,
      width: size,
      height: size,
      lineHeight: 1,
      color,
      fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' ${size <= 20 ? 20 : 24}`,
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

export const M3AppLogo: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.3),
      background: 'var(--m3-primary-container)',
      color: 'var(--m3-on-primary-container)',
      border: '1px solid var(--m3-primary-border)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 800,
      fontSize: Math.round(size * 0.44),
      letterSpacing: '-0.04em',
      flexShrink: 0,
      userSelect: 'none',
    }}
  >
    Px
  </div>
);
