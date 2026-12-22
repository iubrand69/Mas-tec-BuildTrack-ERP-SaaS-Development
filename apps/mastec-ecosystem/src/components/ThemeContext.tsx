'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export const THEME_STORAGE_KEY = 'mastec_theme';

function normalizeThemePreference(value?: string | null): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return 'system';
}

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

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  setThemePreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>('system');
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
    setPreference(initialPref);
    setSystemTheme(sys);
    setResolvedTheme(applyThemeToDom(initialPref, sys));

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      const nextSys: ResolvedTheme = e.matches ? 'dark' : 'light';
      setSystemTheme(nextSys);
      setPreference((curr) => {
        setResolvedTheme(applyThemeToDom(curr, nextSys));
        return curr;
      });
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextPref = normalizeThemePreference(e.newValue);
        const currSys = getSystemResolvedTheme();
        setPreference(nextPref);
        setSystemTheme(currSys);
        setResolvedTheme(applyThemeToDom(nextPref, currSys));
      }
    };

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleMediaChange);
    }
    window.addEventListener('storage', handleStorageChange);
    return () => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', handleMediaChange);
      }
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const setThemePreference = useCallback((next: ThemePreference) => {
    const normalized = normalizeThemePreference(next);
    const currSys = getSystemResolvedTheme();
    setPreference(normalized);
    setSystemTheme(currSys);
    setResolvedTheme(applyThemeToDom(normalized, currSys));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, systemTheme, setThemePreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

const OPTIONS: Array<{ id: ThemePreference; label: string; shortLabel: string; icon: typeof Monitor }> = [
  { id: 'system', label: 'System preference', shortLabel: 'System', icon: Monitor },
  { id: 'light', label: 'Light mode', shortLabel: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark mode', shortLabel: 'Dark', icon: Moon },
];

export function ThemeSelector() {
  const { preference, resolvedTheme, setThemePreference } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Theme mode"
      title={`Theme: ${preference} (${resolvedTheme})`}
      className="inline-flex items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-0.5 text-xs"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const selected = preference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={opt.label}
            onClick={() => setThemePreference(opt.id)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#635BFF] ${
              selected
                ? 'bg-[#635BFF] text-white shadow-sm dark:bg-[#8B7CFF] dark:text-[#090D1B]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{opt.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
