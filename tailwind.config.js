// Reads a CSS variable and still supports Tailwind's /50 opacity syntax.
const token = (name) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        themeColor: '#FFD700',
        softDark: '#111111',
        background: token('background'),
        foreground: token('foreground'),
        card: token('card'),
        popover: { DEFAULT: token('popover'), foreground: token('popover-foreground') },
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        border: token('border'),
        ring: token('ring'),
        up: token('up'),
        down: token('down'),
      },
      boxShadow: {
        phoneShadow: '0px 0px 0px yellow, 0 1px 2px rgba(204, 204, 204, 1)',
      },
      fontFamily: {
        sora: ['"Sora Variable"', 'Sora', 'sans-serif'],
        archivo: ['"Archivo Variable"', 'sans-serif'],
        sign: ['"Barlow Condensed"', 'sans-serif'],
        barlow: ['Barlow', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
