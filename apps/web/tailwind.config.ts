import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fffbeb',
          100: '#fef3c7',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          900: '#78350f',
        },
        navy: {
          DEFAULT: '#101A2B',
          secondary: '#17243A',
        },
        gold: {
          DEFAULT: '#C8A45D',
          light: '#DFC487',
          dark: '#A6833E',
        },
        canvas: '#F7F8FC',
        accent: {
          DEFAULT: 'var(--accent-indigo)',
          hover: 'var(--accent-indigo-hover)',
        },
        app: 'var(--bg-app)',
        page: 'var(--bg-page)',
        sidebar: 'var(--bg-sidebar)',
        header: 'var(--bg-header)',
        card: 'var(--bg-card)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        mutedSurface: 'var(--bg-muted)',
        primaryText: 'var(--text-primary)',
        secondaryText: 'var(--text-secondary)',
        mutedText: 'var(--text-muted)',
        borderDefault: 'var(--border-default)',
        borderSubtle: 'var(--border-subtle)',
        borderStrong: 'var(--border-strong)',
      },
    },
  },
  plugins: [],
};

export default config;
