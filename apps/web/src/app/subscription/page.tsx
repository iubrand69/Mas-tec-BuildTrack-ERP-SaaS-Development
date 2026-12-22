'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  CreditCard,
  LifeBuoy,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';

type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';

export default function SubscriptionBillingPage() {
  const [data, setData] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [reqNotes, setReqNotes] = useState('');

  const [paySubId, setPaySubId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');
  const [payProofName, setPayProofName] = useState('');

  const [supCategory, setSupCategory] = useState('BILLING');
  const [supSubject, setSupSubject] = useState('');
  const [supDesc, setSupDesc] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, sups] = await Promise.all([
        apiFetch<any>('/company/subscription'),
        apiFetch<any[]>('/company/support'),
      ]);
      setData(ov);
      setTickets(sups);
      if (!selectedPlanId && ov?.availablePlans?.length) {
        setSelectedPlanId(ov.company?.planId || ov.availablePlans[0].id);
      }
      if (!paySubId && ov?.subscriptions?.length) {
        setPaySubId(ov.subscriptions[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscription details');
    } finally {
      setLoading(false);
    }
  }, [selectedPlanId, paySubId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/company/subscription/renew', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlanId,
          billingCycle,
          notes: reqNotes,
        }),
      });
      setReqNotes('');
      setMsg('Subscription request submitted. It remains pending until SaaS Admin approval & payment verification.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit subscription request');
    }
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/company/payments/submit', {
        method: 'POST',
        body: JSON.stringify({
          subscriptionId: paySubId,
          amount: Number(payAmount),
          paymentMethod: payMethod,
          referenceNo: payRef,
          proofFileName: payProofName || undefined,
        }),
      });
      setPayAmount('');
      setPayRef('');
      setPayProofName('');
      setMsg('Payment proof submitted for SaaS Admin verification.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment submission failed');
    }
  };

  const submitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/company/support', {
        method: 'POST',
        body: JSON.stringify({
          category: supCategory,
          subject: supSubject,
          description: supDesc,
        }),
      });
      setSupSubject('');
      setSupDesc('');
      setMsg('Support ticket submitted to SaaS Administration.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Support request failed');
    }
  };

  const cur = data?.currentSubscription;
  const plan = cur?.plan || data?.company?.plan;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Subscription &amp; Billing
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Current plan, usage limits, renewal requests, payment proof submission, and SaaS support.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {msg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Current Plan</div>
              <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                {plan?.name || 'Standard'}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Cycle: {cur?.billingCycle || 'MONTHLY'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Subscription Status</div>
              <div className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
                {cur?.status || data.company?.status || 'ACTIVE'}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.remainingDays !== null ? `${data.remainingDays} days remaining` : 'No expiry set'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Users / Projects Limit</div>
              <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                {data.company?._count?.users ?? 0} / {plan?.maxUsers ?? '∞'} Users
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.company?._count?.projects ?? 0} / {plan?.maxProjects ?? '∞'} Projects
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div className="text-xs uppercase text-slate-500 dark:text-slate-400">Storage Limit</div>
              <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                {cur?.storageLimitMb ?? plan?.storageLimitMb ?? 5120} MB
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {cur?.endsAt ? `Renews/Expires: ${new Date(cur.endsAt).toLocaleDateString()}` : 'Active workspace'}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                <Shield className="h-4 w-4 text-amber-500" />
                Request Plan Renewal / Upgrade
              </h2>
              <form onSubmit={submitRenewal} className="space-y-3 text-xs">
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  {data.availablePlans?.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatINR(p.monthlyPrice)}/mo ({p.maxUsers} users, {p.maxProjects} projects)
                    </option>
                  ))}
                </select>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly (3 Months)</option>
                  <option value="HALF_YEARLY">Half-Yearly (6 Months)</option>
                  <option value="ANNUAL">Annual (12 Months)</option>
                </select>
                <input
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Optional notes for SaaS Admin..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
                >
                  Submit Renewal / Plan Request
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                <CreditCard className="h-4 w-4 text-amber-500" />
                Submit Payment Proof for Verification
              </h2>
              <form onSubmit={submitPayment} className="space-y-3 text-xs">
                <select
                  value={paySubId}
                  onChange={(e) => setPaySubId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  {data.subscriptions?.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.plan?.name} ({s.billingCycle}) — {s.status}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="number"
                    min="1"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="Amount Paid (INR)"
                    className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS/IMPS)</option>
                    <option value="UPI">UPI</option>
                    <option value="MANUAL_DEPOSIT">Manual Bank Deposit</option>
                  </select>
                </div>
                <input
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Transaction / UTR Reference ID"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  value={payProofName}
                  onChange={(e) => setPayProofName(e.target.value)}
                  placeholder="Receipt Filename / Reference (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  disabled={!paySubId}
                  className="rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-700"
                >
                  Submit Payment Proof
                </button>
              </form>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h2 className="mb-3 font-bold text-slate-900 dark:text-slate-100">Payment History</h2>
              <div className="space-y-2 text-xs">
                {data.payments?.length === 0 && (
                  <div className="text-slate-500">No payments submitted yet.</div>
                )}
                {data.payments?.map((p: any) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-700"
                  >
                    <div>
                      <div className="font-semibold">
                        {formatINR(p.amount)} • {p.paymentMethod}
                      </div>
                      <div className="text-slate-500">Ref: {p.referenceNo || '—'}</div>
                    </div>
                    <span className="rounded-full border border-slate-200 px-2 py-0.5 font-semibold dark:border-slate-700">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                <Bell className="h-4 w-4 text-amber-500" />
                Subscription Notifications
              </h2>
              <div className="space-y-2 text-xs">
                {data.notifications?.length === 0 && (
                  <div className="text-slate-500">No notifications yet.</div>
                )}
                {data.notifications?.map((n: any) => (
                  <div
                    key={n.id}
                    className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700"
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
                    <div className="text-slate-600 dark:text-slate-300">{n.message}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <LifeBuoy className="h-4 w-4 text-amber-500" />
              Contact SaaS Support
            </h2>
            <form onSubmit={submitSupport} className="grid gap-3 text-xs sm:grid-cols-3">
              <select
                value={supCategory}
                onChange={(e) => setSupCategory(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="BILLING">Billing Issue</option>
                <option value="PAYMENT">Payment Issue</option>
                <option value="SUBSCRIPTION">Subscription Issue</option>
                <option value="ACCESS">Account Access Issue</option>
                <option value="TECHNICAL">Technical Support</option>
              </select>
              <input
                required
                value={supSubject}
                onChange={(e) => setSupSubject(e.target.value)}
                placeholder="Subject"
                className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
              />
              <textarea
                required
                rows={2}
                value={supDesc}
                onChange={(e) => setSupDesc(e.target.value)}
                placeholder="Describe your issue..."
                className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-3 dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="w-fit rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
              >
                Submit Support Ticket
              </button>
            </form>
            {tickets.length > 0 && (
              <div className="mt-4 space-y-2 text-xs">
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-700"
                  >
                    <div>
                      <span className="font-semibold">{t.subject}</span> ({t.category})
                    </div>
                    <span className="rounded-full border border-slate-200 px-2 py-0.5 font-semibold dark:border-slate-700">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
