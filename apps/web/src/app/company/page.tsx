'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Copy, KeyRound, Mail, Palette, Shield, UserPlus, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/AuthContext';
import { ThemeSelector } from '@/components/ThemeContext';
import {
  evaluatePasswordStrength,
  PasswordInput,
  PasswordStrengthMeter,
} from '@/components/PasswordInput';

interface CompanySettings {
  id: string;
  code: string;
  name: string;
  legalName?: string | null;
  gstin?: string | null;
  pan?: string | null;
  stateCode: string;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logoUrl?: string | null;
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankIfsc?: string | null;
  upiId?: string | null;
  invoicePrefix?: string | null;
  quotationPrefix?: string | null;
  defaultGstRate?: number | string | null;
  currency: string;
  financialYearStartMonth: number;
}

interface RoleItem {
  id: string;
  name: string;
  description?: string | null;
  permissions: string[];
  isSystem: boolean;
}

interface UserItem {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  isActive: boolean;
  role?: { id: string; name: string } | null;
}

export default function CompanyPage() {
  const { user: currentUser, hasPermission } = useAuth();
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Admin Reset Password modal state
  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);
  const [resetMode, setResetMode] = useState<'generate' | 'manual'>('generate');
  const [resetManualPw, setResetManualPw] = useState('');
  const [requireChangeOnLogin, setRequireChangeOnLogin] = useState(true);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [generatedTempPw, setGeneratedTempPw] = useState<string | null>(null);

  // SMTP Diagnostics state (Admin only)
  const [smtpDiag, setSmtpDiag] = useState<{
    configured: boolean;
    missingVars: string[];
    host: string | null;
    port: number;
    secure: boolean;
    tlsMode: string;
    from: string | null;
    appUrl: string;
  } | null>(null);
  const [smtpStatusMsg, setSmtpStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [smtpVerifying, setSmtpVerifying] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // User create form
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPhone, setUPhone] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uRoleId, setURoleId] = useState('');

  const load = async () => {
    try {
      const [s, r, u] = await Promise.all([
        apiFetch<CompanySettings>('/company/settings'),
        apiFetch<RoleItem[]>('/company/roles'),
        apiFetch<UserItem[]>('/company/users'),
      ]);
      setSettings(s);
      setRoles(r);
      setUsers(u);
      if (r.length > 0 && !uRoleId) {
        const siteEng = r.find((x) => x.name === 'SITE_ENGINEER') ?? r[0];
        setURoleId(siteEng.id);
      }
      if (hasPermission('USERS_MANAGE')) {
        apiFetch<NonNullable<typeof smtpDiag>>('/company/smtp/diagnostics')
          .then((diag) => {
            setSmtpDiag(diag);
            if (!testEmailTo && currentUser?.email) {
              setTestEmailTo(currentUser.email);
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load company module');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setError(null);
    setMsg(null);
    try {
      const updated = await apiFetch<CompanySettings>('/company/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          name: settings.name,
          legalName: settings.legalName,
          gstin: settings.gstin,
          pan: settings.pan,
          stateCode: settings.stateCode,
          city: settings.city,
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          logoUrl: settings.logoUrl,
          bankName: settings.bankName,
          bankAccountNo: settings.bankAccountNo,
          bankIfsc: settings.bankIfsc,
          upiId: settings.upiId,
          invoicePrefix: settings.invoicePrefix,
          quotationPrefix: settings.quotationPrefix,
          defaultGstRate:
            settings.defaultGstRate !== undefined && settings.defaultGstRate !== null
              ? Number(settings.defaultGstRate)
              : undefined,
        }),
      });
      setSettings(updated);
      setMsg('Company settings saved and audited.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/company/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: uName,
          email: uEmail,
          phone: uPhone || undefined,
          password: uPassword,
          roleId: uRoleId,
        }),
      });
      setUName('');
      setUEmail('');
      setUPhone('');
      setUPassword('');
      setMsg('User provisioned with backend RBAC enforcement.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Settings, Users & RBAC</h1>
        <p className="text-sm text-slate-500">
          Configure Indian GST registration, manage tenant staff, and inspect role permissions enforced by the API.
        </p>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
          <Palette className="h-4 w-4 text-amber-600" />
          Application Appearance &amp; Theme Mode
        </div>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Choose System Default (Recommended), Light, or Dark theme for your account across sessions and devices.
        </p>
        <ThemeSelector variant="cards" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {settings && (
          <form onSubmit={handleSaveSettings} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Building2 className="h-4 w-4 text-amber-600" />
              Company Tax & Profile ({settings.code})
            </div>
            <input
              required
              value={settings.name}
              onChange={(e) => setSettings({ ...settings, name: e.target.value })}
              placeholder="Display Name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={settings.gstin || ''}
                onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                placeholder="GSTIN"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <input
                value={settings.pan || ''}
                onChange={(e) => setSettings({ ...settings, pan: e.target.value })}
                placeholder="PAN"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <input
              value={settings.city || ''}
              onChange={(e) => setSettings({ ...settings, city: e.target.value })}
              placeholder="City"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={settings.address || ''}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              placeholder="Registered Address"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={settings.phone || ''}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                placeholder="Company Phone"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={settings.email || ''}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                placeholder="Company Email"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={settings.invoicePrefix || 'INV'}
                onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
                placeholder="Invoice Prefix (e.g. INV)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <input
                value={settings.upiId || ''}
                onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
                placeholder="UPI ID (for Invoices)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={settings.quotationPrefix || ''}
                onChange={(e) => setSettings({ ...settings, quotationPrefix: e.target.value })}
                placeholder="Quotation Prefix (e.g. QTN)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <input
                type="number"
                min="0"
                max="28"
                step="0.5"
                value={settings.defaultGstRate ?? 18}
                onChange={(e) => setSettings({ ...settings, defaultGstRate: e.target.value })}
                placeholder="Default GST Rate (%)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={settings.bankName || ''}
                onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
                placeholder="Bank Name"
                className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
              />
              <input
                value={settings.bankAccountNo || ''}
                onChange={(e) => setSettings({ ...settings, bankAccountNo: e.target.value })}
                placeholder="Account Number"
                className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
              />
              <input
                value={settings.bankIfsc || ''}
                onChange={(e) => setSettings({ ...settings, bankIfsc: e.target.value })}
                placeholder="IFSC Code"
                className="rounded-lg border border-slate-300 px-2 py-2 text-xs uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600">
                Company Logo URL or Upload (shown on printed A4 documents &amp; dashboard)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings.logoUrl || '/mastec-logo.png'}
                  alt={settings.name || 'Company Logo'}
                  className="h-10 w-auto max-w-[110px] shrink-0 object-contain"
                />
                <input
                  value={settings.logoUrl || '/mastec-logo.png'}
                  onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                  placeholder="/mastec-logo.png or upload image"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setSettings({ ...settings, logoUrl: reader.result });
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="w-40 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Save Company Settings
            </button>
          </form>
        )}

        <form onSubmit={handleCreateUser} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <UserPlus className="h-4 w-4 text-amber-600" />
            Add Tenant User
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Full Name"
              value={uName}
              onChange={(e) => setUName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Work Email"
              value={uEmail}
              onChange={(e) => setUEmail(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Phone"
              value={uPhone}
              onChange={(e) => setUPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6)"
              value={uPassword}
              onChange={(e) => setUPassword(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <select
            required
            value={uRoleId}
            onChange={(e) => setURoleId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.permissions.length} permissions)
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Create User
          </button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold text-slate-900">Company Users ({users.length})</h2>
          <div className="divide-y divide-slate-100 text-sm">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-semibold text-slate-900">{u.fullName}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    {u.role?.name || 'NO_ROLE'}
                  </span>
                  {hasPermission('USERS_MANAGE') && currentUser?.id !== u.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setResetMode('generate');
                        setResetManualPw('');
                        setRequireChangeOnLogin(true);
                        setResetError(null);
                        setGeneratedTempPw(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <KeyRound className="h-3 w-3" />
                      Reset Password
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 font-bold text-slate-900">
            <Shield className="h-4 w-4 text-amber-600" />
            RBAC Roles Matrix ({roles.length})
          </div>
          <div className="space-y-2 text-xs">
            {roles.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900">{r.name}</span>
                  <span className="text-slate-500">{r.permissions.length} permissions</span>
                </div>
                <div className="mt-1 truncate text-slate-500">{r.permissions.join(', ')}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {hasPermission('USERS_MANAGE') && smtpDiag && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-amber-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  SMTP Email Delivery &amp; Password Reset Diagnostics
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reads SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, and APP_URL from server environment variables.
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                smtpDiag.configured
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
            >
              {smtpDiag.configured ? 'Configured' : 'Not Configured'}
            </span>
          </div>

          {!smtpDiag.configured && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
              Email delivery (SMTP) is not configured on the server yet. Missing environment variables:{' '}
              <span className="font-mono font-semibold">{smtpDiag.missingVars.join(', ')}</span>.
            </div>
          )}

          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="text-slate-500 dark:text-slate-400">SMTP Host</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {smtpDiag.host || 'Not set'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Port / TLS Mode</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {smtpDiag.port} ({smtpDiag.tlsMode})
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Sender (SMTP_FROM)</div>
              <div className="mt-0.5 truncate font-mono font-semibold text-slate-900 dark:text-slate-100">
                {smtpDiag.from || 'Not set'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Reset Link Base (APP_URL)</div>
              <div className="mt-0.5 truncate font-mono font-semibold text-slate-900 dark:text-slate-100">
                {smtpDiag.appUrl}
              </div>
            </div>
          </div>

          {smtpStatusMsg && (
            <div
              className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                smtpStatusMsg.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
              }`}
            >
              {smtpStatusMsg.text}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={smtpVerifying}
              onClick={async () => {
                setSmtpVerifying(true);
                setSmtpStatusMsg(null);
                try {
                  const res = await apiFetch<{ ok: boolean; message: string }>('/company/smtp/verify', {
                    method: 'POST',
                  });
                  setSmtpStatusMsg({ ok: res.ok, text: res.message });
                } catch (err) {
                  setSmtpStatusMsg({
                    ok: false,
                    text: err instanceof Error ? err.message : 'SMTP verification failed',
                  });
                } finally {
                  setSmtpVerifying(false);
                }
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {smtpVerifying ? 'Verifying...' : 'Verify SMTP Connection'}
            </button>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!testEmailTo.trim()) return;
                setSendingTestEmail(true);
                setSmtpStatusMsg(null);
                try {
                  const res = await apiFetch<{ sent: boolean; message: string }>('/company/smtp/test-email', {
                    method: 'POST',
                    body: JSON.stringify({ to: testEmailTo.trim() }),
                  });
                  setSmtpStatusMsg({ ok: res.sent, text: res.message });
                } catch (err) {
                  setSmtpStatusMsg({
                    ok: false,
                    text: err instanceof Error ? err.message : 'Failed to send test email',
                  });
                } finally {
                  setSendingTestEmail(false);
                }
              }}
              className="flex flex-1 flex-wrap items-center gap-2"
            >
              <input
                type="email"
                required
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder="recipient@example.com"
                className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={sendingTestEmail || !smtpDiag.configured}
                className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {sendingTestEmail ? 'Sending...' : 'Send Test Email'}
              </button>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-amber-500" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Reset User Password
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {resetTarget.fullName} ({resetTarget.email})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {generatedTempPw ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  Password has been reset and all active sessions for this user were revoked. Share this temporary password securely (shown once):
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                  <span className="select-all break-all">{generatedTempPw}</span>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(generatedTempPw)}
                    className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-700"
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setResetError(null);
                  if (resetMode === 'manual') {
                    const { isValid } = evaluatePasswordStrength(resetManualPw);
                    if (!isValid) {
                      setResetError(
                        'Manual password must be at least 12 characters with uppercase, lowercase, number, and special character.',
                      );
                      return;
                    }
                  }
                  setResetBusy(true);
                  try {
                    const res = await apiFetch<{
                      ok: boolean;
                      temporaryPassword: string | null;
                      message: string;
                    }>(`/company/users/${resetTarget.id}/reset-password`, {
                      method: 'POST',
                      body: JSON.stringify({
                        mode: resetMode,
                        ...(resetMode === 'manual' ? { newPassword: resetManualPw } : {}),
                        requireChangeOnLogin,
                      }),
                    });
                    if (res.temporaryPassword) {
                      setGeneratedTempPw(res.temporaryPassword);
                    } else {
                      setMsg(`${resetTarget.fullName}: ${res.message}`);
                      setResetTarget(null);
                    }
                  } catch (err) {
                    setResetError(err instanceof Error ? err.message : 'Failed to reset password');
                  } finally {
                    setResetBusy(false);
                  }
                }}
                className="space-y-4"
              >
                {resetError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                    {resetError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setResetMode('generate')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      resetMode === 'generate'
                        ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Generate Temp Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetMode('manual')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      resetMode === 'manual'
                        ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Enter Password Manually
                  </button>
                </div>

                {resetMode === 'manual' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      New Password (min 12 chars)
                    </label>
                    <PasswordInput
                      required
                      minLength={12}
                      value={resetManualPw}
                      onChange={setResetManualPw}
                    />
                    <PasswordStrengthMeter password={resetManualPw} />
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={requireChangeOnLogin}
                    onChange={(e) => setRequireChangeOnLogin(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-500"
                  />
                  Require user to change password on next login
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="flex-1 rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetBusy}
                    className="flex-1 rounded-lg bg-amber-500 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    {resetBusy ? 'Resetting...' : 'Confirm Reset'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
