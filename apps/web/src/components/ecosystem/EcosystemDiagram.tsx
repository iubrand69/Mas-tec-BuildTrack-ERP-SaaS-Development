import React from 'react';
import {
  Anchor,
  ArrowUpRight,
  Building2,
  Footprints,
  Grid2x2,
  Layers,
  Shirt,
  ShoppingBasket,
  Store,
  Warehouse,
  Wrench,
} from 'lucide-react';

const CONNECTED_NODES = [
  { name: 'BuildTrack ERP', category: 'Construction', status: 'Available', active: true, icon: Building2 },
  { name: 'Tiles Showroom', category: 'Surfaces & Sanitary', status: 'Coming Soon', active: false, icon: Grid2x2 },
  { name: 'Grocery ERP', category: 'Retail & Kirana', status: 'Coming Soon', active: false, icon: ShoppingBasket },
  { name: 'Hardware ERP', category: 'Tools & Electricals', status: 'Coming Soon', active: false, icon: Wrench },
  { name: 'Supermarket ERP', category: 'Multi-Counter Retail', status: 'Coming Soon', active: false, icon: Store },
  { name: 'Shoes Showroom', category: 'Footwear Matrix', status: 'Coming Soon', active: false, icon: Footprints },
  { name: 'Building Materials', category: 'Cement & Steel', status: 'Coming Soon', active: false, icon: Layers },
  { name: 'Warehouse ERP', category: '3PL & Logistics', status: 'Coming Soon', active: false, icon: Warehouse },
  { name: 'Garments ERP', category: 'Apparel & Fashion', status: 'Coming Soon', active: false, icon: Shirt },
  { name: 'Fisheries Harbour', category: 'B2B Cold-Chain', status: 'Coming Soon', active: false, icon: Anchor },
];

export function EcosystemDiagram({
  buildTrackHref = '/demo',
}: {
  buildTrackHref?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-8">
      {/* Subtle radial accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-44 w-80 -translate-x-1/2 rounded-full bg-gradient-to-b from-[#635BFF]/12 to-transparent blur-2xl dark:from-[#8B7CFF]/15"
      />

      {/* Central MasTec Ecosystem Core */}
      <div className="relative flex flex-col items-center">
        <div className="flex items-center gap-3 rounded-2xl border border-[#635BFF]/30 bg-gradient-to-r from-[#101A2B] to-[#182238] px-5 py-3.5 text-white shadow-lg dark:border-[#8B7CFF]/40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mastec-logo.png"
            alt="MasTec Core"
            className="h-7 w-auto object-contain"
          />
          <div>
            <div className="text-xs font-extrabold tracking-wider text-[#DFC487]">
              MASTEC ECOSYSTEM CORE
            </div>
            <div className="text-[11px] text-slate-300">
              Identity • Billing • Multi-Tenant Governance • Cloud APIs
            </div>
          </div>
        </div>

        {/* Clean Spine */}
        <div className="h-5 w-px bg-[var(--border-default)]" />
        <div className="hidden h-px w-[84%] bg-[var(--border-default)] sm:block" />
        <div className="hidden w-[84%] grid-cols-5 sm:grid">
          <div className="mx-auto h-3 w-px bg-[var(--border-default)]" />
          <div className="mx-auto h-3 w-px bg-[var(--border-default)]" />
          <div className="mx-auto h-3 w-px bg-[var(--border-default)]" />
          <div className="mx-auto h-3 w-px bg-[var(--border-default)]" />
          <div className="mx-auto h-3 w-px bg-[var(--border-default)]" />
        </div>
      </div>

      {/* 10 Connected Product Categories */}
      <div className="relative mt-2 grid grid-cols-2 gap-2.5 sm:mt-0 sm:grid-cols-3 md:grid-cols-5">
        {CONNECTED_NODES.map((node) => {
          const Icon = node.icon;
          const inner = (
            <div
              className={`flex h-full flex-col justify-between rounded-xl border p-3 transition ${
                node.active
                  ? 'border-[#635BFF]/45 bg-[#635BFF]/[0.05] hover:border-[#635BFF] dark:border-[#8B7CFF]/50 dark:bg-[#8B7CFF]/[0.08]'
                  : 'border-[var(--border-default)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    node.active
                      ? 'bg-[#635BFF] text-white dark:bg-[#8B7CFF] dark:text-[#090D1B]'
                      : 'bg-[var(--bg-card)] text-[var(--text-secondary)] ring-1 ring-[var(--border-default)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                    node.active
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'bg-[var(--bg-muted)] text-[var(--text-muted)]'
                  }`}
                >
                  {node.active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                  {node.status}
                </span>
              </div>

              <div className="mt-2.5">
                <div className="flex items-center justify-between gap-1 text-xs font-bold text-[var(--text-primary)]">
                  <span className="truncate">{node.name}</span>
                  {node.active && <ArrowUpRight className="h-3 w-3 shrink-0 text-[#635BFF] dark:text-[#8B7CFF]" />}
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                  {node.category}
                </div>
              </div>
            </div>
          );

          if (node.active) {
            return (
              <a key={node.name} href={buildTrackHref} className="block">
                {inner}
              </a>
            );
          }

          return <div key={node.name}>{inner}</div>;
        })}
      </div>
    </div>
  );
}
