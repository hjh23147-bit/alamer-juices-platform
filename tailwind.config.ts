import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          // Semantic light-fresh citrus palette (matching reference design & customizable via settings)
          black: 'rgb(var(--brand-bg-rgb) / <alpha-value>)', // main page bg (#FFFFFF)
          surface: 'rgb(var(--brand-surface-rgb) / <alpha-value>)', // soft warm cream (#FFF7EB)
          card: 'rgb(var(--brand-card-rgb) / <alpha-value>)', // crisp elevated white card (#FFFFFF)
          gold: 'rgb(var(--brand-accent-rgb) / <alpha-value>)', // vibrant citrus orange (#F27A1A)
          'gold-light': 'rgb(var(--brand-accent-light-rgb) / <alpha-value>)', // warm mango orange (#FFA43B)
          'gold-dark': 'rgb(var(--brand-accent-dark-rgb) / <alpha-value>)', // deep tangerine (#D95D0A)
          ivory: 'rgb(var(--brand-text-rgb) / <alpha-value>)', // deep royal navy text (#163A5F)
          muted: '#5A6B7C', // readable cool slate secondary text
          leaf: '#3E9C4B', // fresh mint/citrus leaf green
          border: 'rgba(242, 122, 26, 0.18)',
        },
      },
      fontFamily: {
        sans: ['Cairo', 'Tajawal', 'Segoe UI', 'Tahoma', 'sans-serif'],
        display: ['Cairo', 'Tajawal', 'sans-serif'],
      },
      boxShadow: {
        gold: '0 10px 30px -8px rgba(242, 122, 26, 0.28)',
        card: '0 10px 32px -12px rgba(22, 58, 95, 0.10)',
        soft: '0 4px 20px -6px rgba(22, 58, 95, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
