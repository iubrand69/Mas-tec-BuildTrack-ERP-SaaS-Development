'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';

interface SaasOverview {
  metrics: {
    totalCompanies: number;
    activeCompanies: number;
    suspendedCompanies: number;
    totalUsers: number;
    totalProjects: number;
  };
  plans: Array<{
    id: string;
    code: string;
    name: string;
    monthlyPrice: string;
    maxUsers: number;
    maxProjects: number;
  }>;
  companies: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
    city?: string | null;
    plan?: { id: string; code: string; name: string } | null;
    _count: { users: number; projects: number; sites: number };
  }>;
}

export default function SaasAdminPage() {
  const [data, setData] = useState<SaasOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiFetch<SaasOverview>('/saas/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SaaS admin overview');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleStatus = async (companyId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiFetch(`/saas/companies/${companyId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-amber-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">SaaS Platform Administration</h1>
          <p className="text-sm text-slate-500">Multi-tenant control plane, plans, and tenant lifecycle.</p>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs uppercase text-slate-500">Total Companies</div>
              <div className="mt-1 text-2xl font-bold">{data.metrics.totalCompanies}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs uppercase text-slate-500">Active Tenants</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">{data.metrics.activeCompanies}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs uppercase text-slate-500">Total Users</div>
              <div className="mt-1 text-2xl font-bold">{data.metrics.totalUsers}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs uppercase text-slate-500">Total Projects</div>
              <div className="mt-1 text-2xl font-bold">{data.metrics.totalProjects}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-slate-900">Registered Construction Companies</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3">Usage (U / P / S)</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.companies.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs font-bold">{c.code}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.city || '—'}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">{c.plan?.name || 'Custom'}</td>
                      <td className="py-2.5 pr-3 text-xs">
                        {c._count.users} / {c._count.projects} / {c._count.sites}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-semibold ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => toggleStatus(c.id, c.status)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                        >
                          {c.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-slate-900">SaaS Subscription Plans</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {data.plans.map((p) => (
                <div key={p.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="font-mono text-xs font-bold text-amber-700">{p.code}</div>
                  <div className="text-base font-bold text-slate-900">{p.name}</div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900">
                    {formatINR(p.monthlyPrice)}<span className="text-xs font-normal text-slate-500">/mo</span>
                  </div>
                  <div className="mt-2 text-xs text-slate-600">
                    Up to {p.maxUsers} users • {p.maxProjects} projects
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
