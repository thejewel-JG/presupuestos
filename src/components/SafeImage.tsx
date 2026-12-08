import React, { useState } from 'react';
import { Image as ImageIcon, User } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackType?: 'avatar' | 'photo';
  fallbackLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackType = 'photo',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant ${className}`}
      >
        {fallbackType === 'avatar' ? (
          <User className="w-4 h-4" />
        ) : (
          <div className="flex flex-col items-center gap-1 p-2 text-center">
            <ImageIcon className="w-5 h-5 text-light-primary" />
            {fallbackLabel && (
              <span className="font-label text-label-sm">{fallbackLabel}</span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
