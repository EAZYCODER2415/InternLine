import { useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, X } from 'lucide-react'
import type { ImportSummary } from '../types/cohort'

interface ImportSummaryBannerProps {
  summary: ImportSummary
  onDismiss: () => void
}

const COLUMN_LABELS: Record<string, string> = {
  name: 'Name',
  phone: 'Phone',
  institution: 'Institution',
  department: 'Department',
  cohortYear: 'Cohort',
  status: 'Status',
}

export function ImportSummaryBanner({ summary, onDismiss }: ImportSummaryBannerProps) {
  const [expanded, setExpanded] = useState(false)

  const duplicateCount = summary.duplicateRows.length
  const invalidCount = summary.invalidRows.length
  const hasWarnings = duplicateCount > 0 || invalidCount > 0

  return (
    <section
      aria-label="Import summary"
      className={`rounded-xl border px-4 py-3 ${
        hasWarnings
          ? 'border-amber-200 bg-amber-50/70'
          : 'border-emerald-200 bg-emerald-50/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {hasWarnings ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
          )}

          <div className="text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-slate-900">
                Imported {summary.validCount} valid contact{summary.validCount === 1 ? '' : 's'}
              </span>
              <span className="text-slate-600">
                from <span className="font-mono text-[11px] font-medium">{summary.fileName}</span>
              </span>

              {duplicateCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  {duplicateCount} duplicate{duplicateCount === 1 ? '' : 's'} skipped
                </span>
              )}

              {invalidCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-[#DC2626]/10 px-2 py-0.5 text-[11px] font-semibold text-[#DC2626]">
                  {invalidCount} invalid row{invalidCount === 1 ? '' : 's'} flagged
                </span>
              )}
            </div>

            {Object.keys(summary.detectedColumns).length > 0 && (
              <p className="mt-1 text-[11px] text-slate-500">
                Matched columns:{' '}
                {Object.entries(summary.detectedColumns)
                  .map(([key, col]) => `${COLUMN_LABELS[key] ?? key} → "${col}"`)
                  .join(' · ')}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasWarnings && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-300/80 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-50"
            >
              {expanded ? 'Hide flagged rows' : 'Inspect flagged rows'}
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-black/5 hover:text-slate-700"
            aria-label="Dismiss import summary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {expanded && hasWarnings && (
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-amber-200/80 pt-3 md:grid-cols-2">
          {invalidCount > 0 && (
            <div className="rounded-lg border border-[#DC2626]/20 bg-white p-3">
              <h3 className="text-[11px] font-semibold tracking-wide text-[#DC2626] uppercase">
                Invalid Rows ({invalidCount})
              </h3>
              <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                {summary.invalidRows.map((row, idx) => (
                  <li
                    key={`inv-${row.rowNumber}-${idx}`}
                    className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0"
                  >
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-slate-700">
                        Row {row.rowNumber}
                      </span>
                      {row.rawName && <span className="ml-1.5 text-slate-800">{row.rawName}</span>}
                      {row.maskedPhoneHint && (
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                          ({row.maskedPhoneHint})
                        </span>
                      )}
                      <p className="text-[11px] text-[#DC2626]">{row.reason}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {duplicateCount > 0 && (
            <div className="rounded-lg border border-amber-200 bg-white p-3">
              <h3 className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
                Duplicate Rows ({duplicateCount})
              </h3>
              <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                {summary.duplicateRows.map((row, idx) => (
                  <li
                    key={`dup-${row.rowNumber}-${idx}`}
                    className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0"
                  >
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-slate-700">
                        Row {row.rowNumber}
                      </span>
                      {row.rawName && <span className="ml-1.5 text-slate-800">{row.rawName}</span>}
                      {row.maskedPhoneHint && (
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                          ({row.maskedPhoneHint})
                        </span>
                      )}
                      <p className="text-[11px] text-amber-700">{row.reason}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
