export interface BackendServiceStatus {
  ok: boolean
  message: string
}

export interface BackendHealth {
  reachable: boolean
  status: 'ok' | 'degraded' | 'offline'
  app_name?: string
  bot_username?: string
  database: BackendServiceStatus
  telegram_bot: BackendServiceStatus
  error?: string
}

export interface HotlineTicket {
  id: string
  alumni_id: string
  alumni_name: string
  phone_masked: string
  institution: string
  institution_detail: string | null
  department: string
  cohort_year: string
  telegram_username: string | null
  opted_out: boolean
  status: 'open' | 'resolved'
  last_message_preview: string
  unread_hr_count: number
  last_message_at: string
  created_at: string
  resolved_at: string | null
}

export interface HotlineMessage {
  id: string
  ticket_id: string
  alumni_id: string
  sender_role: 'intern' | 'hr' | 'system'
  sender_label: string
  body: string
  telegram_message_id: number | null
  delivery_status: string
  created_at: string
}

export interface SendReplyResult {
  message: HotlineMessage
  ticket: HotlineTicket
  telegram_relayed: boolean
  status_notice: string | null
}

export type HotlineWsEvent =
  | {
      type: 'system.connected'
      payload: { message: string; database_configured: boolean }
    }
  | {
      type: 'message.created'
      payload: { message: HotlineMessage; ticket: HotlineTicket }
    }
  | {
      type: 'ticket.updated'
      payload: HotlineTicket
    }
  | {
      type: 'alumni.updated'
      payload: Record<string, unknown>
    }
