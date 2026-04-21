export const runtime = 'edge'

import { checkRateLimit } from '@/lib/rate-limit'
import { sanitize } from '@/lib/sanitize'
import { parsePlan } from '@/lib/parse-plan'
import { SYSTEM_PROMPT } from '@/lib/system-prompt'
import Anthropic from '@anthropic-ai/sdk'

export async function POST(req: Request): Promise<Response> {
  // Rate limiting
  const forwarded = req.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1'

  try {
    const { allowed } = await checkRateLimit(ip)
    if (!allowed) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please wait a minute before trying again.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' }
      })
    }
  } catch {
    // Rate limit check failed, continue anyway
  }

  let body: { planText?: string }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  const { planText } = body
  if (!planText || planText.trim().length === 0) {
    return new Response(JSON.stringify({ error: 'Plan text is required' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }
  if (planText.length > 100_000) {
    return new Response(JSON.stringify({ error: 'Plan text is too large (max 100KB)' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ error: 'API key not configured' }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }

  const sanitized = sanitize(planText)
  const metadata = parsePlan(sanitized)

  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send metadata first
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'metadata', data: metadata })}\n\n`))

        const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

        const anthropicStream = client.messages.stream({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 2048,
          system: SYSTEM_PROMPT,
          messages: [
            {
              role: 'user',
              content: `Analyze this terraform plan:\n\n\`\`\`\n${sanitized}\n\`\`\``
            }
          ]
        })

        for await (const event of anthropicStream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'chunk', data: event.delta.text })}\n\n`))
          }
        }

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`))
        controller.close()
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Analysis failed'
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', message })}\n\n`))
        controller.close()
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    }
  })
}
