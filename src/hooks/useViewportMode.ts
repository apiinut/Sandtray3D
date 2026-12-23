import { useEffect, useState } from 'react';

export interface ViewportMode {
  /** Phones in portrait (<768px wide) OR phones in landscape (<=520px tall) */
  isCompact: boolean;
  /** Compact device currently held in landscape orientation */
  isLandscapeCompact: boolean;
}

function readViewportMode(): ViewportMode {
  if (typeof window === 'undefined') {
    return { isCompact: false, isLandscapeCompact: false };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isCompact = w < 768 || h <= 520;
  const isLandscapeCompact = isCompact && w >= 560 && w > h;
  return { isCompact, isLandscapeCompact };
}

export function useViewportMode(): ViewportMode {
  const [mode, setMode] = useState<ViewportMode>(readViewportMode);

  useEffect(() => {
    const update = () => {
      const next = readViewportMode();
      setMode((prev) =>
        prev.isCompact === next.isCompact && prev.isLandscapeCompact === next.isLandscapeCompact
          ? prev
          : next
      );
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return mode;
}
