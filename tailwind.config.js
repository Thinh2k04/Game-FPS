/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { display: ['Rajdhani', 'Segoe UI', 'sans-serif'], body: ['Inter', 'Segoe UI', 'sans-serif'] },
      colors: { gold: '#ffd24a', ink: '#0a1220' },
      keyframes: {
        pop: { '0%': { transform: 'scale(.6)', opacity: 0 }, '60%': { transform: 'scale(1.12)', opacity: 1 }, '100%': { transform: 'scale(1)', opacity: 1 } },
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        slidein: { from: { transform: 'translateX(-24px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
        pulseRed: { '0%,100%': { opacity: .35 }, '50%': { opacity: 1 } },
        shine: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } }
      },
      animation: { pop: 'pop .35s ease-out both', floaty: 'floaty 3s ease-in-out infinite', slidein: 'slidein .25s ease-out both', pulseRed: 'pulseRed 1s ease-in-out infinite', shine: 'shine 3s linear infinite' }
    }
  },
  plugins: []
};
