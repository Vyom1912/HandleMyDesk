import React, { useState } from 'react';

/**
 * The office's custom logo when uploaded, or the signature HandleMyDesk stacked emblem
 * ("Handle / My / Desk") matching the app's icon.
 */
export const BrandMark: React.FC<{
  brand: { name: string; logoUrl?: string } | null;
  size?: 'sm' | 'lg';
  className?: string;
}> = ({ brand, size = 'lg', className = '' }) => {
  const [broken, setBroken] = useState(false);
  const box = size === 'lg' ? 'h-10 max-w-[180px]' : 'h-6 pointer-fine:h-5 max-w-[96px]';
  if (brand?.logoUrl && !broken) {
    return (
      <img
        src={brand.logoUrl}
        alt={`${brand.name} logo`}
        onError={() => setBroken(true)}
        className={`${box} w-auto object-contain object-left ${className}`}
      />
    );
  }

  if (size === 'lg') {
    return (
      <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-[10px] bg-[#1c1c1f] border border-white/10 shadow-sm flex flex-col items-start justify-center px-1.5 leading-[0.95] font-bold tracking-tight shrink-0"
        >
          <span className="text-[9px] text-white">Handle</span>
          <span className="text-[9px] text-[#6093fa]">My</span>
          <span className="text-[9px] text-white">Desk</span>
        </span>
        <span className="text-base font-semibold tracking-tight text-fg">
          Handle<span className="text-accent-ink">My</span>Desk
        </span>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`w-7 h-7 pointer-fine:w-6 pointer-fine:h-6 rounded-[7px] bg-[#1c1c1f] border border-white/10 shadow-xs flex flex-col items-start justify-center px-1 leading-[0.92] font-bold tracking-tight shrink-0 select-none ${className}`}
    >
      <span className="text-[6.5px] pointer-fine:text-[5.5px] text-white">Handle</span>
      <span className="text-[6.5px] pointer-fine:text-[5.5px] text-[#6093fa]">My</span>
      <span className="text-[6.5px] pointer-fine:text-[5.5px] text-white">Desk</span>
    </span>
  );
};
