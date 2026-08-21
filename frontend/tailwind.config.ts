import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#fff7ed',
          100: '#ffedd5',
          500: '#fb923c',
          600: '#f97316',
          700: '#c2410c',
        },
        water: {
          50: '#ecfdf5',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0f9f8e',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          light: '#99f6e4',
          DEFAULT: '#14b8a6',
          dark: '#0f766e',
        },
        navy: {
          50: '#f8fafc',
          100: '#e2e8f0',
          700: '#334155',
          800: '#1e293b',
          900: '#111827',
          950: '#0b1020',
        },
        sun: {
          100: '#fef3c7',
          300: '#fcd34d',
          500: '#f59e0b',
          700: '#b45309',
        },
      },
      boxShadow: {
        water: '0 16px 38px rgba(15, 159, 142, 0.24)',
        card: '0 20px 55px rgba(11, 16, 32, 0.11)',
      },
      backgroundImage: {
        'water-surface': 'linear-gradient(135deg, rgba(255, 247, 237, 0.96) 0%, rgba(236, 253, 245, 0.96) 46%, rgba(255, 255, 255, 0.98) 100%), repeating-linear-gradient(120deg, rgba(15, 118, 110, 0.08) 0 1px, transparent 1px 34px)',
      },
    },
  },
  plugins: [],
}

export default config
