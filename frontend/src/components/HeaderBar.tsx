import {
  Eye,
  EyeOff,
  FileSpreadsheet,
  HelpCircle,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { BRAND } from '../config/brand'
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
  onRestartOnboarding: () => void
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
  onRestartOnboarding,
  unreadChatCount,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {/* Interactive "IL" icon opens/hides the slide-in sidebar */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={isSidebarOpen}
            aria-label="Toggle navigation sidebar"
            title="Open navigation menu"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#5B2C83] text-sm font-semibold tracking-tight text-white shadow-xs transition-all hover:bg-[#6D28D9] focus:ring-2 focus:ring-[#5B2C83]/35 focus:ring-offset-1 focus:outline-none active:scale-95"
          >
            IL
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

              <div
                data-tour="header-import-mask"
                className="inline-flex flex-wrap items-center gap-2 rounded-lg"
              >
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
              </div>
            </>
          ) : activePage === 'dashboard' ? (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Private Local Mode (PDPA-Safe)
            </div>
          ) : null}

          {/* ? Guide button restarts the 3-step onboarding walkthrough at any time */}
          {activePage === 'dashboard' && (
            <button
              type="button"
              onClick={onRestartOnboarding}
              aria-label="Start 3-step onboarding guide"
              title="Restart 3-step onboarding walkthrough"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[#5B2C83]/40 hover:bg-[#5B2C83]/5 hover:text-[#5B2C83]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Guide</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
