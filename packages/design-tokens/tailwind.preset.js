/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Cores da Marca Dinâmicas (com canais RGB para opacidade)
        primary: {
          DEFAULT: 'rgb(var(--pizzaria-color-primary-rgb, 250 111 41) / <alpha-value>)',
          dark: 'rgb(var(--pizzaria-color-primary-dark-rgb, 224 90 24) / <alpha-value>)',
          light: 'rgb(var(--pizzaria-color-primary-light-rgb, 255 138 76) / <alpha-value>)',
          subtle: 'var(--pizzaria-color-primary-subtle, #FFF0EB)',
          fiery: 'rgb(var(--pizzaria-color-primary-dark-rgb, 242 70 13) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'rgb(var(--pizzaria-color-secondary-rgb, 35 22 15) / <alpha-value>)',
          dark: 'rgb(var(--pizzaria-color-secondary-rgb, 35 22 15) / <alpha-value>)',
          light: 'rgb(var(--pizzaria-color-secondary-rgb, 35 22 15) / 0.8)',
          subtle: 'var(--pizzaria-color-secondary-subtle, #F5F1F0)',
        },
        // Fundos
        background: {
          light: '#F8F6F5',
          dark: '#23160F',
          'dark-alt': '#181311',
        },
        // Superfícies (Cards, Modais, Paineis)
        surface: {
          light: '#FFFFFF',
          'light-subtle': '#F5F1F0',
          dark: '#2D201A',
          'dark-card': '#2F1F18',
          'dark-subtle': '#2F221C',
          'dark-elevated': '#3A2D29',
        },
        // Tipografia
        text: {
          'main-light': '#181311',
          'main-dark': '#FFFFFF',
          'sec-light': '#8C6E5F',
          'sec-dark': '#DCCAC3',
          'muted-light': '#8A6B60',
          'muted-dark': '#A08C82',
        },
        // Bordas e Divisores
        border: {
          light: '#E6DEDB',
          'light-subtle': '#F5F1F0',
          dark: '#4A3B32',
          'dark-subtle': '#3A2D29',
        },
        // Estados de Pedido
        order: {
          pending: {
            DEFAULT: '#3B82F6',
            bg: '#EFF6FF',
            border: '#BFDBFE',
            text: '#1D4ED8',
            'bg-dark': '#1E293B',
            'text-dark': '#93C5FD',
          },
          preparing: {
            DEFAULT: '#FA6F29',
            bg: '#FFF0EB',
            border: '#FED7AA',
            text: '#C2410C',
            'bg-dark': '#431407',
            'text-dark': '#FDBA74',
          },
          'in-transit': {
            DEFAULT: '#8B5CF6',
            bg: '#F3E8FF',
            border: '#DDD6FE',
            text: '#7C3AED',
            'bg-dark': '#2E1065',
            'text-dark': '#C4B5FD',
          },
          delivered: {
            DEFAULT: '#22C55E',
            bg: '#DCFCE7',
            border: '#BBF7D0',
            text: '#15803D',
            'bg-dark': '#052E16',
            'text-dark': '#86EFAC',
          },
          cancelled: {
            DEFAULT: '#EF4444',
            bg: '#FEE2E2',
            border: '#FECACA',
            text: '#B91C1C',
            'bg-dark': '#450A0A',
            'text-dark': '#FCA5A5',
          },
        },
        // Feedback
        feedback: {
          success: '#22C55E',
          warning: '#F59E0B',
          error: '#EF4444',
          info: '#3B82F6',
        },
      },
      fontFamily: {
        display: ['Plus Jakarta Sans', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        body: [
          'Plus Jakarta Sans',
          'Noto Sans',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        xs: '0.25rem', // 4px
        sm: '0.375rem', // 6px
        md: '0.5rem', // 8px
        lg: '0.75rem', // 12px
        xl: '1rem', // 16px
        '2xl': '1.25rem', // 20px
        '3xl': '1.5rem', // 24px
        '4xl': '2rem', // 32px
        full: '9999px',
      },
      boxShadow: {
        card: '0 4px 20px -4px rgba(0, 0, 0, 0.08)',
        brand: '0 8px 20px -4px rgb(var(--pizzaria-color-primary-rgb, 250 111 41) / 0.30)',
        'brand-sm': '0 4px 12px 0 rgb(var(--pizzaria-color-primary-rgb, 250 111 41) / 0.22)',
        'bottom-sheet': '0 -4px 20px rgba(0, 0, 0, 0.08)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        bounceSlow: {
          '0%, 100%': { transform: 'translateY(-5%)' },
          '50%': { transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'fade-in-up': 'fadeInUp 0.4s ease-out forwards',
        shimmer: 'shimmer 2s infinite',
        'bounce-slow': 'bounceSlow 2s infinite ease-in-out',
      },
    },
  },
  plugins: [],
};
