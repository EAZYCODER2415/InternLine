import { useState } from 'react'
import {
  Building2,
  Check,
  Copy,
  GraduationCap,
  Lock,
  MessageSquareText,
  Phone,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { BRAND } from '../config/brand'
import { isLinkedOnTelegram, type InternRecord } from '../types/cohort'

interface HotlinePreviewDrawerProps {
  intern: InternRecord | null
  showRawPhones: boolean
  onClose: () => void
}

export function HotlinePreviewDrawer({
  intern,
  showRawPhones,
  onClose,
}: HotlinePreviewDrawerProps) {
  const [copiedLink, setCopiedLink] = useState(false)

  if (!intern) {
    return (
      <aside className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#5B2C83]">
          <MessageSquareText className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          Hotline &amp; Profile Drawer (Stage 2 Preview)
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
          Select any ex-intern from the cohort roster to inspect their generated deep-link,
          questionnaire snapshot, and upcoming two-way Telegram HR hotline view.
        </p>
      </aside>
    )
  }

  const linked = isLinkedOnTelegram(intern.status)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(intern.deepLinkUrl)
    } catch {
      // Ignore fallback failures
    }
    setCopiedLink(true)
    window.setTimeout(() => setCopiedLink(false), 1800)
  }

  return (
    <aside
      aria-label="Intern profile and Stage 2 hotline preview"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]"
    >
      {/* Top Profile Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{intern.fullName}</h3>
            {intern.status === 'hotline_request' && (
              <span className="inline-flex items-center rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-semibold text-white">
                Hotline Open
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-mono text-slate-700">
              <Phone className="h-3 w-3 text-slate-400" />
              {showRawPhones ? intern.phoneNormalized : intern.phoneMasked}
            </span>
            {intern.telegramUsername && (
              <span className="font-mono text-[#5B2C83]">{intern.telegramUsername}</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Profile Metadata + Deep-Link */}
      <div className="space-y-3 border-b border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-3.5 text-xs">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
            <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              <GraduationCap className="h-3 w-3" /> Institution
            </span>
            <p className="mt-1 font-medium text-slate-800">
              {intern.institutionDetail || intern.institution}
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
            <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              <Building2 className="h-3 w-3" /> Past Department
            </span>
            <p className="mt-1 font-medium text-slate-800">
              {intern.department} · <span className="text-slate-500">{intern.cohortYear}</span>
            </p>
          </div>
        </div>

        {/* Deep-link block */}
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              Onboarding Token &amp; Deep-Link
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#5B2C83]">
              {intern.onboardingToken}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
            <span className="truncate font-mono text-[11px] text-slate-700">
              {intern.deepLinkDisplay}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded bg-[#5B2C83] px-2 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-[#6D28D9]"
            >
              {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedLink ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Prospect Questionnaire Snapshot */}
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-800">
              Prospect Questionnaire Summary
            </span>
            {intern.survey ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                Captured
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                {linked ? 'Awaiting Survey' : 'Pending Handshake'}
              </span>
            )}
          </div>
          {intern.survey ? (
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
              <div>
                <dt className="text-slate-400">Current Status</dt>
                <dd className="font-medium text-slate-800">{intern.survey.educationStatus}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Availability / Grad</dt>
                <dd className="font-medium text-slate-800">{intern.survey.graduationTimeline}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Preferred Dept</dt>
                <dd className="font-medium text-slate-800">{intern.survey.preferredDepartment}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Role Interest</dt>
                <dd className="font-medium text-[#5B2C83]">{intern.survey.roleInterest}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-[11px] text-slate-500">
              Responses from the inline-button Telegram survey FSM will appear here automatically
              once the intern completes onboarding (Stage 3).
            </p>
          )}
        </div>
      </div>

      {/* Bottom: Stage 2 Hotline Chat Preview */}
      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <MessageSquareText className="h-3.5 w-3.5 text-[#5B2C83]" />
            <span className="text-xs font-semibold text-slate-900">
              HR Hotline Thread
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#5B2C83]/20 bg-[#5B2C83]/8 px-2 py-0.5 text-[10px] font-semibold text-[#5B2C83]">
            <Sparkles className="h-3 w-3" />
            Stage 2 Preview
          </span>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-4">
          {intern.hotlineMessages && intern.hotlineMessages.length > 0 ? (
            intern.hotlineMessages.map((msg) => {
              const isHr = msg.sender === 'hr'
              return (
                <div key={msg.id} className={`flex flex-col ${isHr ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                      isHr
                        ? 'bg-[#5B2C83] text-white'
                        : 'border border-[#E2E8F0] bg-white text-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-slate-400">
                    {isHr ? `HR via @${BRAND.botUsername}` : intern.fullName.split(' ')[0]} ·{' '}
                    {msg.timestamp}
                  </span>
                </div>
              )
            })
          ) : (
            <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-white/70 p-4 text-center">
              <p className="text-xs font-medium text-slate-700">No active hotline messages</p>
              <p className="mt-1 max-w-[260px] text-[11px] text-slate-500">
                When {intern.fullName.split(' ')[0]} taps <span className="font-mono">/ask</span> in{' '}
                <span className="font-mono">@{BRAND.botUsername}</span>, their Telegram messages
                will stream here in real time.
              </p>
            </div>
          )}
        </div>

        {/* Disabled Composer Preview */}
        <div className="border-t border-[#E2E8F0] bg-white p-3">
          <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="flex-1 truncate">
              Live two-way Telegram reply activates in Stage 2 (FastAPI + Bot Relay)
            </span>
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-1 rounded-md bg-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-500"
            >
              <Send className="h-3 w-3" />
              Reply
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}
