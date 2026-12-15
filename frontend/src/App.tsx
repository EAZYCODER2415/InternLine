import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { ChatPage } from './components/ChatPage'
import { EmptyImportView } from './components/EmptyImportView'
import {
  FilterToolbar,
  type InstitutionFilter,
  type SortConfig,
  type SortField,
  type StatusFilter,
} from './components/FilterToolbar'
import { HeaderBar } from './components/HeaderBar'
import { ImportSummaryBanner } from './components/ImportSummaryBanner'
import { KpiStrip } from './components/KpiStrip'
import { LandingPage } from './components/LandingPage'
import { OnboardingTour } from './components/OnboardingTour'
import { ReplaceImportModal } from './components/ReplaceImportModal'
import { RosterTable } from './components/RosterTable'
import { SidebarNav, type AppPage } from './components/SidebarNav'
import { fetchHotlineTickets, syncCohortToBackend } from './services/hotlineApi'
import type { CohortStatus, ImportSummary, InternRecord } from './types/cohort'
import { downloadDeepLinksCsv } from './utils/exportCsv'
import { parseRosterFile } from './utils/parser'
import {
  getCurrentRoute,
  markOnboardingSeen,
  navigateToUrl,
  type AppRoutePage,
} from './utils/router'
import { createSampleCohort } from './utils/sampleData'
import { loadPersistedCohort, savePersistedCohort } from './utils/storage'

const STATUS_SORT_ORDER: Record<CohortStatus, number> = {
  hotline_request: 0,
  survey_completed: 1,
  linked: 2,
  pending_outreach: 3,
}

const SIMULATED_SURVEY_DEFAULTS = [
  {
    educationStatus: 'Final-Year Diploma Student',
    graduationTimeline: 'Apr 2027',
    roleInterest: 'Full-Time' as const,
  },
  {
    educationStatus: 'Completing National Service (NSF)',
    graduationTimeline: 'ORD Nov 2027',
    roleInterest: 'Returning Internship' as const,
  },
  {
    educationStatus: 'University Undergraduate',
    graduationTimeline: 'May 2028',
    roleInterest: 'Returning Internship' as const,
  },
]

