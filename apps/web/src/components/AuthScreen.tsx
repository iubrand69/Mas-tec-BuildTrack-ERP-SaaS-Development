'use client';

import React, { useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Eye, EyeOff, HardHat, Lock, Mail, UserPlus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from './AuthContext';
import { ThemeSelector } from './ThemeContext';

export function AuthScreen() {
  const { login, registerCompany } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [error, setError] = useState<string | null>(null);
  const [registerNotice, setRegisterNotice] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);
  const [smtpWarning, setSmtpWarning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register Company state
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [gstin, setGstin] = useState('');
  const [city, setCity] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotSuccess(null);
    setSmtpWarning(false);
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        smtpConfigured?: boolean;
        message: string;
      }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setForgotSuccess(res.message);
      if (res.smtpConfigured === false) {
        setSmtpWarning(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process reset request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRegisterNotice(null);
    setSubmitting(true);
    try {
      const res = await registerCompany({
        companyName,
        companyCode,
        gstin: gstin || undefined,
        stateCode: '27',
        city: city || undefined,
        adminFullName,
        adminEmail,
        adminPassword,
      });
      if (res?.pendingApproval) {
        setRegisterNotice(
          res.message ||
            'Your company registration has been submitted successfully. Your account is awaiting SaaS administrator approval.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Company registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const fillSeededTenant = () => {
    setMode('login');
    setEmail('admin@apexbuilders.in');
    setPassword('ApexAdmin@123');
    setError(null);
  };

  const fillSuperAdmin = () => {
    setMode('login');
    setEmail('inam.111@gmail.com');
    setPassword('');
    setError(null);
  };

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <div className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-950 to-amber-950/30 p-12 lg:flex">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/mastec-logo.png"
                alt="MasTec Logo"
                className="h-16 w-auto max-w-[180px] shrink-0 object-contain"
              />
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">MASTEC</h1>
                <p className="text-xs text-slate-400">Construction &amp; Developer • From Design to Final Finish</p>
              </div>
            </div>

        <div className="max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <HardHat className="h-3.5 w-3.5" />
            Phase 1–3 Production Foundation • INR & GST Ready
          </div>
          <h2 className="text-4xl font-bold leading-tight text-white">
            Site operations, labour payroll, and immutable inventory in one ledger.
          </h2>
          <ul className="space-y-3 text-sm text-slate-300">
            <li>• Strict multi-tenant isolation across companies, projects, and sites</li>
            <li>• Duplicate-safe daily labour attendance, piece-rate measurement & wage runs</li>
            <li>• PR → RFQ → PO (Central Warehouse or Direct-to-Site) → GRN → Stock Transfers</li>
            <li>• Balanced double-entry GST accounting & immutable audit logs</li>
          </ul>
          <div>
            <a
              href="/demo"
              className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              Explore Features &amp; Request a Free Demo →
            </a>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          MasTec • PostgreSQL 17 + NestJS + Next.js
        </div>
      </div>

      <div className="flex w-full items-center justify-center bg-white p-6 text-slate-900 dark:bg-slate-900 dark:text-slate-100 lg:w-[520px] lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Appearance
            </span>
            <ThemeSelector variant="segmented" />
          </div>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Register Company
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {registerNotice && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{registerNotice}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/mastec-logo.png"
                  alt="MasTec Logo"
                  className="h-12 w-auto max-w-[130px] shrink-0 object-contain lg:hidden"
                />
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Sign in to MasTec</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Access your company workspace or SaaS control plane.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@apexbuilders.in"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                      setForgotSuccess(null);
                      setSmtpWarning(false);
                    }}
                    className="text-xs font-semibold text-amber-600 hover:text-amber-500"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-10 text-sm focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 rounded p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-slate-950 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <div className="mb-2 font-semibold text-slate-800">Seeded Accounts (clean tenant setup):</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={fillSeededTenant}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Fill Company Admin (APEXCON)
                  </button>
                  <button
                    type="button"
                    onClick={fillSuperAdmin}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Fill SaaS Super Admin
                  </button>
                </div>
              </div>
            </form>
          ) : mode === 'forgot' ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Reset your password</h2>
                <p className="text-sm text-slate-500">
                  Enter your registered email to receive a 15-minute password reset link.
                </p>
              </div>

              {forgotSuccess && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="bg-transparent">{forgotSuccess}</span>
                </div>
              )}

              {smtpWarning && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Email delivery (SMTP) is not configured on the server yet. Please contact your Company Admin to reset your password, or configure SMTP environment variables in Hostinger.
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Registered Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setForgotSuccess(null);
                }}
                className="flex w-full items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Onboard Construction Company</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Provisions an isolated tenant, Central Warehouse, RBAC roles, and GST Chart of Accounts.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Company Name</label>
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Metro Civil Works Pvt Ltd"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Company Code</label>
                  <input
                    required
                    value={companyCode}
                    onChange={(e) => setCompanyCode(e.target.value)}
                    placeholder="METROCIVIL"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">GSTIN (Optional)</label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="27AABCM1234F1Z2"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">City</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Mumbai"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Admin Full Name</label>
                  <input
                    required
                    value={adminFullName}
                    onChange={(e) => setAdminFullName(e.target.value)}
                    placeholder="Vikram Desai"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Admin Email</label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="vikram@metrocivil.in"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Password (min 6 chars)</label>
                <div className="relative">
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((prev) => !prev)}
                    aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                    title={showAdminPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 rounded p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                  >
                    {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Provisioning Tenant...' : 'Create Company Workspace'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
