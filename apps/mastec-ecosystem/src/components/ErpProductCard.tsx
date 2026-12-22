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
      className={`flex h-full flex-col justify-between overflow-hidden rounded-2xl border bg-white transition ${
        isAvailable
          ? 'border-gold/80 shadow-lg ring-1 ring-gold/30'
          : 'border-slate-200 shadow-sm hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <div>
        {/* Industry Visual Header */}
        <div
          className={`relative flex items-center justify-between border-b px-6 py-5 ${
            isAvailable
              ? 'border-navy-secondary bg-navy text-white'
              : 'border-slate-200/80 bg-canvas text-navy'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                isAvailable
                  ? 'bg-navy-secondary text-gold ring-1 ring-gold/40'
                  : 'border border-slate-200 bg-white text-navy-secondary shadow-sm'
              }`}
            >
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <div
                className={`text-[10px] font-bold uppercase tracking-widest ${
                  isAvailable ? 'text-gold' : 'text-gold-dark'
                }`}
              >
                {product.industry}
              </div>
              <div
                className={`text-xs font-medium ${
                  isAvailable ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {product.subtitle}
              </div>
            </div>
          </div>

          {isAvailable ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/40">
              <CheckCircle2 className="h-3 w-3" />
              AVAILABLE
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 ring-1 ring-slate-200">
              <Clock className="h-3 w-3" />
              COMING SOON
            </span>
          )}
        </div>

        <div className="p-6 pb-2">
          <h3 className="text-lg font-extrabold text-navy">
            {isAvailable && product.exploreHref ? (
              <a href={product.exploreHref} className="hover:text-gold-dark">
                {product.name}
              </a>
            ) : (
              product.name
            )}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {product.description}
          </p>

          <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            {product.features.map((feat) => (
              <li key={feat} className="flex items-center gap-2 text-xs font-medium text-slate-700">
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
      </div>

      <div className="p-6 pt-4">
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
