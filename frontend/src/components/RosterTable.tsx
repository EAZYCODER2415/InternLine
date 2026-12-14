import { useState } from 'react'
import { Check, Copy, Eye, EyeOff, MessageSquareText } from 'lucide-react'
import type { CohortStatus, Institution, InternRecord } from '../types/cohort'

interface RosterTableProps {
  records: InternRecord[]
  totalCount: number
  selectedInternId: string | null
  onSelectIntern: (intern: InternRecord) => void
  showRawPhones: boolean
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

export function RosterTable({
  records,
  totalCount,
  selectedInternId,
  onSelectIntern,
  showRawPhones,
}: RosterTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})

  const handleCopyDeepLink = async (record: InternRecord) => {
    try {
      await navigator.clipboard.writeText(record.deepLinkUrl)
    } catch {
      // Fallback copy for restricted clipboard environments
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
    window.setTimeout(() => {
      setCopiedId((current) => (current === record.id ? null : current))
    }, 1800)
  }

  const toggleRowReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Cohort Roster</h2>
          <p className="text-xs text-slate-500">
            Showing <span className="font-mono font-medium text-slate-700">{records.length}</span>{' '}
            of <span className="font-mono font-medium text-slate-700">{totalCount}</span> alumni
          </p>
        </div>
        <span className="hidden text-[11px] text-slate-400 sm:inline">
          Click any intern or &ldquo;Open Hotline Chat&rdquo; to inspect profile drawer
        </span>
      </div>

      {records.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">No matching alumni found</p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search query or adjusting the institution/status filters.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="px-3 py-2.5">Name</th>
                <th className="px-2 py-2.5">Phone</th>
                <th className="px-2 py-2.5" title="Institution">
                  Inst.
                </th>
                <th className="px-2 py-2.5">Dept.</th>
                <th className="px-2 py-2.5">Status</th>
                <th className="px-2 py-2.5">Deep-Link</th>
                <th className="px-3 py-2.5 text-right">Hotline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {records.map((record) => {
                const statusStyle = STATUS_STYLES[record.status]
                const isSelected = record.id === selectedInternId
                const isRowUnmasked = showRawPhones || Boolean(revealedIds[record.id])
                const isCopied = copiedId === record.id

                return (
                  <tr
                    key={record.id}
                    onClick={() => onSelectIntern(record)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#5B2C83]/[0.05]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {/* Name */}
                    <td className="px-3 py-2.5 align-middle">
                      <div
                        className="max-w-[140px] truncate font-medium text-slate-900"
                        title={record.fullName}
                      >
                        {record.fullName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <span className="shrink-0">{record.cohortYear}</span>
                        {record.telegramUsername && (
                          <>
                            <span>·</span>
                            <span className="max-w-[82px] truncate font-mono text-[#5B2C83]">
                              {record.telegramUsername}
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    {/* Masked Phone + individual toggle */}
                    <td
                      className="px-2 py-2.5 align-middle whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <span className="font-mono text-[11px] text-slate-800">
                          {isRowUnmasked ? record.phoneNormalized : record.phoneMasked}
                        </span>
                        {!showRawPhones && (
                          <button
                            type="button"
                            onClick={() => toggleRowReveal(record.id)}
                            className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                            aria-label={
                              isRowUnmasked
                                ? `Mask phone number for ${record.fullName}`
                                : `Unmask phone number for ${record.fullName}`
                            }
                            title={isRowUnmasked ? 'Mask phone' : 'Temporarily unmask phone'}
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

                    {/* Institution */}
                    <td className="px-2 py-2.5 align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${INSTITUTION_STYLES[record.institution]}`}
                        title={record.institutionDetail || record.institution}
                      >
                        {record.institution === 'Polytechnic' ? 'Poly' : record.institution}
                      </span>
                    </td>

                    {/* Past Department */}
                    <td className="px-2 py-2.5 align-middle text-slate-700">
                      <span className="block max-w-[96px] truncate" title={record.department}>
                        {record.department}
                      </span>
                    </td>

                    {/* Status Pill */}
                    <td className="px-2 py-2.5 align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusStyle.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dotClass}`} />
                        {statusStyle.label}
                      </span>
                    </td>

                    {/* Deep-Link + 1-click Copy */}
                    <td
                      className="px-2 py-2.5 align-middle whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] py-0.5 pr-1 pl-1.5"
                        title={record.deepLinkDisplay}
                      >
                        <span className="max-w-[96px] truncate font-mono text-[11px] text-slate-700">
                          ?start={record.onboardingToken}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyDeepLink(record)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                            isCopied
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-white text-slate-600 shadow-2xs hover:bg-[#5B2C83] hover:text-white'
                          }`}
                          aria-label={`Copy deep-link for ${record.fullName}`}
                          title={`Copy ${record.deepLinkUrl}`}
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

                    {/* Stage 2 Hotline Action */}
                    <td
                      className="px-3 py-2.5 text-right align-middle whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectIntern(record)}
                        title="Open Hotline Chat (Stage 2)"
                        aria-label={`Open Hotline Chat (Stage 2) for ${record.fullName}`}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          isSelected
                            ? 'border-[#5B2C83] bg-[#5B2C83] text-white'
                            : record.status === 'hotline_request'
                              ? 'border-[#DC2626]/30 bg-[#DC2626]/5 text-[#DC2626] hover:bg-[#DC2626]/10'
                              : 'border-[#E2E8F0] bg-white text-slate-700 hover:border-[#5B2C83]/40 hover:text-[#5B2C83]'
                        }`}
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                        <span>Chat</span>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
