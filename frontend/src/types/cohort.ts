export type Institution = 'JC' | 'Polytechnic' | 'ITE' | 'Other'

export type CohortStatus =
  | 'pending_outreach'
  | 'linked'
  | 'survey_completed'
  | 'hotline_request'

export interface SurveySnapshot {
  educationStatus: string
  graduationTimeline: string
  preferredDepartment: string
  roleInterest: 'Full-Time' | 'Returning Internship' | 'Exploring Options'
}

export interface HotlinePreviewMessage {
  id: string
  sender: 'intern' | 'hr'
  text: string
  timestamp: string
}

export interface InternRecord {
  id: string
  fullName: string
  phoneNormalized: string
  phoneMasked: string
  institution: Institution
  institutionDetail?: string
  department: string
  cohortYear: string
  status: CohortStatus
  onboardingToken: string
  deepLinkDisplay: string
  deepLinkUrl: string
  telegramUsername?: string
  linkedAt?: string
  survey?: SurveySnapshot
  hotlineMessages?: HotlinePreviewMessage[]
}

export interface FlaggedRow {
  rowNumber: number
  reason: string
  rawName?: string
  maskedPhoneHint?: string
}

export interface ImportSummary {
  sourceType: 'file' | 'sample'
  fileName: string
  importedAt: string
  totalRows: number
  validCount: number
  duplicateRows: FlaggedRow[]
  invalidRows: FlaggedRow[]
  detectedColumns: Record<string, string>
}

export interface PersistedCohortState {
  records: InternRecord[]
  summary: ImportSummary
}

export function isLinkedOnTelegram(status: CohortStatus): boolean {
  return (
    status === 'linked' ||
    status === 'survey_completed' ||
    status === 'hotline_request'
  )
}
