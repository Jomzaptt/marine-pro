import React, { useEffect, useMemo, useState } from 'react';
import { getImageCandidateChain } from '../services/marineApi';

interface IllustrationProps {
  motif?: string;
  className?: string;
  strokeColor?: string;
}

/**
 * Fine-line 19th-century Naturalist Copperplate Vector Engravings
 * Guarantees zero broken-image icons even completely offline or for unphotographed abyssal species.
 */
export const CopperplateMotif: React.FC<IllustrationProps> = ({
  motif = 'shell',
  className = 'w-10 h-10',
  strokeColor = '#6E5A44',
}) => {
  const renderPaths = () => {
    switch (motif) {
      case 'sponge':
        return (
          <>
            <path d="M18 8 C22 6, 26 6, 30 8 L28 38 C26 41, 22 41, 20 38 Z" fill="none" stroke={strokeColor} strokeWidth="1.4" />
            <ellipse cx="24" cy="8" rx="6" ry="2.2" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M19 14 H29 M19 20 H29 M19.5 26 H28.5 M20 32 H28 M22 8 V39 M26 8 V39" stroke={strokeColor} strokeWidth="0.8" opacity="0.7" />
            <path d="M21 39 L18 44 M24 40 L24 45 M27 39 L30 44" stroke={strokeColor} strokeWidth="0.9" />
          </>
        );
      case 'jelly':
        return (
          <>
            <path d="M11 22 C11 11, 37 11, 37 22 C33 20, 28 23, 24 21 C20 23, 15 20, 11 22 Z" fill="none" stroke={strokeColor} strokeWidth="1.5" />
            <path d="M16 15 C20 12, 28 12, 32 15" stroke={strokeColor} strokeWidth="0.8" opacity="0.6" />
            <path d="M16 22 C15 29, 18 35, 15 43 M21 22 C23 30, 19 37, 22 44 M27 22 C25 30, 29 36, 26 44 M32 22 C34 29, 30 35, 33 43" fill="none" stroke={strokeColor} strokeWidth="1.1" strokeLinecap="round" />
          </>
        );
      case 'comb':
        return (
          <>
            <ellipse cx="24" cy="23" rx="10" ry="14" fill="none" stroke={strokeColor} strokeWidth="1.4" />
            <path d="M20 10 C17 18, 17 28, 20 36 M28 10 C31 18, 31 28, 28 36" fill="none" stroke={strokeColor} strokeWidth="1" strokeDasharray="2 2" />
            <path d="M14 25 C8 32, 8 40, 13 44 M34 25 C40 32, 40 40, 35 44" fill="none" stroke={strokeColor} strokeWidth="1" />
          </>
        );
      case 'nautilus':
        return (
          <>
            <path d="M26 36 C15 36, 9 28, 10 18 C11 10, 19 6, 27 8 C34 10, 38 17, 36 24 C34 29, 28 31, 24 29 C20 27, 19 22, 22 19 C24 17, 27 18, 27 21" fill="none" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M23 18 L14 12 M21 21 L10 21 M22 25 L14 31 M26 26 L24 36 M30 24 L36 26" stroke={strokeColor} strokeWidth="0.85" opacity="0.65" />
          </>
        );
      case 'crab':
        return (
          <>
            <ellipse cx="24" cy="25" rx="9" ry="7" fill="none" stroke={strokeColor} strokeWidth="1.5" />
            <path d="M17 19 C12 14, 11 9, 15 8 C18 8, 18 12, 16 14 M31 19 C36 14, 37 9, 33 8 C30 8, 30 12, 32 14" fill="none" stroke={strokeColor} strokeWidth="1.3" />
            <path d="M15 23 L7 20 M15 26 L6 27 M16 29 L9 35 M33 23 L41 20 M33 26 L42 27 M32 29 L39 35" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" />
          </>
        );
      case 'fish':
        return (
          <>
            <path d="M7 24 C14 15, 28 15, 35 24 C28 33, 14 33, 7 24 Z" fill="none" stroke={strokeColor} strokeWidth="1.5" />
            <path d="M35 24 L42 17 L40 24 L42 31 Z" fill="none" stroke={strokeColor} strokeWidth="1.3" />
            <path d="M19 17 L24 11 L27 17" fill="none" stroke={strokeColor} strokeWidth="1.1" />
            <circle cx="14" cy="22.5" r="1.6" fill={strokeColor} />
            <path d="M18 20 C20 23, 20 25, 18 28" fill="none" stroke={strokeColor} strokeWidth="1" />
          </>
        );
      case 'star':
        return (
          <>
            <polygon points="24,7 28,19 41,19 30,27 34,39 24,31 14,39 18,27 7,19 20,19" fill="none" stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="3" fill="none" stroke={strokeColor} strokeWidth="0.9" />
          </>
        );
      case 'worm':
      case 'ribbon':
        return (
          <>
            <path d="M10 37 C8 28, 18 28, 18 20 C18 12, 29 10, 33 17 C37 24, 28 32, 37 37" fill="none" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M30 13 L35 8 M33 15 L39 13 M33 18 L39 18" stroke={strokeColor} strokeWidth="1.1" strokeLinecap="round" />
          </>
        );
      case 'kelp':
      case 'seagrass':
        return (
          <>
            <path d="M24 42 C22 32, 26 22, 23 8" fill="none" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M24 15 C31 11, 35 14, 30 19 C27 21, 24 18, 24 18" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M23 23 C15 19, 12 22, 17 27 C20 29, 23 26, 23 26" fill="none" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M24 31 C32 27, 35 31, 29 35 C26 37, 24 34, 24 34" fill="none" stroke={strokeColor} strokeWidth="1.2" />
          </>
        );
      case 'armor':
      case 'bear':
        return (
          <>
            <rect x="15" y="13" width="18" height="24" rx="7" fill="none" stroke={strokeColor} strokeWidth="1.4" />
            <path d="M15 19 H33 M15 25 H33 M15 31 H33" stroke={strokeColor} strokeWidth="1" />
            <path d="M19 13 L16 7 M24 13 L24 6 M29 13 L32 7" stroke={strokeColor} strokeWidth="1.1" strokeLinecap="round" />
          </>
        );
      case 'arrow':
        return (
          <>
            <path d="M24 6 L27 14 L26 38 L30 42 L18 42 L22 38 L21 14 Z" fill="none" stroke={strokeColor} strokeWidth="1.3" />
            <path d="M21 22 L14 27 L21 29 M27 22 L34 27 L27 29" fill="none" stroke={strokeColor} strokeWidth="1.1" />
          </>
        );
      default:
        return (
          <>
            <path d="M24 9 C14 10, 9 19, 12 31 L24 39 L36 31 C39 19, 34 10, 24 9 Z" fill="none" stroke={strokeColor} strokeWidth="1.4" />
            <path d="M24 39 L16 14 M24 39 L24 10 M24 39 L32 14" stroke={strokeColor} strokeWidth="0.95" opacity="0.75" />
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle
        cx="24"
        cy="24"
        r="21"
        fill="none"
        stroke={strokeColor}
        strokeWidth="0.6"
        strokeDasharray="2 2"
        opacity="0.45"
      />
      {renderPaths()}
    </svg>
  );
};

interface SmartSpecimenImageProps {
  primaryUrl?: string;
  fallbackUrls?: string[];
  motif?: string;
  alt: string;
  className?: string;
  iconClassName?: string;
  onLoadedUrl?: (url: string) => void;
}

/**
 * Resilient Specimen Image Frame:
 * Automatically steps through [local static WebP/JPG -> direct CDN -> wsrv.nl edge proxy -> Copperplate vector engraving]
 */
export const SmartSpecimenImage: React.FC<SmartSpecimenImageProps> = ({
  primaryUrl,
  fallbackUrls = [],
  motif,
  alt,
  className = 'w-full h-full object-cover',
  iconClassName = 'w-10 h-10',
  onLoadedUrl,
}) => {
  const candidates = useMemo(() => {
    const list: string[] = [];
    for (const u of [primaryUrl, ...fallbackUrls]) {
      for (const c of getImageCandidateChain(u)) {
        if (!list.includes(c)) list.push(c);
      }
    }
    return list;
  }, [primaryUrl, fallbackUrls.join('|')]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [candidates.join('|')]);

  if (idx >= candidates.length || candidates.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#EAE1D0]/70">
        <CopperplateMotif motif={motif} className={iconClassName} />
      </div>
    );
  }

  const currentSrc = candidates[idx];

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      className={className}
      onLoad={() => onLoadedUrl?.(currentSrc)}
      onError={() => setIdx((prev) => prev + 1)}
    />
  );
};
