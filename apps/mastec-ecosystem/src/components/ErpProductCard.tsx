import React from 'react';
import {
  Anchor,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Footprints,
  Grid2x2,
  Layers,
  Shirt,
  ShoppingBasket,
  Store,
  Warehouse,
  Wrench,
} from 'lucide-react';
import type { ErpProduct } from '@/data/ecosystem';

const ICON_MAP = {
  building: Building2,
  grid: Grid2x2,
  shoppingBasket: ShoppingBasket,
  wrench: Wrench,
  store: Store,
  footprints: Footprints,
  layers: Layers,
  warehouse: Warehouse,
  shirt: Shirt,
  anchor: Anchor,
} as const;

export function ErpProductCard({ product }: { product: ErpProduct }) {
  const Icon = ICON_MAP[product.iconKey];
  const isAvailable = product.status === 'AVAILABLE';

  return (
    <article
      className={`flex h-full flex-col justify-between rounded-2xl border p-6 transition ${
        isAvailable
          ? 'border-gold/70 bg-white shadow-lg ring-1 ring-gold/25'
          : 'border-slate-200 bg-white shadow-sm hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${
              isAvailable
                ? 'bg-navy text-gold shadow-sm'
                : 'border border-slate-200 bg-canvas text-navy-secondary'
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
          {isAvailable ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              AVAILABLE
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600 ring-1 ring-slate-200">
              <Clock className="h-3 w-3" />
              COMING SOON
            </span>
          )}
        </div>

        <div className="mt-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-gold-dark">
            {product.industry}
          </div>
          <h3 className="mt-1 text-lg font-extrabold text-navy">{product.name}</h3>
          <p className="text-xs font-medium text-slate-500">{product.subtitle}</p>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {product.description}
        </p>

        <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4">
          {product.features.map((feat) => (
            <li key={feat} className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  isAvailable ? 'text-gold-dark' : 'text-slate-400'
                }`}
              />
              <span>{feat}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 pt-2">
        {isAvailable && product.exploreHref ? (
          <div className="flex flex-wrap gap-2">
            <a
              href={product.exploreHref}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-bold text-white transition hover:bg-navy-secondary"
            >
              Explore BuildTrack
              <ArrowRight className="h-3.5 w-3.5 text-gold" />
            </a>
            {product.loginHref && (
              <a
                href={product.loginHref}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-navy transition hover:bg-slate-50"
              >
                Login
              </a>
            )}
          </div>
        ) : (
          <div
            aria-disabled="true"
            className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-canvas px-4 py-2.5 text-xs font-semibold text-slate-500"
          >
            Coming Soon
          </div>
        )}
      </div>
    </article>
  );
}
