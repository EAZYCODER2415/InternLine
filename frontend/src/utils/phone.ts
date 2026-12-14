export type PhoneNormalizationResult =
  | {
      valid: true
      normalized: string
      digits: string
      masked: string
    }
  | {
      valid: false
      reason: string
    }

/**
 * Normalizes Singapore mobile numbers into "+65 XXXX XXXX" format.
 * Accepts 8-digit local numbers starting with 8 or 9, as well as +65 / 65 prefixed variants.
 */
export function normalizeSingaporePhone(raw: unknown): PhoneNormalizationResult {
  if (raw === null || raw === undefined) {
    return { valid: false, reason: 'Missing phone number' }
  }

  const rawString = String(raw).trim()
  if (!rawString) {
    return { valid: false, reason: 'Missing phone number' }
  }

  // Strip common formatting characters (spaces, dashes, parens, dots, Excel leading apostrophe)
  const cleaned = rawString.replace(/^'/, '').replace(/[\s\-().]/g, '')

  // Reject alphabetic noise
  if (!/^\+?\d+$/.test(cleaned)) {
    return { valid: false, reason: 'Phone contains non-numeric characters' }
  }

  let localEight = ''
  if (cleaned.startsWith('+65')) {
    localEight = cleaned.slice(3)
  } else if (cleaned.startsWith('65') && cleaned.length === 10) {
    localEight = cleaned.slice(2)
  } else if (!cleaned.startsWith('+') && cleaned.length === 8) {
    localEight = cleaned
  } else {
    return {
      valid: false,
      reason: 'Not a valid Singapore +65 mobile number (expected 8 digits starting with 8 or 9)',
    }
  }

  if (!/^[89]\d{7}$/.test(localEight)) {
    return {
      valid: false,
      reason: 'Must be a Singapore mobile number starting with 8 or 9 (+65 8xxx/9xxx)',
    }
  }

  const normalized = `+65 ${localEight.slice(0, 4)} ${localEight.slice(4)}`
  return {
    valid: true,
    normalized,
    digits: `65${localEight}`,
    masked: maskSingaporePhone(normalized),
  }
}

/**
 * Masks a normalized Singapore mobile number "+65 9123 4567" -> "+65 9*** 4567".
 */
export function maskSingaporePhone(normalized: string): string {
  const match = normalized.match(/^\+65\s*(\d)\d{3}\s*(\d{4})$/)
  if (match) {
    return `+65 ${match[1]}*** ${match[2]}`
  }

  const digitsOnly = normalized.replace(/\D/g, '')
  if (digitsOnly.length >= 4) {
    return `**** ${digitsOnly.slice(-4)}`
  }
  return '****'
}

/**
 * Safely masks an unvalidated raw input string for display inside import error banners.
 */
export function maskRawPhoneHint(raw: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined
  const text = String(raw).trim()
  if (!text) return undefined

  const digits = text.replace(/\D/g, '')
  if (digits.length >= 7) {
    return `${digits.slice(0, 2)}***${digits.slice(-3)}`
  }
  if (digits.length >= 4) {
    return `***${digits.slice(-2)}`
  }
  return text.length > 16 ? `${text.slice(0, 13)}...` : text
}
