'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  FileSpreadsheet,
  FileText,
  Hammer,
  HardHat,
  Layers,
  Lock,
  Mail,
  MapPin,
  Menu,
  Package,
  Phone,
  Receipt,
  Scale,
  ShieldCheck,
  Sofa,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ThemeSelector } from '@/components/ThemeContext';

const HERO_TRUST = [
  'Complete Construction Management',
  'Real-Time Site Financial Tracking',
  'Multi-Tenant Cloud Platform',
];

const VALUE_PILLARS = [
  { label: 'Construction Projects', sub: 'Sites, stages & progress tracking', icon: Building2 },
  { label: 'Estimation & BOQ', sub: '23 calculators & KSRB workflows', icon: Calculator },
  { label: 'Labour & Attendance', sub: 'Daily muster, advances & wages', icon: HardHat },
  { label: 'Procurement & Inventory', sub: 'PR, PO, GRN & warehouse stock', icon: Package },
  { label: 'Accounting & Cashflow', sub: 'GST ledgers, receipts & udhar', icon: Scale },
];

const MODULES = [
  {
    name: 'Projects & Sites',
    desc: 'Track active construction sites, milestones, physical progress, and site-level teams.',
    icon: Building2,
  },
  {
    name: 'BOQ & Material Calculators',
    desc: '23 dynamic calculators for wall, blockwork, concrete, slab, plaster, tile, and steel.',
    icon: Calculator,
  },
  {
    name: 'KSRB Estimation',
    desc: 'Detailed work-item estimation with clickable breakdown, measurements, and rate analysis.',
    icon: FileSpreadsheet,
  },
  {
    name: 'Turnkey Quotations',
    desc: 'Per sq. ft. all-inclusive and itemized quotations with client-facing approval links.',
    icon: ClipboardCheck,
  },
  {
    name: 'Client Material Specifications',
    desc: '12-stage foundation-to-finishing material & brand selection schedules with PDF export.',
    icon: Layers,
  },
  {
    name: 'Interior Design Builder',
    desc: 'Room-wise residential and commercial interior product & specification management.',
    icon: Sofa,
  },
  {
    name: 'Procurement & Inventory',
    desc: 'Purchase requisitions, POs, GRNs, central warehouses, and site stock transfers.',
    icon: Package,
  },
  {
    name: 'Labour & Wage Management',
    desc: 'Daily attendance, piece-rate measurements, contractor advances, and wage runs.',
    icon: HardHat,
  },
  {
    name: 'Site Financials',
    desc: 'Monitor cash-in-hand, bank receipts, site expenses, and supplier udhar balances.',
    icon: Wallet,
  },
  {
    name: 'GST Accounting',
    desc: 'Double-entry chart of accounts, CGST/SGST/IGST tracking, and audit-ready ledgers.',
    icon: Receipt,
  },
  {
    name: 'Renovation Projects',
    desc: 'Dedicated scope tracking, client approvals, and billing for renovation contracts.',
    icon: Hammer,
  },
  {
    name: 'Handyman Services',
    desc: 'Service bookings, technician earnings, AMC contracts, and GST service invoicing.',
    icon: Wrench,
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create Your Company Workspace',
    desc: 'Register your firm, configure GST details, and invite engineers, accountants, and supervisors with role-based permissions.',
  },
  {
    step: '02',
    title: 'Set Up Projects and Estimates',
    desc: 'Calculate BOQ quantities, build KSRB or turnkey quotations, and finalize client material & interior specifications.',
  },
  {
    step: '03',
    title: 'Manage Labour, Materials and Expenses',
    desc: 'Record daily attendance, issue purchase orders and GRNs, transfer warehouse stock to sites, and log site expenses.',
  },
  {
    step: '04',
    title: 'Track Financials and Complete Projects',
    desc: 'Monitor real-time site cashflow, supplier balances, GST ledgers, and project profitability through final handover.',
  },
];

