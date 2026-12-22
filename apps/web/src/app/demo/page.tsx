'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  FileSpreadsheet,
  HardHat,
  Layers,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Smartphone,
  Sofa,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

const HERO_BULLETS = [
  'Streamlined Project & Site Management',
  'BOQ, KSRB Estimation & 23 Material Calculators',
  'Client Material & Interior Specification Builder',
  'Turnkey & Itemized Quotations with Client Approval',
  'GST Double-Entry Accounting & Site Cashflow',
  'Cloud-Based Multi-Tenant ERP Platform',
];

const ERP_MODULES = [
  { name: 'Projects & Sites', icon: Building2 },
  { name: 'BOQ & Calculators', icon: Calculator },
  { name: 'KSRB Estimation', icon: FileSpreadsheet },
  { name: 'Turnkey Quotations', icon: ClipboardCheck },
  { name: 'Client Material Specs', icon: Layers },
  { name: 'Interior Design Builder', icon: Sofa },
  { name: 'Procurement & GRN', icon: Package },
  { name: 'Labour & Wages', icon: HardHat },
  { name: 'GST Accounting', icon: TrendingUp },
  { name: 'Services & AMC', icon: Wrench },
  { name: 'Multi-Tenant RBAC', icon: ShieldCheck },
];

const FEATURES = [
  {
    title: 'Real-Time Site & Cost Capturing',
    desc: 'Track daily attendance, site expenses, material issues, GRNs, and project cashflow live from site to head office.',
    icon: TrendingUp,
  },
  {
    title: 'Integrated End-to-End Modules',
    desc: 'Connect estimation, material selection, quotations, procurement, inventory, labour wages, and GST accounting in one database.',
    icon: Layers,
  },
  {
    title: 'Web & Mobile Responsive App',
    desc: 'Access dashboards, approvals, site material requests, and branded PDF reports from desktop, tablet, or smartphone.',
    icon: Smartphone,
  },
  {
    title: 'Cloud-Ready Multi-Tenant Setup',
    desc: 'Isolated company workspaces with role-based permissions, audit trails, and guided onboarding for your engineering team.',
    icon: Cloud,
  },
];

const FIVE_MS = [
  { title: 'Milestones', desc: 'Keep foundations, RCC, masonry, finishing, and handover stages on schedule.' },
  { title: 'Mobility', desc: 'Empower site engineers and supervisors with mobile-friendly daily updates.' },
  { title: 'Metrics', desc: 'Monitor real-time site profitability, cash-in-hand, supplier udhar, and labour costs.' },
  { title: 'Mitigation', desc: 'Prevent material wastage, duplicate billing, and cost overruns with approval gates.' },
  { title: 'Margins', desc: 'Protect contractor margins across residential, commercial, renovation, and turnkey jobs.' },
];

const SECTORS = [
  'Residential Builders',
  'Commercial Contractors',
  'Turnkey Construction',
  'Interior Design Firms',
  'Renovation Specialists',
  'Civil & Infra Teams',
  'MEP & Handyman Services',
  'Real Estate Developers',
];

