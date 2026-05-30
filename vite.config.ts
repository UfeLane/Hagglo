import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import ttsPlugin from './server/tts-plugin.mjs'
import llmPlugin from './server/llm-plugin.mjs'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // 把 .env 里"非 VITE_ 前缀"变量注入到 process.env，
  // 让 dev server 端的 tts/llm 插件能读到。
  // 注意：每次重新评估配置都覆盖，不要 if (process.env[k] === undefined)，
  // 否则 Vite restart 时旧值会卡住，改 .env 看不到效果。
  const env = loadEnv(mode, process.cwd(), '')
  for (const [k, v] of Object.entries(env)) {
    process.env[k] = v
  }

  return {
    plugins: [react(), ttsPlugin(), llmPlugin()],
    base: './',
    server: {
      port: 5173,
      open: true,
    },
  }
})