const PREVIEW_SCREENS = [
  {
    id: 'dashboard',
    title: 'Executive Dashboard',
    caption: 'Consolidated view of projects, cash-in-hand, supplier balances, and workforce.',
    stats: [
      { label: 'Active Projects', value: '8 Sites' },
      { label: 'In-Hand Cash & Bank', value: '₹14.80L' },
      { label: 'Open POs / PRs', value: '5 / 3' },
    ],
    rows: ['Skyline Residency — Phase II (68%)', 'Commercial Complex Block B (42%)', 'Villa Renovation — Koramangala (91%)'],
  },
  {
    id: 'sites',
    title: 'Site Management',
    caption: 'Daily site attendance, material stock at site, and expense approvals per project.',
    stats: [
      { label: 'Present Today', value: '46 Workers' },
      { label: 'Site Expenses (MTD)', value: '₹3.25L' },
      { label: 'Stock Transfers', value: '12 Verified' },
    ],
    rows: ['Cement OPC 53 — 180 Bags at Site A', 'TMT Steel Fe 500D — 4.2 Tonnes', 'Mason & Helper Muster Verified'],
  },
  {
    id: 'estimation',
    title: 'Estimation Builder',
    caption: 'Clickable work items with material, labour, equipment rates, and KSRB references.',
    stats: [
      { label: 'Work Sections', value: '12 Stages' },
      { label: 'BOQ Line Items', value: '84 Items' },
      { label: 'Estimate Total', value: '₹68.40L' },
    ],
    rows: ['Earthwork Excavation — 35.74 CMT', 'RCC M25 Columns & Slabs — 112.0 CMT', 'Solid Block Masonry 6" — 420.5 SMT'],
  },
  {
    id: 'materials',
    title: 'Material Selection Report',
    caption: 'Client-approved foundation-to-finishing brand schedule with PDF generation.',
    stats: [
      { label: 'Construction Stages', value: '12 Stages' },
      { label: 'Selected Brands', value: '38 Items' },
      { label: 'Client Sign-Off', value: 'PDF Ready' },
    ],
    rows: ['Ultratech OPC 53 Cement — Structural', 'JSW Neosteel Fe 500D — Reinforcement', 'Kajaria Vitrified 600x1200 — Flooring'],
  },
  {
    id: 'quotation',
    title: 'Turnkey Quotation',
    caption: 'Per sq. ft. all-inclusive scope control with inclusions, exclusions, and GST.',
    stats: [
      { label: 'Chargeable Area', value: '3,500 Sq. Ft.' },
      { label: 'All-Inclusive Rate', value: '₹2,050 / Sq. Ft.' },
      { label: 'Contract Value', value: '₹71.75L' },
    ],
    rows: ['Stage 1–3: Foundation, RCC & Masonry — Included', 'Stage 4–6: Plaster, Tiles & Doors — Included', 'Stage 7–12: MEP, Paint & Handover — Included'],
  },
];

const WHY_FEATURES = [
  {
    title: 'Centralized Construction Operations',
    desc: 'Unify estimation, site execution, procurement, labour, and client billing in one connected workspace.',
    icon: Layers,
  },
  {
    title: 'Multi-Tenant Company Workspaces',
    desc: 'Every construction firm operates inside an isolated database tenant with dedicated company branding.',
    icon: Building2,
  },
  {
    title: 'Role-Based Access Control',
    desc: 'Granular permissions for Company Admins, Project Managers, Accountants, Site Supervisors, and Engineers.',
    icon: Lock,
  },
  {
    title: 'Site-Wise Financial Tracking',
    desc: 'Know exact cashflow, advances, supplier udhar, and labour costs for every individual project site.',
    icon: BarChart3,
  },
  {
    title: 'Integrated Estimation and Procurement',
    desc: 'Convert approved BOQs and material specs directly into purchase requisitions, POs, and site stock.',
    icon: FileText,
  },
  {
    title: 'Cloud-Based Access',
    desc: 'Secure HTTPS access across desktop, tablet, and mobile browsers with immutable audit logs.',
    icon: Cloud,
  },
];

