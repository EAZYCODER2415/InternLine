import { BRAND } from '../config/brand'

/**
 * Generates a deterministic 8-character alphanumeric onboarding token from a normalized
 * Singapore phone number so re-importing the same roster produces identical deep-links.
 */
export function generateDeterministicToken(
  normalizedPhone: string,
  prefix: string = BRAND.tokenPrefix,
): string {
  const input = `internbridge::v1::${normalizedPhone.trim()}`

  // Two independent 32-bit FNV-1a passes with avalanche mixing for 64-bit dispersion
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i)
    h1 ^= code
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= code + i * 31
    h2 = Math.imul(h2, 0x85ebca6b)
  }

  h1 ^= h1 >>> 16
  h1 = Math.imul(h1, 0x7feb352d)
  h1 ^= h1 >>> 15

  h2 ^= h2 >>> 13
  h2 = Math.imul(h2, 0xc2b2ae35)
  h2 ^= h2 >>> 16

  const part1 = (h1 >>> 0).toString(36).padStart(4, '0').slice(-4)
  const part2 = (h2 >>> 0).toString(36).padStart(4, '0').slice(-4)
  return `${prefix}${part1}${part2}`
}

export function buildTelegramDeepLink(
  token: string,
  botUsername: string = BRAND.botUsername,
): { display: string; url: string } {
  const cleanHandle = botUsername.replace(/^@/, '')
  const display = `t.me/${cleanHandle}?start=${token}`
  return {
    display,
    url: `https://${display}`,
  }
}
