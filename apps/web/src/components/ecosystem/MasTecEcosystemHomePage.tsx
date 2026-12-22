'use client';

import React, { useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Cloud,
  Factory,
  Layers,
  Lock,
  ShieldCheck,
  Shirt,
  Sparkles,
  Store,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { Navbar } from './Navbar';
import { DashboardMockup } from './DashboardMockup';
import { EcosystemDiagram } from './EcosystemDiagram';
import { ErpProductCard } from './ErpProductCard';
import { Footer } from './Footer';
import {
  ERP_PRODUCTS,
  HOW_IT_WORKS,
  INDUSTRIES,
  WHY_MASTEC,
  type ErpProduct,
} from './data';

const INDUSTRY_ICONS = {
  building: Building2,
  store: Store,
  layers: Layers,
  factory: Factory,
  truck: Truck,
  warehouse: Warehouse,
  shirt: Shirt,
  anchor: Anchor,
} as const;

export function MasTecEcosystemHomePage({
  loginHref = '/login',
  demoHref = '/demo',
}: {
  loginHref?: string;
  demoHref?: string;
}) {
  const [notifyProduct, setNotifyProduct] = useState<ErpProduct | null>(null);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);

  const handleOpenNotify = (product: ErpProduct) => {
    setNotifyProduct(product);
    setNotifyEmail('');
    setNotifySubmitted(false);
  };

  const handleNotifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail.trim()) return;
    setNotifySubmitted(true);
  };

  return (
    <div id="home" className="min-h-screen scroll-mt-20 bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Navbar loginHref={loginHref} />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[var(--border-default)] bg-[var(--bg-card)] py-14 sm:py-20 lg:py-24">
        {/* Subtle ambient lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-[#635BFF]/10 blur-3xl dark:bg-[#8B7CFF]/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#8B7CFF]" />
              One SaaS Platform • 10 Industry ERPs
            </div>

            <h1 className="text-3xl font-extrabold leading-[1.08] tracking-tight text-[var(--text-primary)] sm:text-5xl">
              ONE ECOSYSTEM.
              <br />
              <span className="bg-gradient-to-r from-[#635BFF] via-[#8B7CFF] to-[#3B82F6] bg-clip-text text-transparent">
                EVERY BUSINESS.
              </span>
              <br />
              SIMPLIFIED.
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Powerful, industry-specific ERP solutions designed to simplify operations, strengthen
              financial control and accelerate business growth.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#products"
                className="inline-flex items-center gap-2 rounded-xl bg-[#635BFF] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5249F5] dark:bg-[#8B7CFF] dark:text-[#090D1B] dark:hover:bg-[#9F92FF]"
              >
                Explore ERP Solutions
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#ecosystem"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
              >
                Discover MasTec
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <DashboardMockup />
          </div>
        </div>
      </section>

      {/* ECOSYSTEM SECTION */}
      <section id="ecosystem" className="scroll-mt-20 border-b border-[var(--border-default)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
              Unified Architecture
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              ONE PLATFORM. MULTIPLE INDEPENDENT ERPs.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Every industry operates with its own units, billing rules, and compliance workflows.
              MasTec builds each ERP independently for its sector while unifying identity, security,
              and governance under one cloud core.
            </p>
          </div>

          <div className="mt-10">
            <EcosystemDiagram buildTrackHref={demoHref} />
          </div>
        </div>
      </section>

      {/* PRODUCT MARKETPLACE */}
      <section id="products" className="scroll-mt-20 border-b border-[var(--border-default)] bg-[var(--bg-card)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
                ERP Product Marketplace
              </div>
              <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                10 Purpose-Built Industry ERPs
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[var(--text-secondary)]">
                Launch today with MasTec BuildTrack ERP or register for early access to our
                upcoming vertical applications.
              </p>
            </div>
            <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              1 Available • 9 Coming Soon
            </span>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {ERP_PRODUCTS.map((product) => (
              <ErpProductCard
                key={product.id}
                product={product}
                onNotify={handleOpenNotify}
                exploreHref={product.status === 'AVAILABLE' ? demoHref : undefined}
                loginHref={product.status === 'AVAILABLE' ? loginHref : undefined}
              />
            ))}
          </div>
        </div>
      </section>

      {/* INDUSTRIES SECTION */}
      <section id="industries" className="scroll-mt-20 border-b border-[var(--border-default)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
              Industries We Serve
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Engineered for Real-World Operations
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INDUSTRIES.map((ind) => {
              const Icon = INDUSTRY_ICONS[ind.icon];
              return (
                <div
                  key={ind.name}
                  className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5 transition hover:border-[#635BFF]/40 dark:hover:border-[#8B7CFF]/40"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#635BFF]/10 text-[#635BFF] dark:bg-[#8B7CFF]/15 dark:text-[#8B7CFF]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-bold text-[var(--text-primary)]">
                    {ind.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {ind.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ALTERNATING FEATURE SPOTLIGHTS */}
      <section className="border-b border-[var(--border-default)] bg-[var(--bg-card)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6 lg:px-8">
          {/* Spotlight 1: Unified SaaS Platform */}
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
                Unified SaaS Platform
              </div>
              <h3 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Centralized Identity, Billing &amp; Tenant Isolation
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Every company workspace operates with strict tenant isolation, role-based access
                control, and subscription governance managed from a single control plane.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:col-span-6">
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-5">
                <ShieldCheck className="h-5 w-5 text-[#635BFF] dark:text-[#8B7CFF]" />
                <div className="mt-3 text-sm font-bold text-[var(--text-primary)]">RBAC &amp; Audit Trails</div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Role-scoped access across every branch and site.</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-5">
                <Lock className="h-5 w-5 text-emerald-500" />
                <div className="mt-3 text-sm font-bold text-[var(--text-primary)]">Strict Company Isolation</div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Zero cross-tenant data leakage by design.</p>
              </div>
            </div>
          </div>

          {/* Spotlight 2: Industry-Specific Solutions */}
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="order-2 grid grid-cols-2 gap-3 lg:order-1 lg:col-span-6">
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-5">
                <Layers className="h-5 w-5 text-[#635BFF] dark:text-[#8B7CFF]" />
                <div className="mt-3 text-sm font-bold text-[var(--text-primary)]">Domain Workflows</div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">BOQs, shade batches, size matrices, or harbour lots.</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-5">
                <Cloud className="h-5 w-5 text-sky-500" />
                <div className="mt-3 text-sm font-bold text-[var(--text-primary)]">Cloud-Based Management</div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Real-time access from office, showroom, or job site.</p>
              </div>
            </div>
            <div className="order-1 space-y-4 lg:order-2 lg:col-span-6">
              <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
                Industry-Specific &amp; Cloud-Ready
              </div>
              <h3 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Built for Your Exact Trade—Never Generic Bloat
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Teams adopt only the ERP built for their industry, gaining clean interfaces, fast
                onboarding, and real-time financial visibility across desktop and mobile.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* WHY MASTEC */}
      <section id="why-mastec" className="scroll-mt-20 border-b border-[var(--border-default)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
              Why MasTec
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Enterprise Foundations for Modern Businesses
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_MASTEC.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6"
              >
                <CheckCircle2 className="h-5 w-5 text-[#635BFF] dark:text-[#8B7CFF]" />
                <h3 className="mt-3 text-sm font-bold text-[var(--text-primary)]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-20 border-b border-[var(--border-default)] bg-[var(--bg-card)] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-[#635BFF] dark:text-[#8B7CFF]">
              How It Works
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Five Steps to Operational Clarity
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_IT_WORKS.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/60 p-5"
              >
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#635BFF] text-xs font-bold text-white dark:bg-[#8B7CFF] dark:text-[#090D1B]">
                  {s.step}
                </div>
                <h3 className="mt-3 text-sm font-bold text-[var(--text-primary)]">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative overflow-hidden py-16 lg:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-[#635BFF]/10 via-transparent to-[#8B7CFF]/10"
        />
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            FIND THE RIGHT ERP FOR YOUR BUSINESS.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Discover an industry-focused solution built to simplify the way your business operates.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="#products"
              className="inline-flex items-center gap-2 rounded-xl bg-[#635BFF] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5249F5] dark:bg-[#8B7CFF] dark:text-[#090D1B] dark:hover:bg-[#9F92FF]"
            >
              Explore Our Ecosystem
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href={demoHref}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
            >
              Request BuildTrack Demo
            </a>
          </div>
        </div>
      </section>

      <Footer demoHref={demoHref} />

      {/* NOTIFY ME MODAL FOR UPCOMING ERPS */}
      {notifyProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-[var(--text-primary)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#635BFF] dark:text-[#8B7CFF]" />
                <h3 className="text-sm font-bold">Early Access Notification</h3>
              </div>
              <button
                type="button"
                onClick={() => setNotifyProduct(null)}
                aria-label="Close modal"
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {notifySubmitted ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                  Thank you! We&apos;ve noted <strong>{notifyEmail}</strong> for launch updates on{' '}
                  <strong>{notifyProduct.name}</strong>.
                </div>
                <button
                  type="button"
                  onClick={() => setNotifyProduct(null)}
                  className="w-full rounded-lg bg-[#635BFF] py-2.5 text-xs font-semibold text-white dark:bg-[#8B7CFF] dark:text-[#090D1B]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  <strong>{notifyProduct.name}</strong> is currently in development. Leave your work
                  email to be notified when early-access onboarding opens.
                </p>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[#635BFF]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#635BFF] py-2.5 text-xs font-semibold text-white transition hover:bg-[#5249F5] dark:bg-[#8B7CFF] dark:text-[#090D1B]"
                >
                  Notify Me at Launch
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
