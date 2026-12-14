import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowUpDown,
  Download,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type { CohortStatus, Institution } from '../types/cohort'

export type InstitutionFilter = 'All' | Exclude<Institution, 'Other'>
export type StatusFilter = 'All' | CohortStatus
export type SortField = 'default' | 'fullName' | 'institution' | 'department' | 'cohortYear' | 'status'
export type SortDirection = 'asc' | 'desc'

export interface SortConfig {
  field: SortField
  direction: SortDirection
}

interface FilterToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  institutionFilter: InstitutionFilter
  onInstitutionChange: (value: InstitutionFilter) => void
  statusFilter: StatusFilter
  onStatusChange: (value: StatusFilter) => void
  departmentFilter: string
  onDepartmentChange: (value: string) => void
  availableDepartments: string[]
  sortConfig: SortConfig
  onSortChange: (next: SortConfig) => void
  pageSize: number
  onPageSizeChange: (next: number) => void
  onResetAllFilters: () => void
  isSimulating: boolean
  hasSimulatedChanges: boolean
  onToggleSimulation: () => void
  onRevertSimulation: () => void
  canSimulateMore: boolean
  onExportCsv: () => void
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

const SORT_PRESETS: { label: string; field: SortField; direction: SortDirection }[] = [
  { label: 'Default (Import Order)', field: 'default', direction: 'asc' },
  { label: 'Name (A → Z)', field: 'fullName', direction: 'asc' },
  { label: 'Name (Z → A)', field: 'fullName', direction: 'desc' },
  { label: 'Institution (A → Z)', field: 'institution', direction: 'asc' },
  { label: 'Department (A → Z)', field: 'department', direction: 'asc' },
  { label: 'Cohort (Newest First)', field: 'cohortYear', direction: 'desc' },
  { label: 'Status Priority', field: 'status', direction: 'asc' },
]

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

function getStatusLabel(status: StatusFilter): string {
  return STATUS_OPTIONS.find((opt) => opt.value === status)?.label ?? status
}

function getSortLabel(sort: SortConfig): string {
  const preset = SORT_PRESETS.find(
    (p) => p.field === sort.field && p.direction === sort.direction,
  )
  if (preset) return preset.label
  const fieldNames: Record<SortField, string> = {
    default: 'Default',
    fullName: 'Name',
    institution: 'Institution',
    department: 'Department',
    cohortYear: 'Cohort',
    status: 'Status',
  }
  return `${fieldNames[sort.field]} (${sort.direction === 'asc' ? 'A → Z' : 'Z → A'})`
}

