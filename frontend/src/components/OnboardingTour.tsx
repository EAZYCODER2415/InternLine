import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react'
import { BRAND } from '../config/brand'

interface OnboardingTourProps {
  isOpen: boolean
  onSkip: () => void
  onFinish: () => void
  onOpenChat: () => void
}

interface SpotlightRect {
  top: number
  left: number
  width: number
  height: number
}

interface TourStep {
  id: number
  title: string
  description: string
  selectors: string[]
  preferredPlacement: 'bottom' | 'bottom-right' | 'bottom-left'
  showChatPreview?: boolean
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 1,
    title: 'Import rosters & mask phone numbers',
    description:
      'Upload any .xlsx or .csv ex-intern contact list here. Phone numbers are cleaned to +65 and masked by default (+65 9*** 3810) to protect alumni privacy—toggle Phones Masked anytime you need to verify a full number.',
    selectors: ['[data-tour="header-import-mask"]'],
    preferredPlacement: 'bottom-right',
  },
  {
    id: 2,
    title: 'One-tap Telegram deep-links & live tracking',
    description:
      'Copy any intern’s unique Telegram invite link (or export them in bulk) to bridge their phone record to Telegram. As alumni tap Start and finish their survey, the Linked on Telegram progress bar updates in real time.',
    selectors: ['[data-tour="kpi-linked-tg"]', '[data-tour="first-row-deeplink"]'],
    preferredPlacement: 'bottom',
  },
  {
    id: 3,
    title: 'Answer alumni live in Telegram HR Chat',
    description:
      'Whenever alumni message @' +
      BRAND.botUsername +
      ' with questions, they appear under Action Needed and inside your Telegram HR Chat inbox. Reply directly in real time and mark threads resolved—without sharing personal HR phone numbers.',
    selectors: ['[data-tour="kpi-hotline-requests"]'],
    preferredPlacement: 'bottom-left',
    showChatPreview: true,
  },
]

const PADDING = 8

