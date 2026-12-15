import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import { buildDeepLinksExportCsv, buildSampleTemplateCsv } from '../exportCsv'
import { classifyInstitution, parseCsvText, parseSpreadsheetBuffer } from '../parser'
import { parseRoute } from '../router'
import { maskSingaporePhone, normalizeSingaporePhone } from '../phone'
import { createSampleCohort } from '../sampleData'
import { buildTelegramDeepLink, generateDeterministicToken } from '../token'

describe('Singapore phone normalization and masking', () => {
  it('normalizes 8-digit, 65-prefixed, +65-prefixed, and spaced SG mobile numbers', () => {
    expect(normalizeSingaporePhone('91234567')).toEqual({
      valid: true,
      normalized: '+65 9123 4567',
      digits: '6591234567',
      masked: '+65 9*** 4567',
    })
    expect(normalizeSingaporePhone('+65 8765-4321')).toEqual({
      valid: true,
      normalized: '+65 8765 4321',
      digits: '6587654321',
      masked: '+65 8*** 4321',
    })
    expect(normalizeSingaporePhone(6598881234)).toEqual({
      valid: true,
      normalized: '+65 9888 1234',
      digits: '6598881234',
      masked: '+65 9*** 1234',
    })
  })

  it('rejects landlines, non-SG numbers, and malformed values', () => {
    expect(normalizeSingaporePhone('+65 6123 4567').valid).toBe(false)
    expect(normalizeSingaporePhone('+1 415 555 2671').valid).toBe(false)
    expect(normalizeSingaporePhone('9123').valid).toBe(false)
    expect(normalizeSingaporePhone('').valid).toBe(false)
  })

  it('masks normalized phone numbers to +65 X*** YYYY format', () => {
    expect(maskSingaporePhone('+65 9123 4567')).toBe('+65 9*** 4567')
    expect(maskSingaporePhone('+65 8012 9988')).toBe('+65 8*** 9988')
  })
})

describe('Deterministic token and deep-link generation', () => {
  it('generates identical tokens for the same normalized phone and distinct tokens for different phones', () => {
    const tokenA1 = generateDeterministicToken('+65 9123 4567', 'il_')
    const tokenA2 = generateDeterministicToken('+65 9123 4567', 'il_')
    const tokenB = generateDeterministicToken('+65 9123 4568', 'il_')

    expect(tokenA1).toBe(tokenA2)
    expect(tokenA1).toMatch(/^il_[a-z0-9]{8}$/)
    expect(tokenA1).not.toBe(tokenB)
  })

  it('builds Telegram deep-links cleanly', () => {
    const link = buildTelegramDeepLink('il_abc12345', '@internline_bot')
    expect(link).toEqual({
      display: 't.me/internline_bot?start=il_abc12345',
      url: 'https://t.me/internline_bot?start=il_abc12345',
    })
  })
})

describe('Institution classification & spreadsheet parsing', () => {
  it('classifies JC, Polytechnic, and ITE variants', () => {
    expect(classifyInstitution('Ngee Ann Poly').institution).toBe('Polytechnic')
    expect(classifyInstitution('Raffles Institution (JC)').institution).toBe('JC')
    expect(classifyInstitution('ITE College Central').institution).toBe('ITE')
    expect(classifyInstitution('NYP').institution).toBe('Polytechnic')
  })

  it('parses CSV with flexible headers, deduplicates phones, and flags invalid rows', () => {
    const csv = [
      'Full Name,Mobile Number,School,Dept,Year',
      'Alice Tan,9123 4567,Ngee Ann Polytechnic,Digital & AI,2025',
      'Bob Lim,+65 8234-5678,VJC,Engineering,2025',
      'Alice Duplicate,6591234567,Ngee Ann Polytechnic,Digital & AI,2025',
      'Invalid Landline,+65 6123 4567,ITE College East,Operations,2024',
      ',+65 9876 5432,Temasek Poly,Data,2025',
    ].join('\n')

    const result = parseCsvText(csv, 'hr_alumni.csv')

    expect(result.records).toHaveLength(2)
    expect(result.records[0].phoneNormalized).toBe('+65 9123 4567')
    expect(result.records[0].phoneMasked).toBe('+65 9*** 4567')
    expect(result.records[0].institution).toBe('Polytechnic')
    expect(result.records[1].institution).toBe('JC')

    expect(result.summary.duplicateRows).toHaveLength(1)
    expect(result.summary.duplicateRows[0].rowNumber).toBe(4)
    expect(result.summary.invalidRows).toHaveLength(2)
  })

  it('parses Excel .xlsx workbooks via SheetJS', () => {
    const worksheet = XLSX.utils.json_to_sheet([
      {
        Name: 'Siti Nur',
        Contact: '88881111',
        Institution: 'ITE College West',
        Department: 'Operations',
        Cohort: '2025 S1',
      },
      {
        Name: 'Wei Ming',
        Contact: '+65 9000 2222',
        Institution: 'Singapore Polytechnic',
        Department: 'Cybersecurity',
        Cohort: '2025 S2',
      },
      {
        Name: 'Bad Contact',
        Contact: '12345',
        Institution: 'JC',
        Department: 'People',
        Cohort: '2025',
      },
    ])
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Alumni')
    const arrayBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer

    const result = parseSpreadsheetBuffer(arrayBuffer, 'alumni.xlsx')

    expect(result.records).toHaveLength(2)
    expect(result.records[0].institution).toBe('ITE')
    expect(result.records[1].institution).toBe('Polytechnic')
    expect(result.summary.invalidRows).toHaveLength(1)
  })
})

