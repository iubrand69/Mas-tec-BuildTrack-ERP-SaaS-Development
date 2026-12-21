'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function QuotationTemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [division, setDivision] = useState<'HANDYMAN' | 'NEW_CONSTRUCTION' | 'RENOVATION'>('HANDYMAN');
  const [category, setCategory] = useState('');
  const [sampleDesc, setSampleDesc] = useState('');
  const [sampleRate, setSampleRate] = useState('500');
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const data = await apiFetch<any[]>('/quotations/templates');
    setTemplates(data);
  };

  useEffect(() => {
    load();
  }, []);

  const createTpl = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/quotations/templates', {
      method: 'POST',
      body: JSON.stringify({
        name,
        division,
        category,
        templateType: 'FULL_QUOTATION',
        payload: {
          subject: name,
          sections: [{ tempId: 's1', title: 'Standard Work Section', sectionType: 'WORK' }],
          items: [
            {
              sectionTempId: 's1',
              workCategory: category || 'General',
              description: sampleDesc || name,
              unit: 'Job',
              quantity: 1,
              labourRate: Number(sampleRate || 0),
            },
          ],
        },
      }),
    });
    setName('');
    setSampleDesc('');
    setMsg('Template created.');
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quotation Templates</h1>
        <p className="text-sm text-slate-500">
          Reusable division templates for Handyman Services, New Construction & Renovation quotations.
        </p>
      </div>
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <form onSubmit={createTpl} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid gap-3 sm:grid-cols-5 text-xs">
        <input
          required
          placeholder="Template Name *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2"
        />
        <select
          value={division}
          onChange={(e) => setDivision(e.target.value as any)}
          className="rounded border border-slate-300 px-3 py-2"
        >
          <option value="HANDYMAN">Handyman Services</option>
          <option value="NEW_CONSTRUCTION">New Construction</option>
          <option value="RENOVATION">Renovation Services</option>
        </select>
        <input
          placeholder="Category (e.g. PLUMBING)"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2"
        />
        <input
          placeholder="Starter Item Description"
          value={sampleDesc}
          onChange={(e) => setSampleDesc(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2"
        />
        <div className="flex gap-2">
          <input
            type="number"
            placeholder="₹ Rate"
            value={sampleRate}
            onChange={(e) => setSampleRate(e.target.value)}
            className="w-24 rounded border border-slate-300 px-2 py-2"
          />
          <button type="submit" className="rounded bg-slate-950 px-3 py-2 font-semibold text-white">
            + Create
          </button>
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => (
          <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {t.division.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/quotations/templates/${t.id}`, { method: 'DELETE' });
                    await load();
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <h3 className="mt-2 text-sm font-bold text-slate-900">{t.name}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {t.payload?.items?.length || 0} preset item(s) • {t.payload?.sections?.length || 0} section(s)
              </p>
            </div>
            <Link
              href={`/quotations/new?mode=QUOTATION&templateId=${t.id}`}
              className="mt-4 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Use Template <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
