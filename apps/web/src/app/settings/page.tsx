'use client';

import React from 'react';
import Link from 'next/link';
import { Building2, Mail, Palette, Phone, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { ThemeSelector, useTheme } from '@/components/ThemeContext';

export default function UserProfileAndAppearancePage() {
  const { user } = useAuth();
  const { preference, resolvedTheme, systemTheme } = useTheme();

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Profile &amp; Appearance Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your workspace theme preference (System Default, Light, or Dark) and inspect your account profile.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* Appearance Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Appearance &amp; Theme Mode
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saved to your user account and applied automatically across sessions without restart.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Mode: <span className="uppercase text-slate-900 dark:text-slate-100">{preference}</span> • Active:{' '}
            <span className="capitalize text-amber-600 dark:text-amber-400">{resolvedTheme}</span>
            {preference === 'system' ? ` (OS: ${systemTheme})` : ''}
          </span>
        </div>

        <ThemeSelector variant="cards" />
      </section>

      {/* User Profile Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
          <UserCheck className="h-5 w-5 text-amber-500" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            User Account Information
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Full Name
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">{user.fullName}</div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Mail className="h-3.5 w-3.5" /> Email
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{user.email}</div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Phone className="h-3.5 w-3.5" /> Phone
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {user.phone || 'Not configured'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Shield className="h-3.5 w-3.5" /> Role
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
              {user.isSuperAdmin ? 'SAAS_SUPER_ADMIN' : user.role?.name || 'USER'}
            </div>
          </div>

          {user.company && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800 sm:col-span-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Building2 className="h-3.5 w-3.5" /> Active Workspace Tenant
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {user.company.name} ({user.company.code})
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Currency: {user.company.currency} • GSTIN: {user.company.gstin || 'Unregistered'}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
