/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F2F4F7',
        sidebar: '#F8F9FB',
        panel: '#FCFDFF',
        subtle: '#EEF1F6',
        ink: '#111827',
        secondary: '#374151',
        muted: '#6B7280',
        line: '#DCE1E8',
        lineStrong: '#C5CCD6',
        brand: '#1D4ED8',
        brandHover: '#1E40AF',
        brandTint: '#EFF4FF',
        ok: '#15803D',
        okTint: '#ECFDF3',
        okBorder: '#BBF7D0',
        danger: '#B91C1C',
        dangerTint: '#FEF2F2',
        dangerBorder: '#FECACA',
        warn: '#B45309',
        warnTint: '#FFFBEB',
        warnBorder: '#FDE68A',
      },
      fontFamily: {
        sans: ['IBM Plex Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '4px',
        md: '6px',
        lg: '8px',
      },
    },
  },
  plugins: [],
};
