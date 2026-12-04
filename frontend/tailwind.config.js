/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        agri: {
          primary: '#166534',
          emerald: '#059669',
          lime: '#84CC16',
          bg: '#F8FAF7',
          card: '#FFFFFF',
          text: '#1E293B',
          muted: '#64748B',
          warning: '#F59E0B',
          danger: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        soft: '0 4px 16px -2px rgba(22, 101, 52, 0.08)',
      },
    },
  },
  plugins: [],
};