export function OnboardingTour({
  isOpen,
  onSkip,
  onFinish,
  onOpenChat,
}: OnboardingTourProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const [rects, setRects] = useState<SpotlightRect[]>([])
  const [cardPos, setCardPos] = useState<{ top: number; left: number }>({ top: 96, left: 16 })
  const [viewport, setViewport] = useState({ width: 1440, height: 900 })
  const cardRef = useRef<HTMLDivElement | null>(null)

  const currentStep = TOUR_STEPS[stepIndex]

  // Reset back to step 1 whenever the walkthrough opens
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0)
    }
  }, [isOpen])

  // Escape key skips the tour cleanly
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onSkip()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onSkip])

  const measureTargets = useCallback(() => {
    if (!isOpen) return
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth)
    const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight)
    setViewport({ width: vw, height: vh })

    const measured: SpotlightRect[] = []
    for (const selector of currentStep.selectors) {
      const el = document.querySelector<HTMLElement>(selector)
      if (!el) continue
      const box = el.getBoundingClientRect()
      if (box.width === 0 && box.height === 0) continue
      // Skip targets that are completely outside the current viewport (e.g. horizontally scrolled table cells on mobile)
      if (box.right <= 8 || box.left >= vw - 8 || box.bottom <= 8 || box.top >= vh - 8) continue

      const top = Math.max(4, box.top - PADDING)
      const left = Math.max(4, box.left - PADDING)
      const right = Math.min(vw - 4, box.right + PADDING)
      const bottom = Math.min(vh - 4, box.bottom + PADDING)
      if (right <= left || bottom <= top) continue

      measured.push({
        top,
        left,
        width: right - left,
        height: bottom - top,
      })
    }
    setRects(measured)
  }, [isOpen, currentStep])

  // Bring primary target into view cleanly, then measure exact coordinates
  useEffect(() => {
    if (!isOpen) return
    const firstEl = document.querySelector<HTMLElement>(currentStep.selectors[0])
    if (firstEl) {
      const box = firstEl.getBoundingClientRect()
      const outOfView = box.top < 72 || box.bottom > window.innerHeight - 160
      if (outOfView) {
        firstEl.scrollIntoView({ behavior: 'auto', block: 'nearest' })
      }
    }

    measureTargets()
    const rafId = window.requestAnimationFrame(measureTargets)
    const settleTimer = window.setTimeout(measureTargets, 150)

    window.addEventListener('resize', measureTargets)
    window.addEventListener('scroll', measureTargets, true)
    return () => {
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(settleTimer)
      window.removeEventListener('resize', measureTargets)
      window.removeEventListener('scroll', measureTargets, true)
    }
  }, [isOpen, currentStep, measureTargets])

  // Compute viewport-clamped floating card position after measuring targets & card height
  useLayoutEffect(() => {
    if (!isOpen) return
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth)
    const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight)
    const margin = 16
    const cardWidth = Math.min(390, vw - margin * 2)
    const cardHeight = cardRef.current?.offsetHeight ?? (currentStep.showChatPreview ? 340 : 230)

    // On narrow mobile viewports, dock cleanly near the bottom so the target stays visible above
    if (vw < 640) {
      const top = Math.max(margin, vh - cardHeight - margin)
      const left = Math.max(margin, (vw - cardWidth) / 2)
      setCardPos({ top, left })
      return
    }

    const primary = rects[0]
    if (!primary) {
      setCardPos({
        top: Math.max(margin, (vh - cardHeight) / 2),
        left: Math.max(margin, (vw - cardWidth) / 2),
      })
      return
    }

    let left = primary.left
    if (currentStep.preferredPlacement === 'bottom-right') {
      left = primary.left + primary.width - cardWidth
    } else if (currentStep.preferredPlacement === 'bottom-left') {
      left = primary.left
    } else {
      left = primary.left + primary.width / 2 - cardWidth / 2
    }

    // Prefer placing cleanly below the primary spotlight (or to the side if dual-target sits directly underneath)
    let top = primary.top + primary.height + 16
    if (rects.length > 1) {
      const secondary = rects[1]
      // Check if placing to the right of the primary KPI card avoids covering either target
      const rightCandidate = primary.left + primary.width + 20
      if (rightCandidate + cardWidth <= vw - margin) {
        left = rightCandidate
        top = primary.top
      } else if (secondary.top - primary.top - primary.height > cardHeight + 24) {
        top = primary.top + primary.height + 12
      } else {
        top = Math.min(secondary.top + secondary.height + 16, vh - cardHeight - margin)
      }
    } else if (top + cardHeight > vh - margin) {
      // Flip above if not enough space below
      const aboveTop = primary.top - cardHeight - 16
      top = aboveTop >= margin ? aboveTop : vh - cardHeight - margin
    }

    // Clamp strictly inside viewport bounds
    const clampedLeft = Math.max(margin, Math.min(left, vw - cardWidth - margin))
    const clampedTop = Math.max(margin, Math.min(top, vh - cardHeight - margin))
    setCardPos({ top: clampedTop, left: clampedLeft })
  }, [isOpen, rects, currentStep, viewport])

  if (!isOpen) return null

  const isFirst = stepIndex === 0
  const isLast = stepIndex === TOUR_STEPS.length - 1

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Onboarding walkthrough step ${stepIndex + 1} of ${TOUR_STEPS.length}`}
      className="fixed inset-0 z-50"
    >
      {/* Dimmed Backdrop with crisp SVG Cutouts for Highlighted Target(s) */}
      <svg
        className="pointer-events-auto fixed inset-0 h-full w-full"
        width={viewport.width}
        height={viewport.height}
        aria-hidden="true"
      >
        <defs>
          <mask id="internline-tour-spotlight-mask">
            <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
            {rects.map((rect, index) => (
              <rect
                key={`cutout-${index}`}
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx="12"
                ry="12"
                fill="black"
              />
            ))}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.width}
          height={viewport.height}
          fill="rgba(15, 23, 42, 0.55)"
          mask="url(#internline-tour-spotlight-mask)"
        />
      </svg>

      {/* Highlighted Indigo/Purple Rings around Spotlighted Target(s) */}
      {rects.map((rect, index) => (
        <div
          key={`ring-${index}`}
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-[#5B2C83] ring-4 ring-[#4338CA]/30 transition-all duration-200 ease-out"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      ))}

      {/* Compact Viewport-Clamped Floating Walkthrough Card */}
      <div
        ref={cardRef}
        style={{
          top: cardPos.top,
          left: cardPos.left,
          width: Math.min(390, viewport.width - 32),
        }}
        className="fixed z-10 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-2xl transition-all duration-200 ease-out"
      >
        {/* Top Step Indicator */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#5B2C83]/20 bg-[#5B2C83]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#5B2C83]">
            <Sparkles className="h-3 w-3" />
            <span>
              Step {stepIndex + 1} of {TOUR_STEPS.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((step, idx) => (
              <span
                key={step.id}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-[#5B2C83]'
                    : idx < stepIndex
                      ? 'w-2 bg-[#10B981]'
                      : 'w-2 bg-slate-200'
                }`}
              />
            ))}
            <button
              type="button"
              onClick={onSkip}
              aria-label="Close onboarding tour"
              className="ml-1 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Step Headline & Copy */}
        <h2 className="mt-3 text-sm font-semibold tracking-tight text-slate-900">
          {currentStep.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{currentStep.description}</p>

        {/* Step 3 Mini Telegram HR Chat Preview & Direct Jump Link */}
        {currentStep.showChatPreview && (
          <div className="mt-3.5 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <MessageCircle className="h-3.5 w-3.5 text-[#3390EC]" />
                Telegram HR Chat
              </span>
              <span className="font-mono text-[10px] text-[#5B2C83]">@{BRAND.botUsername}</span>
            </div>
            <div className="space-y-1.5 bg-[#E6EEF5] px-3 py-2 text-[11px]">
              <div className="inline-block max-w-[90%] rounded-xl rounded-bl-sm bg-white px-2.5 py-1.5 text-slate-800 shadow-2xs">
                Are Q1 returning internships open yet?
              </div>
              <div className="flex justify-end">
                <div className="inline-flex items-center gap-1 rounded-xl rounded-br-sm bg-[#EEFFDE] px-2.5 py-1.5 text-slate-900 shadow-2xs">
                  <span>Yes! Sending details now.</span>
                  <CheckCheck className="h-3 w-3 text-[#4FAE4E]" />
                </div>
              </div>
            </div>
            <div className="border-t border-[#E2E8F0] bg-white px-3 py-2">
              <button
                type="button"
                onClick={onOpenChat}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#5B2C83]/25 bg-[#5B2C83]/8 px-3 py-1.5 text-[11px] font-semibold text-[#5B2C83] transition-colors hover:bg-[#5B2C83] hover:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Open Telegram HR Chat (@{BRAND.botUsername})
              </button>
            </div>
          </div>
        )}

        {/* Controls Footer: Skip Tour, Back, Next / Finish Tour */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3.5">
          <button
            type="button"
            onClick={onSkip}
            className="cursor-pointer text-xs font-medium text-slate-500 transition-colors hover:text-slate-800"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onFinish}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#5B2C83] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4338CA]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Finish Tour
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1))
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#5B2C83] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4338CA]"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
