'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Building2, KeyRound, Mail, Palette, Phone, Shield, UserCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth, UserSession } from '@/components/AuthContext';
import { ThemeSelector, useTheme } from '@/components/ThemeContext';
import {
  evaluatePasswordStrength,
  PasswordInput,
  PasswordStrengthMeter,
} from '@/components/PasswordInput';

export default function UserProfileAndAppearancePage() {
  const { user, applyAuthSession } = useAuth();
  const { preference, resolvedTheme, systemTheme } = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  if (!user) return null;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    const { isValid } = evaluatePasswordStrength(newPassword);
    if (!isValid) {
      setPwError(
        'New password must be at least 12 characters and include uppercase, lowercase, number, and special character.',
      );
      return;
    }

    setPwBusy(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        message: string;
        accessToken: string;
        user: UserSession;
      }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      applyAuthSession(res.accessToken, res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(res.message);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setPwBusy(false);
    }
  };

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

      {/* Change Password */}
      <section
        id="change-password"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
          <KeyRound className="h-5 w-5 text-amber-500" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Change Password
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your password (minimum 12 characters). Changing your password signs out other active sessions.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="max-w-lg space-y-4">
          {user.mustChangePassword && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
              You are currently using a temporary password. Please set a new permanent password below.
            </div>
          )}

          {pwError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              {pwError}
            </div>
          )}

          {pwSuccess && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              {pwSuccess}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Current Password
            </label>
            <PasswordInput
              required
              showIcon
              autoComplete="current-password"
              value={currentPassword}
              onChange={setCurrentPassword}
              placeholder="Enter current password"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              New Password
            </label>
            <PasswordInput
              required
              minLength={12}
              showIcon
              autoComplete="new-password"
              value={newPassword}
              onChange={setNewPassword}
              placeholder="At least 12 characters"
            />
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Confirm New Password
            </label>
            <PasswordInput
              required
              minLength={12}
              showIcon
              autoComplete="new-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Re-enter new password"
            />
          </div>

          <button
            type="submit"
            disabled={pwBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" />
            {pwBusy ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>
      </section>
    </div>
  );
}
