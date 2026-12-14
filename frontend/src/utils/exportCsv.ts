import type { CohortStatus, InternRecord } from '../types/cohort'

const STATUS_LABELS: Record<CohortStatus, string> = {
  pending_outreach: 'Pending Outreach',
  linked: 'Linked on TG',
  survey_completed: 'Survey Completed',
  hotline_request: 'Hotline Request',
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function buildSampleTemplateCsv(): string {
  const rows = [
    ['Full Name', 'Mobile Number', 'Institution', 'Department', 'Cohort'],
    ['Aisha Binte Rahman', '+65 9142 3810', 'Ngee Ann Polytechnic', 'Digital & AI', '2025 S2'],
    ['Marcus Tan Wei Jie', '+65 9821 4409', 'Raffles Institution (JC)', 'Engineering', '2025 S1'],
    ['Darren Lim Jun Hao', '8712 6521', 'ITE College Central', 'Operations', '2025 S1'],
  ]
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
}

export function buildDeepLinksExportCsv(
  records: InternRecord[],
  includeUnmaskedPhones: boolean,
): string {
  const header = [
    'Full Name',
    includeUnmaskedPhones ? 'Phone Number (+65)' : 'Phone Number (Masked)',
    'Institution',
    'School / Institution Detail',
    'Past Department',
    'Cohort',
    'Status',
    'Onboarding Token',
    'Telegram Deep-Link',
  ]

  const dataRows = records.map((r) => [
    r.fullName,
    includeUnmaskedPhones ? r.phoneNormalized : r.phoneMasked,
    r.institution,
    r.institutionDetail ?? '',
    r.department,
    r.cohortYear,
    STATUS_LABELS[r.status],
    r.onboardingToken,
    r.deepLinkUrl,
  ])

  return [header, ...dataRows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
}

function triggerCsvDownload(csvContent: string, fileName: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function downloadSampleCsvTemplate(): void {
  triggerCsvDownload(buildSampleTemplateCsv(), 'internbridge_roster_template.csv')
}

export function downloadDeepLinksCsv(
  records: InternRecord[],
  includeUnmaskedPhones: boolean,
): void {
  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerCsvDownload(
    buildDeepLinksExportCsv(records, includeUnmaskedPhones),
    `internbridge_deeplinks_${dateStamp}.csv`,
  )
}
