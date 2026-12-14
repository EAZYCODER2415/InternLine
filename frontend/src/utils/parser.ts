import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import type {
  CohortStatus,
  FlaggedRow,
  ImportSummary,
  Institution,
  InternRecord,
} from '../types/cohort'
import { maskRawPhoneHint, normalizeSingaporePhone } from './phone'
import { buildTelegramDeepLink, generateDeterministicToken } from './token'

export interface ParsedCohortResult {
  records: InternRecord[]
  summary: ImportSummary
}

type CanonicalField = 'name' | 'phone' | 'institution' | 'department' | 'cohortYear' | 'status'

const HEADER_ALIASES: Record<CanonicalField, string[]> = {
  name: [
    'name',
    'full name',
    'fullname',
    'intern name',
    'student name',
    'alumni name',
    'candidate name',
    'employee name',
  ],
  phone: [
    'phone',
    'phone number',
    'phonenumber',
    'mobile',
    'mobile number',
    'mobilenumber',
    'contact',
    'contact number',
    'contact no',
    'hp',
    'handphone',
    'tel',
    'telephone',
    'whatsapp',
  ],
  institution: [
    'institution',
    'school',
    'education',
    'institution type',
    'polytechnic',
    'jc',
    'ite',
    'inst',
    'tertiary institution',
  ],
  department: [
    'department',
    'dept',
    'past department',
    'assigned department',
    'division',
    'business unit',
    'unit',
    'team',
  ],
  cohortYear: [
    'cohort',
    'year',
    'cohort year',
    'intake',
    'batch',
    'internship period',
    'period',
    'internship year',
  ],
  status: ['status', 'tg status', 'telegram status', 'onboarding status'],
}

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[_\-/]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function detectColumnMapping(headers: string[]): Record<CanonicalField, string | undefined> {
  const mapping: Record<CanonicalField, string | undefined> = {
    name: undefined,
    phone: undefined,
    institution: undefined,
    department: undefined,
    cohortYear: undefined,
    status: undefined,
  }

  const normalizedHeaders = headers.map((raw) => ({
    raw,
    norm: normalizeHeader(raw),
  }))

  // Pass 1: exact alias matches
  for (const field of Object.keys(HEADER_ALIASES) as CanonicalField[]) {
    const aliases = HEADER_ALIASES[field]
    const match = normalizedHeaders.find((h) => aliases.includes(h.norm))
    if (match) {
      mapping[field] = match.raw
    }
  }

  // Pass 2: partial substring matches for unmapped fields
  for (const field of Object.keys(HEADER_ALIASES) as CanonicalField[]) {
    if (mapping[field]) continue
    const aliases = HEADER_ALIASES[field]
    const used = new Set(Object.values(mapping).filter(Boolean))
    const match = normalizedHeaders.find(
      (h) => !used.has(h.raw) && aliases.some((alias) => alias.length >= 4 && h.norm.includes(alias)),
    )
    if (match) {
      mapping[field] = match.raw
    }
  }

  return mapping
}

export function classifyInstitution(raw: unknown): {
  institution: Institution
  detail?: string
} {
  const detail = raw === null || raw === undefined ? '' : String(raw).trim()
  if (!detail) {
    return { institution: 'Other' }
  }

  const lower = detail.toLowerCase()

  if (
    /\b(ite|institute of technical education)\b/.test(lower) ||
    lower.includes('ite college')
  ) {
    return { institution: 'ITE', detail }
  }

  if (
    /\b(poly|polytechnic|np|sp|tp|nyp|rp)\b/.test(lower) ||
    lower.includes('polytechnic') ||
    lower.includes('ngee ann') ||
    lower.includes('temasek poly') ||
    lower.includes('nanyang poly') ||
    lower.includes('republic poly') ||
    lower.includes('singapore poly')
  ) {
    return { institution: 'Polytechnic', detail }
  }

  if (
    /\b(jc|junior college|vjc|njc|acjc|tjc|ejc|dhs|nyjc|asrjc|cjc|jpjc|sajc|tmjc|yijc|ri|hci|mi)\b/.test(
      lower,
    ) ||
    lower.includes('junior college') ||
    lower.includes('raffles institution') ||
    lower.includes('hwa chong') ||
    lower.includes('millennia institute')
  ) {
    return { institution: 'JC', detail }
  }

  return { institution: 'Other', detail }
}

function parseOptionalStatus(raw: unknown): CohortStatus {
  if (raw === null || raw === undefined) return 'pending_outreach'
  const norm = String(raw).trim().toLowerCase()
  if (!norm) return 'pending_outreach'
  if (norm.includes('hotline') || norm.includes('callback') || norm.includes('request')) {
    return 'hotline_request'
  }
  if (norm.includes('survey') || norm.includes('completed') || norm.includes('surveyed')) {
    return 'survey_completed'
  }
  if (norm.includes('linked') || norm.includes('verified')) {
    return 'linked'
  }
  return 'pending_outreach'
}

function stringifyCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

