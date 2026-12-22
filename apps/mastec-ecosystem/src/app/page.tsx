import React from 'react';
import {
  Anchor,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cloud,
  Factory,
  Layers,
  ShieldCheck,
  Shirt,
  Store,
  Truck,
  Warehouse,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { EcosystemDiagram } from '@/components/EcosystemDiagram';
import { ErpProductCard } from '@/components/ErpProductCard';
import { Footer } from '@/components/Footer';
import {
  ERP_PRODUCTS,
  HOW_IT_WORKS,
  INDUSTRIES,
  WHY_MASTEC,
} from '@/data/ecosystem';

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

export default function MasTecEcosystemHomePage() {
  const availableProducts = ERP_PRODUCTS.filter((p) => p.status === 'AVAILABLE');
  const upcomingProducts = ERP_PRODUCTS.filter((p) => p.status === 'COMING_SOON');

  return (
    <div id="home" className="min-h-screen bg-canvas text-navy">
      <Navbar />

      {/* 4. HERO SECTION */}
      <section className="border-b border-slate-200/80 bg-white py-16 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-amber-50/60 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-navy">
              <span className="h-2 w-2 rounded-full bg-gold" />
              One SaaS Platform. Multiple Independent ERPs.
            </div>
            <h1 className="text-3xl font-extrabold leading-[1.12] tracking-tight text-navy sm:text-5xl">
              ONE ECOSYSTEM.
              <br />
              <span className="text-gold-dark">EVERY BUSINESS.</span> SIMPLIFIED.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              Powerful, industry-specific business management solutions designed to simplify
              operations, improve financial control and accelerate business growth.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#products"
                className="inline-flex items-center gap-2 rounded-lg bg-navy px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-navy-secondary"
              >
                Explore Our ERPs
                <ArrowRight className="h-4 w-4 text-gold" />
              </a>
              <a
                href="#ecosystem"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-navy transition hover:bg-slate-50"
              >
                Discover MasTec
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <EcosystemDiagram />
          </div>
        </div>
      </section>

      {/* 5. ECOSYSTEM SECTION */}
      <section id="ecosystem" className="border-b border-slate-200/80 bg-canvas py-16">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">
            Our Ecosystem
          </div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
            ONE PLATFORM. MULTIPLE INDEPENDENT ERPs.
          </h2>
          <p className="mx-auto mt-4 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Every industry operates with its own inventory units, billing workflows, compliance
            needs, and operational terminology. Rather than forcing every business into a single
            generic tool, MasTec builds each ERP independently for its specific industry while
            uniting them under one secure SaaS ecosystem.
          </p>

          <div className="mt-10 grid gap-5 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <ShieldCheck className="h-6 w-6 text-gold-dark" />
              <h3 className="mt-3 text-sm font-bold text-navy">Unified Governance</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Centralized authentication, role-based access, and subscription control across the
                MasTec SaaS platform.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <Layers className="h-6 w-6 text-gold-dark" />
              <h3 className="mt-3 text-sm font-bold text-navy">Domain-First Design</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Each ERP speaks the exact language of its sector—from construction BOQs to showroom
                matrices and harbour auctions.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <Cloud className="h-6 w-6 text-gold-dark" />
              <h3 className="mt-3 text-sm font-bold text-navy">Independent Rollout</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Adopt the ERP built for your business today without paying for unrelated modules or
                cluttered interfaces.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. ERP PRODUCT MARKETPLACE */}
      <section id="products" className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              ERP Product Marketplace
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-navy sm:text-3xl">
              Industry-Specific ERPs Under One Roof
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Start immediately with MasTec BuildTrack ERP, with nine additional vertical ERPs in
              our upcoming roadmap.
            </p>
          </div>

          {/* Available Product */}
          <div className="mt-10">
            <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Available Now
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              {availableProducts.map((product) => (
                <ErpProductCard key={product.id} product={product} />
              ))}
              <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-navy p-8 text-white shadow-lg">
                <div className="text-xs font-bold uppercase tracking-widest text-gold">
                  Live Production Flagship
                </div>
                <h3 className="mt-2 text-2xl font-extrabold">
                  Ready to Run Construction Operations on BuildTrack?
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  MasTec BuildTrack ERP is live and production-ready for contractors, builders,
                  renovation teams, and interior firms.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="https://mastec.store/demo"
                    className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-xs font-bold text-navy transition hover:bg-gold-light"
                  >
                    Explore BuildTrack
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href="https://mastec.store/login"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-navy-secondary"
                  >
                    Sign In to Workspace
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Products */}
          <div className="mt-14">
            <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
              Upcoming ERP Roadmap (Coming Soon)
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingProducts.map((product) => (
                <ErpProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. INDUSTRIES SECTION */}
      <section id="industries" className="border-y border-slate-200/80 bg-canvas py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              Industries We Serve
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-navy sm:text-3xl">
              Built for Specialized Commercial &amp; Field Operations
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INDUSTRIES.map((ind) => {
              const Icon = INDUSTRY_ICONS[ind.icon];
              return (
                <div
                  key={ind.name}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-gold/60"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-gold">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-bold text-navy">{ind.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">{ind.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. WHY MASTEC */}
      <section id="why-mastec" className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              Why MasTec
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-navy sm:text-3xl">
              Enterprise Foundations for Modern Businesses
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_MASTEC.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-canvas/60 p-6"
              >
                <CheckCircle2 className="h-5 w-5 text-gold-dark" />
                <h3 className="mt-3 text-sm font-bold text-navy">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. HOW IT WORKS */}
      <section id="how-it-works" className="border-t border-slate-200/80 bg-canvas py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              How It Works
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-navy sm:text-3xl">
              Five Steps to Operational Clarity
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_IT_WORKS.map((s) => (
              <div
                key={s.step}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold">
                  {s.step}
                </div>
                <h3 className="mt-3 text-sm font-bold text-navy">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FINAL CTA */}
      <section className="bg-navy-secondary py-16 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
            FIND THE RIGHT ERP FOR YOUR BUSINESS.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
            Discover an industry-focused solution built to simplify the way your business operates.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <a
              href="#ecosystem"
              className="inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3 text-sm font-bold text-navy transition hover:bg-gold-light"
            >
              Explore Our Ecosystem
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="https://mastec.store/demo"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-navy px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Explore BuildTrack ERP
            </a>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
