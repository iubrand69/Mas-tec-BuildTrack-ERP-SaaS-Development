'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Palette, Shield, UserPlus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ThemeSelector } from '@/components/ThemeContext';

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
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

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
              <div key={u.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-semibold text-slate-900">{u.fullName}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  {u.role?.name || 'NO_ROLE'}
                </span>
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
    </div>
  );
}
