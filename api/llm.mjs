/**
 * Vercel Serverless Function: POST /api/llm
 * 与 dev 插件 server/llm-plugin.mjs 行为一致，部署到 Vercel 后线上接口才有这个端点。
 *
 * 入参：{ messages, model?, temperature?, response_format? }
 * 返回：{ content: string, model?: string }   或 { error, detail } (非 200)
 *
 * 在 Vercel 项目 Settings → Environment Variables 配置：
 *   OPENAI_LLM_API_KEY  或  OPENAI_API_KEY    (必填)
 *   OPENAI_LLM_BASE_URL 或  OPENAI_BASE_URL   (可选，默认 https://api.openai.com)
 *   OPENAI_LLM_MODEL                          (可选，默认 gpt-4o-mini)
 */

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method not allowed' })
    return
  }

  const apiKey = process.env.OPENAI_LLM_API_KEY || process.env.OPENAI_API_KEY
  if (!apiKey) {
    res.status(500).json({ error: '未配置 LLM key（OPENAI_LLM_API_KEY 或 OPENAI_API_KEY）' })
    return
  }

  const body = req.body || {}
  const messages = Array.isArray(body.messages) ? body.messages : null
  if (!messages || messages.length === 0) {
    res.status(400).json({ error: 'missing messages' })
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
      console.error('[llm] 上游错误:', url, model, upstream.status, errText.slice(0, 300))
      res.status(upstream.status).json({
        error: 'llm upstream failed',
        status: upstream.status,
        detail: errText.slice(0, 800),
        tried: { url, model },
      })
      return
    }

    const data = await upstream.json()
    const content = data?.choices?.[0]?.message?.content || ''
    res.status(200).json({ content, model: data?.model })
  } catch (err) {
    console.error('[llm] 调用失败:', err)
    res.status(502).json({ error: 'llm error', detail: String(err && err.message || err) })
  }
}
