/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // ===== Toylism / Neo-Brutalism Design Tokens =====
        // 详见 docs / SKILL.md。所有颜色必须从这里出。

        // 背景与表面
        bg: {
          base: '#F9FAF6',          // 页面最大面积底色
          card: '#FFFFFF',          // 默认卡片
          highlight: '#FFFDF2',     // 高亮卡片（基于明金的极浅黄）
        },

        // 品牌橄榄绿（用于"前进"类 CTA、AI 气泡 accent）
        brand: {
          DEFAULT: '#6A8C37',
          dark: '#4F6B28',
          tint: '#EBF2DC'
        },

        // 明金 / 深金（让步、友好、次要文字）
        gold: {
          DEFAULT: '#D9BE36',
          deep: '#BF9A2C',
          tint: '#FBF8ED'
        },

        // 砖红（强硬 / 战斗 / 立即出手）
        combat: {
          DEFAULT: '#A63117',
          dark: '#7E2511',
          tint: '#F6EAE7'
        },

        // 玩具黑白（描边 / 文字基础）
        toy: {
          black: '#121212',
          white: '#FFFFFF'
        },

        // 文字
        text: {
          primary: '#121212',       // 主文字
          secondary: '#BF9A2C',     // 深金做次要文字（玩具主义"金属感"）
          muted: '#7A6E2E'          // 极淡说明
        },

        // 兼容旧代码（避免改 19 个组件还引用 ink-* / line / surface / action）
        ink: {
          primary: '#121212',
          secondary: '#4A4742',
          tertiary: '#7A6E2E',
          disabled: '#C8C6BE'
        },
        surface: { base: '#F9FAF6', card: '#FFFFFF' },
        line: { DEFAULT: '#DBD5C9', strong: '#7A6E2E' },
        action: { DEFAULT: '#A63117', dark: '#7E2511', tint: '#F6EAE7' }
      },

      // Brutalism 不爱大圆角；最多 4px / 6px
      borderRadius: {
        none: '0',
        xs: '2px',
        sm: '4px',
        md: '6px',
        lg: '8px',
        xl: '12px',
        '2xl': '16px',
      },

      // 边框宽度：核心 brutal 描边 = 3px
      borderWidth: {
        '3': '3px',
        '4': '4px',
      },

      // 硬阴影：零模糊、纯黑偏移
      boxShadow: {
        // brutal 主阴影 4px 4px 0
        brutal: '4px 4px 0 0 #121212',
        'brutal-sm': '2px 2px 0 0 #121212',
        'brutal-lg': '6px 6px 0 0 #121212',
        // 按下后的"陷下去"
        'brutal-press': '1px 1px 0 0 #121212',
        // 强调色阴影（用于 hero）
        'brutal-gold': '4px 4px 0 0 #BF9A2C',
        'brutal-combat': '4px 4px 0 0 #7E2511',
        // 软阴影禁用，但保留旧 token 防破坏
        sm: '2px 2px 0 0 #121212',
        md: '4px 4px 0 0 #121212',
        lg: '6px 6px 0 0 #121212'
      },

      // 字体
      fontFamily: {
        // 标题：粗壮显示体（不是 Inter / Roboto / Space Grotesk）
        display: ['"Archivo Black"', '"Bricolage Grotesque"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        // 正文：人文几何
        sans: ['Manrope', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        // 价格 / 数字
        mono: ['"JetBrains Mono"', '"Geist Mono"', 'ui-monospace', 'monospace'],
      },

      backgroundImage: {
        // brutalism 不用渐变。下面这些保留是为了不破坏老代码引用，但都退化成 solid 色
        'grad-gold': 'none',
        'grad-brand': 'none',
        'grad-action': 'none',
        'grad-hero': 'none',
        'grad-card': 'none'
      },

      keyframes: {
        'rise-in': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        'sticker-bounce': {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' }
        }
      },
      animation: {
        'rise-in': 'rise-in 200ms ease-out both',
        'sticker-bounce': 'sticker-bounce 2.5s ease-in-out infinite'
      }
    }
  },
  plugins: []
}
