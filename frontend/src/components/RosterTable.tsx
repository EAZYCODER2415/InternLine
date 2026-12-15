import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
} from 'lucide-react'
import type { CohortStatus, Institution, InternRecord } from '../types/cohort'
import type { SortConfig, SortField } from './FilterToolbar'

interface RosterTableProps {
  records: InternRecord[]
  totalFilteredCount: number
  totalCohortCount: number
  currentPage: number
  totalPages: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  sortConfig: SortConfig
  onToggleColumnSort: (field: Exclude<SortField, 'default'>) => void
  showRawPhones: boolean
  onCopiedLink: (internName: string) => void
  onResetFilters: () => void
}

const STATUS_STYLES: Record<
  CohortStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  pending_outreach: {
    label: 'Pending Outreach',
    dotClass: 'bg-[#F59E0B]',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  linked: {
    label: 'Linked on TG',
    dotClass: 'bg-[#5B2C83]',
    badgeClass: 'border-[#5B2C83]/25 bg-[#5B2C83]/8 text-[#5B2C83]',
  },
  survey_completed: {
    label: 'Survey Completed',
    dotClass: 'bg-[#10B981]',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  hotline_request: {
    label: 'Hotline Request',
    dotClass: 'bg-[#DC2626]',
    badgeClass: 'border-blue-200 bg-blue-50 text-[#2563EB]',
  },
}

const INSTITUTION_STYLES: Record<Institution, string> = {
  JC: 'border-violet-200 bg-violet-50 text-violet-800',
  Polytechnic: 'border-sky-200 bg-sky-50 text-sky-800',
  ITE: 'border-teal-200 bg-teal-50 text-teal-800',
  Other: 'border-slate-200 bg-slate-50 text-slate-600',
}

function SortHeaderButton({
  label,
  field,
  sortConfig,
  onToggle,
}: {
  label: string
  field: Exclude<SortField, 'default'>
  sortConfig: SortConfig
  onToggle: (field: Exclude<SortField, 'default'>) => void
}) {
  const isActive = sortConfig.field === field
  return (
    <button
      type="button"
      onClick={() => onToggle(field)}
      className={`inline-flex cursor-pointer items-center gap-1 tracking-wide uppercase transition-colors ${
        isActive ? 'text-[#5B2C83]' : 'text-slate-500 hover:text-slate-800'
      }`}
      aria-label={`Sort by ${label}`}
    >
      <span>{label}</span>
      {isActive ? (
        sortConfig.direction === 'asc' ? (
          <ArrowUp className="h-3 w-3" />
        ) : (
          <ArrowDown className="h-3 w-3" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-50" />
      )}
    </button>
  )
}

export function RosterTable({
  records,
  totalFilteredCount,
  totalCohortCount,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortConfig,
  onToggleColumnSort,
  showRawPhones,
  onCopiedLink,
  onResetFilters,
}: RosterTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})

  const handleCopyDeepLink = async (record: InternRecord) => {
    try {
      await navigator.clipboard.writeText(record.deepLinkUrl)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = record.deepLinkUrl
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }

    setCopiedId(record.id)
    onCopiedLink(record.fullName)
    window.setTimeout(() => {
      setCopiedId((current) => (current === record.id ? null : current))
    }, 1800)
  }

  const toggleRowReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const startIndex = totalFilteredCount === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endIndex = Math.min(currentPage * pageSize, totalFilteredCount)

  return (
    <section
      aria-label="Cohort roster table"
      className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]"
    >
      {/* Table Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Cohort Roster</h2>
          <p className="text-xs text-slate-500">
            {totalFilteredCount === 0 ? (
              'No matching alumni'
            ) : (
              <>
                Showing{' '}
                <span className="font-mono font-medium text-slate-700">
                  {startIndex}–{endIndex}
                </span>{' '}
                of{' '}
                <span className="font-mono font-medium text-slate-700">{totalFilteredCount}</span>{' '}
                {totalFilteredCount !== totalCohortCount
                  ? `filtered (${totalCohortCount} total)`
                  : 'alumni'}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>Click any column header to sort</span>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-800">No matching alumni found</p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search query or adjusting the active filters.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 inline-flex cursor-pointer items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#5B2C83] hover:border-[#5B2C83]/40 hover:bg-[#5B2C83]/5"
          >
            Reset filters &amp; search
          </button>
        </div>
      ) : (
        <>
          <div className="max-h-[620px] overflow-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] shadow-[0_1px_0_#E2E8F0]">
                <tr className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="px-4 py-3">
                    <SortHeaderButton
                      label="Name"
                      field="fullName"
                      sortConfig={sortConfig}
                      onToggle={onToggleColumnSort}
                    />
                  </th>
                  <th className="px-3 py-3">Phone Number</th>
                  <th className="px-3 py-3">
                    <SortHeaderButton
                      label="Institution"
                      field="institution"
                      sortConfig={sortConfig}
                      onToggle={onToggleColumnSort}
                    />
                  </th>
                  <th className="px-3 py-3">
                    <SortHeaderButton
                      label="Past Department"
                      field="department"
                      sortConfig={sortConfig}
                      onToggle={onToggleColumnSort}
                    />
                  </th>
                  <th className="px-3 py-3">
                    <SortHeaderButton
                      label="Cohort"
                      field="cohortYear"
                      sortConfig={sortConfig}
                      onToggle={onToggleColumnSort}
                    />
                  </th>
                  <th className="px-3 py-3">
                    <SortHeaderButton
                      label="Status"
                      field="status"
                      sortConfig={sortConfig}
                      onToggle={onToggleColumnSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-right">Telegram Deep-Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {records.map((record, index) => {
                  const statusStyle = STATUS_STYLES[record.status]
                  const isRowUnmasked = showRawPhones || Boolean(revealedIds[record.id])
                  const isCopied = copiedId === record.id

                  return (
                    <tr key={record.id} className="transition-colors hover:bg-[#F8FAFC]">
                      {/* Name + Telegram Handle */}
                      <td className="px-4 py-3 align-middle">
                        <div className="font-medium text-slate-900">{record.fullName}</div>
                        {record.telegramUsername && (
                          <div className="mt-0.5 font-mono text-[11px] text-[#5B2C83]">
                            {record.telegramUsername}
                          </div>
                        )}
                      </td>

                      {/* Masked Phone + per-row toggle */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono text-xs text-slate-800">
                            {isRowUnmasked ? record.phoneNormalized : record.phoneMasked}
                          </span>
                          {!showRawPhones && (
                            <button
                              type="button"
                              onClick={() => toggleRowReveal(record.id)}
                              className="cursor-pointer rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                              aria-label={
                                isRowUnmasked
                                  ? `Mask phone number for ${record.fullName}`
                                  : `Unmask phone number for ${record.fullName}`
                              }
                            >
                              {isRowUnmasked ? (
                                <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Institution + Full School Detail */}
                      <td className="px-3 py-3 align-middle">
                        <div className="flex flex-col items-start gap-0.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${INSTITUTION_STYLES[record.institution]}`}
                          >
                            {record.institution}
                          </span>
                          {record.institutionDetail &&
                            record.institutionDetail !== record.institution && (
                              <span className="text-[11px] text-slate-500">
                                {record.institutionDetail}
                              </span>
                            )}
                        </div>
                      </td>

                      {/* Past Department */}
                      <td className="px-3 py-3 align-middle text-slate-700">{record.department}</td>

                      {/* Cohort Year */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap font-mono text-xs text-slate-600">
                        {record.cohortYear}
                      </td>

                      {/* Status Pill */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dotClass}`} />
                          {statusStyle.label}
                        </span>
                      </td>

                      {/* Full Readable Telegram Deep-Link + 1-click Copy */}
                      <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                        <div
                          data-tour={index === 0 ? 'first-row-deeplink' : undefined}
                          className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] py-1 pr-1 pl-2.5"
                        >
                          <span className="font-mono text-[11px] text-slate-700">
                            {record.deepLinkDisplay}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyDeepLink(record)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              isCopied
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-white text-slate-700 shadow-2xs hover:bg-[#5B2C83] hover:text-white'
                            }`}
                            aria-label={`Copy deep-link for ${record.fullName}`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3 w-3" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <label htmlFor="table-page-size" className="text-slate-500">
                Rows per page:
              </label>
              <select
                id="table-page-size"
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="cursor-pointer rounded-md border border-[#E2E8F0] bg-white px-2 py-1 font-mono text-xs text-slate-700 focus:border-[#5B2C83] focus:outline-none"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                Page {currentPage} of {totalPages}
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onPageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => onPageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
