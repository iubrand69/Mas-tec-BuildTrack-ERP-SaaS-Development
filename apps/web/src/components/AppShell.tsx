'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Calculator,
  CalendarClock,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  Hammer,
  HardHat,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Package,
  Palette,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sofa,
  Sun,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { AuthScreen } from './AuthScreen';
import { MasTecEcosystemHomePage } from './ecosystem/MasTecEcosystemHomePage';
import { useTheme } from './ThemeContext';
import { SpellingAssistantButton } from './SpellingAssistant';
import { API_BASE } from '../lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'Executive Dashboard', icon: LayoutDashboard, superAdminOnly: false },
  { href: '/customers', label: 'Customers', icon: Users, superAdminOnly: false },
  { href: '/projects', label: 'Projects & Sites', icon: Layers, superAdminOnly: false },
  { href: '/renovation', label: 'Renovation Projects', icon: Hammer, superAdminOnly: false },
  { href: '/site-financials', label: 'Site Financials', icon: Wallet, superAdminOnly: false },
  { href: '/site-materials', label: 'Site Materials', icon: Package, superAdminOnly: false },
  { href: '/calculator', label: 'Material Calculator & BOQ', icon: Calculator, superAdminOnly: false },
  { href: '/material-specs', label: 'Client Material Specs', icon: ClipboardList, superAdminOnly: false },
  { href: '/interior-specs', label: 'Interior Product Selection', icon: Sofa, superAdminOnly: false },
];

const QUOTATION_SUBMENU = [
  { href: '/quotations', label: 'Quotation Dashboard' },
  { href: '/quotations/new?mode=ESTIMATE', label: 'Create New Estimate' },
  { href: '/quotations/new?mode=QUOTATION', label: 'Create New Quotation' },
  { href: '/quotations/new?turnkey=1', label: 'Turnkey Per Sq.Ft. Quote' },
  { href: '/quotations/list', label: 'All Quotations' },
  { href: '/quotations/list?status=DRAFT', label: 'Draft Quotations' },
  { href: '/quotations/list?status=SENT', label: 'Sent Quotations' },
  { href: '/quotations/list?status=ACCEPTED', label: 'Approved Quotations' },
  { href: '/quotations/list?status=REJECTED', label: 'Rejected Quotations' },
  { href: '/quotations/list?status=EXPIRED', label: 'Expired Quotations' },
  { href: '/quotations/list?revised=true', label: 'Revised Quotations' },
  { href: '/quotations/followups', label: 'Customer Follow-ups' },
  { href: '/quotations/templates', label: 'Quotation Templates' },
  { href: '/quotations/terms', label: 'Terms & Conditions' },
  { href: '/quotations/reports', label: 'Quotation Reports' },
];

