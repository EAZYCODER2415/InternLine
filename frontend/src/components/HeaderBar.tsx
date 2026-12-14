import { Eye, EyeOff, FileSpreadsheet, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import { BRAND } from '../config/brand'

interface HeaderBarProps {
  hasCohort: boolean
  fileName?: string
  showRawPhones: boolean
  onToggleRawPhones: () => void
  onOpenReplaceModal: () => void
  onResetCohort: () => void
}

export function HeaderBar({
  hasCohort,
  fileName,
  showRawPhones,
  onToggleRawPhones,
  onOpenReplaceModal,
  onResetCohort,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#5B2C83] text-sm font-semibold tracking-tight text-white shadow-xs">
            IB
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-slate-900">
                {BRAND.appName}
              </span>
              <span className="inline-flex items-center rounded-md border border-[#5B2C83]/20 bg-[#5B2C83]/8 px-2 py-0.5 text-[11px] font-medium text-[#5B2C83]">
                Stage 1 • Cohort MVP
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Ex-Intern Telegram Onboarding &amp; Analytics Dashboard
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasCohort && fileName ? (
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
                title="PDPA Safeguard: Phone numbers are masked by default"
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

              <button
                type="button"
                onClick={onResetCohort}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                title="Clear loaded roster and return to import screen"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              100% Client-Side PDPA Mode
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
