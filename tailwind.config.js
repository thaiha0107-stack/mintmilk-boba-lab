/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Quicksand"', '"Nunito"', 'ui-rounded', 'system-ui', 'sans-serif'],
        body: ['"Nunito"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        mint: {
          50: '#F2FCF8',
          100: '#DDF7EC',
          200: '#BCEFD9',
          300: '#8CE2C0',
          400: '#57CFA3',
          500: '#31B587',
          600: '#21926C',
          700: '#167053',
          800: '#125943',
          900: '#0E4535',
        },
        blush: {
          50: '#FFF5F8',
          100: '#FFE4EE',
          200: '#FFC9DD',
          300: '#FFA1C4',
          400: '#FB74A6',
          500: '#EC4B87',
          600: '#D6306D',
          700: '#B02056',
        },
        cream: {
          50: '#FFFDF8',
          100: '#FFF8EB',
          200: '#F8EAD2',
          300: '#EDD4B2',
        },
        oak: {
          200: '#E5C39B',
          300: '#D3A675',
          400: '#BC8752',
          500: '#9B693A',
        },
      },
      boxShadow: {
        'pixar': '0 6px 0 rgba(59, 47, 47, 0.12), 0 12px 24px rgba(59, 47, 47, 0.14)',
        'pixar-sm': '0 4px 0 rgba(59, 47, 47, 0.12), 0 6px 12px rgba(59, 47, 47, 0.1)',
        'clay': 'inset 0 3px 6px rgba(255,255,255,0.75), inset 0 -4px 8px rgba(0,0,0,0.08), 0 6px 14px rgba(45, 58, 53, 0.14)',
      },
    },
  },
  plugins: [],
}