describe('25-intern sample cohort', () => {
  it('generates 25 valid unique records across JC, Polytechnic, and ITE', () => {
    const sample = createSampleCohort()
    expect(sample.records).toHaveLength(25)
    expect(new Set(sample.records.map((r) => r.phoneNormalized)).size).toBe(25)
    expect(new Set(sample.records.map((r) => r.onboardingToken)).size).toBe(25)
    expect(sample.records.some((r) => r.institution === 'JC')).toBe(true)
    expect(sample.records.some((r) => r.institution === 'Polytechnic')).toBe(true)
    expect(sample.records.some((r) => r.institution === 'ITE')).toBe(true)
    expect(sample.records.some((r) => r.status === 'hotline_request')).toBe(true)
    expect(sample.records.some((r) => r.status === 'survey_completed')).toBe(true)
    expect(sample.records.some((r) => r.status === 'pending_outreach')).toBe(true)
  })
})

describe('CSV template & deep-links export', () => {
  it('generates a parseable CSV template', () => {
    const csv = buildSampleTemplateCsv()
    const parsed = parseCsvText(csv, 'template.csv')
    expect(parsed.records).toHaveLength(3)
    expect(parsed.summary.invalidRows).toHaveLength(0)
    expect(parsed.summary.duplicateRows).toHaveLength(0)
  })

  it('respects phone masking setting when exporting deep-links CSV', () => {
    const sample = createSampleCohort()
    const firstTwo = sample.records.slice(0, 2)

    const maskedCsv = buildDeepLinksExportCsv(firstTwo, false)
    expect(maskedCsv).toContain('Phone Number (Masked)')
    expect(maskedCsv).toContain(firstTwo[0].phoneMasked)
    expect(maskedCsv).not.toContain(firstTwo[0].phoneNormalized)
    expect(maskedCsv).toContain(firstTwo[0].deepLinkUrl)

    const unmaskedCsv = buildDeepLinksExportCsv(firstTwo, true)
    expect(unmaskedCsv).toContain('Phone Number (+65)')
    expect(unmaskedCsv).toContain(firstTwo[0].phoneNormalized)
  })
})

describe('Client-side URL routing & onboarding trigger', () => {
  it('parses /, /dashboard, /dashboard?onboarding=1, and /chat accurately', () => {
    expect(parseRoute('/', '')).toEqual({ page: 'landing', startOnboarding: false })
    expect(parseRoute('/dashboard', '')).toEqual({ page: 'dashboard', startOnboarding: false })
    expect(parseRoute('/dashboard/', '?onboarding=1')).toEqual({
      page: 'dashboard',
      startOnboarding: true,
    })
    expect(parseRoute('/chat', '')).toEqual({ page: 'chat', startOnboarding: false })
    expect(parseRoute('/unknown', '?onboarding=1')).toEqual({
      page: 'landing',
      startOnboarding: false,
    })
  })
})
