import { useEffect, useMemo, useState } from 'react'
import { EmptyImportView } from './components/EmptyImportView'
import {
  FilterToolbar,
  type InstitutionFilter,
  type StatusFilter,
} from './components/FilterToolbar'
import { HeaderBar } from './components/HeaderBar'
import { HotlinePreviewDrawer } from './components/HotlinePreviewDrawer'
import { ImportSummaryBanner } from './components/ImportSummaryBanner'
import { KpiStrip } from './components/KpiStrip'
import { ReplaceImportModal } from './components/ReplaceImportModal'
import { RosterTable } from './components/RosterTable'
import type { ImportSummary, InternRecord } from './types/cohort'
import { parseRosterFile } from './utils/parser'
import { createSampleCohort } from './utils/sampleData'
import {
  clearPersistedCohort,
  loadPersistedCohort,
  savePersistedCohort,
} from './utils/storage'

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
  const initialPersisted = useMemo(() => loadPersistedCohort(), [])

  const [records, setRecords] = useState<InternRecord[]>(initialPersisted?.records ?? [])
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(
    initialPersisted?.summary ?? null,
  )
  const [showSummaryBanner, setShowSummaryBanner] = useState(Boolean(initialPersisted?.summary))
  const [parseError, setParseError] = useState<string | null>(null)
  const [isParsing, setIsParsing] = useState(false)

  // Dashboard interactive state
  const [showRawPhones, setShowRawPhones] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [institutionFilter, setInstitutionFilter] = useState<InstitutionFilter>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [selectedInternId, setSelectedInternId] = useState<string | null>(null)
  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState(false)
  const [isSimulating, setIsSimulating] = useState(false)

  const hasCohort = records.length > 0 && importSummary !== null

  // Persist cohort to localStorage so page refreshes preserve Stage 1 state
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
          return copy
        }

        const nextLinkedIndex = prev.findIndex((r) => r.status === 'linked')
        if (nextLinkedIndex !== -1) {
          const target = prev[nextLinkedIndex]
          const surveySeed = SIMULATED_SURVEY_DEFAULTS[nextLinkedIndex % SIMULATED_SURVEY_DEFAULTS.length]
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
          return copy
        }

        setIsSimulating(false)
        return prev
      })
    }, 1200)

    return () => window.clearInterval(timer)
  }, [isSimulating, records.length])

  // Auto-stop simulation when every record is surveyed/hotline
  useEffect(() => {
    if (isSimulating && !canSimulateMore) {
      setIsSimulating(false)
    }
  }, [isSimulating, canSimulateMore])

  const applyImportedCohort = (nextRecords: InternRecord[], nextSummary: ImportSummary) => {
    setRecords(nextRecords)
    setImportSummary(nextSummary)
    setShowSummaryBanner(true)
    setParseError(null)
    setSearchQuery('')
    setInstitutionFilter('All')
    setStatusFilter('All')
    setIsSimulating(false)
    setIsReplaceModalOpen(false)

    // Pre-select first hotline request (or first record) so the split-view drawer feels alive
    const firstHotline = nextRecords.find((r) => r.status === 'hotline_request')
    setSelectedInternId(firstHotline?.id ?? nextRecords[0]?.id ?? null)
  }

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

  const handleResetCohort = () => {
    clearPersistedCohort()
    setRecords([])
    setImportSummary(null)
    setShowSummaryBanner(false)
    setSelectedInternId(null)
    setIsSimulating(false)
    setShowRawPhones(false)
    setParseError(null)
  }

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, '')

    return records.filter((record) => {
      if (institutionFilter !== 'All' && record.institution !== institutionFilter) {
        return false
      }
      if (statusFilter !== 'All' && record.status !== statusFilter) {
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
  }, [records, searchQuery, institutionFilter, statusFilter])

  const selectedIntern = useMemo(
    () => records.find((r) => r.id === selectedInternId) ?? null,
    [records, selectedInternId],
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <HeaderBar
        hasCohort={hasCohort}
        fileName={importSummary?.fileName}
        showRawPhones={showRawPhones}
        onToggleRawPhones={() => setShowRawPhones((prev) => !prev)}
        onOpenReplaceModal={() => {
          setParseError(null)
          setIsReplaceModalOpen(true)
        }}
        onResetCohort={handleResetCohort}
      />

      {!hasCohort ? (
        <EmptyImportView
          onImportFile={handleImportFile}
          onLoadSample={handleLoadSample}
          errorMessage={parseError}
          isParsing={isParsing}
        />
      ) : (
        <main className="mx-auto max-w-[1480px] space-y-4 px-4 py-5 sm:px-6">
          {showSummaryBanner && importSummary && (
            <ImportSummaryBanner
              summary={importSummary}
              onDismiss={() => setShowSummaryBanner(false)}
            />
          )}

          <KpiStrip
            records={records}
            activeStatusFilter={statusFilter}
            onFilterHotlineRequests={() =>
              setStatusFilter((current) =>
                current === 'hotline_request' ? 'All' : 'hotline_request',
              )
            }
          />

          <FilterToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            institutionFilter={institutionFilter}
            onInstitutionChange={setInstitutionFilter}
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            isSimulating={isSimulating}
            onToggleSimulation={() => setIsSimulating((prev) => !prev)}
            canSimulateMore={canSimulateMore}
            onOpenReplaceModal={() => {
              setParseError(null)
              setIsReplaceModalOpen(true)
            }}
            filteredCount={filteredRecords.length}
            totalCount={records.length}
          />

          {/* Asymmetric Split-View: ~65% Roster Table / ~35% Profile & Hotline Preview Drawer */}
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <RosterTable
                records={filteredRecords}
                totalCount={records.length}
                selectedInternId={selectedInternId}
                onSelectIntern={(intern) => setSelectedInternId(intern.id)}
                showRawPhones={showRawPhones}
              />
            </div>
            <div className="xl:sticky xl:top-[76px] xl:col-span-4">
              <HotlinePreviewDrawer
                intern={selectedIntern}
                showRawPhones={showRawPhones}
                onClose={() => setSelectedInternId(null)}
              />
            </div>
          </div>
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
    </div>
  )
}

export default App
