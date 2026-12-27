import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/shared/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#FDFCF9',
          100: '#F5F4F0',
          200: '#EBE9E2',
          300: '#DDDAD0',
        },
        ink: {
          950: '#0F1419',
          900: '#161C24',
          800: '#242C37',
          700: '#3D4756',
          600: '#556070',
          500: '#6E7888',
          400: '#8F98A6',
        },
        civic: {
          50: '#EFF4FA',
          100: '#DCE6F3',
          200: '#B9CEE7',
          500: '#2B62A6',
          600: '#1B4D89',
          700: '#143B6B',
          800: '#0E2B50',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
