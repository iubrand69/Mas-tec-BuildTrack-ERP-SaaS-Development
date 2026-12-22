import type { Config } from 'tailwindcss';

const config: Config = {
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
        canvas: '#F5F7FA',
      },
    },
  },
  plugins: [],
};

export default config;
