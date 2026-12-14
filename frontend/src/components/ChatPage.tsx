import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CheckCheck,
  Clock,
  Info,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { BRAND } from '../config/brand'
import {
  buildHotlineWsUrl,
  fetchBackendHealth,
  fetchHotlineTickets,
  fetchTicketMessages,
  sendHotlineReply,
  updateTicketStatus,
} from '../services/hotlineApi'
import type {
  BackendHealth,
  HotlineMessage,
  HotlineTicket,
  HotlineWsEvent,
} from '../types/hotline'

interface ChatPageProps {
  onUnreadCountChange: (count: number) => void
}

const AVATAR_COLORS = [
  'bg-[#E17076]',
  'bg-[#FAA774]',
  'bg-[#A695E7]',
  'bg-[#7BC862]',
  'bg-[#6EC9CB]',
  'bg-[#65AADD]',
  'bg-[#EE7AAE]',
]

function getAvatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatListTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function formatDateDivider(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (isToday) return 'Today'
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
}

export function ChatPage({ onUnreadCountChange }: ChatPageProps) {
  const [health, setHealth] = useState<BackendHealth | null>(null)
  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'disconnected'>('connecting')

  const [tickets, setTickets] = useState<HotlineTicket[]>([])
  const [ticketsLoading, setTicketsLoading] = useState(true)
  const [ticketsError, setTicketsError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all')
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)

  const [messages, setMessages] = useState<HotlineMessage[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState<string | null>(null)

  const [draftText, setDraftText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [replyNotice, setReplyNotice] = useState<string | null>(null)
  const [replyError, setReplyError] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const selectedTicketIdRef = useRef<string | null>(null)
  selectedTicketIdRef.current = selectedTicketId

  const refreshData = useCallback(async () => {
    setTicketsLoading(true)
    const [healthRes, ticketsRes] = await Promise.all([
      fetchBackendHealth(),
      fetchHotlineTickets('all'),
    ])

    setHealth(healthRes)
    if (ticketsRes.ok) {
      setTickets(ticketsRes.tickets)
      setTicketsError(null)
    } else {
      setTicketsError(ticketsRes.error)
    }
    setTicketsLoading(false)
  }, [])

  // Initial load
  useEffect(() => {
    void refreshData()
  }, [refreshData])

  // Sync unread count to sidebar/header
  useEffect(() => {
    const unread = tickets.reduce((sum, t) => sum + (t.unread_hr_count || 0), 0)
    onUnreadCountChange(unread)
  }, [tickets, onUnreadCountChange])

  // Auto-reconnecting WebSocket for live Telegram updates (never crashes when offline)
  useEffect(() => {
    let socket: WebSocket | null = null
    let reconnectTimer: number | null = null
    let pingTimer: number | null = null
    let closedByEffect = false

    const connect = () => {
      if (closedByEffect) return
      setWsState('connecting')

      try {
        socket = new WebSocket(buildHotlineWsUrl())
      } catch {
        setWsState('disconnected')
        reconnectTimer = window.setTimeout(connect, 5000)
        return
      }

      socket.onopen = () => {
        if (closedByEffect) return
        setWsState('connected')
        pingTimer = window.setInterval(() => {
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send('ping')
          }
        }, 25000)
      }

      socket.onmessage = (event) => {
        if (typeof event.data !== 'string' || event.data === 'pong') return
        try {
          const parsed = JSON.parse(event.data) as HotlineWsEvent
          if (parsed.type === 'message.created') {
            const { ticket: updatedTicket, message: incomingMsg } = parsed.payload
            setTickets((prev) => {
              const filtered = prev.filter((t) => t.id !== updatedTicket.id)
              return [updatedTicket, ...filtered]
            })
            if (selectedTicketIdRef.current === updatedTicket.id) {
              setMessages((prev) =>
                prev.some((m) => m.id === incomingMsg.id) ? prev : [...prev, incomingMsg],
              )
            }
          } else if (parsed.type === 'ticket.updated') {
            const updatedTicket = parsed.payload
            setTickets((prev) => {
              const exists = prev.some((t) => t.id === updatedTicket.id)
              if (!exists) return [updatedTicket, ...prev]
              return prev.map((t) => (t.id === updatedTicket.id ? updatedTicket : t))
            })
          }
        } catch {
          // Ignore malformed frames safely
        }
      }

      socket.onerror = () => {
        setWsState('disconnected')
      }

      socket.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer)
          pingTimer = null
        }
        setWsState('disconnected')
        if (!closedByEffect) {
          reconnectTimer = window.setTimeout(connect, 5000)
        }
      }
    }

    connect()

    return () => {
      closedByEffect = true
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      if (pingTimer) window.clearInterval(pingTimer)
      if (socket) {
        socket.onclose = null
        socket.close()
      }
    }
  }, [])

  // Load messages whenever the selected user-initiated chat changes
  useEffect(() => {
    if (!selectedTicketId) {
      setMessages([])
      setMessagesError(null)
      return
    }

    let cancelled = false
    setMessagesLoading(true)
    setMessagesError(null)
    setReplyNotice(null)
    setReplyError(null)

    void (async () => {
      const res = await fetchTicketMessages(selectedTicketId)
      if (cancelled) return
      if (res.ok) {
        setMessages(res.messages)
        setTickets((prev) =>
          prev.map((t) => (t.id === selectedTicketId ? { ...t, unread_hr_count: 0 } : t)),
        )
      } else {
        setMessagesError(res.error)
      }
      setMessagesLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [selectedTicketId])

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tickets.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.status !== statusFilter) return false
      if (!q) return true
      return (
        ticket.alumni_name.toLowerCase().includes(q) ||
        (ticket.telegram_username ?? '').toLowerCase().includes(q) ||
        ticket.phone_masked.toLowerCase().includes(q) ||
        ticket.last_message_preview.toLowerCase().includes(q) ||
        ticket.department.toLowerCase().includes(q)
      )
    })
  }, [tickets, searchQuery, statusFilter])

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId],
  )

  const handleSendReply = async () => {
    if (!selectedTicket || !draftText.trim() || isSending) return
    setIsSending(true)
    setReplyError(null)
    setReplyNotice(null)

    const res = await sendHotlineReply(selectedTicket.id, draftText.trim())
    setIsSending(false)

    if (!res.ok) {
      setReplyError(res.error)
      return
    }

    setDraftText('')
    if (res.result.status_notice) {
      setReplyNotice(res.result.status_notice)
    }
    setMessages((prev) =>
      prev.some((m) => m.id === res.result.message.id) ? prev : [...prev, res.result.message],
    )
    setTickets((prev) => {
      const others = prev.filter((t) => t.id !== res.result.ticket.id)
      return [res.result.ticket, ...others]
    })
  }

  const handleToggleResolve = async () => {
    if (!selectedTicket) return
    const nextStatus = selectedTicket.status === 'open' ? 'resolved' : 'open'
    const res = await updateTicketStatus(selectedTicket.id, nextStatus)
    if (!res.ok) {
      setReplyError(res.error)
      return
    }
    setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)))
  }

  // Group messages by day for Telegram date pills
  const groupedMessages = useMemo(() => {
    const groups: { dayLabel: string; items: HotlineMessage[] }[] = []
    for (const msg of messages) {
      const label = formatDateDivider(msg.created_at)
      const last = groups[groups.length - 1]
      if (!last || last.dayLabel !== label) {
        groups.push({ dayLabel: label, items: [msg] })
      } else {
        last.items.push(msg)
      }
    }
    return groups
  }, [messages])

  const isBackendHealthy = Boolean(health?.reachable && health.database.ok)

  return (
    <main className="mx-auto flex h-[calc(100vh-65px)] max-w-[1440px] flex-col px-4 py-4 sm:px-6">
      {/* Resilient Backend / Database / Bot Status Bar (ensures graceful degradation without crashes) */}
      <div
        role="status"
        className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
          !health || !health.reachable
            ? 'border-amber-200 bg-amber-50/80 text-amber-900'
            : health.status === 'ok' && wsState === 'connected'
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
              : 'border-amber-200 bg-amber-50/80 text-amber-900'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {health?.reachable && wsState === 'connected' ? (
            <Wifi className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          )}

          {!health ? (
            <span>Checking Render backend &amp; Neon database status...</span>
          ) : !health.reachable ? (
            <span>
              <strong>Backend offline:</strong> {health.error}
            </span>
          ) : health.status === 'ok' ? (
            <span>
              <strong>Live Telegram Relay Connected</strong> · Neon PostgreSQL ready ·{' '}
              <span className="font-mono">@{health.bot_username || BRAND.botUsername}</span>
            </span>
          ) : (
            <span>
              <strong>Backend connected (partial setup):</strong>{' '}
              {!health.database.ok ? health.database.message : health.telegram_bot.message}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void refreshData()}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-black/10 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-white"
        >
          <RefreshCw className={`h-3 w-3 ${ticketsLoading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* Main Telegram-Style Two-Pane Chat Container */}
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
        {/* Left Pane: Telegram Chat List (User-Initiated Only) */}
        <section
          aria-label="User-initiated Telegram chats"
          className="flex w-80 shrink-0 flex-col border-r border-[#E2E8F0] bg-[#FFFFFF] lg:w-[340px]"
        >
          {/* Telegram-style rounded search bar */}
          <div className="space-y-2.5 border-b border-[#E2E8F0] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                aria-label="Search Telegram conversations"
                className="w-full rounded-full border border-transparent bg-[#F1F5F9] py-1.5 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3390EC] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                  aria-label="Clear chat search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {(['all', 'open', 'resolved'] as const).map((tab) => {
                const active = statusFilter === tab
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`flex-1 cursor-pointer rounded-lg py-1 text-[11px] font-medium capitalize transition-colors ${
                      active
                        ? 'bg-[#3390EC]/12 text-[#2374C6]'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                    }`}
                  >
                    {tab}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto">
            {ticketsLoading ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Loading conversations...
              </div>
            ) : ticketsError ? (
              <div className="m-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">Unable to load chats</p>
                    <p className="mt-1 leading-relaxed text-amber-800">{ticketsError}</p>
                  </div>
                </div>
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#3390EC]/10 text-[#3390EC]">
                  <MessageCircle className="h-6 w-6" />
                </div>
                <p className="text-xs font-semibold text-slate-800">
                  {tickets.length === 0 ? 'No user-initiated chats yet' : 'No matching chats'}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  Telegram&apos;s Bot API prevents bots from starting conversations first. Chats
                  appear here automatically once an alumni taps their invite link and messages{' '}
                  <span className="font-mono text-[#5B2C83]">@{BRAND.botUsername}</span>.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 p-1.5">
                {filteredTickets.map((ticket) => {
                  const isSelected = ticket.id === selectedTicketId
                  return (
                    <li key={ticket.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedTicketId(ticket.id)}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#3390EC] text-white'
                            : 'text-slate-900 hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                            isSelected ? 'bg-white/25' : getAvatarColor(ticket.alumni_name)
                          }`}
                        >
                          {getInitials(ticket.alumni_name)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[13px] font-semibold">
                              {ticket.alumni_name}
                            </span>
                            <span
                              className={`shrink-0 text-[10px] ${
                                isSelected ? 'text-white/80' : 'text-slate-400'
                              }`}
                            >
                              {formatListTimestamp(ticket.last_message_at)}
                            </span>
                          </div>

                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p
                              className={`truncate text-xs ${
                                isSelected ? 'text-white/90' : 'text-slate-500'
                              }`}
                            >
                              {ticket.last_message_preview || 'Started a conversation'}
                            </p>

                            {ticket.unread_hr_count > 0 ? (
                              <span
                                className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-semibold ${
                                  isSelected
                                    ? 'bg-white text-[#3390EC]'
                                    : 'bg-[#3390EC] text-white'
                                }`}
                              >
                                {ticket.unread_hr_count}
                              </span>
                            ) : ticket.status === 'resolved' ? (
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                Resolved
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Right Pane: Telegram Chat Conversation Area */}
        <section
          aria-label="Active Telegram conversation"
          className="flex min-w-0 flex-1 flex-col bg-[#E6EEF5]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(51, 144, 236, 0.08) 1px, transparent 1px), radial-gradient(rgba(91, 44, 131, 0.05) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            backgroundPosition: '0 0, 12px 12px',
          }}
        >
          {!selectedTicket ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="max-w-sm rounded-2xl bg-white/90 px-6 py-5 shadow-xs backdrop-blur">
                <p className="text-sm font-semibold text-slate-900">
                  Select a chat to reply via @{BRAND.botUsername}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  Replies sent here are relayed straight to the intern&apos;s Telegram chat under the
                  bot identity—your personal phone number is never shared.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Telegram-Style Chat Top Bar */}
              <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${getAvatarColor(selectedTicket.alumni_name)}`}
                  >
                    {getInitials(selectedTicket.alumni_name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-slate-900">
                        {selectedTicket.alumni_name}
                      </h2>
                      {selectedTicket.opted_out && (
                        <span className="inline-flex items-center rounded-full bg-[#DC2626]/10 px-2 py-0.5 text-[10px] font-semibold text-[#DC2626]">
                          Opted Out (/stop)
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {selectedTicket.telegram_username ? (
                        <span className="font-mono text-[#3390EC]">
                          {selectedTicket.telegram_username}
                        </span>
                      ) : (
                        'Telegram User'
                      )}{' '}
                      · <span className="font-mono">{selectedTicket.phone_masked}</span> ·{' '}
                      {selectedTicket.institution} · {selectedTicket.department}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleResolve()}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedTicket.status === 'open'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {selectedTicket.status === 'open' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                      Mark Resolved
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen Chat
                    </>
                  )}
                </button>
              </div>

              {/* Telegram-Style Message Bubbles Transcript */}
              <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8">
                {messagesLoading ? (
                  <div className="flex h-full items-center justify-center">
                    <span className="rounded-full bg-white/85 px-4 py-1.5 text-xs font-medium text-slate-600 shadow-2xs">
                      Loading messages...
                    </span>
                  </div>
                ) : messagesError ? (
                  <div className="mx-auto max-w-md rounded-xl border border-[#DC2626]/25 bg-white p-4 text-xs text-[#DC2626] shadow-xs">
                    {messagesError}
                  </div>
                ) : (
                  <div className="mx-auto flex max-w-3xl flex-col space-y-4">
                    {groupedMessages.map((group) => (
                      <div key={group.dayLabel} className="space-y-2">
                        {/* Telegram-style frosted date pill */}
                        <div className="flex justify-center py-1">
                          <span className="rounded-full bg-slate-900/25 px-3 py-0.5 text-[11px] font-medium text-white backdrop-blur-[2px]">
                            {group.dayLabel}
                          </span>
                        </div>

                        {group.items.map((msg) => {
                          const isOutgoing = msg.sender_role === 'hr'
                          const isSystem = msg.sender_role === 'system'

                          if (isSystem) {
                            return (
                              <div key={msg.id} className="flex justify-center">
                                <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] text-slate-600 shadow-2xs">
                                  {msg.body}
                                </span>
                              </div>
                            )
                          }

                          return (
                            <div
                              key={msg.id}
                              className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`relative max-w-[78%] px-3.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.08)] ${
                                  isOutgoing
                                    ? 'rounded-2xl rounded-br-sm bg-[#EEFFDE] text-slate-900'
                                    : 'rounded-2xl rounded-bl-sm bg-[#FFFFFF] text-slate-900'
                                }`}
                              >
                                <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                                  {msg.body}
                                </p>
                                <div
                                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                    isOutgoing ? 'text-[#4FAE4E]' : 'text-slate-400'
                                  }`}
                                >
                                  <span>{formatMessageTime(msg.created_at)}</span>
                                  {isOutgoing &&
                                    (msg.delivery_status === 'sent' ? (
                                      <CheckCheck className="h-3.5 w-3.5 text-[#4FAE4E]" />
                                    ) : (
                                      <span title="Saved in database; awaiting Telegram Bot token">
                                        <Clock className="h-3 w-3 text-amber-600" />
                                      </span>
                                    ))}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Inline Notices (PDPA Opt-Out / Relay Warning / Send Error) */}
              {selectedTicket.opted_out && (
                <div className="flex items-center gap-2 border-t border-[#DC2626]/20 bg-[#DC2626]/8 px-4 py-2 text-xs text-[#DC2626]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    This alumni opted out via <span className="font-mono">/stop</span>. Outbound
                    replies are disabled in accordance with PDPA.
                  </span>
                </div>
              )}

              {replyNotice && (
                <div className="flex items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
                  <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>{replyNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyNotice(null)}
                    className="cursor-pointer text-amber-700 hover:text-amber-950"
                    aria-label="Dismiss notice"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {replyError && (
                <div className="flex items-center justify-between gap-2 border-t border-[#DC2626]/25 bg-[#DC2626]/10 px-4 py-2 text-xs text-[#DC2626]">
                  <span>{replyError}</span>
                  <button
                    type="button"
                    onClick={() => setReplyError(null)}
                    className="cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Telegram-Style Bottom Message Composer */}
              <div className="border-t border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3">
                <div className="mx-auto flex max-w-3xl items-end gap-2.5">
                  <textarea
                    rows={1}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        void handleSendReply()
                      }
                    }}
                    disabled={selectedTicket.opted_out || !isBackendHealthy || isSending}
                    placeholder={
                      selectedTicket.opted_out
                        ? 'Replies disabled (user opted out)'
                        : !isBackendHealthy
                          ? 'Connect Render API & Neon database to send replies...'
                          : 'Write a message...'
                    }
                    aria-label="Reply to intern on Telegram"
                    className="max-h-32 min-h-[40px] flex-1 resize-none rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#3390EC] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendReply()}
                    disabled={
                      !draftText.trim() ||
                      selectedTicket.opted_out ||
                      !isBackendHealthy ||
                      isSending
                    }
                    aria-label="Send Telegram reply"
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#3390EC] text-white shadow-xs transition-colors hover:bg-[#2374C6] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
