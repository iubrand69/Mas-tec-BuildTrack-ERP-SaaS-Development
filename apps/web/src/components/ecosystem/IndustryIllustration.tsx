import React from 'react';
import type { ErpProduct } from './data';

export function IndustryIllustration({ iconKey }: { iconKey: ErpProduct['iconKey'] }) {
  switch (iconKey) {
    case 'building':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <rect x="14" y="22" width="26" height="42" rx="4" className="fill-[#635BFF]/15 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" />
          <rect x="46" y="10" width="32" height="54" rx="4" className="fill-[#635BFF]/25 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" />
          <rect x="84" y="30" width="22" height="34" rx="4" className="fill-amber-500/20 stroke-amber-500" strokeWidth="1.5" />
          <path d="M54 20h16M54 28h16M54 36h16M21 32h12M21 40h12" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <rect x="22" y="14" width="22" height="20" rx="3" className="fill-[#635BFF]/20 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" />
          <rect x="49" y="14" width="22" height="20" rx="3" className="fill-sky-500/15 stroke-sky-500" strokeWidth="1.5" />
          <rect x="76" y="14" width="22" height="20" rx="3" className="fill-[#635BFF]/10 stroke-[#635BFF]/60" strokeWidth="1.5" />
          <rect x="22" y="39" width="22" height="20" rx="3" className="fill-sky-500/15 stroke-sky-500" strokeWidth="1.5" />
          <rect x="49" y="39" width="22" height="20" rx="3" className="fill-[#635BFF]/20 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" />
          <rect x="76" y="39" width="22" height="20" rx="3" className="fill-amber-500/15 stroke-amber-500" strokeWidth="1.5" />
        </svg>
      );
    case 'shoppingBasket':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <path d="M28 30h64l-8 28H36l-8-28Z" className="fill-emerald-500/15 stroke-emerald-500" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M44 30l10-14M76 30L66 16" className="stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="52" cy="44" r="4" className="fill-amber-400" />
          <circle cx="67" cy="44" r="4" className="fill-emerald-500" />
        </svg>
      );
    case 'wrench':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <path d="M42 48l28-28a9 9 0 0 1 12 2l-6 6 5 5 6-6a9 9 0 0 1-11 12L48 54a4.5 4.5 0 0 1-6-6Z" className="fill-[#635BFF]/20 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="26" y="18" width="18" height="8" rx="3" className="fill-amber-500/20 stroke-amber-500" strokeWidth="1.5" />
        </svg>
      );
    case 'store':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <path d="M24 26l6-12h60l6 12H24Z" className="fill-[#635BFF]/25 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="28" y="26" width="64" height="32" rx="3" className="fill-sky-500/10 stroke-sky-500" strokeWidth="1.5" />
          <rect x="48" y="38" width="24" height="20" rx="2" className="fill-[#635BFF]/20 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" />
        </svg>
      );
    case 'footprints':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <rect x="26" y="20" width="68" height="34" rx="6" className="fill-[#635BFF]/10 stroke-[#635BFF]/50" strokeWidth="1.5" />
          <path d="M36 42c6-10 16-14 28-8l18 8H36Z" className="fill-[#635BFF]/25 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'layers':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <path d="M60 14L94 28 60 42 26 28 60 14Z" className="fill-[#635BFF]/25 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M26 38l34 14 34-14M26 48l34 14 34-14" className="stroke-amber-500" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'warehouse':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <path d="M22 30L60 14l38 16v28H22V30Z" className="fill-[#635BFF]/15 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="38" y="38" width="18" height="20" rx="2" className="fill-amber-500/20 stroke-amber-500" strokeWidth="1.5" />
          <rect x="64" y="38" width="18" height="20" rx="2" className="fill-sky-500/20 stroke-sky-500" strokeWidth="1.5" />
        </svg>
      );
    case 'shirt':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <path d="M44 18l16 6 16-6 14 10-8 10-6-4v24H44V34l-6 4-8-10 14-10Z" className="fill-[#8B7CFF]/20 stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'anchor':
      return (
        <svg viewBox="0 0 120 72" className="h-14 w-full" fill="none" aria-hidden="true">
          <circle cx="60" cy="20" r="5" className="stroke-sky-500" strokeWidth="1.8" />
          <path d="M60 25v27M48 33h24M38 42c2 10 11 16 22 16s20-6 22-16" className="stroke-[#635BFF] dark:stroke-[#8B7CFF]" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24 62c8-3 16-3 24 0s16 3 24 0 16-3 24 0" className="stroke-sky-400" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}
