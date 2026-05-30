/**
 * Vite dev 插件：POST /api/llm，转发到 OpenAI 兼容网关的 chat completions。
 *
 * 前端 src/lib/translate.ts 用它做：话术生成 / 摊主回复模拟 / 翻译。
 * 入参：{ messages, model?, temperature?, response_format? }
 * 返回：{ content: string }   或 { error, detail } (非 200)
 *
 * .env：
 *   优先用 LLM 专属配置（让 TTS 走 minimax、LLM 走硅基/openai 这种组合）：
 *     OPENAI_LLM_BASE_URL    LLM 专用 base，例如 https://api.siliconflow.cn
 *     OPENAI_LLM_API_KEY     LLM 专用 key
 *     OPENAI_LLM_MODEL       LLM 模型名，例如 Qwen/Qwen3-30B-A3B-Instruct-2507
 *
 *   没有 LLM 专属的就退到通用 OPENAI_*：
 *     OPENAI_BASE_URL / OPENAI_API_KEY
 */

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.setEncoding('utf8')
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      if (!raw) return resolve({})
      try { resolve(JSON.parse(raw)) } catch (e) { reject(e) }
    })
    req.on('error', reject)
  })
}

export default function llmPlugin() {
  return {
    name: 'haggle-llm-proxy',
    configureServer(server) {
      server.middlewares.use('/api/llm', async (req, res, next) => {
        if (req.method !== 'POST') return next()

        // LLM 专属 > 通用 OpenAI
        const apiKey = process.env.OPENAI_LLM_API_KEY || process.env.OPENAI_API_KEY
        if (!apiKey) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: '未配置 LLM key（OPENAI_LLM_API_KEY 或 OPENAI_API_KEY）' }))
          return
        }

        let body
        try { body = await readJsonBody(req) } catch {
          res.statusCode = 400
          res.end('invalid json')
          return
        }

        const messages = Array.isArray(body.messages) ? body.messages : null
        if (!messages || messages.length === 0) {
          res.statusCode = 400
          res.end('missing messages')
          return
        }

        const baseUrl = (
          process.env.OPENAI_LLM_BASE_URL ||
          process.env.OPENAI_BASE_URL ||
          'https://api.openai.com'
        ).replace(/\/+$/, '')
        const url = `${baseUrl}/v1/chat/completions`
        const model = body.model || process.env.OPENAI_LLM_MODEL || 'gpt-4o-mini'

        const payload = {
          model,
          messages,
          temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
        }
        if (body.response_format) payload.response_format = body.response_format

        try {
          const upstream = await fetch(url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          })

          if (!upstream.ok) {
            const errText = await upstream.text().catch(() => '')
            res.statusCode = upstream.status
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'llm upstream failed', status: upstream.status, detail: errText.slice(0, 800), tried: { url, model } }))
            console.error('[llm] 上游错误:', url, model, upstream.status, errText.slice(0, 300))
            return
          }

          const data = await upstream.json()
          const content = data?.choices?.[0]?.message?.content || ''
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ content, model: data?.model }))
        } catch (err) {
          console.error('[llm] 调用失败:', err)
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'llm error', detail: String(err && err.message || err) }))
        }
      })
    },
  }
}
