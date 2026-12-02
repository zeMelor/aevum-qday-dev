/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FBFBFD',
        sidebar: '#F7F8FA',
        panel: '#FFFFFF',
        soft: '#F1F2F6',
        softHover: '#E7E9F0',
        ink: '#14151A',
        secondary: '#4B4E5C',
        muted: '#7B7E8C',
        hairline: '#E8E9EF',
        hairlineStrong: '#D5D7E0',
        ok: '#157A4B',
        okTint: '#F1FAF5',
        danger: '#C22E2E',
        dangerTint: '#FDF2F2',
        warn: '#A15C07',
        warnTint: '#FEF9EE',
      },
      fontFamily: {
        sans: ['Instrument Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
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
