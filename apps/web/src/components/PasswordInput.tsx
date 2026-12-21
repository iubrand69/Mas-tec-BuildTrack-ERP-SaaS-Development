'use client';

import React, { useState } from 'react';
import { Check, Eye, EyeOff, Lock, X } from 'lucide-react';

export function evaluatePasswordStrength(password: string) {
  const checks = {
    minLength: password.length >= 12,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const isValid = score === 5;
  const label =
    score <= 2 ? 'Weak' : score <= 4 ? 'Fair' : 'Strong';
  return { checks, score, isValid, label };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { checks, score, label } = evaluatePasswordStrength(password);
  const barColor =
    score <= 2 ? 'bg-rose-500' : score <= 4 ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <div className="mt-2 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/60">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          Password strength
        </span>
        <span
          className={`font-bold ${
            score <= 2
              ? 'text-rose-500'
              : score <= 4
                ? 'text-amber-500'
                : 'text-emerald-500'
          }`}
        >
          {label} ({score}/5)
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className={`h-full transition-all ${barColor}`}
          style={{ width: `${(score / 5) * 100}%` }}
        />
      </div>
      <div className="grid grid-cols-2 gap-1 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
        <Rule ok={checks.minLength} text="12+ characters" />
        <Rule ok={checks.upper} text="Uppercase (A-Z)" />
        <Rule ok={checks.lower} text="Lowercase (a-z)" />
        <Rule ok={checks.digit} text="Number (0-9)" />
        <Rule ok={checks.special} text="Special (!@#$)" />
      </div>
    </div>
  );
}

function Rule({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`flex items-center gap-1 ${ok ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
      {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3 text-slate-400" />}
      <span>{text}</span>
    </div>
  );
}

export function PasswordInput({
  value,
  onChange,
  placeholder = '••••••••••••',
  required = false,
  minLength,
  showIcon = false,
  autoComplete,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  showIcon?: boolean;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      {showIcon && <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />}
      <input
        type={visible ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-lg border border-slate-300 py-2 ${
          showIcon ? 'pl-9' : 'pl-3'
        } pr-10 text-sm focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-2 rounded p-1 text-slate-400 hover:text-slate-600 focus:outline-none dark:hover:text-slate-200"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
