'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Check } from 'lucide-react';
import { apiFetch, formatDate, formatINR } from '@/lib/api';

export default function QuotationFollowUpsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fDate, setFDate] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const dash = await apiFetch<any>('/quotations/dashboard');
    setRows(dash.followUpsDue || []);
  };

  useEffect(() => {
    load();
  }, []);

  const saveFollowUp = async (id: string) => {
    await apiFetch(`/quotations/${id}/transition`, {
      method: 'POST',
      body: JSON.stringify({
        action: 'SCHEDULE_FOLLOWUP',
        followUpDate: fDate || undefined,
        followUpNotes: fNotes,
      }),
    });
    setEditingId(null);
    setMsg('Follow-up updated.');
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customer Follow-ups</h1>
        <p className="text-sm text-slate-500">
          Track pending sent/viewed/negotiating quotations and schedule customer follow-up calls.
        </p>
      </div>
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        {rows.map((r) => (
          <div key={r.id} className="rounded-lg border border-slate-200 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Link href={`/quotations/${r.id}`} className="font-bold text-slate-900 hover:underline">
                  {r.quotationNumber} — {r.projectName}
                </Link>
                <div className="text-slate-500">
                  Customer: {r.customer?.name} ({r.customer?.phone || 'No phone'}) • Status: {r.status} • Value:{' '}
                  {formatINR(r.grandTotal)}
                </div>
                <div className="mt-1 text-amber-800">
                  Follow-up Date: <strong>{formatDate(r.followUpDate)}</strong> • {r.followUpNotes || 'No notes'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingId(r.id);
                  setFDate(r.followUpDate ? String(r.followUpDate).slice(0, 10) : '');
                  setFNotes(r.followUpNotes || '');
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold hover:bg-slate-50"
              >
                <Calendar className="h-3.5 w-3.5" /> Update Follow-up
              </button>
            </div>
            {editingId === r.id && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <input
                  type="date"
                  value={fDate}
                  onChange={(e) => setFDate(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Call / negotiation notes..."
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  className="flex-1 rounded border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => saveFollowUp(r.id)}
                  className="inline-flex items-center gap-1 rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" /> Save
                </button>
              </div>
            )}
          </div>
        ))}
        {rows.length === 0 && <p className="text-xs text-slate-500">No pending follow-ups found.</p>}
      </div>
    </div>
  );
}
