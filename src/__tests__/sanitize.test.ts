import {
  stripAnsiCodes,
  maskIpAddresses,
  maskAwsAccountIds,
  maskHighEntropyStrings,
  sanitize,
} from '@/lib/sanitize'

describe('stripAnsiCodes', () => {
  it('removes ANSI color escape codes', () => {
    expect(stripAnsiCodes('\x1b[32mhello\x1b[0m')).toBe('hello')
  })

  it('removes ANSI bold codes', () => {
    expect(stripAnsiCodes('\x1b[1mBold\x1b[0m text')).toBe('Bold text')
  })

  it('leaves plain text unchanged', () => {
    expect(stripAnsiCodes('plain text')).toBe('plain text')
  })

  it('removes multiple ANSI codes', () => {
    expect(stripAnsiCodes('\x1b[31mred\x1b[0m and \x1b[34mblue\x1b[0m')).toBe('red and blue')
  })
})

describe('maskIpAddresses', () => {
  it('masks a basic IPv4 address', () => {
    expect(maskIpAddresses('server at 192.168.1.1')).toBe('server at [MASKED-IP]')
  })

  it('masks multiple IP addresses', () => {
    expect(maskIpAddresses('from 10.0.0.1 to 10.0.0.2')).toBe('from [MASKED-IP] to [MASKED-IP]')
  })

  it('masks CIDR-like addresses', () => {
    expect(maskIpAddresses('cidr: 0.0.0.0/0')).toContain('[MASKED-IP]')
  })

  it('leaves non-IP text unchanged', () => {
    expect(maskIpAddresses('hello world')).toBe('hello world')
  })
})

describe('maskAwsAccountIds', () => {
  it('masks a standalone 12-digit AWS account ID', () => {
    expect(maskAwsAccountIds('account: 123456789012')).toBe('account: [MASKED-ACCOUNT-ID]')
  })

  it('masks account ID within an ARN', () => {
    const arn = 'arn:aws:iam::123456789012:role/MyRole'
    expect(maskAwsAccountIds(arn)).toContain('[MASKED-ACCOUNT-ID]')
    expect(maskAwsAccountIds(arn)).not.toContain('123456789012')
  })

  it('leaves shorter numbers unchanged', () => {
    expect(maskAwsAccountIds('port 5432')).toBe('port 5432')
  })

  it('masks account ID in us-east-1 ARN', () => {
    const arn = 'arn:aws:ec2:us-east-1:123456789012:instance/i-abc'
    const result = maskAwsAccountIds(arn)
    expect(result).toContain('[MASKED-ACCOUNT-ID]')
  })
})

describe('maskHighEntropyStrings', () => {
  it('masks long mixed-case base64-like secrets', () => {
    const secret = 'AbCdEfGhIjKlMnOpQrStUvWxYz123456'
    expect(maskHighEntropyStrings(secret)).toBe('[MASKED-SECRET]')
  })

  it('does not mask short strings', () => {
    expect(maskHighEntropyStrings('short')).toBe('short')
  })

  it('does not mask all-lowercase strings', () => {
    expect(maskHighEntropyStrings('abcdefghijklmnopqrstuvwxyzabcdef')).toBe('abcdefghijklmnopqrstuvwxyzabcdef')
  })

  it('does not mask all-uppercase strings', () => {
    expect(maskHighEntropyStrings('ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEF')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEF')
  })
})

describe('sanitize', () => {
  it('applies all transformations', () => {
    const input = '\x1b[32mserver 10.0.0.1 account 123456789012\x1b[0m'
    const result = sanitize(input)
    expect(result).not.toContain('\x1b')
    expect(result).not.toContain('10.0.0.1')
    expect(result).not.toContain('123456789012')
    expect(result).toContain('[MASKED-IP]')
    expect(result).toContain('[MASKED-ACCOUNT-ID]')
  })

  it('masks secrets in combined input', () => {
    const secret = 'AbCdEfGhIjKlMnOpQrStUvWxYz123456'
    const result = sanitize(`key = "${secret}"`)
    expect(result).toContain('[MASKED-SECRET]')
    expect(result).not.toContain(secret)
  })
})