const NAV_ITEMS_AFTER = [
  { href: '/labour', label: 'Labour & Wages', icon: HardHat, superAdminOnly: false },
  { href: '/labour/weekly-report', label: 'Manpower Weekly Report', icon: CalendarRange, superAdminOnly: false },
  { href: '/procurement', label: 'Procurement & GRN', icon: ShoppingCart, superAdminOnly: false },
  { href: '/supplier-balances', label: 'Supplier Balances & Sites', icon: Truck, superAdminOnly: false },
  { href: '/inventory', label: 'Warehouses & Inventory', icon: Package, superAdminOnly: false },
  { href: '/services', label: 'Handyman & Bookings', icon: Wrench, superAdminOnly: false },
  { href: '/technicians', label: 'Technicians & Earnings', icon: UserCheck, superAdminOnly: false },
  { href: '/maintenance', label: 'AMC, PM & Warranties', icon: CalendarClock, superAdminOnly: false },
  { href: '/service-invoices', label: 'Service Invoicing', icon: FileText, superAdminOnly: false },
  { href: '/accounting', label: 'Accounting & Audit', icon: Scale, superAdminOnly: false },
  { href: '/company', label: 'Company, Users & RBAC', icon: Building2, superAdminOnly: false },
  { href: '/subscription', label: 'Subscription & Billing', icon: CreditCard, superAdminOnly: false },
  { href: '/settings', label: 'Profile & Appearance', icon: Palette, superAdminOnly: false },
  { href: '/saas', label: 'SaaS Platform Admin', icon: ShieldCheck, superAdminOnly: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { preference, resolvedTheme, setThemePreference } = useTheme();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quotationsOpen, setQuotationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (
    pathname?.startsWith('/quote-approval') ||
    pathname?.startsWith('/reset-password') ||
    pathname?.startsWith('/demo') ||
    pathname?.startsWith('/login')
  ) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
        <div className="flex items-center gap-3 text-sm font-medium">
          <ClipboardList className="h-5 w-5 animate-pulse text-amber-500" />
          Loading MasTec workspace...
        </div>
      </div>
    );
  }

  if (!user) {
    if (pathname === '/') {
      return <MasTecEcosystemHomePage />;
    }
    return <AuthScreen />;
  }

  const visibleNavBefore = NAV_ITEMS.filter((item) => {
    if (item.superAdminOnly) return user.isSuperAdmin;
    if (user.isSuperAdmin && !user.companyId) {
      return item.href === '/saas' || item.href === '/';
    }
    return true;
  });

  const visibleNavAfter = NAV_ITEMS_AFTER.filter((item) => {
    if (item.superAdminOnly) return user.isSuperAdmin;
    if (user.isSuperAdmin && !user.companyId) {
      return item.href === '/saas' || item.href === '/';
    }
    return true;
  });

  const showQuotationsMenu = !(user.isSuperAdmin && !user.companyId);

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col transform border-r border-slate-800 bg-slate-950 text-slate-100 transition-transform print:hidden lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            aria-label="Go to Dashboard"
            title="Go to Dashboard"
            className="flex items-center gap-2.5 cursor-pointer rounded-md transition-opacity hover:opacity-90"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={user.company?.logoUrl || '/mastec-logo.png'}
              alt="MasTec Logo"
              className="h-10 w-auto max-w-[100px] shrink-0 object-contain"
            />
            <div>
              <div className="text-sm font-bold tracking-wide text-white">MASTEC</div>
              <div className="text-[11px] text-slate-400">Construction &amp; Developer</div>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-800 px-5 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Tenant
          </div>
          <div className="mt-0.5 truncate text-sm font-semibold text-amber-400">
            {user.company ? user.company.name : 'Platform Super Admin'}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">
            {user.company ? `${user.company.code} • ${user.company.currency}` : 'Global Control Plane'}
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNavBefore.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {showQuotationsMenu && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setQuotationsOpen((prev) => !prev)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  pathname?.startsWith('/quotations')
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-200 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Calculator className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>Estimation & Quotations</span>
                </span>
                {quotationsOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0" />
                )}
              </button>
              {quotationsOpen && (
                <div className="mt-1 space-y-0.5 pl-7">
                  {QUOTATION_SUBMENU.map((sub) => {
                    const baseHref = sub.href.split('?')[0];
                    const isExact = pathname === baseHref && !sub.href.includes('?');
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={() => setMobileOpen(false)}
                        className={`block rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                          isExact
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                        }`}
                      >
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {visibleNavAfter.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 bg-slate-950 p-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/settings"
              onClick={() => setMobileOpen(false)}
              title="Profile & Appearance Settings"
              className="min-w-0 flex-1 rounded-lg px-1.5 py-1 transition hover:bg-slate-900"
            >
              <div className="truncate text-sm font-medium text-white">{user.fullName}</div>
              <div className="truncate text-xs text-slate-400">
                {user.isSuperAdmin ? 'SAAS_SUPER_ADMIN' : user.role?.name || 'USER'} • Appearance
              </div>
            </Link>
            <button
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 print:hidden dark:border-slate-800 dark:bg-slate-900 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href="/"
              aria-label="Go to Dashboard"
              title="Go to Dashboard"
              className="shrink-0 cursor-pointer rounded transition-opacity hover:opacity-85"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={user.company?.logoUrl || '/mastec-logo.png'}
                alt="MasTec"
                className="h-9 w-auto max-w-[90px] shrink-0 object-contain"
              />
            </Link>
            <div className="truncate text-sm font-medium text-slate-600 dark:text-slate-300">
              {user.company
                ? `${user.company.name} • GSTIN: ${user.company.gstin || 'Unregistered'}`
                : 'MasTec SaaS Multi-Tenant Console'}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs sm:gap-3">
            <SpellingAssistantButton />
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-900 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-slate-950">
                  {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span className="hidden max-w-[110px] truncate md:inline">{user.fullName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <div className="border-b border-slate-200 px-2.5 py-2 dark:border-slate-700">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{user.fullName}</div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{user.email}</div>
                  </div>

                  <div className="border-b border-slate-200 px-2.5 py-2 dark:border-slate-700">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <span>Appearance</span>
                      <span className="capitalize text-amber-600 dark:text-amber-400">
                        {preference === 'system' ? `System (${resolvedTheme})` : preference}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['system', 'System', Monitor],
                          ['light', 'Light', Sun],
                          ['dark', 'Dark', Moon],
                        ] as const
                      ).map(([mode, label, Icon]) => {
                        const active = preference === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => void setThemePreference(mode)}
                            className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                              active
                                ? 'bg-amber-500 text-slate-950'
                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <Icon className="h-3 w-3" />
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-0.5 pt-1.5">
                    <Link
                      href="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-900 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <Palette className="h-3.5 w-3.5 text-amber-500" />
                      User Profile &amp; Appearance
                    </Link>
                    <Link
                      href="/company"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-900 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <Settings className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                      Application &amp; Company Settings
                    </Link>
                    <a
                      href={`${API_BASE.replace(/\/api\/v1\/?$/, '')}/api/docs`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <FileText className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                      OpenAPI Docs
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-red-300 dark:hover:bg-red-500/15"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden p-3 print:p-0 sm:p-4 lg:p-8">
          {user.mustChangePassword && !pathname?.startsWith('/settings') && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
              <span>
                <strong>Action Required:</strong> You are signed in with a temporary password. Please update your password now.
              </span>
              <Link
                href="/settings#change-password"
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Change Password
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
