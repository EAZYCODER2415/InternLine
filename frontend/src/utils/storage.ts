import type { PersistedCohortState } from '../types/cohort'
import { BRAND } from '../config/brand'
import { buildTelegramDeepLink } from './token'

export function loadPersistedCohort(): PersistedCohortState | null {
  try {
    const raw = window.localStorage.getItem(BRAND.storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedCohortState
    if (!parsed || !Array.isArray(parsed.records) || !parsed.summary) {
      return null
    }
    return {
      ...parsed,
      records: parsed.records.map((record) => {
        const deepLink = buildTelegramDeepLink(record.onboardingToken)
        return {
          ...record,
          deepLinkDisplay: deepLink.display,
          deepLinkUrl: deepLink.url,
        }
      }),
    }
  } catch {
    return null
  }
}

export function savePersistedCohort(state: PersistedCohortState): void {
  try {
    window.localStorage.setItem(BRAND.storageKey, JSON.stringify(state))
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

export function clearPersistedCohort(): void {
  try {
    window.localStorage.removeItem(BRAND.storageKey)
  } catch {
    // Ignore storage restriction errors cleanly
  }
}
