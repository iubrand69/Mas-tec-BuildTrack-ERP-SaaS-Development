'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  HardDrive,
  LifeBuoy,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { useAuth } from '@/components/AuthContext';

type TabKey =
  | 'overview'
  | 'companies'
  | 'users'
  | 'plans'
  | 'subscriptions'
  | 'payments'
  | 'support'
  | 'notifications'
  | 'audit';

type SubscriptionStatus =
  | 'PENDING_APPROVAL'
  | 'PENDING_PAYMENT'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'EXPIRED'
  | 'CANCELLED';

type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';
type SaasPaymentStatus = 'PENDING' | 'VERIFIED' | 'FAILED' | 'REFUNDED';
type SupportRequestStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
type SupportPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

const FEATURE_KEYS = [
  ['boqCalculator', 'BOQ & Material Calculator'],
  ['materialSpecs', 'Client Material Specs'],
  ['interiorBuilder', 'Interior Design Builder'],
  ['turnkeyQuotation', 'Turnkey & KSRB Quotations'],
  ['accountingGst', 'GST & Double-Entry Accounting'],
  ['procurementGrn', 'Procurement & GRN'],
  ['handymanServices', 'Services, AMC & Handyman'],
  ['pdfExport', 'Branded PDF Reports'],
] as const;

const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  PENDING_APPROVAL: 'Pending Approval',
  PENDING_PAYMENT: 'Pending Payment',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  HALF_YEARLY: 'Half-Yearly',
  ANNUAL: 'Annual',
};

