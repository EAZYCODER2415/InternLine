import { useEffect } from 'react'
import { LayoutDashboard, LogIn, MessageCircle, Settings, X } from 'lucide-react'
import { BRAND } from '../config/brand'

export type AppPage = 'dashboard' | 'chat'

interface SidebarNavProps {
  isOpen: boolean
  activePage: AppPage
  unreadChatCount: number
  onSelectPage: (page: AppPage) => void
  onGoLanding: () => void
  onClose: () => void
}

export function SidebarNav({
  isOpen,
  activePage,
  unreadChatCount,
  onSelectPage,
  onGoLanding,
  onClose,
}: SidebarNavProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  return (
    <>
      {/* Animated Backdrop */}
      <div
        aria-hidden={!isOpen}
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] transition-opacity duration-300 ease-out ${
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Slide-In / Slide-Out Sidebar Panel */}
      <aside
        role="navigation"
        aria-label="Primary navigation"
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Title Bar */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#5B2C83] text-sm font-semibold tracking-tight text-white shadow-xs transition-colors hover:bg-[#6D28D9]"
              aria-label="Hide sidebar"
            >
              IL
            </button>
            <button
              type="button"
              onClick={() => {
                onGoLanding()
                onClose()
              }}
              className="cursor-pointer text-left"
              title="Back to Landing Page"
            >
              <div className="text-sm font-semibold tracking-tight text-slate-900 hover:text-[#5B2C83]">
                {BRAND.appName}
              </div>
              <div className="font-mono text-[11px] text-slate-500">@{BRAND.botUsername}</div>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Primary Navigation: Dashboard & Chat */}
        <div className="flex-1 space-y-1 p-3">
          <button
            type="button"
            onClick={() => {
              onSelectPage('dashboard')
              onClose()
            }}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
              activePage === 'dashboard'
                ? 'bg-[#5B2C83]/10 text-[#5B2C83]'
                : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span className="flex-1">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectPage('chat')
              onClose()
            }}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
              activePage === 'chat'
                ? 'bg-[#5B2C83]/10 text-[#5B2C83]'
                : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-slate-900'
            }`}
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1">Chat</span>
            {unreadChatCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#DC2626] px-1.5 font-mono text-[11px] font-semibold text-white">
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>

        {/* Bottom Section: Settings & Login/Signup (Placeholders — non-functional for now) */}
        <div className="space-y-1 border-t border-[#E2E8F0] p-3">
          <button
            type="button"
            aria-disabled="true"
            onClick={(e) => e.preventDefault()}
            className="flex w-full cursor-default items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50"
          >
            <Settings className="h-4 w-4 shrink-0 text-slate-400" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            aria-disabled="true"
            onClick={(e) => e.preventDefault()}
            className="flex w-full cursor-default items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50"
          >
            <LogIn className="h-4 w-4 shrink-0 text-slate-400" />
            <span>Login / Signup</span>
          </button>
        </div>
      </aside>
    </>
  )
}
