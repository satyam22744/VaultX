/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['DM Sans', 'ui-sans-serif', 'system-ui'], display: ['Manrope', 'ui-sans-serif', 'system-ui'] },
      boxShadow: {
        soft: '0 12px 40px rgba(15, 23, 42, 0.08)',
        glow: '0 12px 35px rgba(37, 99, 235, 0.18)',
      },
    },
  },
  plugins: [],
};
