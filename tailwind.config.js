// Reads a CSS variable and still supports Tailwind's /50 opacity syntax.
const token = (name) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        track: token('track'),
        under: token('under'),
        pale: token('pale'),
        ink: token('ink'),
        'ink-soft': token('ink-soft'),
        background: token('background'),
        foreground: token('foreground'),
        popover: { DEFAULT: token('popover'), foreground: token('popover-foreground') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        border: 'var(--border)',
        ring: token('ring'),
      },
      fontFamily: { sans: ['"Archivo Variable"', 'sans-serif'] },
    },
  },
  plugins: [],
}