export function processRawRows(
  rows: Record<string, unknown>[],
  fileName: string,
): ParsedCohortResult {
  const nonEmptyRows = rows.filter((row) =>
    Object.values(row).some((val) => val !== null && val !== undefined && String(val).trim() !== ''),
  )

  if (nonEmptyRows.length === 0) {
    throw new Error('The uploaded file contains no data rows. Please check the spreadsheet and try again.')
  }

  const headerSet = new Set<string>()
  for (const row of nonEmptyRows) {
    for (const key of Object.keys(row)) {
      if (key.trim()) headerSet.add(key)
    }
  }
  const headers = Array.from(headerSet)
  const mapping = detectColumnMapping(headers)

  if (!mapping.name || !mapping.phone) {
    const missing: string[] = []
    if (!mapping.name) missing.push('Name (e.g. Name, Full Name)')
    if (!mapping.phone) missing.push('Phone (e.g. Phone, Mobile, Contact)')
    throw new Error(
      `Could not find required columns: ${missing.join(' and ')}. Detected headers: ${headers.join(', ') || 'none'}.`,
    )
  }

  const records: InternRecord[] = []
  const duplicateRows: FlaggedRow[] = []
  const invalidRows: FlaggedRow[] = []
  const seenPhones = new Map<string, number>()

  nonEmptyRows.forEach((row, index) => {
    // Spreadsheet row number (row 1 is header, row 2 is first data row)
    const rowNumber = index + 2
    const rawName = stringifyCell(row[mapping.name!])
    const rawPhone = row[mapping.phone!]

    if (!rawName) {
      invalidRows.push({
        rowNumber,
        reason: 'Missing full name',
        maskedPhoneHint: maskRawPhoneHint(rawPhone),
      })
      return
    }

    const phoneResult = normalizeSingaporePhone(rawPhone)
    if (!phoneResult.valid) {
      invalidRows.push({
        rowNumber,
        rawName,
        reason: phoneResult.reason,
        maskedPhoneHint: maskRawPhoneHint(rawPhone),
      })
      return
    }

    const firstSeenRow = seenPhones.get(phoneResult.normalized)
    if (firstSeenRow !== undefined) {
      duplicateRows.push({
        rowNumber,
        rawName,
        maskedPhoneHint: phoneResult.masked,
        reason: `Duplicate phone number (already imported on row ${firstSeenRow})`,
      })
      return
    }
    seenPhones.set(phoneResult.normalized, rowNumber)

    const { institution, detail } = mapping.institution
      ? classifyInstitution(row[mapping.institution])
      : { institution: 'Other' as Institution, detail: undefined }

    const department = mapping.department
      ? stringifyCell(row[mapping.department]) || 'General'
      : 'General'

    const cohortYear = mapping.cohortYear
      ? stringifyCell(row[mapping.cohortYear]) || '2025'
      : '2025'

    const status = mapping.status ? parseOptionalStatus(row[mapping.status]) : 'pending_outreach'

    const onboardingToken = generateDeterministicToken(phoneResult.normalized)
    const deepLink = buildTelegramDeepLink(onboardingToken)

    records.push({
      id: `${onboardingToken}-${rowNumber}`,
      fullName: rawName,
      phoneNormalized: phoneResult.normalized,
      phoneMasked: phoneResult.masked,
      institution,
      institutionDetail: detail,
      department,
      cohortYear,
      status,
      onboardingToken,
      deepLinkDisplay: deepLink.display,
      deepLinkUrl: deepLink.url,
    })
  })

  if (records.length === 0) {
    throw new Error(
      `No valid contacts could be imported (${invalidRows.length} invalid row${invalidRows.length === 1 ? '' : 's'}). Ensure phone numbers are valid Singapore mobile numbers (+65 8xxx/9xxx).`,
    )
  }

  const detectedColumns: Record<string, string> = {}
  for (const [canonical, actual] of Object.entries(mapping)) {
    if (actual) detectedColumns[canonical] = actual
  }

  return {
    records,
    summary: {
      sourceType: 'file',
      fileName,
      importedAt: new Date().toISOString(),
      totalRows: nonEmptyRows.length,
      validCount: records.length,
      duplicateRows,
      invalidRows,
      detectedColumns,
    },
  }
}

export function parseCsvText(csvText: string, fileName = 'roster.csv'): ParsedCohortResult {
  const result = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  })

  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`CSV parse error: ${result.errors[0].message}`)
  }

  return processRawRows(result.data, fileName)
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName = 'roster.xlsx',
): ParsedCohortResult {
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error('The Excel workbook has no worksheets.')
  }

  const worksheet = workbook.Sheets[firstSheetName]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: false,
  })

  return processRawRows(rows, fileName)
}

export async function parseRosterFile(file: File): Promise<ParsedCohortResult> {
  const lowerName = file.name.toLowerCase()

  if (lowerName.endsWith('.csv')) {
    const text = await file.text()
    return parseCsvText(text, file.name)
  }

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer()
    return parseSpreadsheetBuffer(buffer, file.name)
  }

  throw new Error(
    `Unsupported file format "${file.name}". Please upload an Excel (.xlsx, .xls) or CSV (.csv) spreadsheet.`,
  )
}
