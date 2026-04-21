import { parsePlan } from '@/lib/parse-plan'
import { sanitize } from '@/lib/sanitize'

// Integration tests for the utility functions used by the API route
// The edge runtime route itself cannot be unit-tested in Jest

describe('API utility integration: sanitize + parsePlan', () => {
  it('sanitizes ANSI codes before parsing', () => {
    const input = '\x1b[32mPlan: 1 to add, 0 to change, 0 to destroy.\x1b[0m'
    const sanitized = sanitize(input)
    const result = parsePlan(sanitized)
    expect(result.toAdd).toBe(1)
  })

  it('masks IPs before they reach the parser', () => {
    const input = 'server = "10.0.0.1"\nPlan: 0 to add, 1 to change, 0 to destroy.'
    const sanitized = sanitize(input)
    expect(sanitized).toContain('[MASKED-IP]')
    expect(sanitized).not.toContain('10.0.0.1')
  })

  it('masks AWS account IDs in plan text', () => {
    const input = 'arn:aws:iam::123456789012:role/MyRole\nPlan: 1 to add, 0 to change, 0 to destroy.'
    const sanitized = sanitize(input)
    expect(sanitized).not.toContain('123456789012')
    expect(sanitized).toContain('[MASKED-ACCOUNT-ID]')
  })

  it('detects CRITICAL risk from combined sanitize + parse', () => {
    const input = `
# aws_db_instance.production will be destroyed
- resource "aws_db_instance" "production" {}
Plan: 0 to add, 0 to change, 1 to destroy.
    `
    const sanitized = sanitize(input)
    const result = parsePlan(sanitized)
    expect(result.riskLevel).toBe('CRITICAL')
    expect(result.toDestroy).toBe(1)
  })

  it('handles empty string gracefully', () => {
    const sanitized = sanitize('  ')
    const result = parsePlan(sanitized)
    expect(result.toAdd).toBe(0)
    expect(result.resources).toHaveLength(0)
  })
})
