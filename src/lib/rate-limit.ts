import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

let ratelimit: Ratelimit | null = null

function getRateLimiter(): Ratelimit | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null
  }
  if (!ratelimit) {
    ratelimit = new Ratelimit({
      redis: new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      }),
      limiter: Ratelimit.slidingWindow(5, '60 s'),
      prefix: 'tf-plan-explainer',
    })
  }
  return ratelimit
}

export async function checkRateLimit(ip: string): Promise<{ allowed: boolean; remaining: number; reset: number }> {
  const limiter = getRateLimiter()
  if (!limiter) {
    return { allowed: true, remaining: 999, reset: 0 }
  }
  const result = await limiter.limit(ip)
  return { allowed: result.success, remaining: result.remaining, reset: result.reset }
}