export function FilterToolbar({
  searchQuery,
  onSearchChange,
  institutionFilter,
  onInstitutionChange,
  statusFilter,
  onStatusChange,
  departmentFilter,
  onDepartmentChange,
  availableDepartments,
  sortConfig,
  onSortChange,
  pageSize,
  onPageSizeChange,
  onResetAllFilters,
  isSimulating,
  hasSimulatedChanges,
  onToggleSimulation,
  onRevertSimulation,
  canSimulateMore,
  onExportCsv,
  filteredCount,
  totalCount,
}: FilterToolbarProps) {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  // Keyboard shortcut: "/" focuses search, "Escape" closes the Filter & Sort popover
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isPopoverOpen) {
        setIsPopoverOpen(false)
        return
      }

      const target = event.target as HTMLElement | null
      const isTypingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      if (event.key === '/' && !isTypingField && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        window.requestAnimationFrame(() => {
          searchInputRef.current?.focus()
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPopoverOpen])

  // Close popover on outside click
  useEffect(() => {
    if (!isPopoverOpen) return
    const handleMouseDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsPopoverOpen(false)
      }
    }
    window.addEventListener('mousedown', handleMouseDown)
    return () => window.removeEventListener('mousedown', handleMouseDown)
  }, [isPopoverOpen])

  const activeCriteriaCount =
    (institutionFilter !== 'All' ? 1 : 0) +
    (statusFilter !== 'All' ? 1 : 0) +
    (departmentFilter !== 'All' ? 1 : 0) +
    (sortConfig.field !== 'default' ? 1 : 0)

  const hasAnyActiveFilterOrSearch = activeCriteriaCount > 0 || searchQuery.trim() !== ''

  const currentSortValue = `${sortConfig.field}:${sortConfig.direction}`

  return (
    <section
      aria-label="Roster search, filter, sort, and actions"
      className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Search input + Filter & Sort Popover trigger */}
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {/* Search input with "/" shortcut indicator */}
          <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, phone, school, department..."
              aria-label="Search cohort by name, phone number, school, or department"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pr-12 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#5B2C83] focus:bg-white focus:ring-2 focus:ring-[#5B2C83]/15 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
                /
              </kbd>
            )}
          </div>

          {/* Standard Filter & Sort Popover Button */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setIsPopoverOpen((prev) => !prev)}
              aria-expanded={isPopoverOpen}
              aria-haspopup="dialog"
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isPopoverOpen || activeCriteriaCount > 0
                  ? 'border-[#5B2C83] bg-[#5B2C83]/8 text-[#5B2C83]'
                  : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filter &amp; Sort</span>
              {activeCriteriaCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5B2C83] px-1 font-mono text-[10px] font-semibold text-white">
                  {activeCriteriaCount}
                </span>
              )}
            </button>

            {isPopoverOpen && (
              <div
                role="dialog"
                aria-label="Filter and sort roster options"
                className="absolute left-0 z-40 mt-2 w-80 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xl sm:w-[360px]"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown className="h-3.5 w-3.5 text-[#5B2C83]" />
                    <h3 className="text-xs font-semibold text-slate-900">Filter &amp; Sort Roster</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPopoverOpen(false)}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label="Close filter and sort menu"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3.5 space-y-3.5 text-xs">
                  {/* Institution Filter */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Institution
                    </label>
                    <div
                      className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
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
                            className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[#5B2C83] text-white shadow-2xs'
                                : 'text-slate-600 hover:bg-white hover:text-slate-900'
                            }`}
                          >
                            {inst === 'Polytechnic' ? 'Poly' : inst}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Status Filter */}
                  <div>
                    <label
                      htmlFor="popover-status-filter"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Onboarding Status
                    </label>
                    <select
                      id="popover-status-filter"
                      value={statusFilter}
                      onChange={(e) => onStatusChange(e.target.value as StatusFilter)}
                      className="mt-1.5 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#5B2C83] focus:bg-white focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Department Filter */}
                  <div>
                    <label
                      htmlFor="popover-department-filter"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Past Department
                    </label>
                    <select
                      id="popover-department-filter"
                      value={departmentFilter}
                      onChange={(e) => onDepartmentChange(e.target.value)}
                      className="mt-1.5 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#5B2C83] focus:bg-white focus:outline-none"
                    >
                      <option value="All">All Departments</option>
                      {availableDepartments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Sort Order */}
                  <div>
                    <label
                      htmlFor="popover-sort-order"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Sort By
                    </label>
                    <select
                      id="popover-sort-order"
                      value={currentSortValue}
                      onChange={(e) => {
                        const [field, direction] = e.target.value.split(':') as [
                          SortField,
                          SortDirection,
                        ]
                        onSortChange({ field, direction })
                      }}
                      className="mt-1.5 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#5B2C83] focus:bg-white focus:outline-none"
                    >
                      {SORT_PRESETS.map((preset) => (
                        <option
                          key={`${preset.field}:${preset.direction}`}
                          value={`${preset.field}:${preset.direction}`}
                        >
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Rows Per Page */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Rows Per Page
                    </label>
                    <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                      {PAGE_SIZE_OPTIONS.map((size) => {
                        const active = pageSize === size
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => onPageSizeChange(size)}
                            className={`cursor-pointer rounded-md py-1 font-mono text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[#5B2C83] text-white shadow-2xs'
                                : 'text-slate-600 hover:bg-white hover:text-slate-900'
                            }`}
                          >
                            {size}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                  <button
                    type="button"
                    onClick={onResetAllFilters}
                    disabled={!hasAnyActiveFilterOrSearch}
                    className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Reset all
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPopoverOpen(false)}
                    className="cursor-pointer rounded-md bg-[#5B2C83] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#6D28D9]"
                  >
                    Done ({filteredCount} shown)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Simulation controls + Export Deep-Links CSV */}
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
          >
            <Activity
              className={`h-3.5 w-3.5 ${isSimulating ? 'animate-pulse text-[#5B2C83]' : 'text-slate-500'}`}
            />
            <span>{isSimulating ? 'Simulating Link Activity...' : 'Simulate TG Link Activity'}</span>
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

          {hasSimulatedChanges && (
            <button
              type="button"
              onClick={onRevertSimulation}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Revert Demo
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            disabled={filteredCount === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#5B2C83]/40 hover:text-[#5B2C83] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export Deep-Links (.csv)
          </button>
        </div>
      </div>

      {/* Active Filter & Sort Chips (H6: Recognition Rather Than Recall) */}
      {hasAnyActiveFilterOrSearch && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0] pt-2.5 text-[11px]">
          <span className="mr-1 font-medium text-slate-500">
            Active ({filteredCount}/{totalCount}):
          </span>

          {searchQuery.trim() !== '' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-medium text-slate-700">
              Search: &ldquo;{searchQuery.trim()}&rdquo;
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="cursor-pointer rounded-full p-0.5 text-slate-400 hover:text-slate-800"
                aria-label="Remove search filter"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {institutionFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#5B2C83]/25 bg-[#5B2C83]/8 px-2.5 py-0.5 font-medium text-[#5B2C83]">
              Institution: {institutionFilter}
              <button
                type="button"
                onClick={() => onInstitutionChange('All')}
                className="cursor-pointer rounded-full p-0.5 hover:bg-[#5B2C83]/15"
                aria-label="Remove institution filter"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {statusFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#5B2C83]/25 bg-[#5B2C83]/8 px-2.5 py-0.5 font-medium text-[#5B2C83]">
              Status: {getStatusLabel(statusFilter)}
              <button
                type="button"
                onClick={() => onStatusChange('All')}
                className="cursor-pointer rounded-full p-0.5 hover:bg-[#5B2C83]/15"
                aria-label="Remove status filter"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {departmentFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#5B2C83]/25 bg-[#5B2C83]/8 px-2.5 py-0.5 font-medium text-[#5B2C83]">
              Department: {departmentFilter}
              <button
                type="button"
                onClick={() => onDepartmentChange('All')}
                className="cursor-pointer rounded-full p-0.5 hover:bg-[#5B2C83]/15"
                aria-label="Remove department filter"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {sortConfig.field !== 'default' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
              Sort: {getSortLabel(sortConfig)}
              <button
                type="button"
                onClick={() => onSortChange({ field: 'default', direction: 'asc' })}
                className="cursor-pointer rounded-full p-0.5 text-slate-500 hover:text-slate-900"
                aria-label="Reset sort order"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={onResetAllFilters}
            className="ml-auto cursor-pointer font-medium text-[#5B2C83] hover:underline"
          >
            Clear all
          </button>
        </div>
      )}
    </section>
  )
}
