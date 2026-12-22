import React from 'react';
import {
  Anchor,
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
  { name: 'BuildTrack ERP', tag: 'Available', active: true, icon: Building2 },
  { name: 'Tiles Showroom', tag: 'Coming Soon', active: false, icon: Grid2x2 },
  { name: 'Grocery ERP', tag: 'Coming Soon', active: false, icon: ShoppingBasket },
  { name: 'Hardware ERP', tag: 'Coming Soon', active: false, icon: Wrench },
  { name: 'Supermarket ERP', tag: 'Coming Soon', active: false, icon: Store },
  { name: 'Shoes Showroom', tag: 'Coming Soon', active: false, icon: Footprints },
  { name: 'Building Materials', tag: 'Coming Soon', active: false, icon: Layers },
  { name: 'Warehouse ERP', tag: 'Coming Soon', active: false, icon: Warehouse },
  { name: 'Garments ERP', tag: 'Coming Soon', active: false, icon: Shirt },
  { name: 'Fisheries Harbour', tag: 'Coming Soon', active: false, icon: Anchor },
];

export function EcosystemDiagram() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
            Unified SaaS Architecture
          </div>
          <div className="text-sm font-bold text-navy">
            MasTec Multi-ERP Platform Hub
          </div>
        </div>
        <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-navy">
          10 Connected ERPs
        </span>
      </div>

      {/* Central Hub */}
      <div className="mt-5 flex flex-col items-center">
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
              Identity • Billing • Governance • Cloud SaaS
            </div>
          </div>
        </div>
        {/* Connector Spine */}
        <div className="h-5 w-px bg-slate-300" />
        <div className="h-px w-[86%] bg-slate-300" />
        <div className="grid w-[86%] grid-cols-5">
          <div className="mx-auto h-3 w-px bg-slate-300" />
          <div className="mx-auto h-3 w-px bg-slate-300" />
          <div className="mx-auto h-3 w-px bg-slate-300" />
          <div className="mx-auto h-3 w-px bg-slate-300" />
          <div className="mx-auto h-3 w-px bg-slate-300" />
        </div>
      </div>

      {/* All 10 Connected ERP Nodes */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {CONNECTED_NODES.map((node) => {
          const Icon = node.icon;
          return (
            <div
              key={node.name}
              className={`flex min-h-[112px] flex-col justify-between rounded-xl border p-2.5 transition ${
                node.active
                  ? 'border-gold bg-amber-50/50 shadow-sm'
                  : 'border-slate-200 bg-canvas/80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                      node.active
                        ? 'bg-navy text-gold'
                        : 'border border-slate-200 bg-white text-navy-secondary'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide ${
                      node.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {node.tag}
                  </span>
                </div>
                <div className="mt-2 text-[11px] font-bold leading-tight text-navy">
                  {node.name}
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1">
                <a
                  href="https://mastec.store/login"
                  className="rounded border border-slate-300 bg-white py-1 text-center text-[10px] font-semibold text-navy transition hover:bg-slate-50"
                >
                  Login
                </a>
                <a
                  href="https://mastec.store/demo"
                  className="rounded bg-navy py-1 text-center text-[10px] font-bold text-white transition hover:bg-navy-secondary"
                >
                  Demo
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
