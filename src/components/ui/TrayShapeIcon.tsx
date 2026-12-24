import type { TrayShapeId } from '../../types/sandtray';

interface TrayShapeIconProps {
  shape: TrayShapeId;
  className?: string;
}

export function TrayShapeIcon({ shape, className = 'h-4 w-4' }: TrayShapeIconProps) {
  switch (shape) {
    case 'standard':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <rect x="2" y="5.5" width="20" height="13" rx="1.5" />
          <rect x="4.5" y="8" width="15" height="8" rx="0.5" strokeWidth="1.2" fill="#41B6E6" fillOpacity="0.3" />
        </svg>
      );
    case 'rectangle':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
        </svg>
      );
    case 'square':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
        </svg>
      );
    case 'circle':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
          <circle cx="12" cy="12" r="8.5" />
        </svg>
      );
    case 'hexagon':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className={className}>
          <polygon points="21,12 16.5,19.8 7.5,19.8 3,12 7.5,4.2 16.5,4.2" />
        </svg>
      );
    case 'octagon':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className={className}>
          <polygon points="8.3,3.5 15.7,3.5 20.5,8.3 20.5,15.7 15.7,20.5 8.3,20.5 3.5,15.7 3.5,8.3" />
        </svg>
      );
  }
}
