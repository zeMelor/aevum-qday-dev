/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        qday: {
          bg: '#0B1020',
          card: '#121933',
          accent: '#38BDF8',
          emerald: '#10B981',
        },
      },
    },
  },
  plugins: [],
};