export default function DemoLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreviewId, setActivePreviewId] = useState('dashboard');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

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
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit demo request. Please call +91 93110 04411.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activePreview =
    PREVIEW_SCREENS.find((s) => s.id === activePreviewId) ?? PREVIEW_SCREENS[0];

  return (
    <div
      id="top"
      className="min-h-screen scroll-smooth bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100"
    >
      {/* Sticky Enterprise Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mastec-logo.png"
              alt="MasTec BuildTrack ERP"
              className="h-9 w-auto object-contain"
            />
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-950 dark:text-slate-100">
                MasTec BuildTrack ERP
              </div>
              <div className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
                Construction Management SaaS
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 lg:flex">
            <a href="#top" className="transition hover:text-slate-950 dark:hover:text-white">
              Home
            </a>
            <a href="#features" className="transition hover:text-slate-950 dark:hover:text-white">
              Features
            </a>
            <a href="#modules" className="transition hover:text-slate-950 dark:hover:text-white">
              Modules
            </a>
            <a href="#how-it-works" className="transition hover:text-slate-950 dark:hover:text-white">
              How It Works
            </a>
            <a href="#contact" className="transition hover:text-slate-950 dark:hover:text-white">
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <ThemeSelector variant="segmented" />
            <a
              href="tel:+919311004411"
              className="hidden items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white xl:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              +91 93110 04411
            </a>
            <a
              href="#demo-form"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Request Demo
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-400"
            >
              BuildTrack ERP Login
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeSelector variant="segmented" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
            <nav className="flex flex-col space-y-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
              <a href="#top" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-slate-950 dark:hover:text-white">
                Home
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-slate-950 dark:hover:text-white">
                Features
              </a>
              <a href="#modules" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-slate-950 dark:hover:text-white">
                Modules
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-slate-950 dark:hover:text-white">
                How It Works
              </a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-slate-950 dark:hover:text-white">
                Contact
              </a>
              <div className="flex flex-col gap-2 pt-2">
                <a
                  href="#demo-form"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-center text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
                >
                  Request a Free Demo
                </a>
                <Link
                  href="/login"
                  className="rounded-lg bg-amber-500 px-4 py-2.5 text-center text-xs font-bold text-slate-950"
                >
                  BuildTrack ERP Login
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Two-Column Hero Section */}
      <section className="border-b border-slate-200/80 bg-[#faf9f6] py-14 dark:border-slate-800 dark:bg-[#0f172a] lg:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-300">
              Construction Management Software
            </div>
            <h1 className="text-3xl font-extrabold leading-[1.15] tracking-tight text-slate-950 dark:text-slate-100 sm:text-4xl lg:text-[42px]">
              Manage Every Construction Project. From Foundation to Final Handover.
            </h1>
            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
              One powerful platform for construction estimation, BOQ calculations, KSRB rates,
              procurement, labour management, turnkey quotations, accounting and site operations.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#demo-form"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
              >
                Request a Free Demo
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Explore BuildTrack ERP
              </Link>
            </div>
            <div className="space-y-2.5 pt-2">
              {HERO_TRUST.map((t) => (
                <div key={t} className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Illustrative BuildTrack ERP Dashboard Preview */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-5 py-3 text-white dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="text-xs font-bold tracking-wide">
                    BuildTrack ERP — Executive Console
                  </span>
                </div>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                  Illustrative Sample Preview
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Projects</div>
                    <div className="mt-1 text-lg font-bold text-slate-950 dark:text-slate-100">08 Sites</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Contract Value</div>
                    <div className="mt-1 text-lg font-bold text-slate-950 dark:text-slate-100">₹4.85 Cr</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Site Expenses</div>
                    <div className="mt-1 text-lg font-bold text-slate-950 dark:text-slate-100">₹1.12 Cr</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Labour Payments</div>
                    <div className="mt-1 text-lg font-bold text-slate-950 dark:text-slate-100">₹64.50 L</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Material Purchases</div>
                    <div className="mt-1 text-lg font-bold text-slate-950 dark:text-slate-100">₹1.48 Cr</div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-700/50 dark:bg-amber-950/30">
                    <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">Overall Progress</div>
                    <div className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-400">68% Avg</div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span>Project Execution Progress (Sample)</span>
                    <span className="text-slate-500 dark:text-slate-400">Foundation → Handover</span>
                  </div>
                  {[
                    { name: 'Residential Tower A — RCC & Masonry', pct: 76 },
                    { name: 'Commercial Annex — Finishing & MEP', pct: 54 },
                    { name: 'Turnkey Villa Project — Handover Stage', pct: 92 },
                  ].map((proj) => (
                    <div key={proj.name} className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span>{proj.name}</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{proj.pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${proj.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust / Platform Capabilities Strip */}
      <section className="border-b border-slate-200 bg-white py-8 dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-5 lg:px-8">
          {VALUE_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compact Demo Request Form Band */}
      <section id="demo-form" className="border-b border-slate-200 bg-[#faf9f6] py-14 dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 bg-slate-950 px-6 py-5 text-white dark:border-slate-800 sm:flex sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold">Request a Free Personalized Demo</h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  See how BuildTrack ERP streamlines estimation, site operations, and GST accounting for your team.
                </p>
              </div>
              <span className="mt-2 inline-block rounded-full bg-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 sm:mt-0">
                Live Walkthrough
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}
              {submittedMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submittedMsg}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Full Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Mobile Number *
                  </label>
                  <input
                    required
                    type="tel"
                    minLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Company Name *
                  </label>
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Your firm or contractor name"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    City *
                  </label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Business Type *
                  </label>
                  <select
                    value={demoFor}
                    onChange={(e) => setDemoFor(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                  >
                    <option value="Construction">Construction Contractor</option>
                    <option value="Turnkey Contracting">Turnkey Builder</option>
                    <option value="Real Estate">Real Estate Developer</option>
                    <option value="Interior Design">Interior Design Firm</option>
                    <option value="Renovation & Maintenance">Renovation &amp; Services</option>
                    <option value="Infrastructure & Civil">Civil &amp; Infrastructure</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Additional Requirements *
                </label>
                <textarea
                  required
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us about your team size, active sites, or modules you want to see..."
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Or call directly at{' '}
                  <a href="tel:+919311004411" className="font-semibold text-slate-800 hover:underline dark:text-slate-200">
                    +91 93110 04411
                  </a>
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Demo Request'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Modules Grid */}
      <section id="modules" className="bg-white py-16 dark:bg-[#0b1120]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Complete ERP Suite
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-950 dark:text-slate-100 sm:text-3xl">
              12 Integrated Modules Built for Construction Teams
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Every module shares one verified PostgreSQL database with multi-tenant isolation.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.name}
                  className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-500/60"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 transition group-hover:bg-amber-500 group-hover:text-slate-950 dark:bg-amber-950/40 dark:text-amber-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-bold text-slate-950 dark:text-slate-100">{m.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{m.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-[#faf9f6] py-16 dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              How It Works
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-950 dark:text-slate-100 sm:text-3xl">
              From Onboarding to Final Handover in 4 Clear Steps
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((w) => (
              <div
                key={w.step}
                className="relative rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-amber-400 dark:bg-amber-500 dark:text-slate-950">
                  {w.step}
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-950 dark:text-slate-100">{w.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Full-Width Product Preview Showcase */}
      <section className="bg-white py-16 dark:bg-[#0b1120]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Product Showcase
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-950 dark:text-slate-100 sm:text-3xl">
              Explore BuildTrack ERP Screens
            </h2>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Illustrative screen previews representing actual BuildTrack ERP workflows.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {PREVIEW_SCREENS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActivePreviewId(s.id)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activePreviewId === s.id
                    ? 'bg-slate-950 text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-700">
              <div>
                <h3 className="text-base font-bold text-slate-950 dark:text-slate-100">{activePreview.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{activePreview.caption}</p>
              </div>
              <span className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Illustrative Sample Data
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {activePreview.stats.map((st) => (
                <div key={st.label} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">{st.label}</div>
                  <div className="mt-1 text-xl font-bold text-slate-950 dark:text-slate-100">{st.value}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2">
              {activePreview.rows.map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>{row}</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Why BuildTrack ERP */}
      <section id="features" className="border-t border-slate-200 bg-[#faf9f6] py-16 dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Why BuildTrack ERP
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-950 dark:text-slate-100 sm:text-3xl">
              Built for Accuracy, Accountability, and Scale
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-950 text-amber-400 dark:bg-amber-500/15">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-950 dark:text-slate-100">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-slate-950 py-14 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold sm:text-3xl">
            Take Control of Your Construction Business.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300">
            Schedule a guided product walkthrough or sign in to your company workspace on MasTec BuildTrack ERP.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="#demo-form"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Request a Free Demo
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              BuildTrack ERP Login
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="border-t border-slate-800 bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
          <div className="space-y-2">
            <div className="text-sm font-bold text-white">Mas-Tec Construction &amp; Developers</div>
            <p className="text-xs text-slate-400">
              BuildTrack ERP — Construction Management, Estimation, Material Specs, and GST Accounting SaaS.
            </p>
            <div className="flex items-center gap-1.5 pt-1 text-xs text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              <span>Bhatkal, Karnataka • India</span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold uppercase tracking-wider text-white">Quick Links</div>
            <div className="grid grid-cols-2 gap-1.5 text-slate-400">
              <a href="#top" className="hover:text-white">Home</a>
              <a href="#features" className="hover:text-white">Features</a>
              <a href="#modules" className="hover:text-white">Modules</a>
              <a href="#how-it-works" className="hover:text-white">How It Works</a>
              <a href="#demo-form" className="hover:text-white">Request Demo</a>
              <Link href="/login" className="hover:text-white">BuildTrack ERP Login</Link>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold uppercase tracking-wider text-white">Contact &amp; Legal</div>
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-amber-400" />
              <a href="tel:+919311004411" className="hover:text-white">+91 93110 04411</a>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-amber-400" />
              <a href="mailto:mastec.bkl@gmail.com" className="hover:text-white">mastec.bkl@gmail.com</a>
            </div>
            <div className="flex gap-4 pt-2 text-slate-400">
              <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-white">
                Privacy Policy
              </button>
              <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-white">
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © 2026 Mas-Tec Construction &amp; Developers • BuildTrack ERP. All rights reserved.
        </div>
      </footer>

      {/* Privacy / Terms Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <h3 className="text-base font-bold">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    Mas-Tec Construction &amp; Developers collects demo inquiry details (name, email,
                    mobile, company name, city, and project requirements) solely to schedule ERP
                    walkthroughs and provision authorized tenant workspaces.
                  </p>
                  <p>
                    All tenant operational, financial, and estimation data inside BuildTrack ERP is
                    strictly isolated per company ID and never shared across tenants.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Access to BuildTrack ERP company workspaces is subject to SaaS administrator
                    approval, applicable subscription terms, and verified billing where configured.
                  </p>
                  <p>
                    For enterprise licensing or support inquiries, contact mastec.bkl@gmail.com or
                    call +91 93110 04411.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
