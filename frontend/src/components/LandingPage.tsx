import {
  ArrowRight,
  BellRing,
  CheckCheck,
  Copy,
  EyeOff,
  FileSpreadsheet,
  Link2,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { BRAND } from '../config/brand'

interface LandingPageProps {
  onStartOnboarding: () => void
  onOpenDashboard: () => void
}

export function LandingPage({ onStartOnboarding, onOpenDashboard }: LandingPageProps) {
  const sampleDeepLink = `t.me/${BRAND.botUsername}?start=${BRAND.tokenPrefix}dbsv7mwj`

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a
            href="#top"
            className="flex items-center gap-2.5 focus:outline-none"
            aria-label={`${BRAND.appName} home`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5B2C83] text-sm font-semibold tracking-tight text-white shadow-xs">
              IL
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-slate-900">
                {BRAND.appName}
              </span>
              <span className="hidden items-center rounded-md border border-[#5B2C83]/20 bg-[#5B2C83]/8 px-2 py-0.5 text-[11px] font-medium text-[#5B2C83] sm:inline-flex">
                Ex-Intern Telegram Onboarding &amp; Hotline
              </span>
            </div>
          </a>

          <nav
            aria-label="Landing page sections"
            className="hidden items-center gap-6 text-xs font-medium text-slate-600 md:flex"
          >
            <a href="#how-it-works" className="transition-colors hover:text-[#4338CA]">
              How It Works
            </a>
            <a href="#workflow" className="transition-colors hover:text-[#4338CA]">
              Workflow
            </a>
            <a href="#privacy" className="transition-colors hover:text-[#4338CA]">
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={onStartOnboarding}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#5B2C83] px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#4338CA]"
            >
              Start Onboarding
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1280px] px-4 sm:px-6">
        {/* 2-Column Hero Section */}
        <section className="grid grid-cols-1 items-center gap-10 py-12 lg:grid-cols-12 lg:gap-12 lg:py-16">
          {/* Left Hero Copy & CTAs */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-[#ECFDF5] px-3 py-1 text-xs font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span>
                Live Telegram Relay Ready ·{' '}
                <span className="font-mono font-semibold">@{BRAND.botUsername}</span>
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Turn static ex-intern phone lists into an active Telegram talent pipeline
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Import your JC, Polytechnic, and ITE alumni spreadsheets to generate one-tap
              phone-to-Telegram deep-links, track onboarding and survey progress in real time, and
              reply to alumni questions through a shared HR hotline—without ever exposing personal
              HR phone numbers.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#5B2C83] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#4338CA]"
              >
                <Sparkles className="h-4 w-4" />
                Start Interactive Onboarding
              </button>

              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                Skip to Dashboard
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                PDPA phone masking by default
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#4338CA]" />
                Works with .xlsx, .xls &amp; .csv
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="h-3.5 w-3.5 text-[#5B2C83]" />
                3-step guided walkthrough
              </span>
            </div>
          </div>

          {/* Right Compact Visual Preview Card (KPIs + Mini Telegram HR Chat) */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-sm sm:p-5">
              {/* Preview Top Bar */}
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#5B2C83] text-[10px] font-semibold text-white">
                    IL
                  </span>
                  <span className="text-xs font-semibold text-slate-900">
                    Cohort Overview &amp; Live Hotline Preview
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Live
                </span>
              </div>

              {/* Mini KPI Row */}
              <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between text-[10px] font-medium text-slate-500">
                    <span>Total Cohort</span>
                    <Users className="h-3 w-3 text-slate-400" />
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    25
                  </div>
                  <p className="text-[10px] text-slate-500">valid contacts</p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between text-[10px] font-medium text-slate-500">
                    <span>Linked on TG</span>
                    <Send className="h-3 w-3 text-[#5B2C83]" />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      60%
                    </span>
                    <span className="font-mono text-[10px] text-[#5B2C83]">15/25</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full w-3/5 rounded-full bg-[#5B2C83]" />
                  </div>
                </div>

                <div className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/[0.03] p-3">
                  <div className="flex items-center justify-between text-[10px] font-medium text-slate-600">
                    <span>Hotline</span>
                    <BellRing className="h-3 w-3 text-[#DC2626]" />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      3
                    </span>
                    <span className="rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-white uppercase">
                      Action Needed
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500">open replies</p>
                </div>
              </div>

              {/* Mini Masked Roster Row Snippet */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">Aisha Binte Rahman</span>
                    <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-800">
                      Polytechnic
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-500">
                    <span>+65 9*** 3810</span>
                    <span>·</span>
                    <span className="truncate text-[#4338CA]">{sampleDeepLink}</span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-slate-700">
                  <Copy className="h-3 w-3 text-[#5B2C83]" />
                  Copy
                </span>
              </div>

              {/* Mini Telegram HR Chat Preview Card */}
              <div className="mt-3 overflow-hidden rounded-xl border border-[#E2E8F0]">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#65AADD] text-[10px] font-semibold text-white">
                      MT
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Marcus Tan Wei Jie</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        via @{BRAND.botUsername} · +65 9*** 4409
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                    HR Hotline
                  </span>
                </div>

                <div
                  className="space-y-2 bg-[#E6EEF5] px-3 py-3 text-xs"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(51, 144, 236, 0.08) 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }}
                >
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-[#FFFFFF] px-3 py-2 text-slate-800 shadow-2xs">
                      <p className="text-[11px] leading-relaxed">
                        Hi HR! I finish NS in November — can I apply for a returning internship?
                      </p>
                      <span className="mt-0.5 block text-right text-[9px] text-slate-400">
                        10:24 AM
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#EEFFDE] px-3 py-2 text-slate-900 shadow-2xs">
                      <p className="text-[11px] leading-relaxed">
                        Welcome back Marcus! Yes, our Q1 Engineering intake opens next month.
                      </p>
                      <span className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-[#4FAE4E]">
                        10:26 AM
                        <CheckCheck className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Card Feature Strip (How It Works) */}
        <section id="how-it-works" className="scroll-mt-20 border-t border-[#E2E8F0] py-12">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-wider text-[#5B2C83] uppercase">
              How It Works
            </span>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
              Built for Singapore HR teams reconnecting with past interns
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* Feature 1 */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5B2C83]/10 text-[#5B2C83]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                .xlsx / .csv Roster Import &amp; Phone Masking
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Drop in any existing HR spreadsheet. Mobile numbers are cleaned to{' '}
                <span className="font-mono text-slate-800">+65</span>, duplicates and errors are
                flagged automatically, and numbers stay masked as{' '}
                <span className="font-mono text-slate-800">+65 9*** 3810</span> by default.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4338CA]/10 text-[#4338CA]">
                <Link2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                Tokenized Telegram Deep-Links &amp; Progress Tracking
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Every contact gets a unique one-tap invite link (
                <span className="font-mono text-[#4338CA]">
                  t.me/{BRAND.botUsername}?start=...
                </span>
                ) so alumni link their Telegram account in one click while HR monitors linkage and
                survey completion rates.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#10B981]">
                <MessageCircle className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                Real-Time Telegram HR Hotline Inbox
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                When alumni message{' '}
                <span className="font-mono text-slate-800">@{BRAND.botUsername}</span> with role or
                timing questions, threads arrive live in a familiar Telegram-style inbox where HR
                replies and marks tickets resolved cleanly.
              </p>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section id="workflow" className="scroll-mt-20 border-t border-[#E2E8F0] py-12">
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold tracking-wider text-[#4338CA] uppercase">
                  Workflow
                </span>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
                  From static spreadsheet to live Telegram conversations in 3 steps
                </h2>
              </div>
              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#5B2C83] hover:text-[#4338CA]"
              >
                Try the 3-step walkthrough
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: 'Upload Your Cohort List',
                  desc: 'Import your .xlsx or .csv file or load the 25-intern sample cohort. Numbers are verified, deduplicated, and masked automatically.',
                },
                {
                  step: '02',
                  title: 'Copy or Export Invite Links',
                  desc: 'Share personalized Telegram deep-links via SMS, WhatsApp, or email and watch linked percentages climb on the live KPI bar.',
                },
                {
                  step: '03',
                  title: 'Answer Alumni Questions Live',
                  desc: 'Open the Telegram HR Chat page whenever alumni reach out, reply under the official bot identity, and mark conversations resolved.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <span className="font-mono text-xs font-semibold text-[#5B2C83]">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy Section */}
        <section id="privacy" className="scroll-mt-20 border-t border-[#E2E8F0] py-12">
          <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-emerald-700 uppercase">
                <Lock className="h-3.5 w-3.5 text-[#10B981]" />
                Privacy &amp; PDPA Safeguards
              </span>
              <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900">
                Designed to protect alumni contact data and HR privacy from day one
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Phone numbers are masked by default across the dashboard, HR coordinators reply
                exclusively through{' '}
                <span className="font-mono text-slate-800">@{BRAND.botUsername}</span> rather than
                personal mobile numbers, and any alumni can opt out instantly by sending{' '}
                <span className="font-mono text-slate-800">/stop</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:col-span-5">
              <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#5B2C83]" />
                <div>
                  <p className="font-semibold text-slate-800">Default Masking</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">+65 9*** 3810</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                <div>
                  <p className="font-semibold text-slate-800">Instant Opt-Out</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">/stop halts replies</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF] py-6">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-[#5B2C83] text-[10px] font-semibold text-white">
              IL
            </span>
            <span className="font-medium text-slate-700">{BRAND.appName}</span>
            <span>·</span>
            <span>Ex-Intern Telegram Onboarding &amp; Hotline</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onStartOnboarding}
              className="cursor-pointer font-medium text-[#5B2C83] hover:underline"
            >
              Start Onboarding
            </button>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="cursor-pointer font-medium text-slate-600 hover:text-slate-900"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
