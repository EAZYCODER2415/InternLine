import { BellRing, CheckCircle2, Send, Users } from 'lucide-react'
import { isLinkedOnTelegram, type InternRecord } from '../types/cohort'

interface KpiStripProps {
  records: InternRecord[]
  activeStatusFilter: string
  onFilterHotlineRequests: () => void
}

export function KpiStrip({
  records,
  activeStatusFilter,
  onFilterHotlineRequests,
}: KpiStripProps) {
  const total = records.length
  const jcCount = records.filter((r) => r.institution === 'JC').length
  const polyCount = records.filter((r) => r.institution === 'Polytechnic').length
  const iteCount = records.filter((r) => r.institution === 'ITE').length
  const otherCount = total - jcCount - polyCount - iteCount

  const linkedCount = records.filter((r) => isLinkedOnTelegram(r.status)).length
  const pendingCount = total - linkedCount
  const linkedPct = total > 0 ? Math.round((linkedCount / total) * 100) : 0

  const hotlineCount = records.filter((r) => r.status === 'hotline_request').length

  const surveyedCount = records.filter((r) => r.status === 'survey_completed').length
  const surveyRatePct = linkedCount > 0 ? Math.round((surveyedCount / linkedCount) * 100) : 0

  const isHotlineActive = activeStatusFilter === 'hotline_request'

  return (
    <section aria-label="Cohort KPI metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Total Cohort */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Cohort</span>
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-600">
            <Users className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {total}
          </span>
          <span className="text-xs text-slate-500">valid contacts</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
          <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-slate-700">
            JC <strong className="font-mono text-slate-900">{jcCount}</strong>
          </span>
          <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-slate-700">
            Poly <strong className="font-mono text-slate-900">{polyCount}</strong>
          </span>
          <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-slate-700">
            ITE <strong className="font-mono text-slate-900">{iteCount}</strong>
          </span>
          {otherCount > 0 && (
            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-slate-600">
              Other <strong className="font-mono text-slate-800">{otherCount}</strong>
            </span>
          )}
        </div>
      </div>

      {/* 2. Linked on Telegram */}
      <div
        data-tour="kpi-linked-tg"
        className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Linked on Telegram</span>
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#5B2C83]/10 text-[#5B2C83]">
            <Send className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {linkedCount}
            </span>
            <span className="font-mono text-xs font-semibold text-[#5B2C83] tabular-nums">
              {linkedPct}%
            </span>
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">{pendingCount} pending</span>
        </div>
        <div className="mt-3">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={linkedPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Linked on Telegram progress"
          >
            <div
              className="h-full rounded-full bg-[#5B2C83] transition-all duration-500 ease-out"
              style={{ width: `${linkedPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
            <span>{linkedCount} linked</span>
            <span>{total} total</span>
          </div>
        </div>
      </div>

      {/* 3. Notification / Hotline Requests */}
      <button
        type="button"
        data-tour="kpi-hotline-requests"
        onClick={onFilterHotlineRequests}
        className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
          isHotlineActive
            ? 'border-[#DC2626]/50 bg-[#DC2626]/[0.03] ring-1 ring-[#DC2626]/30'
            : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            Notification / Hotline Requests
          </span>
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-md ${
              hotlineCount > 0
                ? 'bg-[#DC2626]/10 text-[#DC2626]'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <BellRing className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {hotlineCount}
          </span>
          {hotlineCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
              Action Needed
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
              All Clear
            </span>
          )}
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          {isHotlineActive
            ? 'Showing active hotline threads · Click to reset'
            : 'Alumni awaiting HR response or callback'}
        </p>
      </button>

      {/* 4. Survey Completion Rate */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Survey Completion Rate</span>
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-[#10B981]">
            <CheckCircle2 className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {surveyedCount}
            </span>
            <span className="font-mono text-xs font-semibold text-[#10B981] tabular-nums">
              {surveyRatePct}%
            </span>
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">of {linkedCount} linked</span>
        </div>
        <div className="mt-3">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={surveyRatePct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Survey completion rate"
          >
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-500 ease-out"
              style={{ width: `${surveyRatePct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Prospect questionnaire completed
          </p>
        </div>
      </div>
    </section>
  )
}
