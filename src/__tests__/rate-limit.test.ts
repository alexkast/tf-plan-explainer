import { checkRateLimit } from '@/lib/rate-limit'

describe('checkRateLimit', () => {
  beforeEach(() => {
    // Ensure env vars are not set for these tests
    delete process.env.UPSTASH_REDIS_REST_URL
    delete process.env.UPSTASH_REDIS_REST_TOKEN
  })

  it('returns allowed: true when env vars not set', async () => {
    const result = await checkRateLimit('127.0.0.1')
    expect(result.allowed).toBe(true)
    expect(result.remaining).toBe(999)
    expect(result.reset).toBe(0)
  })

  it('handles different IP addresses without error', async () => {
    const result1 = await checkRateLimit('192.168.1.1')
    const result2 = await checkRateLimit('10.0.0.1')
    expect(result1.allowed).toBe(true)
    expect(result2.allowed).toBe(true)
  })
})
