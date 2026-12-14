import { useRef, useState, type DragEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Sparkles,
  UploadCloud,
} from 'lucide-react'
import { BRAND } from '../config/brand'
import { downloadSampleCsvTemplate } from '../utils/exportCsv'

interface EmptyImportViewProps {
  onImportFile: (file: File) => Promise<void>
  onLoadSample: () => void
  errorMessage: string | null
  isParsing: boolean
}

export function EmptyImportView({
  onImportFile,
  onLoadSample,
  errorMessage,
  isParsing,
}: EmptyImportViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    await onImportFile(files[0])
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    await handleFiles(event.dataTransfer.files)
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-65px)] max-w-3xl flex-col items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xs sm:p-10">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#5B2C83]/15 bg-[#5B2C83]/8 text-[#5B2C83]">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Import Your Ex-Intern Cohort Roster
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            Upload your HR alumni spreadsheet to standardize Singapore{' '}
            <span className="font-mono text-xs font-medium text-slate-800">+65</span> mobile
            numbers, mask personal contact details by default, and generate personalized Telegram
            invite links for{' '}
            <span className="font-mono text-xs text-[#5B2C83]">@{BRAND.botUsername}</span>.
          </p>
        </div>

        {/* Drag-and-drop dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all ${
            isDragging
              ? 'border-[#5B2C83] bg-[#5B2C83]/[0.04]'
              : 'border-slate-300 bg-[#F8FAFC] hover:border-[#5B2C83]/60 hover:bg-[#5B2C83]/[0.02]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#5B2C83] shadow-2xs transition-transform group-hover:scale-105">
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            {isParsing
              ? 'Reading spreadsheet locally...'
              : 'Drop your .xlsx, .xls, or .csv file here, or click to browse'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Automatically recognizes columns like{' '}
            <span className="font-mono text-slate-700">Name</span>,{' '}
            <span className="font-mono text-slate-700">Phone / Mobile</span>,{' '}
            <span className="font-mono text-slate-700">Institution</span> (JC / Poly / ITE),{' '}
            <span className="font-mono text-slate-700">Department</span>, and{' '}
            <span className="font-mono text-slate-700">Cohort</span>
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-4 py-3 text-xs text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Unable to import file</p>
              <p className="mt-0.5 text-[#DC2626]/90">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Divider + Sample Dataset & CSV Template CTAs */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E2E8F0]" />
          <span className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
            Or get started quickly
          </span>
          <div className="h-px flex-1 bg-[#E2E8F0]" />
        </div>

        <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row">
          <div className="text-center sm:text-left">
            <p className="text-sm font-medium text-slate-900">
              Don&apos;t have an HR spreadsheet handy?
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Preview with a 25-intern sample cohort or download a blank CSV template.
            </p>
          </div>
          <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-2 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={downloadSampleCsvTemplate}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              CSV Template
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isParsing}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#5B2C83] bg-[#5B2C83] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load 25-Intern Sample Cohort
            </button>
          </div>
        </div>

        {/* Privacy & normalization assurances */}
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-5 text-xs text-slate-500 sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B2C83]" />
            <span>
              <strong className="font-medium text-slate-700">Private local import:</strong> Files
              stay on your device; no contact data is uploaded.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
            <span>
              <strong className="font-medium text-slate-700">Duplicate &amp; error check:</strong>{' '}
              Flags duplicate and invalid <span className="font-mono">+65</span> rows automatically.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
            <span>
              <strong className="font-medium text-slate-700">PDPA phone masking:</strong> Displays{' '}
              <span className="font-mono">+65 9*** 1234</span> by default with optional unmasking.
            </span>
          </div>
        </div>
      </div>
    </main>
  )
}
