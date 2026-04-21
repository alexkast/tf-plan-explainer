// Strip ANSI escape sequences
export function stripAnsiCodes(text: string): string {
  return text.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
}

// Mask IPv4 addresses (all of them)
export function maskIpAddresses(text: string): string {
  return text.replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '[MASKED-IP]')
}

// Mask AWS account IDs (standalone 12-digit numbers) and account IDs within ARNs
export function maskAwsAccountIds(text: string): string {
  // Mask account ID within ARNs (all AWS partitions)
  let result = text.replace(
    /(arn:aws[a-zA-Z-]*:[^:]*:[^:]*:)(\d{12})/g,
    '$1[MASKED-ACCOUNT-ID]'
  )
  // Mask standalone 12-digit numbers
  result = result.replace(/\b(\d{12})\b/g, '[MASKED-ACCOUNT-ID]')
  return result
}

// Mask high-entropy strings (secrets/tokens) - 32+ chars with mixed case + digits
export function maskHighEntropyStrings(text: string): string {
  return text.replace(/\b[A-Za-z0-9+/]{32,}={0,2}\b/g, (match) => {
    const hasUpper = /[A-Z]/.test(match)
    const hasLower = /[a-z]/.test(match)
    const hasDigit = /[0-9]/.test(match)
    if (hasUpper && hasLower && hasDigit) {
      return '[MASKED-SECRET]'
    }
    return match
  })
}

export function sanitize(text: string): string {
  return maskHighEntropyStrings(
    maskIpAddresses(
      maskAwsAccountIds(
        stripAnsiCodes(text)
      )
    )
  )
}
