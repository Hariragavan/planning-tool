/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        canvas: '#F4F6FA',
        navy: { 900: '#0F172A', 800: '#1E293B', 700: '#334155' }
      }
    }
  },
  plugins: []
};
