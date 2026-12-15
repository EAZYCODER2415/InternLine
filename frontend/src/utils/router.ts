export type AppRoutePage = 'landing' | 'dashboard' | 'chat'

export interface ParsedRoute {
  page: AppRoutePage
  startOnboarding: boolean
}

export const ONBOARDING_SEEN_KEY = 'internline_onboarding_seen'

export function parseRoute(pathname: string, search: string): ParsedRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/'
  const params = new URLSearchParams(search)
  const startOnboarding = params.get('onboarding') === '1'

  if (cleanPath === '/dashboard') {
    return { page: 'dashboard', startOnboarding }
  }
  if (cleanPath === '/chat') {
    return { page: 'chat', startOnboarding: false }
  }
  return { page: 'landing', startOnboarding: false }
}

export function getCurrentRoute(): ParsedRoute {
  return parseRoute(window.location.pathname, window.location.search)
}

export function navigateToUrl(url: string, replace = false): ParsedRoute {
  if (replace) {
    window.history.replaceState({}, '', url)
  } else {
    window.history.pushState({}, '', url)
  }
  return getCurrentRoute()
}

export function hasSeenOnboarding(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_SEEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(ONBOARDING_SEEN_KEY, 'true')
  } catch {
    // Ignore storage errors cleanly
  }
}
