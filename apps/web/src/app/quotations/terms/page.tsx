'use client';

import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { QUOTATION_SCOPE_KEYS } from '@buildtrack/shared';
import { apiFetch } from '@/lib/api';

export default function QuotationTermsPage() {
  const [terms, setTerms] = useState<any[]>([]);
  const [templateName, setTemplateName] = useState('Standard MasTec Construction & Service Terms');
  const [sectionKey, setSectionKey] = useState(QUOTATION_SCOPE_KEYS[0].key);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const data = await apiFetch<any[]>('/quotations/terms');
    setTerms(data);
  };

  useEffect(() => {
    load();
  }, []);

  const addTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/quotations/terms', {
      method: 'POST',
      body: JSON.stringify({ templateName, sectionKey, title, content }),
    });
    setTitle('');
    setContent('');
    setMsg('Terms clause saved.');
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Terms & Conditions Library</h1>
        <p className="text-sm text-slate-500">
          Manage reusable company clauses for scope of work, payment milestones, GST, warranty, exclusions & delays.
        </p>
      </div>
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <form onSubmit={addTerm} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid gap-3 sm:grid-cols-4 text-xs">
        <input
          placeholder="Template Group Name"
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2"
        />
        <select
          value={sectionKey}
          onChange={(e) => setSectionKey(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2"
        >
          {QUOTATION_SCOPE_KEYS.map((k) => (
            <option key={k.key} value={k.key}>
              {k.label}
            </option>
          ))}
        </select>
        <input
          required
          placeholder="Clause Title *"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="sm:col-span-2 rounded border border-slate-300 px-3 py-2"
        />
        <textarea
          required
          rows={2}
          placeholder="Clause Content *"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="sm:col-span-3 rounded border border-slate-300 px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-950 px-4 py-2 font-semibold text-white">
          + Add Clause
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-2 text-xs">
        {terms.map((t) => (
          <div key={t.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
            <div>
              <div className="font-bold text-slate-900">
                [{t.sectionKey}] {t.title}
              </div>
              <div className="text-[11px] text-amber-700">{t.templateName}</div>
              <p className="mt-1 text-slate-600">{t.content}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/quotations/terms/${t.id}`, { method: 'DELETE' });
                await load();
              }}
              className="text-red-600 hover:text-red-800"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
