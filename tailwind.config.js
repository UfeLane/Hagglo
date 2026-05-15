/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 品牌绿
        brand: {
          DEFAULT: '#6A8C37',
          dark: '#4F6B28',
          tint: '#EBF2DC'
        },
        // 明金 / 深金
        gold: {
          DEFAULT: '#D9BE36',
          deep: '#BF9A2C',
          tint: '#FBF6DC'
        },
        // 行动红
        action: {
          DEFAULT: '#A63117',
          dark: '#7E2511',
          tint: '#FAEAE5'
        },
        // 中性
        ink: {
          primary: '#1C1A12',
          secondary: '#5C5A4E',
          tertiary: '#9C9A90',
          disabled: '#C8C6BE'
        },
        surface: {
          base: '#F5F2EA',
          card: '#FFFFFF'
        },
        line: {
          DEFAULT: '#EAE6DC',
          strong: '#D4CFBF'
        }
      },
      borderRadius: {
        xs: '6px',
        sm: '10px',
        md: '14px',
        lg: '20px'
      },
      boxShadow: {
        sm: '0 2px 8px rgba(191, 154, 44, 0.12)',
        md: '0 4px 16px rgba(191, 154, 44, 0.16)',
        lg: '0 8px 32px rgba(191, 154, 44, 0.20)'
      },
      backgroundImage: {
        'grad-gold': 'linear-gradient(135deg, #D9BE36 0%, #BF9A2C 100%)',
        'grad-brand': 'linear-gradient(135deg, #6A8C37 0%, #4F6B28 100%)',
        'grad-action': 'linear-gradient(135deg, #A63117 0%, #7E2511 100%)',
        'grad-hero': 'linear-gradient(160deg, #6A8C37 0%, #BF9A2C 55%, #A63117 100%)',
        'grad-card': 'linear-gradient(145deg, #FFFFFF 0%, #FBF6DC 100%)'
      },
      keyframes: {
        'rise-in': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        }
      },
      animation: {
        'rise-in': 'rise-in 600ms ease-out both'
      }
    }
  },
  plugins: []
}
