import React, { useState } from 'react';
import { getAssetUrl } from '../../utils/helpers';

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
  '2xl': 'h-20 w-20 text-xl',
};

const DOT_SIZES = {
  xs: 'h-1.5 w-1.5',
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3 w-3',
  xl: 'h-3.5 w-3.5',
  '2xl': 'h-4 w-4',
};

function getInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * User avatar with image fallback to initials and optional online indicator.
 */
export function Avatar({
  src,
  name = '',
  alt,
  size = 'md',
  online,
  className = '',
}) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(src) && !imgError;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`flex items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10 font-semibold text-primary select-none ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        }`}
      >
        {showImage ? (
          <img
            src={getAssetUrl(src)}
            alt={alt || name || 'User avatar'}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{getInitials(name || alt)}</span>
        )}
      </div>
      {typeof online === 'boolean' && (
        <span
          aria-label={online ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 block rounded-full ring-2 ring-surface ${
            DOT_SIZES[size] || DOT_SIZES.md
          } ${online ? 'bg-success' : 'bg-text-muted/40'}`}
        />
      )}
    </div>
  );
}

export default Avatar;
