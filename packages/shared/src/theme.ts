export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export type ResolvedTheme = 'light' | 'dark';

export interface ThemeTokenPalette {
  bgApp: string;
  bgPage: string;
  bgSidebar: string;
  bgHeader: string;
  bgCard: string;
  bgSurface: string;
  bgElevated: string;
  bgMuted: string;
  bgHover: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderDefault: string;
  borderStrong: string;
  inputBg: string;
  inputBorder: string;
  inputText: string;
  inputPlaceholder: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  tableRowHover: string;
  accentPrimary: string;
  accentPrimaryHover: string;
  accentPrimaryFg: string;
  chartGrid: string;
  chartText: string;
}

export const LIGHT_THEME_TOKENS: ThemeTokenPalette = {
  bgApp: '#f1f5f9',
  bgPage: '#f8fafc',
  bgSidebar: '#020617',
  bgHeader: '#ffffff',
  bgCard: '#ffffff',
  bgSurface: '#ffffff',
  bgElevated: '#f8fafc',
  bgMuted: '#f1f5f9',
  bgHover: '#f8fafc',
  textPrimary: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#64748b',
  borderSubtle: '#f1f5f9',
  borderDefault: '#e2e8f0',
  borderStrong: '#cbd5e1',
  inputBg: '#ffffff',
  inputBorder: '#cbd5e1',
  inputText: '#0f172a',
  inputPlaceholder: '#94a3b8',
  tableHeaderBg: '#f8fafc',
  tableHeaderText: '#475569',
  tableRowHover: '#f8fafc',
  accentPrimary: '#f59e0b',
  accentPrimaryHover: '#d97706',
  accentPrimaryFg: '#020617',
  chartGrid: '#e2e8f0',
  chartText: '#475569',
};

export const DARK_THEME_TOKENS: ThemeTokenPalette = {
  bgApp: '#0b1120',
  bgPage: '#0f172a',
  bgSidebar: '#090e1a',
  bgHeader: '#111827',
  bgCard: '#151f32',
  bgSurface: '#182235',
  bgElevated: '#1e293b',
  bgMuted: '#1e293b',
  bgHover: '#243247',
  textPrimary: '#f1f5f9',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
  borderSubtle: '#1e293b',
  borderDefault: '#273549',
  borderStrong: '#3b4c66',
  inputBg: '#0f172a',
  inputBorder: '#334155',
  inputText: '#f1f5f9',
  inputPlaceholder: '#64748b',
  tableHeaderBg: '#1e293b',
  tableHeaderText: '#cbd5e1',
  tableRowHover: '#1d293f',
  accentPrimary: '#f59e0b',
  accentPrimaryHover: '#fbbf24',
  accentPrimaryFg: '#020617',
  chartGrid: '#273549',
  chartText: '#94a3b8',
};

export function normalizeThemePreference(value?: string | null): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return 'system';
}