export default function DemoLandingPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [city, setCity] = useState('');
  const [demoFor, setDemoFor] = useState('Construction');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>('/auth/demo-request', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email: email || undefined,
          mobile,
          companyName,
          city,
          demoFor,
          message,
        }),
      });
      setSubmittedMsg(res.message);
      setName('');
      setEmail('');
      setMobile('');
      setCompanyName('');
      setCity('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit demo request. Please call +91 93110 04411.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="top"
      data-theme-lock="light"
      className="min-h-screen scroll-smooth bg-white pb-16 text-slate-900 md:pb-0"
    >
      {/* Sticky Campaign & Product Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mastec-logo.png"
              alt="MasTec BuildTrack ERP"
              className="h-10 w-auto object-contain"
            />
            <div className="hidden sm:block">
              <div className="text-sm font-bold tracking-tight text-slate-900">MasTec BuildTrack ERP</div>
              <div className="text-[11px] text-slate-500">Construction Management SaaS</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-700 lg:flex">
            <a href="#top" className="hover:text-amber-600">
              Home
            </a>
            <a href="#features" className="hover:text-amber-600">
              Features
            </a>
            <a href="#modules" className="hover:text-amber-600">
              Modules
            </a>
            <a href="#demo-form" className="hover:text-amber-600">
              Request Demo
            </a>
            <a href="#contact" className="hover:text-amber-600">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="tel:+919311004411"
              className="hidden items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-amber-600 xl:inline-flex"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-white">
                <Phone className="h-3.5 w-3.5" />
              </span>
              +91 93110 04411
            </a>
            <a
              href="#demo-form"
              className="hidden rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              Request Demo
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-400 sm:text-sm"
            >
              BuildTrack ERP
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Above-the-Fold Demo Request Form */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-50 via-white to-amber-50/40 py-12 lg:py-16">
        <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-800">
              All-in-One Construction &amp; Contractor ERP
            </div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              Supercharge Your Construction Projects with{' '}
              <span className="text-amber-600">MasTec BuildTrack ERP</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Manage BOQ calculations, KSRB estimations, client material &amp; interior selections,
              turnkey quotations, procurement, labour wages, and GST accounting from one unified cloud platform.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#demo-form"
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-slate-800"
              >
                Book a Free Demo
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                BuildTrack ERP Login
              </Link>
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {HERO_BULLETS.map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-sm font-medium text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Lead Capture Form Card */}
          <div id="demo-form" className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="bg-slate-900 px-6 py-4 text-white">
                <h2 className="text-lg font-bold">Request a Free Demo</h2>
                <p className="text-xs text-slate-300">
                  Please fill out the form below — our ERP specialist will schedule a live walkthrough.
                </p>
              </div>
              <form onSubmit={handleSubmit} className="space-y-3.5 p-6 text-sm">
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </div>
                )}
                {submittedMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submittedMsg}</span>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name *"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    type="tel"
                    minLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="Mobile Number *"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Company Name *"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City Name *"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                  />
                  <select
                    value={demoFor}
                    onChange={(e) => setDemoFor(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="Construction">Construction</option>
                    <option value="Real Estate">Real Estate</option>
                    <option value="Turnkey Contracting">Turnkey Contracting</option>
                    <option value="Interior Design">Interior Design</option>
                    <option value="Renovation & Maintenance">Renovation &amp; Maintenance</option>
                    <option value="Infrastructure & Civil">Infrastructure &amp; Civil</option>
                  </select>
                </div>

                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="I would like more information about..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-slate-900 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Submitting Request...' : 'Send Demo Request'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Our Modules */}
      <section id="modules" className="border-t border-slate-200 bg-slate-100/70 py-14">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
            {ERP_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.name}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-bold text-slate-800">{mod.name}</span>
                </div>
              );
            })}
          </div>
          <div className="space-y-4 lg:col-span-5">
            <div className="inline-block border-b-2 border-amber-500 pb-1 text-xs font-bold uppercase tracking-widest text-amber-700">
              Our Modules
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Integrated Modules into a Single Centralized Platform
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Eliminate disconnected spreadsheets. Every material calculation, quotation item, purchase
              order, site expense, and GST voucher flows seamlessly across departments with strict
              tenant isolation and role-based permissions.
            </p>
          </div>
        </div>
      </section>

      {/* Features 2x2 Grid */}
      <section id="features" className="bg-white py-14">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-5">
            <div className="inline-block border-b-2 border-amber-500 pb-1 text-xs font-bold uppercase tracking-widest text-amber-700">
              Features of Construction ERP
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Features Designed to Supercharge Your Construction Operations
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Built for contractors, civil engineers, renovation specialists, and turnkey builders who
              need accurate cost control, instant client PDF reports, and live site visibility.
            </p>
            <a
              href="#demo-form"
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Request Personalized Demo
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5Ms Showcase + Sectors */}
      <section className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-12 lg:p-8">
            <div className="space-y-4 lg:col-span-7">
              <h2 className="text-2xl font-extrabold text-slate-900">
                Achieve the 5Ms of Construction ERP with MasTec BuildTrack
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {FIVE_MS.map((m) => (
                  <div key={m.title} className="flex items-start gap-2 text-xs">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <span className="font-bold text-slate-900">{m.title}:</span>{' '}
                      <span className="text-slate-600">{m.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900 p-6 text-white lg:col-span-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Trusted Sectors
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {SECTORS.map((s) => (
                  <span
                    key={s}
                    className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-3 border-t border-slate-800 pt-4 text-xs text-slate-300">
                <Users className="h-4 w-4 text-amber-400" />
                <span>Multi-company SaaS with role-based access &amp; approval governance</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dark Footer */}
      <footer id="contact" className="bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
          <div className="space-y-2 text-sm">
            <div className="font-bold text-white">Contact Sales &amp; Support</div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-amber-400" />
              <a href="tel:+919311004411" className="hover:text-white">
                +91 93110 04411
              </a>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-amber-400" />
              <a href="mailto:mastec.bkl@gmail.com" className="hover:text-white">
                mastec.bkl@gmail.com
              </a>
            </div>
          </div>

          <div className="flex flex-col items-start justify-center md:items-center">
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
              Cloud Multi-Tenant ERP • GST Ready
            </span>
          </div>

          <div className="space-y-1 text-sm md:text-right">
            <div className="font-bold text-white">Mas-Tec Construction &amp; Developers</div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 md:justify-end">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              <span>Bhatkal, Karnataka • Serving Construction Teams Across India</span>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © 2026 Mas-Tec Construction &amp; Developers • BuildTrack ERP
        </div>
      </footer>

      {/* Mobile Sticky Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-2 border-t border-slate-200 bg-white md:hidden">
        <a
          href="tel:+919311004411"
          className="flex items-center justify-center gap-2 py-3 text-xs font-bold text-slate-900"
        >
          <Phone className="h-4 w-4 text-amber-600" />
          Call Now
        </a>
        <a
          href="#demo-form"
          className="flex items-center justify-center gap-2 bg-amber-500 py-3 text-xs font-bold text-slate-950"
        >
          Request Demo
        </a>
      </div>
    </div>
  );
}
