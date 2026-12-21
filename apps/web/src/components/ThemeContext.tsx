'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import {
  normalizeThemePreference,
  ResolvedTheme,
  THEME_PREFERENCES,
  ThemePreference,
} from '@buildtrack/shared';
import { apiFetch, getStoredToken } from '@/lib/api';

export const THEME_STORAGE_KEY = 'mastec_theme';
export const THEME_DIRTY_KEY = 'mastec_theme_dirty';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  setThemePreference: (next: ThemePreference) => Promise<void>;
  syncWithAccount: (accountPref?: string | null, isPostLogin?: boolean) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemResolvedTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyThemeToDom(preference: ThemePreference, systemTheme: ResolvedTheme): ResolvedTheme {
  const resolved: ResolvedTheme = preference === 'system' ? systemTheme : preference;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.dataset.themeMode = preference;
    root.dataset.resolvedTheme = resolved;
    root.style.colorScheme = resolved;
  }
  return resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('light');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');

  useEffect(() => {
    let initialPref: ThemePreference = 'system';
    try {
      initialPref = normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      initialPref = 'system';
    }
    const sys = getSystemResolvedTheme();
    setPreferenceState(initialPref);
    setSystemTheme(sys);
    setResolvedTheme(applyThemeToDom(initialPref, sys));

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      const nextSys: ResolvedTheme = e.matches ? 'dark' : 'light';
      setSystemTheme(nextSys);
      setPreferenceState((currPref) => {
        setResolvedTheme(applyThemeToDom(currPref, nextSys));
        return currPref;
      });
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextPref = normalizeThemePreference(e.newValue);
        const currSys = getSystemResolvedTheme();
        setPreferenceState(nextPref);
        setSystemTheme(currSys);
        setResolvedTheme(applyThemeToDom(nextPref, currSys));
      }
    };

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleMediaChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(handleMediaChange);
    }
    window.addEventListener('storage', handleStorageChange);

    return () => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', handleMediaChange);
      } else if (typeof mq.removeListener === 'function') {
        mq.removeListener(handleMediaChange);
      }
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const persistPreferenceToServer = useCallback(async (pref: ThemePreference) => {
    if (!getStoredToken()) return;
    try {
      await apiFetch('/auth/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ themePreference: pref }),
      });
    } catch {
      // keep local preference even if offline or token expired
    }
  }, []);

  const setThemePreference = useCallback(
    async (next: ThemePreference) => {
      const normalized = normalizeThemePreference(next);
      const currSys = getSystemResolvedTheme();
      setPreferenceState(normalized);
      setSystemTheme(currSys);
      setResolvedTheme(applyThemeToDom(normalized, currSys));

      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
        if (getStoredToken()) {
          localStorage.removeItem(THEME_DIRTY_KEY);
        } else {
          localStorage.setItem(THEME_DIRTY_KEY, '1');
        }
      } catch {
        // ignore storage errors in restricted environments
      }

      await persistPreferenceToServer(normalized);
    },
    [persistPreferenceToServer],
  );

  const syncWithAccount = useCallback(
    async (accountPref?: string | null, isPostLogin = false) => {
      let isDirty = false;
      let localPref: ThemePreference = 'system';
      try {
        isDirty = localStorage.getItem(THEME_DIRTY_KEY) === '1';
        localPref = normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
      } catch {
        isDirty = false;
      }

      if (isPostLogin && isDirty && getStoredToken()) {
        try {
          localStorage.removeItem(THEME_DIRTY_KEY);
        } catch {
          // ignore
        }
        await persistPreferenceToServer(localPref);
        return;
      }

      if (accountPref && THEME_PREFERENCES.includes(accountPref as ThemePreference)) {
        const nextPref = normalizeThemePreference(accountPref);
        const currSys = getSystemResolvedTheme();
        setPreferenceState(nextPref);
        setSystemTheme(currSys);
        setResolvedTheme(applyThemeToDom(nextPref, currSys));
        try {
          localStorage.setItem(THEME_STORAGE_KEY, nextPref);
          localStorage.removeItem(THEME_DIRTY_KEY);
        } catch {
          // ignore
        }
      }
    },
    [persistPreferenceToServer],
  );

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        systemTheme,
        setThemePreference,
        syncWithAccount,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

const MODE_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'system',
    label: 'System Default (Recommended)',
    shortLabel: 'System',
    description: 'Automatically matches your OS or browser appearance and updates live.',
    icon: Monitor,
  },
  {
    id: 'light',
    label: 'Light Mode',
    shortLabel: 'Light',
    description: 'Crisp high-contrast daylight workspace with white cards and slate surfaces.',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    shortLabel: 'Dark',
    description: 'Deep charcoal and slate SaaS surfaces calibrated for comfortable low-light clarity.',
    icon: Moon,
  },
];

export function ThemeSelector({
  variant = 'segmented',
}: {
  variant?: 'segmented' | 'cards';
}) {
  const { preference, resolvedTheme, systemTheme, setThemePreference } = useTheme();

  if (variant === 'cards') {
    return (
      <div className="space-y-3" role="radiogroup" aria-label="Application theme mode">
        <div className="grid gap-3 sm:grid-cols-3">
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = preference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => void setThemePreference(opt.id)}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  selected
                    ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500 dark:bg-amber-500/15'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                      selected
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  {selected && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-950">
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-100">{opt.label}</div>
                <div className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{opt.description}</div>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <span>
            Selected preference:{' '}
            <strong className="uppercase text-slate-900 dark:text-slate-100">{preference}</strong>
            {preference === 'system' ? ` (OS currently ${systemTheme})` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            {resolvedTheme === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-amber-600" />
            )}
            Currently Active: {resolvedTheme === 'dark' ? 'Dark Theme' : 'Light Theme'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Theme mode"
      title={`Theme: ${preference} (Active: ${resolvedTheme})`}
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800"
    >
      {MODE_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const selected = preference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={opt.label}
            onClick={() => void setThemePreference(opt.id)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              selected
                ? 'bg-amber-500 text-slate-950 shadow-sm dark:bg-amber-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden bg-transparent sm:inline">{opt.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
