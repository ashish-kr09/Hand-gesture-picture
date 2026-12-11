/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { neon: { cyan: '#22d3ee', magenta: '#e879f9', violet: '#a78bfa' }, ink: '#070812' },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['Sora', 'Inter', 'sans-serif'] },
      boxShadow: { neon: '0 0 24px rgba(34,211,238,.45), 0 0 64px rgba(232,121,249,.25)', glass: '0 8px 32px rgba(0,0,0,.35)' },
      animation: { float: 'float 5s ease-in-out infinite', pulseRing: 'pulseRing 1.6s ease-out infinite' },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-12px)' } },
        pulseRing: { '0%': { transform: 'scale(.9)', opacity: '.8' }, '100%': { transform: 'scale(1.35)', opacity: '0' } },
      },
    },
  },
  plugins: [],
};
