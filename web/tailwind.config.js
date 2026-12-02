/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F1EA',
        surface: '#FAF8F4',
        subtle: '#ECE7DC',
        ink: '#161614',
        muted: '#57534E',
        faint: '#78716C',
        rule: '#D4CEC2',
        ruleStrong: '#A8A092',
        clearing: '#0B4F3A',
        clearingBg: '#E6F0EC',
        danger: '#9F1D1D',
        dangerBg: '#F6E8E8',
        warn: '#8A4B08',
        warnBg: '#F7EFE2',
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'serif'],
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '2px',
        sm: '2px',
        md: '2px',
        lg: '3px',
      },
    },
  },
  plugins: [],
};
