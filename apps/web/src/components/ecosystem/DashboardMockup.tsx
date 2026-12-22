import React from 'react';
import {
  Activity,
  ArrowUpRight,
  Building2,
  Package,
  TrendingUp,
  Wallet,
} from 'lucide-react';

const SALES_BARS = [38, 52, 46, 68, 62, 82, 76, 94];

export function DashboardMockup() {
  return (
    <div className="relative mx-auto w-full max-w-2xl">
      {/* Subtle blue & purple ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-tr from-[#635BFF]/20 via-[#3B82F6]/15 to-[#8B7CFF]/20 blur-2xl dark:from-[#635BFF]/25 dark:via-[#3B82F6]/15 dark:to-[#8B7CFF]/25"
      />

      {/* Main Glassmorphic ERP Command Center */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-white/90 shadow-xl backdrop-blur-xl dark:bg-[#11182A]/90">
        {/* Window Chrome */}
        <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-elevated)]/70 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            <span className="ml-2 text-[11px] font-semibold text-[var(--text-muted)]">
              MasTec Cloud Console • Illustrative Preview
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#635BFF]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#635BFF] dark:bg-[#8B7CFF]/15 dark:text-[#8B7CFF]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Unified ERP Core
          </span>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {/* Top KPI Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                <span>Total Revenue</span>
                <Wallet className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#8B7CFF]" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                  ₹4.82 Cr
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <ArrowUpRight className="h-2.5 w-2.5" />
                  18.4%
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                <span>Business Performance</span>
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                  94.2%
                </span>
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  On-budget sites
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                <span>Active Companies</span>
                <Building2 className="h-3.5 w-3.5 text-sky-500" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                  128
                </span>
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  Isolated tenants
                </span>
              </div>
            </div>
          </div>

          {/* Analytics & Inventory Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Sales Analytics Chart */}
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4 sm:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    Sales Analytics
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Monthly billing &amp; contract velocity
                  </div>
                </div>
                <TrendingUp className="h-4 w-4 text-[#635BFF] dark:text-[#8B7CFF]" />
              </div>

              <div className="mt-4 flex h-24 items-end gap-2">
                {SALES_BARS.map((val, idx) => (
                  <div key={idx} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-[#635BFF] to-[#8B7CFF] opacity-90 transition-all"
                      style={{ height: `${val}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[9px] font-medium text-[var(--text-muted)]">
                <span>Jan</span>
                <span>Feb</span>
                <span>Mar</span>
                <span>Apr</span>
                <span>May</span>
                <span>Jun</span>
                <span>Jul</span>
                <span>Aug</span>
              </div>
            </div>

            {/* Inventory Overview + Financial Summary */}
            <div className="flex flex-col justify-between gap-3 sm:col-span-5">
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    Inventory Overview
                  </span>
                  <Package className="h-3.5 w-3.5 text-amber-500" />
                </div>
                <div className="mt-3 space-y-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                      <span>Central Warehouse</span>
                      <span className="font-semibold text-[var(--text-primary)]">86%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div className="h-full w-[86%] rounded-full bg-[#635BFF] dark:bg-[#8B7CFF]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                      <span>Site Stock Readiness</span>
                      <span className="font-semibold text-[var(--text-primary)]">74%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div className="h-full w-[74%] rounded-full bg-emerald-500" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-3.5">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Financial Charts
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">Net Margin</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    +24.8%
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">GST Compliance</span>
                  <span className="font-semibold text-[var(--text-primary)]">100% Synced</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
