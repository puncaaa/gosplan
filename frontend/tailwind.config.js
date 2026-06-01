/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        enterprise: {
          navy: '#001A72',
          blue: '#0055FF',
          'blue-light': '#E6EFFF',
          bg: '#F8FAFC',
          card: '#FFFFFF',
          border: '#E2E8F0',
          text: {
            primary: '#1E293B',
            secondary: '#64748b',
            muted: '#94A3B8',
          },
          status: {
            success: { bg: '#DCFCE7', text: '#166534' },
            warning: { bg: '#FEF3C7', text: '#92400E' },
            error: { bg: '#FEE2E2', text: '#991B1B' },
            info: { bg: '#E0F2FE', text: '#075985' },
            draft: { bg: '#F1F5F9', text: '#475569' },
          }
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
