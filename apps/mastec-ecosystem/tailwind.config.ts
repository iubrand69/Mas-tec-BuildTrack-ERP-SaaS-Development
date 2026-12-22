import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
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
        app: 'var(--bg-app)',
        card: 'var(--bg-card)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        primaryText: 'var(--text-primary)',
        secondaryText: 'var(--text-secondary)',
        mutedText: 'var(--text-muted)',
        borderDefault: 'var(--border-default)',
        accent: {
          DEFAULT: 'var(--accent-indigo)',
          hover: 'var(--accent-indigo-hover)',
        },
      },
    },
  },
  plugins: [],
};

export default config;
