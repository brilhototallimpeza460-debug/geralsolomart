import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';

export const DEFAULT_SOLOMART_LOGO = '/assets/aistudio/IMG-20261204-WA0002_0b050d1e.jpg';

interface BrandMarkProps {
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  darkBg?: boolean;
}

export function BrandMark({ logoUrl, size = 'md', darkBg = false }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedSrc = logoUrl?.trim() || DEFAULT_SOLOMART_LOGO;

  useEffect(() => {
    setImgError(false);
  }, [resolvedSrc]);

  const dims =
    size === 'sm' ? 'h-10 w-12' : size === 'lg' ? 'h-16 w-20' : 'h-12 w-14';

  if (resolvedSrc && !imgError) {
    return (
      <img
        src={resolvedSrc}
        alt="Logótipo oficial SOLOMART COMERCIAL (SU), LDA"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded-lg object-contain bg-white p-0.5 border border-slate-200/90 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-lg flex items-center justify-center shrink-0 ${
        darkBg ? 'bg-white text-[#0B1F3A]' : 'bg-[#0B1F3A] text-white'
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
        <rect x="4" y="8" width="14" height="24" rx="2" fill="currentColor" opacity="0.92" />
        <path d="M22 14L35 8V32H22V14Z" fill="#EA580C" />
        <rect x="8" y="13" width="6" height="3" fill={darkBg ? '#0B1F3A' : '#FFFFFF'} />
        <rect x="8" y="19" width="6" height="3" fill={darkBg ? '#0B1F3A' : '#FFFFFF'} />
        <rect x="8" y="25" width="6" height="3" fill={darkBg ? '#0B1F3A' : '#FFFFFF'} />
      </svg>
    </div>
  );
}

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = '', fallbackTitle }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1F3A] to-[#16345E] text-white p-6 text-center ${className}`}
      >
        <Building2 className="w-8 h-8 text-orange-400 mb-2" />
        {fallbackTitle && (
          <span className="text-xs font-medium text-slate-200 max-w-[200px] truncate">
            {fallbackTitle}
          </span>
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
}
