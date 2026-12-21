'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/AuthContext';

interface Props {
  projectId: string;
  progressPercent?: number | null;
  status?: string;
  compact?: boolean;
  onUpdated?: (nextProgress: number, nextStatus: string) => void;
}

const STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

export function ProjectProgressBar({
  projectId,
  progressPercent = 0,
  status = 'ACTIVE',
  compact = false,
  onUpdated,
}: Props) {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('PROJECTS_WRITE');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const current =
    status === 'COMPLETED'
      ? 100
      : Math.min(100, Math.max(0, Number(progressPercent ?? 0)));
  const isDone = status === 'COMPLETED' || current >= 100;

  const setProgress = async (nextVal: number) => {
    if (!canEdit || saving || !projectId) return;
    setSaving(true);
    setErr(null);
    try {
      const updated = await apiFetch<{ progressPercent: number; status: string }>(
        `/projects/${projectId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ progressPercent: nextVal }),
        },
      );
      onUpdated?.(updated.progressPercent, updated.status);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update progress');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-slate-700">
          <span>Project Progress:</span>
          <span
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-extrabold ${
              isDone
                ? 'bg-emerald-100 text-emerald-800'
                : current > 0
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isDone && <CheckCircle2 className="h-3 w-3" />}
            {current}%{isDone ? ' — COMPLETED' : ''}
          </span>
        </div>
        <span className="text-[10px] text-slate-500">
          {saving ? 'Updating...' : canEdit ? 'Click 10%–100% (100% = Completed)' : 'Read-only view'}
        </span>
      </div>

      {/* 10% to 100% Interactive Bar */}
      <div className="grid grid-cols-10 gap-1" role="group" aria-label="Project progress percentage">
        {STEPS.map((step) => {
          const filled = current >= step;
          const barColor = isDone
            ? 'bg-emerald-600 text-white border-emerald-700'
            : filled
              ? 'bg-amber-500 text-slate-950 border-amber-600'
              : `bg-slate-100 text-slate-500 border-slate-200 ${canEdit ? 'hover:bg-slate-200' : ''}`;
          return (
            <button
              key={step}
              type="button"
              disabled={!canEdit || saving}
              onClick={() => setProgress(step)}
              title={
                !canEdit
                  ? `Project progress: ${current}%`
                  : step === 100
                    ? 'Mark 100% (Project Completed)'
                    : `Set project progress to ${step}%`
              }
              className={`rounded border py-1 text-center text-[10px] font-bold transition ${
                canEdit ? 'cursor-pointer disabled:opacity-60' : 'cursor-default'
              } ${barColor}`}
            >
              {step}%
            </button>
          );
        })}
      </div>

      {err && <div className="text-[11px] font-medium text-red-600">{err}</div>}
    </div>
  );
}
