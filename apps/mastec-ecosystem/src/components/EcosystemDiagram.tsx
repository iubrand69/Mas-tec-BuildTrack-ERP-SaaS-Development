import React from 'react';
import {
  Anchor,
  Building2,
  Grid2x2,
  Layers,
  Shirt,
  ShoppingBasket,
  Store,
  Warehouse,
} from 'lucide-react';

const CONNECTED_NODES = [
  { name: 'BuildTrack ERP', tag: 'Available', active: true, icon: Building2 },
  { name: 'Tiles Showroom', tag: 'Coming Soon', active: false, icon: Grid2x2 },
  { name: 'Grocery & Retail', tag: 'Coming Soon', active: false, icon: ShoppingBasket },
  { name: 'Supermarket ERP', tag: 'Coming Soon', active: false, icon: Store },
  { name: 'Building Materials', tag: 'Coming Soon', active: false, icon: Layers },
  { name: 'Warehouse ERP', tag: 'Coming Soon', active: false, icon: Warehouse },
  { name: 'Garments ERP', tag: 'Coming Soon', active: false, icon: Shirt },
  { name: 'Fisheries Harbour', tag: 'Coming Soon', active: false, icon: Anchor },
];

export function EcosystemDiagram() {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl">
      <div className="flex flex-col items-center justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
            Unified Cloud Architecture
          </div>
          <div className="text-sm font-bold text-navy">
            MasTec Multi-ERP Platform Hub
          </div>
        </div>
        <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-navy">
          10 Industry Verticals
        </span>
      </div>

      {/* Central Hub */}
      <div className="my-5 flex flex-col items-center">
        <div className="flex items-center gap-3 rounded-xl border border-navy bg-navy px-5 py-3 text-white shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mastec-logo.png"
            alt="MasTec Hub"
            className="h-7 w-auto object-contain"
          />
          <div>
            <div className="text-xs font-extrabold tracking-wider text-gold">
              MASTEC ECOSYSTEM CORE
            </div>
            <div className="text-[11px] text-slate-300">
              Identity • Billing • Governance • Cloud Infrastructure
            </div>
          </div>
        </div>
        <div className="h-5 w-px bg-slate-300" />
        <div className="h-px w-4/5 bg-slate-300" />
      </div>

      {/* Connected ERP Spokes */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {CONNECTED_NODES.map((node) => {
          const Icon = node.icon;
          return (
            <div
              key={node.name}
              className={`rounded-xl border p-3 transition ${
                node.active
                  ? 'border-gold bg-amber-50/40 shadow-sm'
                  : 'border-slate-200 bg-canvas/70'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                    node.active
                      ? 'bg-navy text-gold'
                      : 'bg-white text-slate-500 border border-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                    node.active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {node.tag}
                </span>
              </div>
              <div className="mt-2.5 text-xs font-bold text-navy">{node.name}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
