/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.js',
    './components/**/*.js',
    './lib/**/*.js',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Onest Variable"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Cobalt and turquoise from Rishtan glazed ceramics.
        cobalt: {
          50: '#eef3fc',
          100: '#d9e4f8',
          200: '#b4c8ef',
          500: '#3560bd',
          600: '#254b9e',
          700: '#1b3b82',
          800: '#152e68',
          900: '#10244f',
        },
        ink: '#17233b',
        ground: '#edf1f6',
      },
    },
  },
  plugins: [],
}