function statusBadgeClass(status: string) {
  switch (status) {
    case 'ACTIVE':
    case 'VERIFIED':
    case 'RESOLVED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'PENDING_APPROVAL':
    case 'PENDING_PAYMENT':
    case 'PENDING':
    case 'OPEN':
    case 'IN_PROGRESS':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    case 'SUSPENDED':
    case 'FAILED':
    case 'EXPIRED':
    case 'CANCELLED':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

export default function SaasAdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [companiesList, setCompaniesList] = useState<any[]>([]);
  const [companyStatusFilter, setCompanyStatusFilter] = useState('');
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [plans, setPlans] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [subStatusFilter, setSubStatusFilter] = useState<string>('');
  const [payments, setPayments] = useState<any[]>([]);
  const [supportRequests, setSupportRequests] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Create Plan form
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planMonthly, setPlanMonthly] = useState('4999');
  const [planQuarterly, setPlanQuarterly] = useState('13999');
  const [planHalfYearly, setPlanHalfYearly] = useState('26999');
  const [planAnnual, setPlanAnnual] = useState('49999');
  const [planTrialDays, setPlanTrialDays] = useState('14');
  const [planStorageMb, setPlanStorageMb] = useState('10240');
  const [planMaxUsers, setPlanMaxUsers] = useState('25');
  const [planMaxProjects, setPlanMaxProjects] = useState('50');
  const [planReqApproval, setPlanReqApproval] = useState(true);
  const [planReqPayment, setPlanReqPayment] = useState(true);
  const [planFeatures, setPlanFeatures] = useState<Record<string, boolean>>({
    boqCalculator: true,
    materialSpecs: true,
    interiorBuilder: true,
    turnkeyQuotation: true,
    accountingGst: true,
    procurementGrn: true,
    handymanServices: true,
    pdfExport: true,
  });

  // Create Subscription form
  const [subCompanyId, setSubCompanyId] = useState('');
  const [subPlanId, setSubPlanId] = useState('');
  const [subCycle, setSubCycle] = useState<BillingCycle>('MONTHLY');
  const [subTrialDays, setSubTrialDays] = useState('14');
  const [subStorageMb, setSubStorageMb] = useState('10240');
  const [subApprovalReq, setSubApprovalReq] = useState(true);
  const [subPaymentReq, setSubPaymentReq] = useState(true);

  // Record Payment form
  const [paySubId, setPaySubId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI / Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [payStatus, setPayStatus] = useState<SaasPaymentStatus>('PENDING');

  // Create Support Request form
  const [supCompanyId, setSupCompanyId] = useState('');
  const [supSubject, setSupSubject] = useState('');
  const [supDesc, setSupDesc] = useState('');
  const [supPriority, setSupPriority] = useState<SupportPriority>('MEDIUM');

  const [tabErrors, setTabErrors] = useState<Partial<Record<TabKey, string>>>({});

  const loadAll = useCallback(async () => {
    if (!user?.isSuperAdmin) return;
    setLoading(true);
    setError(null);
    setTabErrors((prev) => ({ ...prev, [tab]: undefined }));

    try {
      if (tab === 'overview') {
        const ov = await apiFetch<any>('/saas/overview');
        setOverview(ov);
        if (ov?.plans) setPlans(ov.plans);
        if (!subCompanyId && ov?.companies?.length) {
          setSubCompanyId(ov.companies[0].id);
          setSupCompanyId(ov.companies[0].id);
        }
        if (!subPlanId && ov?.plans?.length) {
          setSubPlanId(ov.plans[0].id);
        }
      } else if (tab === 'companies') {
        const comps = await apiFetch<any[]>(
          `/saas/companies${companyStatusFilter ? `?status=${encodeURIComponent(companyStatusFilter)}` : ''}`,
        );
        setCompaniesList(comps);
      } else if (tab === 'users') {
        const us = await apiFetch<any[]>(
          `/saas/users${userSearch ? `?search=${encodeURIComponent(userSearch)}` : ''}`,
        );
        setUsersList(us);
      } else if (tab === 'plans') {
        const pl = await apiFetch<any[]>('/saas/plans');
        setPlans(pl);
        if (!subPlanId && pl?.length) setSubPlanId(pl[0].id);
      } else if (tab === 'subscriptions') {
        const subs = await apiFetch<any[]>(
          `/saas/subscriptions${subStatusFilter ? `?status=${encodeURIComponent(subStatusFilter)}` : ''}`,
        );
        setSubscriptions(subs);
        if (!paySubId && subs?.length) setPaySubId(subs[0].id);
        if (plans.length === 0) {
          const pl = await apiFetch<any[]>('/saas/plans');
          setPlans(pl);
          if (!subPlanId && pl?.length) setSubPlanId(pl[0].id);
        }
        if (!overview) {
          const ov = await apiFetch<any>('/saas/overview');
          setOverview(ov);
          if (!subCompanyId && ov?.companies?.length) setSubCompanyId(ov.companies[0].id);
        }
      } else if (tab === 'payments') {
        const pays = await apiFetch<any[]>('/saas/payments');
        setPayments(pays);
        if (subscriptions.length === 0) {
          const subs = await apiFetch<any[]>('/saas/subscriptions');
          setSubscriptions(subs);
          if (!paySubId && subs?.length) setPaySubId(subs[0].id);
        }
      } else if (tab === 'support') {
        const sups = await apiFetch<any[]>('/saas/support');
        setSupportRequests(sups);
        if (!overview) {
          const ov = await apiFetch<any>('/saas/overview');
          setOverview(ov);
          if (!supCompanyId && ov?.companies?.length) setSupCompanyId(ov.companies[0].id);
        }
      } else if (tab === 'notifications') {
        const notifs = await apiFetch<any[]>('/saas/notifications');
        setNotifications(notifs);
      } else if (tab === 'audit') {
        const logs = await apiFetch<any[]>('/saas/audit-logs?limit=100');
        setAuditLogs(logs);
      }
    } catch (err) {
      const msgText = err instanceof Error ? err.message : 'Failed to load section data';
      setTabErrors((prev) => ({ ...prev, [tab]: msgText }));
    } finally {
      setLoading(false);
    }
  }, [
    user?.isSuperAdmin,
    tab,
    companyStatusFilter,
    userSearch,
    subStatusFilter,
    subCompanyId,
    supCompanyId,
    subPlanId,
    paySubId,
    overview,
    plans.length,
    subscriptions.length,
  ]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!user?.isSuperAdmin) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-800 dark:bg-red-950/30">
        <Lock className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
        <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
          SaaS Super Admin Access Required
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          This SaaS Administration &amp; Subscription Control Plane is restricted to platform Super Administrators.
        </p>
      </div>
    );
  }

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setError(null);
    setMsg(null);
    try {
      await fn();
      setMsg(successMessage);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const tabs: Array<{ id: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'SaaS Dashboard', icon: Activity },
    { id: 'companies', label: `Registrations & Tenants (${companiesList.length})`, icon: Building2 },
    { id: 'users', label: `Users (${usersList.length})`, icon: Users },
    { id: 'plans', label: `Plans (${plans.length})`, icon: Sliders },
    { id: 'subscriptions', label: `Subscriptions (${subscriptions.length})`, icon: ShieldCheck },
    { id: 'payments', label: `Payments (${payments.length})`, icon: CreditCard },
    { id: 'support', label: `Support (${supportRequests.length})`, icon: LifeBuoy },
    { id: 'notifications', label: `Notifications (${unreadNotifs})`, icon: Bell },
    { id: 'audit', label: 'Audit Logs', icon: FileText },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              SaaS Administration &amp; Subscriptions
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Multi-tenant control plane: users, plans, approval-gated subscriptions, payments, storage, support &amp; audit logs.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}
      {tabErrors[tab] && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          <span>Unable to load this section: {tabErrors[tab]}</span>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="rounded border border-red-300 bg-white px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-slate-900 dark:text-red-300"
          >
            Retry
          </button>
        </div>
      )}
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          {msg}
        </div>
      )}

      {/* TAB 1: OVERVIEW & PLATFORM USAGE */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Tenants (Active / Total)</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview.metrics.activeCompanies} / {overview.metrics.totalCompanies}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Suspended: {overview.metrics.suspendedCompanies}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Platform Usage</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview.metrics.totalUsers} Users • {overview.metrics.totalProjects} Projects
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {overview.metrics.totalSites} Sites • {overview.metrics.documentEvents} Doc Events
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs uppercase text-slate-500 dark:text-slate-400">
                <span>Storage Used / Allocated</span>
                <HardDrive className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {overview.metrics.storageUsedMb} MB
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Allocated Limit: {overview.metrics.totalStorageLimitMb} MB ({overview.metrics.totalAttachments} files)
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Subscriptions &amp; Revenue</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {formatINR(overview.metrics.verifiedRevenue)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Active: {overview.metrics.activeSubscriptions} • Pending: {overview.metrics.pendingApprovalSubscriptions + overview.metrics.pendingPaymentSubscriptions} • Open Tickets: {overview.metrics.openSupportRequests}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <Building2 className="h-4 w-4 text-amber-500" />
              Tenant Accounts &amp; Status Control
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3">Usage (U / P / S)</th>
                    <th className="py-2 pr-3">Latest Subscription</th>
                    <th className="py-2 pr-3">Account Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.companies.map((c: any) => {
                    const latestSub = c.saasSubscriptions?.[0];
                    return (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-3 font-mono text-xs font-bold">{c.code}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{c.city || '—'}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{c.plan?.name || 'Unassigned'}</td>
                        <td className="py-2.5 pr-3 text-xs">
                          {c._count.users} / {c._count.projects} / {c._count.sites}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {latestSub ? (
                            <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(latestSub.status)}`}>
                              {SUBSCRIPTION_STATUS_LABELS[latestSub.status as SubscriptionStatus] || latestSub.status}
                            </span>
                          ) : (
                            <span className="text-slate-400">None</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${statusBadgeClass(c.status)}`}>
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                () =>
                                  apiFetch(`/saas/companies/${c.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      status: c.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                                    }),
                                  }),
                                `Updated ${c.name} status`,
                              )
                            }
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            {c.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: COMPANY REGISTRATIONS & TENANT APPROVALS */}
      {tab === 'companies' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900 dark:text-slate-100">
              Company Registrations &amp; Account Lifecycle
            </h2>
            <select
              value={companyStatusFilter}
              onChange={(e) => setCompanyStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="TRIAL">Trial</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Company</th>
                  <th className="py-2 pr-3">Admin</th>
                  <th className="py-2 pr-3">GSTIN / City</th>
                  <th className="py-2 pr-3">Plan / Registered</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Governance Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {companiesList.map((c) => {
                  const admin = c.users?.[0];
                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</div>
                        <div className="font-mono text-slate-500">{c.code}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{admin?.fullName || '—'}</div>
                        <div className="text-slate-500">{admin?.email || '—'}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{c.gstin || 'Unregistered'}</div>
                        <div className="text-slate-500">{c.city || '—'}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{c.plan?.name || 'Default'}</div>
                        <div className="text-slate-500">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`inline-block rounded-full border px-2 py-0.5 font-semibold ${statusBadgeClass(c.status)}`}>
                          {c.status}
                        </span>
                        {(c.rejectionReason || c.suspensionReason) && (
                          <div className="mt-1 max-w-[180px] truncate text-[11px] text-red-600 dark:text-red-400">
                            {c.rejectionReason || c.suspensionReason}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {(c.status === 'PENDING_APPROVAL' || c.status === 'REJECTED') && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      apiFetch(`/saas/companies/${c.id}/approve`, {
                                        method: 'POST',
                                        body: JSON.stringify({ activateTrial: false }),
                                      }),
                                    `Approved ${c.name}`,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-500"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      apiFetch(`/saas/companies/${c.id}/approve`, {
                                        method: 'POST',
                                        body: JSON.stringify({ activateTrial: true, trialDays: 14 }),
                                      }),
                                    `Approved 14-day trial for ${c.name}`,
                                  )
                                }
                                className="rounded border border-amber-500 px-2 py-1 font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                              >
                                14d Trial
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const reason = window.prompt(`Enter rejection reason for ${c.name}:`);
                                  if (!reason?.trim()) return;
                                  void runAction(
                                    () =>
                                      apiFetch(`/saas/companies/${c.id}/reject`, {
                                        method: 'POST',
                                        body: JSON.stringify({ reason: reason.trim() }),
                                      }),
                                    `Rejected ${c.name}`,
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </>
                          )}
                          {(c.status === 'ACTIVE' || c.status === 'TRIAL') && (
                            <button
                              type="button"
                              onClick={() => {
                                const reason = window.prompt(`Enter suspension reason for ${c.name}:`);
                                if (!reason?.trim()) return;
                                void runAction(
                                  () =>
                                    apiFetch(`/saas/companies/${c.id}/suspend`, {
                                      method: 'POST',
                                      body: JSON.stringify({ reason: reason.trim() }),
                                    }),
                                  `Suspended ${c.name}`,
                                );
                              }}
                              className="rounded border border-red-300 px-2 py-1 font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                            >
                              Suspend
                            </button>
                          )}
                          {c.status === 'SUSPENDED' && (
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/saas/companies/${c.id}/reactivate`, {
                                      method: 'POST',
                                    }),
                                  `Reactivated ${c.name}`,
                                )
                              }
                              className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-500"
                            >
                              Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: USERS MANAGEMENT */}
      {tab === 'users' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900 dark:text-slate-100">Platform Users Directory</h2>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, or company..."
              className="w-72 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 pr-3">Company</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{u.fullName}</div>
                      <div className="text-slate-500 dark:text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {u.company ? `${u.company.name} (${u.company.code})` : 'Platform Level'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {u.isSuperAdmin ? 'SAAS_SUPER_ADMIN' : u.role?.name || 'USER'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`inline-block rounded-full border px-2 py-0.5 font-semibold ${statusBadgeClass(u.isActive ? 'ACTIVE' : 'SUSPENDED')}`}>
                        {u.isActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(
                              () =>
                                apiFetch(`/saas/users/${u.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ isActive: !u.isActive }),
                                }),
                              `Updated ${u.email}`,
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SUBSCRIPTION PLANS */}
      {tab === 'plans' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <Plus className="h-4 w-4 text-amber-500" />
              Create Subscription Plan
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await apiFetch('/saas/plans', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: planCode,
                      name: planName,
                      monthlyPrice: Number(planMonthly),
                      quarterlyPrice: Number(planQuarterly),
                      halfYearlyPrice: Number(planHalfYearly),
                      annualPrice: Number(planAnnual),
                      trialDays: Number(planTrialDays),
                      storageLimitMb: Number(planStorageMb),
                      maxUsers: Number(planMaxUsers),
                      maxProjects: Number(planMaxProjects),
                      features: planFeatures,
                      requiresApproval: planReqApproval,
                      requiresPayment: planReqPayment,
                    }),
                  });
                  setPlanCode('');
                  setPlanName('');
                }, 'Subscription plan created');
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value)}
                  placeholder="Code (e.g. PRO)"
                  className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  required
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="Plan Name"
                  className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Monthly (₹)</label>
                  <input type="number" min="0" value={planMonthly} onChange={(e) => setPlanMonthly(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Quarterly (₹)</label>
                  <input type="number" min="0" value={planQuarterly} onChange={(e) => setPlanQuarterly(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Half-Yearly (₹)</label>
                  <input type="number" min="0" value={planHalfYearly} onChange={(e) => setPlanHalfYearly(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Annual (₹)</label>
                  <input type="number" min="0" value={planAnnual} onChange={(e) => setPlanAnnual(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Trial Days</label>
                  <input type="number" min="0" value={planTrialDays} onChange={(e) => setPlanTrialDays(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Storage Limit (MB)</label>
                  <input type="number" min="100" value={planStorageMb} onChange={(e) => setPlanStorageMb(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Max Users</label>
                  <input type="number" min="1" value={planMaxUsers} onChange={(e) => setPlanMaxUsers(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Max Projects</label>
                  <input type="number" min="1" value={planMaxProjects} onChange={(e) => setPlanMaxProjects(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
                <div className="font-semibold text-slate-700 dark:text-slate-200">Feature Access</div>
                <div className="grid grid-cols-1 gap-1">
                  {FEATURE_KEYS.map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={Boolean(planFeatures[key])}
                        onChange={(e) =>
                          setPlanFeatures((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={planReqApproval}
                    onChange={(e) => setPlanReqApproval(e.target.checked)}
                  />
                  Require Admin Approval before activation
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={planReqPayment}
                    onChange={(e) => setPlanReqPayment(e.target.checked)}
                  />
                  Require Verified Payment before activation
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400"
              >
                Save Plan
              </button>
            </form>
          </div>

          <div className="space-y-3 lg:col-span-2">
            {plans.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                      {p.code}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{p.name}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full border border-slate-200 px-2.5 py-0.5 dark:border-slate-700">
                      Trial: {p.trialDays ?? 14}d
                    </span>
                    <span className="rounded-full border border-slate-200 px-2.5 py-0.5 dark:border-slate-700">
                      Storage: {p.storageLimitMb ?? 5120} MB
                    </span>
                    <span className="rounded-full border border-slate-200 px-2.5 py-0.5 dark:border-slate-700">
                      {p.maxUsers} Users / {p.maxProjects} Projects
                    </span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-slate-500">Monthly</div>
                    <div className="font-bold">{formatINR(p.monthlyPrice)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-slate-500">Quarterly</div>
                    <div className="font-bold">{formatINR(p.quarterlyPrice ?? Number(p.monthlyPrice) * 3)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-slate-500">Half-Yearly</div>
                    <div className="font-bold">{formatINR(p.halfYearlyPrice ?? Number(p.monthlyPrice) * 6)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-slate-500">Annual</div>
                    <div className="font-bold">{formatINR(p.annualPrice ?? Number(p.monthlyPrice) * 12)}</div>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    Approval: {p.requiresApproval ? 'Required' : 'Optional'} • Payment: {p.requiresPayment ? 'Required' : 'Optional'} • {p.isActive ? 'Active' : 'Archived'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span>
                      Tenants: {p._count?.companies ?? 0} • Subs: {p._count?.subscriptions ?? 0}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () => apiFetch(`/saas/plans/${p.id}/duplicate`, { method: 'POST' }),
                          `Duplicated ${p.name}`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3 w-3" />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () => apiFetch(`/saas/plans/${p.id}/archive`, { method: 'POST' }),
                          p.isActive ? `Archived ${p.name}` : `Restored ${p.name}`,
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {p.isActive ? 'Archive' : 'Restore'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SUBSCRIPTIONS */}
      {tab === 'subscriptions' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 font-bold text-slate-900 dark:text-slate-100">
              Create Tenant Subscription (Approval &amp; Payment Gated)
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(
                  () =>
                    apiFetch('/saas/subscriptions', {
                      method: 'POST',
                      body: JSON.stringify({
                        companyId: subCompanyId,
                        planId: subPlanId,
                        billingCycle: subCycle,
                        trialDays: Number(subTrialDays),
                        storageLimitMb: Number(subStorageMb),
                        approvalRequired: subApprovalReq,
                        paymentRequired: subPaymentReq,
                      }),
                    }),
                  'Subscription created (awaiting configured approval/payment)',
                );
              }}
              className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-6"
            >
              <select value={subCompanyId} onChange={(e) => setSubCompanyId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {overview?.companies?.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              <select value={subPlanId} onChange={(e) => setSubPlanId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              <select value={subCycle} onChange={(e) => setSubCycle(e.target.value as BillingCycle)} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {Object.entries(BILLING_CYCLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input type="number" min="0" value={subTrialDays} onChange={(e) => setSubTrialDays(e.target.value)} placeholder="Trial Days" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
              <input type="number" min="100" value={subStorageMb} onChange={(e) => setSubStorageMb(e.target.value)} placeholder="Storage MB" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
              <button type="submit" className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400">
                Create Subscription
              </button>
              <div className="flex flex-wrap gap-4 sm:col-span-2 lg:col-span-6">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={subApprovalReq} onChange={(e) => setSubApprovalReq(e.target.checked)} />
                  Approval Required
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={subPaymentReq} onChange={(e) => setSubPaymentReq(e.target.checked)} />
                  Payment Required
                </label>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-slate-900 dark:text-slate-100">All Subscriptions</h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      () => apiFetch('/saas/subscriptions/expire-due', { method: 'POST' }),
                      'Subscription expiry & reminder sweep completed',
                    )
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Run Expiry Sweep
                </button>
                <select
                  value={subStatusFilter}
                  onChange={(e) => setSubStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">All Statuses</option>
                  {Object.entries(SUBSCRIPTION_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3">Plan &amp; Cycle</th>
                    <th className="py-2 pr-3">Trial / Storage</th>
                    <th className="py-2 pr-3">Gates</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{s.company?.name}</div>
                        <div className="font-mono text-slate-500">{s.company?.code}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{s.plan?.name}</div>
                        <div className="text-slate-500">{BILLING_CYCLE_LABELS[s.billingCycle as BillingCycle]}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>{s.trialDays}d trial • {s.storageLimitMb} MB</div>
                        {s.endsAt && (
                          <div className="text-slate-500">
                            Ends: {new Date(s.endsAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div>Approval: {s.approvedAt ? 'Approved' : s.approvalRequired ? 'Pending' : 'Bypassed'}</div>
                        <div>Payment: {s.paymentVerifiedAt ? 'Verified' : s.paymentRequired ? 'Unpaid' : 'Bypassed'}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`inline-block rounded-full border px-2 py-0.5 font-semibold ${statusBadgeClass(s.status)}`}>
                          {SUBSCRIPTION_STATUS_LABELS[s.status as SubscriptionStatus] || s.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {!s.approvedAt && (
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  () =>
                                    apiFetch(`/saas/subscriptions/${s.id}/approve`, {
                                      method: 'POST',
                                    }),
                                  'Subscription approved',
                                )
                              }
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-500"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </button>
                          )}
                          <select
                            aria-label="Update subscription status"
                            value={s.status}
                            onChange={(e) =>
                              void runAction(
                                () =>
                                  apiFetch(`/saas/subscriptions/${s.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: e.target.value }),
                                  }),
                                `Subscription status changed to ${e.target.value}`,
                              )
                            }
                            className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                          >
                            {Object.entries(SUBSCRIPTION_STATUS_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PAYMENT RECORDS */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 font-bold text-slate-900 dark:text-slate-100">Record Subscription Payment</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await apiFetch('/saas/payments', {
                    method: 'POST',
                    body: JSON.stringify({
                      subscriptionId: paySubId,
                      amount: Number(payAmount),
                      paymentMethod: payMethod,
                      referenceNo: payRef,
                      status: payStatus,
                    }),
                  });
                  setPayAmount('');
                  setPayRef('');
                }, 'Payment record saved');
              }}
              className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5"
            >
              <select value={paySubId} onChange={(e) => setPaySubId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {subscriptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.company?.name} — {s.plan?.name} ({s.billingCycle})
                  </option>
                ))}
              </select>
              <input required type="number" min="0" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Amount (INR)" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
              <input value={payMethod} onChange={(e) => setPayMethod(e.target.value)} placeholder="Payment Method" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
              <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / Reference No." className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
              <div className="flex gap-2">
                <select value={payStatus} onChange={(e) => setPayStatus(e.target.value as SaasPaymentStatus)} className="flex-1 rounded-lg border border-slate-300 px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
                  <option value="PENDING">Pending</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="FAILED">Failed</option>
                </select>
                <button type="submit" className="rounded-lg bg-amber-500 px-3 py-2 font-bold text-slate-950 hover:bg-amber-400">
                  Record
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 font-bold text-slate-900 dark:text-slate-100">Payment History</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3">Plan &amp; Cycle</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Method / Ref</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-semibold">{p.company?.name}</td>
                      <td className="py-2.5 pr-3">
                        {p.subscription?.plan?.name} ({p.billingCycle})
                      </td>
                      <td className="py-2.5 pr-3 font-bold">{formatINR(p.amount)}</td>
                      <td className="py-2.5 pr-3">
                        {p.paymentMethod} • {p.referenceNo || '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`inline-block rounded-full border px-2 py-0.5 font-semibold ${statusBadgeClass(p.status)}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {p.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      apiFetch(`/saas/payments/${p.id}/verify`, {
                                        method: 'POST',
                                        body: JSON.stringify({}),
                                      }),
                                    'Payment verified',
                                  )
                                }
                                className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-500"
                              >
                                Verify
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const reason = window.prompt('Enter payment rejection reason:');
                                  if (!reason?.trim()) return;
                                  void runAction(
                                    () =>
                                      apiFetch(`/saas/payments/${p.id}/reject`, {
                                        method: 'POST',
                                        body: JSON.stringify({ reason: reason.trim() }),
                                      }),
                                    'Payment rejected',
                                  );
                                }}
                                className="rounded border border-red-300 px-2 py-1 font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <select
                            aria-label="Update payment status"
                            value={p.status}
                            onChange={(e) =>
                              void runAction(
                                () =>
                                  apiFetch(`/saas/payments/${p.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: e.target.value }),
                                  }),
                                `Payment marked ${e.target.value}`,
                              )
                            }
                            className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="VERIFIED">VERIFIED</option>
                            <option value="REJECTED">REJECTED</option>
                            <option value="PARTIALLY_PAID">PARTIALLY_PAID</option>
                            <option value="FAILED">FAILED</option>
                            <option value="REFUNDED">REFUNDED</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SUPPORT REQUESTS */}
      {tab === 'support' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 font-bold text-slate-900 dark:text-slate-100">Log Support Request</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await apiFetch('/saas/support', {
                    method: 'POST',
                    body: JSON.stringify({
                      companyId: supCompanyId,
                      subject: supSubject,
                      description: supDesc,
                      priority: supPriority,
                    }),
                  });
                  setSupSubject('');
                  setSupDesc('');
                }, 'Support request created');
              }}
              className="grid gap-3 text-xs sm:grid-cols-2"
            >
              <select value={supCompanyId} onChange={(e) => setSupCompanyId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {overview?.companies?.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              <select value={supPriority} onChange={(e) => setSupPriority(e.target.value as SupportPriority)} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="LOW">Low Priority</option>
                <option value="MEDIUM">Medium Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent Priority</option>
              </select>
              <input required value={supSubject} onChange={(e) => setSupSubject(e.target.value)} placeholder="Subject" className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
              <textarea required value={supDesc} onChange={(e) => setSupDesc(e.target.value)} placeholder="Issue description..." rows={2} className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
              <button type="submit" className="w-fit rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400">
                Create Ticket
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {supportRequests.map((req) => (
              <div key={req.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{req.subject}</div>
                    <div className="text-xs text-slate-500">
                      {req.company?.name} ({req.company?.code}) • Priority: {req.priority}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(req.status)}`}>
                      {req.status}
                    </span>
                    <select
                      aria-label="Update support request status"
                      value={req.status}
                      onChange={(e) =>
                        void runAction(
                          () =>
                            apiFetch(`/saas/support/${req.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value as SupportRequestStatus }),
                            }),
                          'Support ticket updated',
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{req.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h2 className="font-bold text-slate-900 dark:text-slate-100">
            SaaS Platform Notifications
          </h2>
          {notifications.length === 0 && (
            <div className="text-xs text-slate-500">No notifications yet.</div>
          )}
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs ${
                n.isRead
                  ? 'border-slate-200 dark:border-slate-800'
                  : 'border-amber-300 bg-amber-50/50 dark:border-amber-700/60 dark:bg-amber-950/20'
              }`}
            >
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {n.title}{' '}
                  <span className="ml-1 font-mono text-[10px] text-slate-500">({n.type})</span>
                </div>
                <div className="text-slate-600 dark:text-slate-300">{n.message}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      () => apiFetch(`/saas/notifications/${n.id}/read`, { method: 'PATCH' }),
                      'Notification marked as read',
                    )
                  }
                  className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 8: AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h2 className="mb-3 font-bold text-slate-900 dark:text-slate-100">Platform Audit Logs (Latest 100)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Company</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-500">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3">{l.company?.name || 'Platform'}</td>
                    <td className="py-2 pr-3">{l.actorUser?.email || 'System'}</td>
                    <td className="py-2 pr-3 font-mono font-semibold">{l.action}</td>
                    <td className="py-2 pr-3 font-mono text-slate-500">
                      {l.entityType} ({String(l.entityId).slice(0, 8)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
