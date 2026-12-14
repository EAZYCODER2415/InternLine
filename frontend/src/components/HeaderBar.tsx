import { useEffect, useRef, useState } from 'react'
import {
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HelpCircle,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { BRAND } from '../config/brand'
import { downloadSampleCsvTemplate } from '../utils/exportCsv'
import type { AppPage } from './SidebarNav'

interface HeaderBarProps {
  activePage: AppPage
  isSidebarOpen: boolean
  onToggleSidebar: () => void
  hasCohort: boolean
  fileName?: string
  showRawPhones: boolean
  onToggleRawPhones: () => void
  onOpenReplaceModal: () => void
  unreadChatCount: number
}

export function HeaderBar({
  activePage,
  isSidebarOpen,
  onToggleSidebar,
  hasCohort,
  fileName,
  showRawPhones,
  onToggleRawPhones,
  onOpenReplaceModal,
  unreadChatCount,
}: HeaderBarProps) {
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const helpRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!isHelpOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsHelpOpen(false)
      }
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (helpRef.current && !helpRef.current.contains(event.target as Node)) {
        setIsHelpOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mousedown', handleMouseDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mousedown', handleMouseDown)
    }
  }, [isHelpOpen])

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {/* Interactive "IB" icon opens/hides the slide-in sidebar */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={isSidebarOpen}
            aria-label="Toggle navigation sidebar"
            title="Open navigation menu"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#5B2C83] text-sm font-semibold tracking-tight text-white shadow-xs transition-all hover:bg-[#6D28D9] focus:ring-2 focus:ring-[#5B2C83]/35 focus:ring-offset-1 focus:outline-none active:scale-95"
          >
            IB
            {unreadChatCount > 0 && activePage !== 'chat' && (
              <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#DC2626] ring-2 ring-white" />
            )}
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-slate-900">
                {BRAND.appName}
              </span>
              <span className="inline-flex items-center rounded-md border border-[#5B2C83]/20 bg-[#5B2C83]/8 px-2 py-0.5 text-[11px] font-medium text-[#5B2C83]">
                {activePage === 'chat' ? 'Telegram HR Chat' : 'Alumni Cohort Manager'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {activePage === 'chat'
                ? 'Two-Way Telegram Hotline Inbox (User-Initiated Chats)'
                : 'Ex-Intern Telegram Onboarding & Analytics Dashboard'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePage === 'dashboard' && hasCohort && fileName ? (
            <>
              <div
                className="hidden items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-600 lg:flex"
                title={fileName}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#5B2C83]" />
                <span className="max-w-[220px] truncate font-medium">{fileName}</span>
              </div>

              <button
                type="button"
                onClick={onToggleRawPhones}
                aria-pressed={showRawPhones}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                  showRawPhones
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {showRawPhones ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Phones Unmasked
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Phones Masked
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenReplaceModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#5B2C83] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#6D28D9]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import New / Replace File
              </button>
            </>
          ) : activePage === 'dashboard' ? (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Private Local Mode (PDPA-Safe)
            </div>
          ) : null}

          {/* Quick Guide Popover */}
          {activePage === 'dashboard' && (
            <div className="relative" ref={helpRef}>
              <button
                type="button"
                onClick={() => setIsHelpOpen((prev) => !prev)}
                aria-expanded={isHelpOpen}
                aria-haspopup="dialog"
                aria-label="Open quick guide and legend"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isHelpOpen
                    ? 'border-[#5B2C83] bg-[#5B2C83]/10 text-[#5B2C83]'
                    : 'border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Guide</span>
              </button>

              {isHelpOpen && (
                <div
                  role="dialog"
                  aria-label="Quick guide and status legend"
                  className="absolute right-0 mt-2 w-80 rounded-xl border border-[#E2E8F0] bg-white p-4 text-xs shadow-lg sm:w-96"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                    <h2 className="font-semibold text-slate-900">Quick Guide &amp; Status Legend</h2>
                    <button
                      type="button"
                      onClick={() => setIsHelpOpen(false)}
                      className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Close guide"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-3 text-slate-600">
                    <div>
                      <p className="font-semibold text-slate-800">Status Progression</p>
                      <ul className="mt-1.5 space-y-1.5">
                        <li className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                          <span>
                            <strong className="text-slate-800">Pending Outreach:</strong> Deep-link
                            generated, waiting for intern to tap Start.
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#5B2C83]" />
                          <span>
                            <strong className="text-slate-800">Linked on TG:</strong> Telegram account
                            matched to HR record.
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                          <span>
                            <strong className="text-slate-800">Survey Completed:</strong> Career
                            prospect questionnaire submitted.
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
                          <span>
                            <strong className="text-slate-800">Hotline Request:</strong> Intern
                            messaged the bot and awaits an HR reply.
                          </span>
                        </li>
                      </ul>
                    </div>

                    <div className="border-t border-[#E2E8F0] pt-2.5">
                      <p className="font-semibold text-slate-800">Privacy &amp; Deep-Links</p>
                      <p className="mt-1 leading-relaxed">
                        Phone numbers are normalized to <span className="font-mono">+65</span> and
                        masked by default. Each contact receives a unique Telegram link (
                        <span className="font-mono text-[#5B2C83]">@{BRAND.botUsername}</span>) to
                        send via SMS, WhatsApp, or email.
                      </p>
                    </div>

                    <div className="border-t border-[#E2E8F0] pt-2.5">
                      <p className="font-semibold text-slate-800">Shortcuts</p>
                      <div className="mt-1 flex flex-wrap gap-2 text-[11px]">
                        <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5">
                          <kbd className="font-mono font-semibold text-slate-800">/</kbd> Focus search
                        </span>
                        <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5">
                          <kbd className="font-mono font-semibold text-slate-800">Esc</kbd> Close
                          popups &amp; menus
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-[#E2E8F0] pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          downloadSampleCsvTemplate()
                          setIsHelpOpen(false)
                        }}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-medium text-slate-700 transition-colors hover:border-[#5B2C83]/40 hover:text-[#5B2C83]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Sample CSV Template
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
