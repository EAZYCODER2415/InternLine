import { Activity, Search, Upload, X } from 'lucide-react'
import type { CohortStatus, Institution } from '../types/cohort'

export type InstitutionFilter = 'All' | Exclude<Institution, 'Other'>
export type StatusFilter = 'All' | CohortStatus

interface FilterToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  institutionFilter: InstitutionFilter
  onInstitutionChange: (value: InstitutionFilter) => void
  statusFilter: StatusFilter
  onStatusChange: (value: StatusFilter) => void
  isSimulating: boolean
  onToggleSimulation: () => void
  canSimulateMore: boolean
  onOpenReplaceModal: () => void
  filteredCount: number
  totalCount: number
}

const INSTITUTION_OPTIONS: InstitutionFilter[] = ['All', 'JC', 'Polytechnic', 'ITE']

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'All', label: 'All Statuses' },
  { value: 'pending_outreach', label: 'Pending Outreach' },
  { value: 'linked', label: 'Linked on TG' },
  { value: 'survey_completed', label: 'Survey Completed' },
  { value: 'hotline_request', label: 'Hotline Request' },
]

export function FilterToolbar({
  searchQuery,
  onSearchChange,
  institutionFilter,
  onInstitutionChange,
  statusFilter,
  onStatusChange,
  isSimulating,
  onToggleSimulation,
  canSimulateMore,
  onOpenReplaceModal,
  filteredCount,
  totalCount,
}: FilterToolbarProps) {
  const hasActiveFilters =
    searchQuery.trim() !== '' || institutionFilter !== 'All' || statusFilter !== 'All'

  return (
    <section
      aria-label="Roster filters and tools"
      className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Search + Institution pills + Status select */}
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {/* Search input */}
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, phone, department..."
              aria-label="Search cohort by name or phone number"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#5B2C83] focus:bg-white focus:ring-2 focus:ring-[#5B2C83]/15 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Institution segmented pills */}
          <div
            className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5"
            role="group"
            aria-label="Filter by institution"
          >
            {INSTITUTION_OPTIONS.map((inst) => {
              const active = institutionFilter === inst
              return (
                <button
                  key={inst}
                  type="button"
                  onClick={() => onInstitutionChange(inst)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#5B2C83] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {inst}
                </button>
              )
            })}
          </div>

          {/* Status select */}
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value as StatusFilter)}
            aria-label="Filter by onboarding status"
            className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#5B2C83] focus:bg-white focus:ring-2 focus:ring-[#5B2C83]/15 focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('')
                onInstitutionChange('All')
                onStatusChange('All')
              }}
              className="cursor-pointer text-xs font-medium text-[#5B2C83] hover:underline"
            >
              Reset ({filteredCount}/{totalCount})
            </button>
          )}
        </div>

        {/* Right: Simulate TG Link Activity toggle + Import Replace */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-2.5 lg:border-0 lg:pt-0">
          <button
            type="button"
            role="switch"
            aria-checked={isSimulating}
            disabled={!canSimulateMore && !isSimulating}
            onClick={onToggleSimulation}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
              isSimulating
                ? 'border-[#5B2C83] bg-[#5B2C83]/10 text-[#5B2C83]'
                : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
            }`}
            title="Test mode: simulates ex-interns tapping deep-links and completing surveys in real time"
          >
            <Activity
              className={`h-3.5 w-3.5 ${isSimulating ? 'animate-pulse text-[#5B2C83]' : 'text-slate-500'}`}
            />
            <span>Simulate TG Link Activity</span>
            <span
              className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                isSimulating ? 'bg-[#5B2C83]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`h-3 w-3 rounded-full bg-white transition-transform ${
                  isSimulating ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenReplaceModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" />
            Import New / Replace File
          </button>
        </div>
      </div>
    </section>
  )
}
