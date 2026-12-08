/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F4F5F8',
        sidebar: '#FAFBFD',
        panel: '#FFFFFF',
        soft: '#EFEFF4',
        softHover: '#E5E7EF',
        ink: '#13151C',
        secondary: '#4A4E5E',
        muted: '#787C8E',
        hairline: '#E3E6EE',
        hairlineStrong: '#CFD4E0',
        accent: '#3D52D5',
        accentTint: '#EEF1FD',
        ok: '#157A4B',
        okTint: '#ECF9F2',
        danger: '#C22E2E',
        dangerTint: '#FEF2F2',
        warn: '#A15C07',
        warnTint: '#FEF8EC',
      },
      fontFamily: {
        sans: ['Instrument Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['Instrument Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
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
