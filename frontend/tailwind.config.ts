import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#eef8ff',
          100: '#d7eeff',
          500: '#0f73ff',
          600: '#0a4ad8',
          700: '#07359a',
        },
        water: {
          50: '#eef8ff',
          100: '#d7eeff',
          200: '#a9d9ff',
          300: '#65bcff',
          400: '#2498ff',
          500: '#0f73ff',
          600: '#0a4ad8',
          700: '#07359a',
          800: '#072b78',
          900: '#061c58',
          light: '#a9d9ff',
          DEFAULT: '#0f73ff',
          dark: '#07359a',
        },
        navy: {
          50: '#f3f7ff',
          100: '#dce9ff',
          700: '#072b78',
          800: '#071f5d',
          900: '#061747',
          950: '#020b2d',
        },
      },
      boxShadow: {
        water: '0 14px 35px rgba(10, 74, 216, 0.22)',
        card: '0 18px 45px rgba(2, 11, 45, 0.08)',
      },
      backgroundImage: {
        'water-surface': 'radial-gradient(circle at top left, rgba(15, 115, 255, 0.14), transparent 32%), linear-gradient(135deg, #f7fcff 0%, #eef8ff 38%, #ffffff 100%)',
      },
    },
  },
  plugins: [],
}

export default config
