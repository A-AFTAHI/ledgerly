/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          500: '#3b5bdb',
          600: '#364fc7',
          700: '#2f44ad',
        },
      },
    },
  },
  plugins: [],
};
