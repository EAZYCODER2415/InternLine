import { useEffect, useRef, useState, type DragEvent } from 'react'
import { AlertCircle, Download, Sparkles, UploadCloud, X } from 'lucide-react'
import { downloadSampleCsvTemplate } from '../utils/exportCsv'

interface ReplaceImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImportFile: (file: File) => Promise<void>
  onLoadSample: () => void
  errorMessage: string | null
  isParsing: boolean
}

export function ReplaceImportModal({
  isOpen,
  onClose,
  onImportFile,
  onLoadSample,
  errorMessage,
  isParsing,
}: ReplaceImportModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // Support Escape key dismissal (H3: User Control and Freedom)
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    await onImportFile(files[0])
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    await handleFiles(event.dataTransfer.files)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="replace-modal-title" className="text-base font-semibold text-slate-900">
              Import New / Replace Cohort File
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Uploading a new spreadsheet will replace the roster currently loaded in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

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
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            setIsDragging(false)
          }}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors ${
            isDragging
              ? 'border-[#5B2C83] bg-[#5B2C83]/[0.04]'
              : 'border-slate-300 bg-[#F8FAFC] hover:border-[#5B2C83]/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />
          <UploadCloud className="mb-2 h-6 w-6 text-[#5B2C83]" />
          <p className="text-sm font-medium text-slate-900">
            {isParsing ? 'Reading spreadsheet...' : 'Drop .xlsx, .xls, or .csv here or click to browse'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Expected columns: <span className="font-mono text-slate-700">Name</span>,{' '}
            <span className="font-mono text-slate-700">Phone</span> (+65),{' '}
            <span className="font-mono text-slate-700">Institution</span>,{' '}
            <span className="font-mono text-slate-700">Department</span>,{' '}
            <span className="font-mono text-slate-700">Cohort</span>
          </p>
        </div>

        {errorMessage && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2.5 text-xs text-[#DC2626]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#5B2C83]" />
              25-Intern Sample
            </button>
            <button
              type="button"
              onClick={downloadSampleCsvTemplate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              CSV Template
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