export function App() {
  const initialRoute = useMemo(() => getCurrentRoute(), [])
  const initialPersisted = useMemo(() => loadPersistedCohort(), [])

  // If landing directly on /dashboard?onboarding=1 with no roster loaded yet, seed sample cohort immediately
  const initialCohort = useMemo(() => {
    if (initialPersisted && initialPersisted.records.length > 0) {
      return initialPersisted
    }
    if (initialRoute.page === 'dashboard' && initialRoute.startOnboarding) {
      return createSampleCohort()
    }
    return null
  }, [initialPersisted, initialRoute])

  // Client-side routing (/, /dashboard, /chat) & slide-in sidebar state
  const [routePage, setRoutePage] = useState<AppRoutePage>(initialRoute.page)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(
    initialRoute.page === 'dashboard' && initialRoute.startOnboarding,
  )
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [unreadChatCount, setUnreadChatCount] = useState(0)

  const [records, setRecords] = useState<InternRecord[]>(initialCohort?.records ?? [])
  const [baselineRecords, setBaselineRecords] = useState<InternRecord[]>(
    initialCohort?.records ?? [],
  )
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(
    initialCohort?.summary ?? null,
  )
  const [showSummaryBanner, setShowSummaryBanner] = useState(Boolean(initialCohort?.summary))
  const [parseError, setParseError] = useState<string | null>(null)
  const [isParsing, setIsParsing] = useState(false)

  // Dashboard filters, sorting, pagination & dialog state
  const [showRawPhones, setShowRawPhones] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [institutionFilter, setInstitutionFilter] = useState<InstitutionFilter>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [departmentFilter, setDepartmentFilter] = useState<string>('All')
  const [sortConfig, setSortConfig] = useState<SortConfig>({ field: 'default', direction: 'asc' })
  const [pageSize, setPageSize] = useState<number>(10)
  const [currentPage, setCurrentPage] = useState<number>(1)

  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState(false)
  const [isSimulating, setIsSimulating] = useState(false)
  const [hasSimulatedChanges, setHasSimulatedChanges] = useState(false)

  // Toast status notification
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
    }, 3000)
  }, [])

  const hasCohort = records.length > 0 && importSummary !== null

  const resetAllFilters = useCallback(() => {
    setSearchQuery('')
    setInstitutionFilter('All')
    setStatusFilter('All')
    setDepartmentFilter('All')
    setSortConfig({ field: 'default', direction: 'asc' })
    setCurrentPage(1)
  }, [])

  const applyImportedCohort = useCallback(
    (nextRecords: InternRecord[], nextSummary: ImportSummary, quiet = false) => {
      setRecords(nextRecords)
      setBaselineRecords(nextRecords)
      setImportSummary(nextSummary)
      setShowSummaryBanner(true)
      setParseError(null)
      resetAllFilters()
      setIsSimulating(false)
      setHasSimulatedChanges(false)
      setIsReplaceModalOpen(false)
      if (!quiet) {
        showToast(`Loaded ${nextRecords.length} valid contacts.`)
      }

      // Best-effort sync to Render backend when connected (never throws or blocks UI)
      void (async () => {
        const syncResult = await syncCohortToBackend(nextRecords)
        if (syncResult.ok && !quiet) {
          showToast(syncResult.message)
        }
      })()
    },
    [resetAllFilters, showToast],
  )

  const ensureSampleCohortForTour = useCallback(() => {
    if (records.length === 0 || !importSummary) {
      const sample = createSampleCohort()
      applyImportedCohort(sample.records, sample.summary, true)
    }
  }, [records.length, importSummary, applyImportedCohort])

  const goToLanding = useCallback(() => {
    const next = navigateToUrl('/')
    setRoutePage(next.page)
    setIsOnboardingOpen(false)
    setIsSidebarOpen(false)
  }, [])

  const goToDashboard = useCallback(
    (startTour = false) => {
      const targetUrl = startTour ? '/dashboard?onboarding=1' : '/dashboard'
      const next = navigateToUrl(targetUrl)
      setRoutePage(next.page)
      setIsSidebarOpen(false)
      if (startTour) {
        ensureSampleCohortForTour()
        setIsOnboardingOpen(true)
      } else {
        setIsOnboardingOpen(false)
      }
    },
    [ensureSampleCohortForTour],
  )

  const goToChat = useCallback(() => {
    const next = navigateToUrl('/chat')
    setRoutePage(next.page)
    setIsOnboardingOpen(false)
    setIsSidebarOpen(false)
  }, [])

  const handleSelectSidebarPage = useCallback(
    (page: AppPage) => {
      if (page === 'chat') {
        goToChat()
      } else {
        goToDashboard(false)
      }
    },
    [goToChat, goToDashboard],
  )

  const handleRestartOnboarding = useCallback(() => {
    ensureSampleCohortForTour()
    navigateToUrl('/dashboard?onboarding=1', true)
    setRoutePage('dashboard')
    setIsOnboardingOpen(true)
  }, [ensureSampleCohortForTour])

  const handleCloseOnboarding = useCallback(
    (completed: boolean) => {
      markOnboardingSeen()
      setIsOnboardingOpen(false)
      navigateToUrl('/dashboard', true)
      if (completed) {
        showToast('Onboarding tour complete — you are ready to manage your cohort!')
      }
    },
    [showToast],
  )

  const handleOpenChatFromTour = useCallback(() => {
    markOnboardingSeen()
    setIsOnboardingOpen(false)
    goToChat()
  }, [goToChat])

  // Keep React view synced with browser Back / Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const parsed = getCurrentRoute()
      setRoutePage(parsed.page)
      if (parsed.page === 'dashboard' && parsed.startOnboarding) {
        ensureSampleCohortForTour()
        setIsOnboardingOpen(true)
      } else {
        setIsOnboardingOpen(false)
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [ensureSampleCohortForTour])

  // Best-effort unread badge fetch on initial boot (never crashes if backend is offline)
  useEffect(() => {
    void (async () => {
      const res = await fetchHotlineTickets('open')
      if (res.ok) {
        const unread = res.tickets.reduce((sum, t) => sum + (t.unread_hr_count || 0), 0)
        setUnreadChatCount(unread)
      }
    })()
  }, [])

  useEffect(() => {
    if (records.length > 0 && importSummary) {
      savePersistedCohort({ records, summary: importSummary })
    }
  }, [records, importSummary])

  const canSimulateMore = useMemo(
    () => records.some((r) => r.status === 'pending_outreach' || r.status === 'linked'),
    [records],
  )

  // Live Telegram link & survey simulation toggle to verify KPI progress bar updates
  useEffect(() => {
    if (!isSimulating || records.length === 0) return

    const timer = window.setInterval(() => {
      setRecords((prev) => {
        const nextPendingIndex = prev.findIndex((r) => r.status === 'pending_outreach')
        if (nextPendingIndex !== -1) {
          const target = prev[nextPendingIndex]
          const handleBase = target.fullName
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .slice(0, 12)

          const updated: InternRecord = {
            ...target,
            status: 'linked',
            telegramUsername: target.telegramUsername ?? `@${handleBase}`,
            linkedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }
          const copy = [...prev]
          copy[nextPendingIndex] = updated
          setHasSimulatedChanges(true)
          return copy
        }

        const nextLinkedIndex = prev.findIndex((r) => r.status === 'linked')
        if (nextLinkedIndex !== -1) {
          const target = prev[nextLinkedIndex]
          const surveySeed =
            SIMULATED_SURVEY_DEFAULTS[nextLinkedIndex % SIMULATED_SURVEY_DEFAULTS.length]
          const updated: InternRecord = {
            ...target,
            status: 'survey_completed',
            survey: {
              ...surveySeed,
              preferredDepartment: target.department,
            },
          }
          const copy = [...prev]
          copy[nextLinkedIndex] = updated
          setHasSimulatedChanges(true)
          return copy
        }

        setIsSimulating(false)
        return prev
      })
    }, 1200)

    return () => window.clearInterval(timer)
  }, [isSimulating, records.length])

  useEffect(() => {
    if (isSimulating && !canSimulateMore) {
      setIsSimulating(false)
      showToast('Simulation complete — all contacts linked and surveyed.')
    }
  }, [isSimulating, canSimulateMore, showToast])

  const availableDepartments = useMemo(() => {
    const depts = new Set<string>()
    for (const r of records) {
      if (r.department) depts.add(r.department)
    }
    return Array.from(depts).sort((a, b) => a.localeCompare(b))
  }, [records])

  const handleImportFile = async (file: File) => {
    setIsParsing(true)
    setParseError(null)
    try {
      const result = await parseRosterFile(file)
      applyImportedCohort(result.records, result.summary)
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Unable to parse spreadsheet. Please check the file.',
      )
    } finally {
      setIsParsing(false)
    }
  }

  const handleLoadSample = () => {
    setParseError(null)
    const sample = createSampleCohort()
    applyImportedCohort(sample.records, sample.summary)
  }

  const handleRevertSimulation = () => {
    setIsSimulating(false)
    setRecords(baselineRecords)
    setHasSimulatedChanges(false)
    showToast('Reverted simulated Telegram link activity.')
  }

  const handleToggleColumnSort = (field: Exclude<SortField, 'default'>) => {
    setSortConfig((prev) => {
      if (prev.field !== field) {
        return { field, direction: 'asc' }
      }
      if (prev.direction === 'asc') {
        return { field, direction: 'desc' }
      }
      return { field: 'default', direction: 'asc' }
    })
    setCurrentPage(1)
  }

  const filteredAndSortedRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, '')

    const filtered = records.filter((record) => {
      if (institutionFilter !== 'All' && record.institution !== institutionFilter) {
        return false
      }
      if (statusFilter !== 'All' && record.status !== statusFilter) {
        return false
      }
      if (departmentFilter !== 'All' && record.department !== departmentFilter) {
        return false
      }
      if (!q) return true

      const nameMatch = record.fullName.toLowerCase().includes(q)
      const deptMatch = record.department.toLowerCase().includes(q)
      const tokenMatch = record.onboardingToken.toLowerCase().includes(q)
      const instDetailMatch = (record.institutionDetail ?? '').toLowerCase().includes(q)
      const phoneMatch =
        record.phoneMasked.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && record.phoneNormalized.replace(/\D/g, '').includes(qDigits))

      return nameMatch || deptMatch || tokenMatch || instDetailMatch || phoneMatch
    })

    if (sortConfig.field === 'default') {
      return filtered
    }

    const dir = sortConfig.direction === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      switch (sortConfig.field) {
        case 'fullName':
          return a.fullName.localeCompare(b.fullName) * dir
        case 'institution':
          return a.institution.localeCompare(b.institution) * dir
        case 'department':
          return a.department.localeCompare(b.department) * dir
        case 'cohortYear':
          return a.cohortYear.localeCompare(b.cohortYear) * dir
        case 'status':
          return (STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status]) * dir
        default:
          return 0
      }
    })
  }, [records, searchQuery, institutionFilter, statusFilter, departmentFilter, sortConfig])

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedRecords.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)

  const paginatedRecords = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize
    return filteredAndSortedRecords.slice(start, start + pageSize)
  }, [filteredAndSortedRecords, safeCurrentPage, pageSize])

  const handleExportCsv = () => {
    downloadDeepLinksCsv(filteredAndSortedRecords, showRawPhones)
    showToast(
      `Exported ${filteredAndSortedRecords.length} deep-link${
        filteredAndSortedRecords.length === 1 ? '' : 's'
      } to CSV.`,
    )
  }

  // Landing Page (/)
  if (routePage === 'landing') {
    return (
      <LandingPage
        onStartOnboarding={() => goToDashboard(true)}
        onOpenDashboard={() => goToDashboard(false)}
      />
    )
  }

  const activeAppPage: AppPage = routePage === 'chat' ? 'chat' : 'dashboard'

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      <SidebarNav
        isOpen={isSidebarOpen}
        activePage={activeAppPage}
        unreadChatCount={unreadChatCount}
        onSelectPage={handleSelectSidebarPage}
        onGoLanding={goToLanding}
        onClose={() => setIsSidebarOpen(false)}
      />

      <HeaderBar
        activePage={activeAppPage}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        hasCohort={hasCohort}
        fileName={importSummary?.fileName}
        showRawPhones={showRawPhones}
        onToggleRawPhones={() => setShowRawPhones((prev) => !prev)}
        onOpenReplaceModal={() => {
          setParseError(null)
          setIsReplaceModalOpen(true)
        }}
        onRestartOnboarding={handleRestartOnboarding}
        unreadChatCount={unreadChatCount}
      />

      {activeAppPage === 'chat' ? (
        <ChatPage onUnreadCountChange={setUnreadChatCount} />
      ) : !hasCohort ? (
        <EmptyImportView
          onImportFile={handleImportFile}
          onLoadSample={handleLoadSample}
          errorMessage={parseError}
          isParsing={isParsing}
        />
      ) : (
        <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
          {showSummaryBanner && importSummary && (
            <ImportSummaryBanner
              summary={importSummary}
              onDismiss={() => setShowSummaryBanner(false)}
            />
          )}

          <KpiStrip
            records={records}
            activeStatusFilter={statusFilter}
            onFilterHotlineRequests={() => {
              setStatusFilter((current) =>
                current === 'hotline_request' ? 'All' : 'hotline_request',
              )
              setCurrentPage(1)
            }}
          />

          <FilterToolbar
            searchQuery={searchQuery}
            onSearchChange={(val) => {
              setSearchQuery(val)
              setCurrentPage(1)
            }}
            institutionFilter={institutionFilter}
            onInstitutionChange={(val) => {
              setInstitutionFilter(val)
              setCurrentPage(1)
            }}
            statusFilter={statusFilter}
            onStatusChange={(val) => {
              setStatusFilter(val)
              setCurrentPage(1)
            }}
            departmentFilter={departmentFilter}
            onDepartmentChange={(val) => {
              setDepartmentFilter(val)
              setCurrentPage(1)
            }}
            availableDepartments={availableDepartments}
            sortConfig={sortConfig}
            onSortChange={(next) => {
              setSortConfig(next)
              setCurrentPage(1)
            }}
            pageSize={pageSize}
            onPageSizeChange={(next) => {
              setPageSize(next)
              setCurrentPage(1)
            }}
            onResetAllFilters={resetAllFilters}
            isSimulating={isSimulating}
            hasSimulatedChanges={hasSimulatedChanges}
            onToggleSimulation={() => {
              setIsSimulating((prev) => {
                const next = !prev
                if (next) {
                  showToast('Simulating live Telegram link activity...')
                }
                return next
              })
            }}
            onRevertSimulation={handleRevertSimulation}
            canSimulateMore={canSimulateMore}
            onExportCsv={handleExportCsv}
            filteredCount={filteredAndSortedRecords.length}
            totalCount={records.length}
          />

          <RosterTable
            records={paginatedRecords}
            totalFilteredCount={filteredAndSortedRecords.length}
            totalCohortCount={records.length}
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            onPageChange={(page) => setCurrentPage(Math.max(1, Math.min(page, totalPages)))}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setCurrentPage(1)
            }}
            sortConfig={sortConfig}
            onToggleColumnSort={handleToggleColumnSort}
            showRawPhones={showRawPhones}
            onCopiedLink={(name) => showToast(`Copied Telegram deep-link for ${name}.`)}
            onResetFilters={resetAllFilters}
          />
        </main>
      )}

      <ReplaceImportModal
        isOpen={isReplaceModalOpen}
        onClose={() => {
          setIsReplaceModalOpen(false)
          setParseError(null)
        }}
        onImportFile={handleImportFile}
        onLoadSample={handleLoadSample}
        errorMessage={parseError}
        isParsing={isParsing}
      />

      {/* 3-Step Interactive Spotlight Onboarding Walkthrough */}
      {activeAppPage === 'dashboard' && hasCohort && (
        <OnboardingTour
          isOpen={isOnboardingOpen}
          onSkip={() => handleCloseOnboarding(false)}
          onFinish={() => handleCloseOnboarding(true)}
          onOpenChat={handleOpenChatFromTour}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}

export default App
