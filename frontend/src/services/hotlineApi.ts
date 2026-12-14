import { BRAND } from '../config/brand'
import type { InternRecord } from '../types/cohort'
import type {
  BackendHealth,
  HotlineMessage,
  HotlineTicket,
  SendReplyResult,
} from '../types/hotline'

const BASE_URL = BRAND.apiBaseUrl

export function buildHotlineWsUrl(): string {
  const wsBase = BASE_URL.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://')
  return `${wsBase}/ws/hotline`
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: string }
    if (data && typeof data.detail === 'string' && data.detail.trim()) {
      return data.detail
    }
  } catch {
    // Fallback to HTTP status text
  }
  return `Server responded with status ${response.status}.`
}

export async function fetchBackendHealth(): Promise<BackendHealth> {
  try {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 5000)
    const response = await fetch(`${BASE_URL}/api/health`, {
      signal: controller.signal,
    })
    window.clearTimeout(timer)

    if (!response.ok) {
      const detail = await parseErrorDetail(response)
      return {
        reachable: false,
        status: 'offline',
        database: { ok: false, message: detail },
        telegram_bot: { ok: false, message: 'Unavailable while API is offline.' },
        error: detail,
      }
    }

    const data = (await response.json()) as {
      status: 'ok' | 'degraded'
      app_name: string
      bot_username: string
      database: { ok: boolean; message: string }
      telegram_bot: { ok: boolean; message: string }
    }

    return {
      reachable: true,
      status: data.status,
      app_name: data.app_name,
      bot_username: data.bot_username,
      database: data.database,
      telegram_bot: data.telegram_bot,
    }
  } catch {
    return {
      reachable: false,
      status: 'offline',
      database: {
        ok: false,
        message: 'Backend API is not reachable yet.',
      },
      telegram_bot: {
        ok: false,
        message: 'Waiting for Render backend connection.',
      },
      error: `Could not reach backend at ${BASE_URL}. Deploy your Render API and set VITE_API_BASE_URL when ready.`,
    }
  }
}

export async function syncCohortToBackend(
  records: InternRecord[],
): Promise<{ ok: boolean; message: string }> {
  if (records.length === 0) {
    return { ok: true, message: 'No records to sync.' }
  }

  try {
    const response = await fetch(`${BASE_URL}/api/alumni/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        records: records.map((r) => ({
          full_name: r.fullName,
          phone: r.phoneNormalized,
          institution: r.institution,
          institution_detail: r.institutionDetail ?? null,
          department: r.department,
          cohort_year: r.cohortYear,
          onboarding_token: r.onboardingToken,
        })),
      }),
    })

    if (!response.ok) {
      return { ok: false, message: await parseErrorDetail(response) }
    }

    const data = (await response.json()) as { message?: string }
    return { ok: true, message: data.message || 'Synced cohort with backend.' }
  } catch {
    return {
      ok: false,
      message: 'Running locally — backend sync will activate once Render API is connected.',
    }
  }
}

export async function fetchHotlineTickets(
  status: 'all' | 'open' | 'resolved' = 'all',
): Promise<{ ok: true; tickets: HotlineTicket[] } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${BASE_URL}/api/hotline/tickets?status=${status}`)
    if (!response.ok) {
      return { ok: false, error: await parseErrorDetail(response) }
    }
    const tickets = (await response.json()) as HotlineTicket[]
    return { ok: true, tickets }
  } catch {
    return {
      ok: false,
      error: `Unable to reach backend at ${BASE_URL}. Verify your Render API URL and Neon database.`,
    }
  }
}

export async function fetchTicketMessages(
  ticketId: string,
): Promise<{ ok: true; messages: HotlineMessage[] } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${BASE_URL}/api/hotline/tickets/${ticketId}/messages`)
    if (!response.ok) {
      return { ok: false, error: await parseErrorDetail(response) }
    }
    const messages = (await response.json()) as HotlineMessage[]
    return { ok: true, messages }
  } catch {
    return {
      ok: false,
      error: 'Unable to load messages — backend connection interrupted.',
    }
  }
}

export async function sendHotlineReply(
  ticketId: string,
  body: string,
): Promise<{ ok: true; result: SendReplyResult } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${BASE_URL}/api/hotline/tickets/${ticketId}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    })
    if (!response.ok) {
      return { ok: false, error: await parseErrorDetail(response) }
    }
    const result = (await response.json()) as SendReplyResult
    return { ok: true, result }
  } catch {
    return {
      ok: false,
      error: 'Could not send reply — backend connection lost. Please retry.',
    }
  }
}

export async function updateTicketStatus(
  ticketId: string,
  status: 'open' | 'resolved',
): Promise<{ ok: true; ticket: HotlineTicket } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${BASE_URL}/api/hotline/tickets/${ticketId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!response.ok) {
      return { ok: false, error: await parseErrorDetail(response) }
    }
    const ticket = (await response.json()) as HotlineTicket
    return { ok: true, ticket }
  } catch {
    return {
      ok: false,
      error: 'Could not update chat status — backend connection lost.',
    }
  }
}
