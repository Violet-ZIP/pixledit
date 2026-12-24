import React, { useState } from 'react';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Lightweight Material Design 3 Skeleton Loader Block.
 * Automatically stays calm & zero-GPU-cost when shadows/transitions are turned off.
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 14,
  radius = 8,
  style,
  className = '',
}) => (
  <span
    aria-hidden="true"
    className={`px-skeleton ${className}`}
    style={{
      width,
      height,
      borderRadius: radius,
      ...style,
    }}
  />
);

/**
 * Skeleton placeholder grid for the Home Saved Media & Projects library.
 */
export const MediaGridSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="px-media-grid" aria-label="Loading saved projects">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="px-media-card" style={{ pointerEvents: 'none' }}>
        <Skeleton width="100%" height={142} radius={0} />
        <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 9 }}>
          <Skeleton width="72%" height={15} radius={6} />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <Skeleton width="48%" height={11} radius={6} />
            <Skeleton width="28%" height={11} radius={6} />
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <Skeleton width="100%" height={30} radius={9999} />
            <Skeleton width={34} height={30} radius={9999} style={{ flexShrink: 0 }} />
            <Skeleton width={34} height={30} radius={9999} style={{ flexShrink: 0 }} />
          </div>
        </div>
      </div>
    ))}
  </div>
);

/**
 * Saved project thumbnail that smoothly displays a skeleton until the preview image decodes.
 */
export const ThumbnailWithSkeleton: React.FC<{
  src: string;
  alt: string;
}> = ({ src, alt }) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {!loaded && (
        <Skeleton
          width="100%"
          height="100%"
          radius={0}
          style={{ position: 'absolute', inset: 0 }}
        />
      )}
      <img
        src={src}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        style={{ opacity: loaded ? 1 : 0 }}
      />
    </div>
  );
};
