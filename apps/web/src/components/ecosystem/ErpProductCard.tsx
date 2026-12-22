import React from 'react';
import { ArrowRight, Bell, CheckCircle2, Clock } from 'lucide-react';
import type { ErpProduct } from './data';
import { IndustryIllustration } from './IndustryIllustration';

export function ErpProductCard({
  product,
  onNotify,
  exploreHref,
  loginHref,
}: {
  product: ErpProduct;
  onNotify: (product: ErpProduct) => void;
  exploreHref?: string;
  loginHref?: string;
}) {
  const isAvailable = product.status === 'AVAILABLE';

  return (
    <article
      className={`group flex h-full flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-card)] transition duration-200 hover:-translate-y-1 ${
        isAvailable
          ? 'border-[#635BFF]/50 shadow-lg ring-1 ring-[#635BFF]/15 dark:border-[#8B7CFF]/50 dark:ring-[#8B7CFF]/20'
          : 'border-[var(--border-default)] shadow-sm hover:border-[#635BFF]/35 hover:shadow-md dark:hover:border-[#8B7CFF]/40'
      }`}
    >
      <div>
        {/* Industry Illustration Banner */}
        <div className="relative flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-elevated)]/70 px-5 py-4">
          <div className="w-28">
            <IndustryIllustration iconKey={product.iconKey} />
          </div>
          {isAvailable ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 ring-1 ring-emerald-500/30 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              Available
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-card)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] ring-1 ring-[var(--border-default)]">
              <Clock className="h-3 w-3" />
              Coming Soon
            </span>
          )}
        </div>

        <div className="p-5 pb-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
            {product.industry}
          </div>
          <h3 className="mt-1 text-base font-bold tracking-tight text-[var(--text-primary)]">
            {product.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {product.description}
          </p>
        </div>
      </div>

      <div className="p-5 pt-2">
        {isAvailable ? (
          <div className="grid grid-cols-2 gap-2">
            <a
              href={exploreHref || product.exploreHref || '/demo'}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#635BFF] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#5249F5] dark:bg-[#8B7CFF] dark:text-[#090D1B] dark:hover:bg-[#9F92FF]"
            >
              Explore Product
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={loginHref || product.loginHref || '/login'}
              className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              Login
            </a>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              Coming Soon
            </span>
            <button
              type="button"
              onClick={() => onNotify(product)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[#635BFF]/50 hover:text-[#635BFF] dark:hover:border-[#8B7CFF]/50 dark:hover:text-[#8B7CFF]"
            >
              <Bell className="h-3.5 w-3.5" />
              Notify Me
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
