import React, { useState } from 'react';
import { UserStatus } from '../../domain/types';
import { sanitizeUrl } from '../../infrastructure/security/security';

interface AvatarProps {
  src?: string;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  status?: UserStatus;
  hasStory?: boolean;
  bgClass?: string;
}

const sizeClasses = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-10 h-10 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-20 h-20 text-2xl',
  xl: 'w-32 h-32 md:w-36 md:h-36 text-4xl',
};

const statusDotSize = {
  xs: 'w-2 h-2',
  sm: 'w-2.5 h-2.5',
  md: 'w-3 h-3',
  lg: 'w-4 h-4',
  xl: 'w-5 h-5',
};

const statusClasses: Record<UserStatus, string> = {
  [UserStatus.Online]: 'bg-emerald-500',
  [UserStatus.Away]: 'bg-amber-400',
  [UserStatus.Offline]: 'bg-slate-400',
};

const fallbackPalettes = [
  'from-blue-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-rose-600 to-pink-700',
  'from-amber-600 to-orange-700',
  'from-slate-700 to-slate-900',
  'from-cyan-600 to-sky-700',
  'from-violet-600 to-purple-700',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function pickPalette(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return fallbackPalettes[Math.abs(hash) % fallbackPalettes.length];
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt,
  size = 'md',
  status,
  hasStory = false,
  bgClass,
}) => {
  const [imgError, setImgError] = useState(false);
  const safeSrc = src ? sanitizeUrl(src) : '';
  const showImage = Boolean(safeSrc && !imgError);
  const gradient = bgClass || pickPalette(alt);
  const wrapperClass = hasStory
    ? 'p-[2.5px] bg-gradient-to-tr from-amber-400 via-rose-500 to-blue-600 rounded-full inline-flex'
    : 'inline-flex';

  return (
    <div className="relative inline-flex shrink-0">
      <div className={wrapperClass}>
        {showImage ? (
          <img
            src={safeSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`rounded-full object-cover border-2 border-white dark:border-slate-900 ${sizeClasses[size]}`}
          />
        ) : (
          <div
            aria-label={alt}
            className={`rounded-full border-2 border-white dark:border-slate-900 bg-gradient-to-br ${gradient} text-white font-display font-bold flex items-center justify-center select-none ${sizeClasses[size]}`}
          >
            {getInitials(alt)}
          </div>
        )}
      </div>
      {status && (
        <span
          className={`absolute bottom-0.5 right-0.5 block rounded-full ring-2 ring-white dark:ring-slate-900 ${statusDotSize[size]} ${statusClasses[status]}`}
          title={status}
          aria-label={`Status: ${status}`}
        />
      )}
    </div>
  );
};
