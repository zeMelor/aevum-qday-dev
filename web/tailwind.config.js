/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F3F4F7',
        sidebar: '#FAFBFD',
        panel: '#FFFFFF',
        soft: '#ECEEF3',
        softHover: '#E2E5EE',
        ink: '#111319',
        secondary: '#454959',
        muted: '#707587',
        hairline: '#DFE2EC',
        hairlineStrong: '#C8CDD9',
        accent: '#364AC8',
        accentTint: '#EDF0FD',
        ok: '#147246',
        okTint: '#EAF7F0',
        danger: '#BC2B2B',
        dangerTint: '#FDF1F1',
        warn: '#9A5606',
        warnTint: '#FEF7EA',
      },
      fontFamily: {
        sans: ['Public Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['Public Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '8px',
        sm: '6px',
        md: '8px',
        lg: '10px',
      },
    },
  },
  plugins: [],
};
