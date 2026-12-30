import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { LANE_LABELS } from '../../constants/traffic';
import { APP_ROUTES, getDashboardEntryRoute } from '../../lib/appRoutes';
import {
  API_ENDPOINT_GROUPS,
  API_ENDPOINTS,
  CORE_ACTION_TRACES,
  DOCS_CHAPTERS,
  ER_LEGEND_ITEMS,
  FAILURE_PLAYBOOK,
  FAQ_ITEMS,
  GOLDEN_CYCLE,
  OPERATOR_GUIDE_CARDS,
  OPERATOR_ROLES_MATRIX,
  PCU_VISUAL_WEIGHTS,
  TABLE_DATA_FLOW,
  TIMING_KNOBS_GUIDE,
  WS_EVENTS,
  resolveDocsChapterId,
  verifyGoldenCycleMath,
} from '../../lib/docsManualData';
import LandingFooter from '../landing/LandingFooter';
import LandingNavbar from '../landing/LandingNavbar';
import DocsErDiagram from './DocsErDiagram';

const METHOD_TEXT_TONE = Object.freeze({
  GET: 'text-info',
  POST: 'text-accent',
  PUT: 'text-signal-amber-text',
  DELETE: 'text-signal-red-text',
});

const ROLE_TEXT_TONE = Object.freeze({
  Public: 'text-secondary',
  'Public*': 'text-secondary',
  'Officer / Admin': 'text-info',
  'Admin Only': 'text-signal-amber-text',
});

const KNOB_DOT_TONE = Object.freeze({
  neutral: 'bg-line/55',
  amber: 'bg-signal-amber',
  red: 'bg-signal-red',
  green: 'bg-signal-green',
  info: 'bg-info',
});

const PLAYBOOK_STATUS_TONE = Object.freeze({
  amber: 'text-signal-amber-text',
  info: 'text-info',
  red: 'text-signal-red-text',
  accent: 'text-accent',
});

const LANE_BAR_SEGMENT_TONE = Object.freeze({
  east: 'bg-accent',
  north: 'bg-info',
  south: 'bg-signal-amber',
  west: 'bg-hw-trace-red',
});

const LANE_LEGEND_DOT_TONE = Object.freeze({
  east: 'bg-accent',
  north: 'bg-info',
  south: 'bg-signal-amber',
  west: 'bg-hw-trace-red',
});

function getScrollBehavior() {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto';
  }
  return 'smooth';
}

function getInitialChapterId() {
  if (typeof window === 'undefined') return DOCS_CHAPTERS[0].id;
  return resolveDocsChapterId(window.location.hash);
}

async function copyTextSafely(text) {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function DocsRackEar({ side }) {
  const isLeft = side === 'left';
  return (
    <div
      aria-hidden="true"
      className={`hidden sm:flex w-7 md:w-8 shrink-0 flex-col items-center justify-between py-4 border border-line/25 hw-rack-ear ${
        isLeft
          ? 'rounded-l-2xl border-r-hw-oled'
          : 'rounded-r-2xl border-l-hw-oled'
      }`}
    >
      <span className="h-2 w-2 rounded-full hw-rack-rivet" />
      <div className="flex flex-col items-center gap-3">
        <span className="h-5 w-2 rounded-full border border-line/25 hw-rack-slot" />
        <span className="h-5 w-2 rounded-full border border-line/25 hw-rack-slot" />
      </div>
      <span className="h-2 w-2 rounded-full hw-rack-rivet" />
    </div>
  );
}

/**
 * Shared doc_theme01.png vertical stepper row:
 * - 32px outlined green circle on the left rail
 * - 1px vertical connector line ending in a subtle downward chevron tip
 *   ONLY between steps (never dangling below the final step)
 */
function EditorialStep({ stepNumber, isLast, children }) {
  return (
    <div className="flex gap-4 sm:gap-5">
      <div className="flex w-8 shrink-0 flex-col items-center">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent/60 bg-hw-oled/40 font-mono text-xs font-semibold text-accent">
          {stepNumber}
        </span>
        {!isLast && (
          <div
            aria-hidden="true"
            className="mt-2 flex flex-1 flex-col items-center pb-1"
          >
            <span className="w-px flex-1 bg-line/25" />
            <svg
              viewBox="0 0 10 6"
              width="10"
              height="6"
              className="-mt-px shrink-0 text-muted"
            >
              <path
                d="M1 1L5 5L9 1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}
      </div>

      <div className={`min-w-0 flex-1 ${isLast ? '' : 'pb-10'}`}>
        {children}
      </div>
    </div>
  );
}

function CodeOledBlock({ label, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextSafely(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="overflow-hidden rounded-lg bg-hw-oled">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 px-4 py-2.5">
        <span className="min-w-0 break-words font-mono text-xs text-secondary">
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-accent transition hover:text-primary"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="ops-scroll overflow-x-auto p-4 font-mono text-xs leading-relaxed text-primary">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ChapterManual() {
  const greenPoolKnob = TIMING_KNOBS_GUIDE.find((k) => k.id === 'green-pool');

  return (
    <div className="space-y-10">
      {/* 1. Open Hairline-Divided Roles Ledger */}
      <section aria-labelledby="ch1-roles-heading" className="space-y-4">
        <div className="space-y-1.5">
          <h3
            id="ch1-roles-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Role access matrix
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            GreenWave AI separates public visitors, shift officers, and system
            administrators using JWT role guards on every protected action.
          </p>
        </div>

        <div className="ops-scroll overflow-x-auto">
          <table className="w-full min-w-[580px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line/20 font-mono text-[11px] uppercase tracking-wider text-muted">
                <th scope="col" className="py-3 pr-6">
                  Role
                </th>
                <th scope="col" className="py-3 pr-6">
                  Access scope
                </th>
                <th scope="col" className="py-3 pr-6">
                  Live control
                </th>
                <th scope="col" className="py-3">
                  Admin calibration
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/15 text-sm">
              {OPERATOR_ROLES_MATRIX.map((row) => (
                <tr key={row.role} className="align-top">
                  <th
                    scope="row"
                    className="whitespace-nowrap py-3.5 pr-6 font-semibold text-primary"
                  >
                    <div>{row.role}</div>
                    <div className="mt-0.5 font-mono text-[11px] font-normal text-muted">
                      {row.badge}
                    </div>
                  </th>
                  <td className="py-3.5 pr-6 leading-relaxed text-secondary">
                    {row.accessScope}
                  </td>
                  <td className="py-3.5 pr-6 leading-relaxed text-secondary">
                    {row.liveControl}
                  </td>
                  <td className="py-3.5 leading-relaxed text-secondary">
                    {row.adminCalibration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. How Cycle, Yellow, All-Red, Min Green & Max Green Work Together */}
      <section
        aria-labelledby="ch1-knobs-heading"
        className="space-y-6 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <h3
            id="ch1-knobs-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            How Cycle, Yellow, All-Red, Min Green &amp; Max Green work together
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Every full cycle gives all 4 approaches one turn in priority order.
            Each turn always runs Green, then Yellow warning, then a brief
            All-Red safety gap.
          </p>
        </div>

        {/* Single Recessed Visual Cycle Anatomy Tray (zero inner boxes) */}
        <div className="space-y-4 rounded-lg bg-hw-oled p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-accent">
              1 full cycle = 4 sequential turns
            </span>
            <span className="font-mono text-xs text-muted">
              Green + Yellow + All-Red per turn
            </span>
          </div>

          <div
            className="grid grid-cols-4 gap-2"
            role="img"
            aria-label="Four sequential lane turns making up one complete signal cycle"
          >
            {['Turn 1', 'Turn 2', 'Turn 3', 'Turn 4'].map((label) => (
              <div key={label} className="space-y-1.5">
                <div className="flex h-3 w-full overflow-hidden rounded-sm bg-hw-chassis">
                  <span className="h-full w-[76%] bg-signal-green/85" />
                  <span className="h-full w-[16%] bg-signal-amber/90" />
                  <span className="h-full w-[8%] bg-signal-red/85" />
                </div>
                <span className="block font-mono text-[11px] text-muted">
                  {label}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-line/15 pt-4">
            <p className="font-mono text-[11px] text-muted">
              Inside one lane turn (example: 90 s North phase)
            </p>
            <div
              className="flex h-4 w-full overflow-hidden rounded-sm bg-hw-chassis"
              role="img"
              aria-label="Single lane turn split into Green 84 seconds, Yellow 4 seconds, and All-Red 2 seconds"
            >
              <span
                style={{ width: '93.3%' }}
                title="Green: 84s"
                className="h-full bg-signal-green/85"
              />
              <span
                style={{ width: '4.5%' }}
                title="Yellow: 4s"
                className="h-full bg-signal-amber/90"
              />
              <span
                style={{ width: '2.2%' }}
                title="All-Red: 2s"
                className="h-full bg-signal-red/85"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-secondary">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-signal-green"
                />
                <strong className="font-semibold text-primary">Green</strong>
                <span className="font-mono text-muted">15 s – 120 s adaptive</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-signal-amber"
                />
                <strong className="font-semibold text-primary">Yellow</strong>
                <span className="font-mono text-muted">4 s warning</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-signal-red"
                />
                <strong className="font-semibold text-primary">All-Red</strong>
                <span className="font-mono text-muted">2 s full stop</span>
              </span>
            </div>
          </div>
        </div>

        {/* Open KPI Comparison (84s Fast Demo vs 300s Standard Default — zero mini-boxes) */}
        {greenPoolKnob?.examples && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {greenPoolKnob.examples.map((ex) => (
              <div key={ex.label}>
                <p className="text-xs text-muted">{ex.label}</p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-primary">
                  {ex.cycle}{' '}
                  <span className="text-muted">→</span>{' '}
                  <span className="text-accent">{ex.pool}</span>
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  after reserving {ex.clearance} (4 × 6 s)
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Hairline-Divided List of the 5 Timing Knobs */}
        <div className="divide-y divide-line/15">
          {TIMING_KNOBS_GUIDE.map((knob) => (
            <div key={knob.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      KNOB_DOT_TONE[knob.tone] || KNOB_DOT_TONE.neutral
                    }`}
                  />
                  <h4 className="text-[15px] font-semibold text-primary">
                    {knob.uiLabel}
                  </h4>
                  <span className="font-mono text-xs text-muted">
                    {knob.key}
                  </span>
                </div>
                <span className="font-mono text-xs text-accent">
                  {knob.example}
                </span>
              </div>
              <p className="mt-1.5 max-w-2xl text-[15px] leading-7 text-secondary">
                {knob.summary}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Six Operational Steps — Exact doc_theme01.png Vertical Numbered Stepper */}
      <section
        aria-labelledby="ch1-steps-heading"
        className="space-y-6 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <h3
            id="ch1-steps-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Operational workflow
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Step-by-step shift sequence from sign-in and live monitoring through
            emergency override and audit review.
          </p>
        </div>

        <div>
          {OPERATOR_GUIDE_CARDS.map((card, index) => (
            <EditorialStep
              key={card.step}
              stepNumber={index + 1}
              isLast={index === OPERATOR_GUIDE_CARDS.length - 1}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-lg font-semibold tracking-tight text-primary">
                    {card.title}
                  </h4>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {card.tag}
                  </span>
                </div>

                <ul className="max-w-2xl space-y-2 text-[15px] leading-7 text-secondary">
                  {card.bullets.map((bullet) => (
                    <li key={bullet.lead} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/80"
                      />
                      <span>
                        <strong className="font-semibold text-primary">
                          {bullet.lead}
                        </strong>{' '}
                        {bullet.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </EditorialStep>
          ))}
        </div>
      </section>
    </div>
  );
}

function ChapterDataFlow() {
  const payloadGroupId = useId();
  const [openPayloads, setOpenPayloads] = useState(() => new Set());

  const allExpanded = openPayloads.size === GOLDEN_CYCLE.handoffSteps.length;

  const togglePayload = (step) => {
    setOpenPayloads((prev) => {
      const next = new Set(prev);
      if (next.has(step)) {
        next.delete(step);
      } else {
        next.add(step);
      }
      return next;
    });
  };

  const toggleAllPayloads = () => {
    if (allExpanded) {
      setOpenPayloads(new Set());
    } else {
      setOpenPayloads(
        new Set(GOLDEN_CYCLE.handoffSteps.map((item) => item.step))
      );
    }
  };

  return (
    <div className="space-y-10">
      {/* 1. Three Core End-to-End Action Traces — Open Hairline-Divided Rows */}
      <section aria-labelledby="ch2-traces-heading" className="space-y-4">
        <div className="space-y-1.5">
          <h3
            id="ch2-traces-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            3 core end-to-end action traces
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Exact route, module, database table, and UI destination chain for
            every major control deck action.
          </p>
        </div>

        <div className="divide-y divide-line/15">
          {CORE_ACTION_TRACES.map((trace) => (
            <div key={trace.id} className="space-y-2.5 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[15px] font-semibold text-primary">
                  {trace.label}
                </span>
                <span className="font-mono text-xs text-muted">
                  {trace.role}
                </span>
              </div>

              <div className="min-w-0 rounded-lg bg-hw-oled px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-xs leading-relaxed">
                  {trace.nodes.map((node, idx) => (
                    <span
                      key={`${trace.id}-${idx}`}
                      className="inline-flex min-w-0 max-w-full items-center gap-2"
                    >
                      <span className="min-w-0 break-words [overflow-wrap:anywhere] text-primary/90">
                        {node}
                      </span>
                      {idx < trace.nodes.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="shrink-0 text-accent"
                        >
                          →
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Exact doc_theme01.png 6-Step Vertical Numbered Stepper */}
      <section
        aria-labelledby="ch2-golden-heading"
        className="space-y-8 border-t border-line/15 pt-10"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="space-y-1.5">
            <h3
              id="ch2-golden-heading"
              className="text-lg font-semibold tracking-tight text-primary"
            >
              Golden Cycle walkthrough (6 handoffs)
            </h3>
            <p className="max-w-2xl text-[15px] leading-7 text-secondary">
              One concrete snapshot (East 62.0 PCU, North 30.5, South 20.5, West
              4.0) traced verbatim from MP4 frames to live signal lenses.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleAllPayloads}
            className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-accent transition hover:text-primary"
          >
            {allExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {allExpanded ? 'Collapse all payloads' : 'Expand all payloads'}
            </span>
          </button>
        </div>

        <div>
          {GOLDEN_CYCLE.handoffSteps.map((step, index) => {
            const isLast = index === GOLDEN_CYCLE.handoffSteps.length - 1;
            const isOpen = openPayloads.has(step.step);
            const panelId = `${payloadGroupId}-step-${step.step}`;
            const fromLines = step.handoff.fromLines || [step.handoff.from];
            const toLines = step.handoff.toLines || [step.handoff.to];

            return (
              <EditorialStep
                key={step.step}
                stepNumber={index + 1}
                isLast={isLast}
              >
                <div className="space-y-5">
                  {/* Title + Prose */}
                  <div className="space-y-2">
                    <h4 className="text-lg font-semibold tracking-tight text-primary">
                      {step.title}
                    </h4>
                    <p className="max-w-2xl text-[15px] leading-7 text-secondary">
                      {step.processSummary}
                    </p>
                  </div>

                  {/* Open 3-Column KPI Row (ZERO boxes) */}
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                    {step.highlights.map((hl) => (
                      <div key={hl.label} className="min-w-0">
                        <p className="text-xs text-muted">{hl.label}</p>
                        <p className="mt-0.5 text-lg font-semibold tabular-nums text-primary">
                          {hl.value}
                        </p>
                        {hl.subtext && (
                          <p className="mt-0.5 text-xs text-muted">
                            {hl.subtext}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Single Recessed Handoff Tray (bg-hw-oled, NO outer border, NO inner boxes) */}
                  <div className="rounded-lg bg-hw-oled p-5">
                    <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1.35fr)_auto_minmax(0,1fr)_auto_minmax(0,1.1fr)]">
                      <div className="min-w-0 space-y-1.5">
                        <p className="text-xs font-semibold text-info">From</p>
                        <div className="space-y-0.5 font-mono text-[11px] leading-relaxed text-primary/90">
                          {fromLines.map((line) => (
                            <p
                              key={line}
                              className="break-words [overflow-wrap:anywhere]"
                            >
                              {line}
                            </p>
                          ))}
                        </div>
                      </div>

                      <div
                        aria-hidden="true"
                        className="flex justify-start md:justify-center"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-hw-keycap text-muted">
                          <ArrowRight className="hidden h-3.5 w-3.5 md:block" />
                          <ArrowDown className="h-3.5 w-3.5 md:hidden" />
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <p className="text-xs font-semibold text-accent">
                          Data passed
                        </p>
                        <p className="break-words text-xs leading-relaxed text-primary/90">
                          {step.handoff.dataPassed}
                        </p>
                      </div>

                      <div
                        aria-hidden="true"
                        className="flex justify-start md:justify-center"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-hw-keycap text-muted">
                          <ArrowRight className="hidden h-3.5 w-3.5 md:block" />
                          <ArrowDown className="h-3.5 w-3.5 md:hidden" />
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <p className="text-xs font-semibold text-signal-amber-text">
                          To
                        </p>
                        <div className="space-y-0.5 font-mono text-[11px] leading-relaxed text-primary/90">
                          {toLines.map((line) => (
                            <p
                              key={line}
                              className="break-words [overflow-wrap:anywhere]"
                            >
                              {line}
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>

                    {!isLast && (
                      <div className="mt-4 flex justify-end">
                        <span className="font-mono text-[11px] text-muted">
                          Next: Step {index + 2} ↓
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Borderless Metadata Rows (ZERO pills, ZERO borders) */}
                  <div className="space-y-2 text-xs">
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
                      <span className="text-muted">Backend and ML</span>
                      <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-secondary">
                        {step.backendFiles.map((file) => (
                          <span
                            key={file}
                            className="break-words [overflow-wrap:anywhere]"
                          >
                            {file}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
                      <span className="text-muted">Frontend UI</span>
                      <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-info">
                        {step.frontendPages.map((page) => (
                          <span
                            key={page}
                            className="break-words [overflow-wrap:anywhere]"
                          >
                            {page}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Plain Inline Expand Toggle (NO button border box) */}
                  <div>
                    <button
                      type="button"
                      onClick={() => togglePayload(step.step)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-accent transition hover:text-primary"
                    >
                      <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                      <span>
                        {isOpen
                          ? 'Hide JSON / code payload'
                          : 'Inspect exact JSON / code payload'}
                      </span>
                    </button>

                    {isOpen && (
                      <div id={panelId} className="mt-3">
                        <CodeOledBlock
                          label={step.outputLabel}
                          code={step.outputJson}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </EditorialStep>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ErSwatch({ id }) {
  if (id === 'hard-fk') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 84 14"
        width="84"
        height="14"
        className="text-accent"
      >
        <circle cx="5" cy="7" r="3" fill="currentColor" />
        <line
          x1="8"
          y1="7"
          x2="75"
          y2="7"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M71 3L78 7L71 11"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === 'logical-link') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 84 14"
        width="84"
        height="14"
        className="text-info"
      >
        <circle cx="5" cy="7" r="3" fill="currentColor" />
        <line
          x1="8"
          y1="7"
          x2="75"
          y2="7"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <path
          d="M71 3L78 7L71 11"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <span className="font-mono text-sm font-semibold tracking-wider text-primary">
      1 : N
    </span>
  );
}

function ChapterDatabase() {
  return (
    <div className="space-y-10">
      {/* Existing Clean ER Diagram Preserved Untouched */}
      <DocsErDiagram />

      {/* Section 1: Open Hairline-Divided Line & Cardinality Legend */}
      <section
        aria-labelledby="ch3-lines-heading"
        className="space-y-6 border-t border-line/15 pt-10"
      >
        <h3
          id="ch3-lines-heading"
          className="text-lg font-semibold tracking-tight text-primary"
        >
          How to read the lines &amp; 1 : N cardinality
        </h3>

        <div className="divide-y divide-line/15">
          {ER_LEGEND_ITEMS.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-1 gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-start sm:gap-6"
            >
              <div className="flex items-center pt-1">
                <ErSwatch id={item.id} />
              </div>
              <div className="min-w-0 space-y-1">
                <h4 className="text-[15px] font-semibold text-primary">
                  {item.title}
                </h4>
                <p className="max-w-2xl text-[15px] leading-7 text-secondary">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Quiet Left-Accent Callout (zero 4-sided box) */}
        <div className="max-w-2xl border-l-2 border-accent py-1 pl-4">
          <h4 className="text-[15px] font-semibold text-primary">
            Why is <span className="font-mono text-accent">users</span> only
            connected to{' '}
            <span className="font-mono text-accent">override_logs</span>?
          </h4>
          <p className="mt-1.5 text-[15px] leading-7 text-secondary">
            Manual emergency overrides bypass automatic signal timings, so every
            row in{' '}
            <span className="font-mono text-primary">override_logs</span> must
            prove which human officer acted (and{' '}
            <span className="font-mono text-primary">ON DELETE RESTRICT</span>{' '}
            prevents deleting an account with audit history). By contrast,{' '}
            <span className="font-mono text-primary">cycle_logs</span> stores
            automated ML outputs and{' '}
            <span className="font-mono text-primary">junction_configs</span>{' '}
            holds the shared junction rule set.
          </p>
        </div>
      </section>

      {/* Section 2: Borderless Data Movement Ledger */}
      <section
        aria-labelledby="ch3-movement-heading"
        className="space-y-4 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <h3
            id="ch3-movement-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Where data goes (Page / API → Table → Page)
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Each PostgreSQL table maps cleanly to the dashboard actions that
            write it and the live views that read it back.
          </p>
        </div>

        <div className="ops-scroll overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line/20 font-mono text-[11px] uppercase tracking-wider text-muted">
                <th scope="col" className="py-3 pr-5">
                  Who writes here
                </th>
                <th scope="col" className="py-3 pr-5">
                  → Table
                </th>
                <th scope="col" className="py-3 pr-5">
                  What gets stored
                </th>
                <th scope="col" className="py-3">
                  → Who reads it
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/15 text-sm">
              {TABLE_DATA_FLOW.map((row) => (
                <tr key={row.table} className="align-top">
                  <td className="py-4 pr-5 leading-relaxed text-primary">
                    {row.whoWrites}
                  </td>
                  <th
                    scope="row"
                    className="whitespace-nowrap py-4 pr-5 font-mono text-xs font-semibold text-accent"
                  >
                    <span aria-hidden="true" className="mr-1.5 text-muted">
                      →
                    </span>
                    {row.table}
                  </th>
                  <td className="py-4 pr-5 leading-relaxed text-secondary">
                    {row.whatStored}
                  </td>
                  <td className="py-4 leading-relaxed text-secondary">
                    <span aria-hidden="true" className="mr-1.5 text-muted">
                      →
                    </span>
                    {row.whoReads}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ChapterMath({ mathResult }) {
  const proofPanelId = useId();
  const [showProof, setShowProof] = useState(false);

  const maxWeight = 3.5;
  const northSampleCorner = GOLDEN_CYCLE.northZoneNormalized[0];
  const northCorner1080p = [
    Math.round(northSampleCorner[0] * 1920),
    Math.round(northSampleCorner[1] * 1080),
  ];

  const clearancePct =
    (mathResult.clearanceTotal / GOLDEN_CYCLE.timingConfig.cycle_seconds) * 100;
  const greenPoolPct =
    (mathResult.greenPool / GOLDEN_CYCLE.timingConfig.cycle_seconds) * 100;

  return (
    <div className="space-y-10">
      {/* 1. Vehicle Weights (PCU) Visual Bar Chart */}
      <section aria-labelledby="ch4-pcu-heading" className="space-y-5">
        <div className="space-y-1.5">
          <span className="font-mono text-xs text-accent">
            01 // Passenger Car Units (PCU)
          </span>
          <h3
            id="ch4-pcu-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Vehicle weights instead of raw counts
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            One truck takes roughly 3.5× the road space and start-up time of a
            car, so each class multiplies into a fair PCU demand score.
          </p>
        </div>

        <div className="space-y-3 rounded-lg bg-hw-oled p-5">
          {PCU_VISUAL_WEIGHTS.map((item) => {
            const widthPct = Math.max(6, (item.weight / maxWeight) * 100);
            return (
              <div
                key={item.key}
                className="grid grid-cols-[96px_1fr_48px] items-center gap-3"
              >
                <span className="text-sm font-medium text-primary">
                  {item.label}
                </span>
                <div className="h-3 w-full overflow-hidden rounded-full bg-hw-chassis">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className={`h-full rounded-full ${
                      item.weight >= 3.0
                        ? 'bg-signal-amber'
                        : item.weight >= 1.0
                        ? 'bg-accent'
                        : 'bg-info'
                    }`}
                  />
                </div>
                <span className="text-right font-mono text-xs font-semibold tabular-nums text-primary">
                  {item.weight.toFixed(1)}×
                </span>
              </div>
            );
          })}
        </div>

        {/* Open 5-Column Golden Cycle PCU KPI Strip (ZERO mini-boxes) */}
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-5">
          {mathResult.priorityOrder.map((lane) => (
            <div key={lane}>
              <p className="text-xs text-muted">{LANE_LABELS[lane]}</p>
              <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-primary">
                {mathResult.pcuScores[lane].toFixed(1)}
              </p>
              <p className="mt-0.5 text-xs text-muted">PCU</p>
            </div>
          ))}
          <div>
            <p className="text-xs text-accent">Total demand</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-primary">
              {mathResult.totalPcu.toFixed(1)}
            </p>
            <p className="mt-0.5 text-xs text-muted">PCU across 4 lanes</p>
          </div>
        </div>
      </section>

      {/* 2. Normalized 0.0-1.0 Waiting Zones */}
      <section
        aria-labelledby="ch4-zones-heading"
        className="space-y-5 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <span className="font-mono text-xs text-accent">
            02 // Resolution independence
          </span>
          <h3
            id="ch4-zones-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Normalized 0.0–1.0 waiting zones
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Storing polygon corners as fractions between 0.0 and 1.0 keeps one
            saved waiting box accurate across 720p cameras, 1080p streams, and
            browser previews.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted">Saved North corner P0</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-accent">
              ({northSampleCorner[0]}, {northSampleCorner[1]})
            </p>
            <p className="mt-0.5 text-xs text-muted">normalized [0.0 – 1.0]</p>
          </div>
          <div>
            <p className="text-xs text-muted">Scaled to 1280 × 720</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-primary">
              ({GOLDEN_CYCLE.northZonePixels720p[0][0]},{' '}
              {GOLDEN_CYCLE.northZonePixels720p[0][1]}) px
            </p>
            <p className="mt-0.5 text-xs text-muted">720p camera frame</p>
          </div>
          <div>
            <p className="text-xs text-muted">Scaled to 1920 × 1080</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-info">
              ({northCorner1080p[0]}, {northCorner1080p[1]}) px
            </p>
            <p className="mt-0.5 text-xs text-muted">1080p stream frame</p>
          </div>
        </div>
      </section>

      {/* 3. Green Pool Split Bar (300s Cycle) */}
      <section
        aria-labelledby="ch4-pool-heading"
        className="space-y-5 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <span className="font-mono text-xs text-accent">
            03 // Mandatory clearance &amp; Green Pool
          </span>
          <h3
            id="ch4-pool-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Green Pool split bar (300 s default cycle)
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Clearance time is reserved upfront before any green seconds are
            assigned. Keeping{' '}
            <span className="font-mono text-primary">
              60 s &lt;= 276 s &lt;= 480 s
            </span>{' '}
            guarantees every lane fits safely within its 15 s–120 s bounds.
          </p>
        </div>

        <div className="space-y-3 rounded-lg bg-hw-oled p-5">
          <div
            className="flex h-5 w-full overflow-hidden rounded-sm bg-hw-chassis"
            role="img"
            aria-label="300 second cycle split into 24 seconds mandatory clearance and 276 seconds green pool"
          >
            <span
              style={{ width: `${clearancePct}%` }}
              title="Mandatory clearance: 24 s (8%)"
              className="h-full bg-signal-amber"
            />
            <span
              style={{ width: `${greenPoolPct}%` }}
              title="Green pool: 276 s (92%)"
              className="h-full bg-signal-green/85"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="inline-flex items-center gap-2 text-secondary">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-signal-amber"
                />
                <strong className="font-semibold text-primary">
                  {mathResult.clearanceTotal} s clearance
                </strong>
                <span className="font-mono text-xs text-muted">
                  (4 × 6 s · 8%)
                </span>
              </span>
              <span className="inline-flex items-center gap-2 text-secondary">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-signal-green"
                />
                <strong className="font-semibold text-primary">
                  {mathResult.greenPool} s Green Pool
                </strong>
                <span className="font-mono text-xs text-muted">(92%)</span>
              </span>
            </div>

            <span className="font-mono text-xs font-medium text-accent">
              Bounds valid: {mathResult.minRequired} s &lt;={' '}
              {mathResult.greenPool} s &lt;= {mathResult.maxAllowed} s
            </span>
          </div>
        </div>
      </section>

      {/* 4. 4-Lane Green Split Stacked Bar + 3 Plain Steps + Inline Proof Toggle */}
      <section
        aria-labelledby="ch4-split-heading"
        className="space-y-5 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <span className="font-mono text-xs text-accent">
            04 // Adaptive allocation &amp; clamping
          </span>
          <h3
            id="ch4-split-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            How the 276 s Green Pool splits across 4 lanes
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Heavy approaches get priority without starving quiet side streets.
            Out-of-bounds lanes lock at their safety limit and redistribute the
            remaining green seconds cleanly.
          </p>
        </div>

        <div className="space-y-4 rounded-lg bg-hw-oled p-5">
          <div
            className="flex h-6 w-full overflow-hidden rounded-sm bg-hw-chassis"
            role="img"
            aria-label="276 second green pool split: East 120 seconds max, North 84 seconds, South 57 seconds, West 15 seconds min"
          >
            {mathResult.priorityOrder.map((lane) => {
              const greenS = mathResult.greens[lane];
              const pct = (greenS / mathResult.greenPool) * 100;
              return (
                <span
                  key={lane}
                  style={{ width: `${pct}%` }}
                  title={`${LANE_LABELS[lane]}: ${greenS} s (${pct.toFixed(1)}%)`}
                  className={`h-full border-r border-hw-oled/80 last:border-r-0 ${
                    LANE_BAR_SEGMENT_TONE[lane]
                  }`}
                />
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1 sm:grid-cols-4">
            {mathResult.priorityOrder.map((lane, idx) => {
              const greenS = mathResult.greens[lane];
              const clampState = mathResult.clamped[lane];
              return (
                <div key={lane} className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-2.5 w-2.5 shrink-0 rounded-sm ${LANE_LEGEND_DOT_TONE[lane]}`}
                    />
                    <span className="text-xs font-semibold text-primary">
                      #{idx + 1} {LANE_LABELS[lane]}
                    </span>
                    {clampState && (
                      <span className="font-mono text-[11px] font-semibold uppercase text-signal-amber-text">
                        {clampState}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-primary">
                    {greenS} s green
                  </p>
                  <p className="font-mono text-xs text-muted">
                    {mathResult.phaseTotals[lane]} s full turn
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <ol className="max-w-2xl space-y-2.5 text-[15px] leading-7 text-secondary">
          <li>
            <strong className="font-semibold text-primary">
              1. Raw share:
            </strong>{' '}
            Divide 276 s proportionally by PCU share (East asks for 146 s, West
            asks for 9 s).
          </li>
          <li>
            <strong className="font-semibold text-primary">
              2. Clamp &amp; redistribute:
            </strong>{' '}
            Cap East at 120 s (max) and lift West to 15 s (min), then split the
            remaining 141 s across North (84 s) and South (57 s) so the integer
            sum equals 276 s exactly.
          </li>
          <li>
            <strong className="font-semibold text-primary">
              3. Priority order:
            </strong>{' '}
            Serve busiest lanes first (East → North → South → West) to clear
            heavy queues before spillback blocks upstream junctions.
          </li>
        </ol>

        <div>
          <button
            type="button"
            onClick={() => setShowProof((prev) => !prev)}
            aria-expanded={showProof}
            aria-controls={proofPanelId}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-accent transition hover:text-primary"
          >
            <span aria-hidden="true">{showProof ? '▾' : '▸'}</span>
            <span>
              {showProof
                ? 'Hide pass-by-pass arithmetic'
                : 'Show full pass-by-pass arithmetic'}
            </span>
          </button>

          {showProof && (
            <div
              id={proofPanelId}
              className="mt-3 space-y-4 rounded-lg bg-hw-oled p-5 font-mono text-xs"
            >
              <div className="divide-y divide-line/15">
                {mathResult.passes.map((pass) => (
                  <div
                    key={pass.pass}
                    className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-secondary">
                      <span className="font-semibold text-accent">
                        Pass {pass.pass} · Pool {pass.remainingGreen} s ·
                        Unlocked PCU {pass.unlockedPcu.toFixed(1)}
                      </span>
                      <span className="text-muted">
                        {pass.lockedThisPass.length > 0
                          ? pass.lockedThisPass
                              .map(
                                (item) =>
                                  `Lock ${LANE_LABELS[item.lane]} = ${item.value} s (${item.bound})`
                              )
                              .join(', ')
                          : 'All unlocked lanes within [15 s, 120 s]'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-primary">
                      {Object.entries(pass.raw).map(([lane, val]) => (
                        <span key={lane}>
                          {LANE_LABELS[lane]}: {val.toFixed(2)} s
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="border-t border-line/15 pt-3 text-secondary">
                Final check: 120 + 84 + 57 + 15 ={' '}
                <span className="font-semibold text-accent">
                  {mathResult.totalGreenSum} s
                </span>{' '}
                green · 126 + 90 + 63 + 21 ={' '}
                <span className="font-semibold text-primary">
                  {mathResult.totalPhaseSum} s
                </span>{' '}
                cycle (any ±1 s rounding residual reconciles on the highest-PCU
                unlocked lane).
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ChapterFaq() {
  const faqGroupId = useId();
  const [openFaqIds, setOpenFaqIds] = useState(() => new Set([FAQ_ITEMS[0].id]));

  const allFaqsExpanded = openFaqIds.size === FAQ_ITEMS.length;

  const toggleFaqItem = (id) => {
    setOpenFaqIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleAllFaqs = () => {
    if (allFaqsExpanded) {
      setOpenFaqIds(new Set());
    } else {
      setOpenFaqIds(new Set(FAQ_ITEMS.map((item) => item.id)));
    }
  };

  return (
    <div className="space-y-10">
      {/* 1. Open Hairline-Divided Failure Modes List */}
      <section aria-labelledby="ch5-playbook-heading" className="space-y-4">
        <div className="space-y-1.5">
          <h3
            id="ch5-playbook-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            What happens if something breaks?
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Every failure mode falls back to a safe, deterministic state instead
            of freezing signals or crashing the backend.
          </p>
        </div>

        <div className="divide-y divide-line/15">
          {FAILURE_PLAYBOOK.map((item) => (
            <article key={item.scenario} className="py-5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-[15px] font-semibold text-primary">
                  {item.headline}
                </h4>
                <span
                  className={`font-mono text-xs font-semibold uppercase tracking-wider ${
                    PLAYBOOK_STATUS_TONE[item.tone] || PLAYBOOK_STATUS_TONE.info
                  }`}
                >
                  {item.badge}
                </span>
              </div>

              <p className="mt-1.5 max-w-2xl text-[15px] leading-7 text-secondary">
                {item.summary}
              </p>

              <p className="mt-2 break-words font-mono text-xs text-muted">
                Trigger: {item.technicalTrigger}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 2. Open Hairline-Divided FAQ Accordion */}
      <section
        aria-labelledby="ch5-faq-heading"
        className="space-y-4 border-t border-line/15 pt-10"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            id="ch5-faq-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            Frequently asked questions ({FAQ_ITEMS.length})
          </h3>
          <button
            type="button"
            onClick={handleToggleAllFaqs}
            className="font-mono text-xs font-medium text-accent transition hover:text-primary"
          >
            {allFaqsExpanded ? 'Collapse all' : 'Expand all'}
          </button>
        </div>

        <div className="divide-y divide-line/15">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIds.has(item.id);
            const panelId = `${faqGroupId}-${item.id}`;
            return (
              <div key={item.id} className="py-1">
                <button
                  type="button"
                  onClick={() => toggleFaqItem(item.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left transition hover:text-primary"
                >
                  <span className="flex min-w-0 items-baseline gap-3">
                    <span className="shrink-0 font-mono text-xs font-semibold text-accent">
                      Q{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[15px] font-medium text-primary">
                      {item.question}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                      isOpen ? 'rotate-180 text-accent' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div id={panelId} className="pb-4 pl-8 sm:pl-9">
                    <p className="max-w-2xl text-[15px] leading-7 text-secondary">
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ChapterApi() {
  return (
    <div className="space-y-10">
      {/* Grouped Borderless REST Ledgers */}
      <section aria-labelledby="ch6-rest-heading" className="space-y-6">
        <div className="space-y-1.5">
          <h3
            id="ch6-rest-heading"
            className="text-lg font-semibold tracking-tight text-primary"
          >
            FastAPI REST endpoints ({API_ENDPOINTS.length} routes)
          </h3>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Protected routes require{' '}
            <span className="font-mono text-primary">
              Authorization: Bearer &lt;jwt&gt;
            </span>
            .
          </p>
        </div>

        <div className="space-y-8">
          {API_ENDPOINT_GROUPS.map((group) => (
            <div key={group.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                  {group.title}
                </h4>
                <span className="font-mono text-xs text-muted">
                  {group.router}
                </span>
              </div>

              <div className="ops-scroll overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line/20 font-mono text-[11px] uppercase tracking-wider text-muted">
                      <th scope="col" className="w-20 py-2.5 pr-4">
                        Method
                      </th>
                      <th scope="col" className="py-2.5 pr-5">
                        Path
                      </th>
                      <th scope="col" className="w-36 py-2.5 pr-5">
                        Role
                      </th>
                      <th scope="col" className="py-2.5">
                        Purpose
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/15 text-sm">
                    {group.endpoints.map((ep) => (
                      <tr
                        key={`${ep.method}-${ep.path}`}
                        className="align-top"
                      >
                        <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs font-semibold">
                          <span
                            className={
                              METHOD_TEXT_TONE[ep.method] ||
                              METHOD_TEXT_TONE.GET
                            }
                          >
                            {ep.method}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-5 font-mono text-xs font-medium text-primary">
                          {ep.path}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-5 font-mono text-xs">
                          <span
                            className={
                              ROLE_TEXT_TONE[ep.role] || ROLE_TEXT_TONE.Public
                            }
                          >
                            {ep.role}
                          </span>
                        </td>
                        <td className="py-3 leading-relaxed text-secondary">
                          {ep.purpose}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        <p className="max-w-2xl text-xs leading-relaxed text-muted">
          * <span className="font-mono text-secondary">Public*</span> marks
          read-only FastAPI telemetry routes without a JWT dependency; the
          frontend UI still gates{' '}
          <span className="font-mono text-secondary">/dashboard</span> behind
          operator sign-in so visitors stay on{' '}
          <span className="font-mono text-secondary">/</span> and{' '}
          <span className="font-mono text-secondary">/docs</span>.
        </p>
      </section>

      {/* Open Hairline-Divided WebSocket Ledger */}
      <section
        aria-labelledby="ch6-ws-heading"
        className="space-y-4 border-t border-line/15 pt-10"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-accent" aria-hidden="true" />
            <h3
              id="ch6-ws-heading"
              className="text-lg font-semibold tracking-tight text-primary"
            >
              WebSocket live stream — WS /ws/cycles
            </h3>
          </div>
          <p className="max-w-2xl text-[15px] leading-7 text-secondary">
            Every event uses the envelope{' '}
            <span className="font-mono text-primary">
              {'{ "type": string, "data": any }'}
            </span>
            . Connecting immediately pushes{' '}
            <span className="font-mono text-accent">initial_state</span> from a
            short-lived DB session, then streams live mutations through{' '}
            <span className="font-mono text-primary">backend/app/ws.py</span>.
          </p>
        </div>

        <div className="ops-scroll overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line/20 font-mono text-[11px] uppercase tracking-wider text-muted">
                <th scope="col" className="py-2.5 pr-5">
                  Event type
                </th>
                <th scope="col" className="py-2.5 pr-5">
                  Server trigger
                </th>
                <th scope="col" className="py-2.5 pr-5">
                  Payload shape
                </th>
                <th scope="col" className="py-2.5">
                  Client action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/15 text-sm">
              {WS_EVENTS.map((ev) => (
                <tr key={ev.type} className="align-top">
                  <td className="whitespace-nowrap py-3.5 pr-5 font-mono text-xs font-semibold text-accent">
                    {ev.type}
                  </td>
                  <td className="py-3.5 pr-5 leading-relaxed text-secondary">
                    {ev.trigger}
                  </td>
                  <td className="py-3.5 pr-5 font-mono text-xs leading-relaxed text-primary">
                    {ev.payloadShape}
                  </td>
                  <td className="py-3.5 leading-relaxed text-secondary">
                    {ev.clientAction}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function DocsPage({
  currentRoute,
  isAuthenticated,
  user,
  onNavigate,
  onNavigateAnchor,
}) {
  const [activeChapterId, setActiveChapterId] = useState(getInitialChapterId);
  const chapterTopRef = useRef(null);

  const mathResult = useMemo(() => verifyGoldenCycleMath(GOLDEN_CYCLE), []);

  const scrollToChapterTop = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      if (chapterTopRef.current) {
        chapterTopRef.current.scrollIntoView({
          behavior: getScrollBehavior(),
          block: 'start',
        });
      } else {
        window.scrollTo({ top: 0, behavior: getScrollBehavior() });
      }
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncFromLocationHash = () => {
      const nextId = resolveDocsChapterId(window.location.hash);
      setActiveChapterId(nextId);
      scrollToChapterTop();
    };

    window.addEventListener('hashchange', syncFromLocationHash);
    window.addEventListener('popstate', syncFromLocationHash);
    return () => {
      window.removeEventListener('hashchange', syncFromLocationHash);
      window.removeEventListener('popstate', syncFromLocationHash);
    };
  }, [scrollToChapterTop]);

  const selectChapter = useCallback(
    (chapterId, { updateHistory = true } = {}) => {
      const canonical = resolveDocsChapterId(chapterId);
      setActiveChapterId(canonical);

      if (updateHistory && typeof window !== 'undefined') {
        const targetHash = `#${canonical}`;
        if (window.location.hash !== targetHash) {
          window.history.pushState(null, '', `${APP_ROUTES.DOCS}${targetHash}`);
        }
      }

      scrollToChapterTop();
    },
    [scrollToChapterTop]
  );

  const handleDashboardClick = () => {
    const targetRoute = getDashboardEntryRoute(isAuthenticated);
    onNavigate(targetRoute, { fromDashboard: !isAuthenticated });
  };

  const activeIndex = DOCS_CHAPTERS.findIndex(
    (ch) => ch.id === activeChapterId
  );
  const safeIndex = activeIndex >= 0 ? activeIndex : 0;
  const activeChapter = DOCS_CHAPTERS[safeIndex];
  const prevChapter = safeIndex > 0 ? DOCS_CHAPTERS[safeIndex - 1] : null;
  const nextChapter =
    safeIndex < DOCS_CHAPTERS.length - 1 ? DOCS_CHAPTERS[safeIndex + 1] : null;

  const renderActiveChapter = () => {
    switch (activeChapter.id) {
      case 'data-flow':
        return <ChapterDataFlow />;
      case 'database':
        return <ChapterDatabase />;
      case 'math':
        return <ChapterMath mathResult={mathResult} />;
      case 'faq':
        return <ChapterFaq />;
      case 'api':
        return <ChapterApi />;
      case 'manual':
      default:
        return <ChapterManual />;
    }
  };

  return (
    <div className="min-h-screen bg-base text-primary hw-landing-dot-grid">
      <LandingNavbar
        currentRoute={currentRoute}
        isAuthenticated={isAuthenticated}
        user={user}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />

      <main className="mx-auto max-w-[1360px] px-3 pb-20 pt-6 sm:px-4 sm:pt-8 lg:px-6">
        {/* Single Matte Hardware Anchor: DOC-MK1 Rack-Mount Header Chassis */}
        <section aria-labelledby="docs-hero-heading" className="mb-8 sm:mb-10">
          <div className="flex items-stretch">
            <DocsRackEar side="left" />

            <div className="hw-matte-panel min-w-0 flex-1 rounded-2xl border border-line/25 p-5 sm:rounded-none sm:border-x-0 sm:p-6 lg:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3.5">
                <div className="inline-flex items-center gap-2 rounded-md border border-line/25 bg-hw-oled px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-secondary">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-accent"
                  />
                  DOC-MK1 // SYSTEM MANUAL &amp; ARCHITECTURE
                </div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  UNIT JUNC-01 · {DOCS_CHAPTERS.length} CHAPTERS · PUBLIC ACCESS
                </span>
              </div>

              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div className="max-w-2xl space-y-2">
                  <h1
                    id="docs-hero-heading"
                    className="text-2xl font-semibold leading-tight tracking-tight text-primary sm:text-3xl"
                  >
                    GreenWave AI Technical Manual
                  </h1>
                  <p className="text-[15px] leading-7 text-secondary">
                    Choose a chapter below to explore operator workflows,
                    end-to-end data flow, PostgreSQL schema, timing math, safety
                    fallbacks, and live API contracts.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDashboardClick}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition hover:bg-accent/90"
                  >
                    {isAuthenticated ? 'Open Control Deck' : 'Operator Sign In'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectChapter('api')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line/25 bg-hw-keycap px-3.5 py-2 text-xs font-medium text-primary transition hover:border-line/40 hover:bg-card-hover"
                  >
                    <BookOpen
                      className="h-3.5 w-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    API Cheat Sheet
                  </button>
                </div>
              </div>
            </div>

            <DocsRackEar side="right" />
          </div>
        </section>

        {/* Compact Mobile Underline Chapter Switcher (no pill boxes) */}
        <nav
          aria-label="Documentation chapters"
          className="ops-scroll mb-8 flex items-center gap-5 overflow-x-auto border-b border-line/15 lg:hidden"
        >
          {DOCS_CHAPTERS.map((ch) => {
            const isActive = activeChapter.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => selectChapter(ch.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-3 text-xs font-medium transition ${
                  isActive
                    ? 'border-accent text-primary'
                    : 'border-transparent text-secondary hover:text-primary'
                }`}
              >
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    isActive ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {ch.number}
                </span>
                <span>{ch.shortTitle}</span>
              </button>
            );
          })}
        </nav>

        {/* Open Desktop Rail + Borderless Single-Chapter Canvas */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-12">
          {/* Open Left Chapter Rail (NO enclosing card) */}
          <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                Chapters
              </span>
              <span className="font-mono text-[11px] text-muted">
                {activeChapter.number} / 0{DOCS_CHAPTERS.length}
              </span>
            </div>

            <nav
              aria-label="Chapter switcher"
              className="space-y-1 border-l border-line/15"
            >
              {DOCS_CHAPTERS.map((ch) => {
                const isActive = activeChapter.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => selectChapter(ch.id)}
                    className={`-ml-px flex w-full items-center gap-2.5 border-l-2 py-2 pl-3.5 text-left text-[13px] font-medium transition ${
                      isActive
                        ? 'border-accent text-primary'
                        : 'border-transparent text-secondary hover:border-line/35 hover:text-primary'
                    }`}
                  >
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        isActive ? 'text-accent' : 'text-muted'
                      }`}
                    >
                      {ch.number}
                    </span>
                    <span className="truncate">{ch.shortTitle}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 border-t border-line/15 pt-4">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-accent"
                  aria-hidden="true"
                />
                Zero live socket
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Public manual only. WebSockets connect exclusively when
                authenticated on{' '}
                <span className="font-mono text-secondary">/dashboard</span>.
              </p>
            </div>
          </aside>

          {/* Single Solid Matte Reader Frame (keeps dot-grid behind page frame; interior stays open & borderless) */}
          <article
            ref={chapterTopRef}
            id={activeChapter.id}
            aria-labelledby="active-chapter-heading"
            className="hw-matte-panel min-w-0 scroll-mt-24 rounded-xl border border-line/20 p-6 sm:p-8"
          >
            {/* Chapter Header Anchored by a Single Bottom Hairline */}
            <header className="mb-10 border-b border-line/15 pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="text-accent">{activeChapter.code}</span>
                <span className="text-muted">
                  Chapter {activeChapter.number} of 0{DOCS_CHAPTERS.length}
                </span>
              </div>
              <h2
                id="active-chapter-heading"
                className="mt-2 text-2xl font-semibold tracking-tight text-primary sm:text-3xl"
              >
                {activeChapter.title}
              </h2>
              <p className="mt-2 max-w-2xl text-[15px] leading-7 text-secondary">
                {activeChapter.subtitle}
              </p>
            </header>

            {/* Active Chapter Body */}
            {renderActiveChapter()}

            {/* Borderless Previous / Next Chapter Pagination Footer */}
            <nav
              aria-label="Chapter pagination"
              className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-line/15 pt-6 sm:flex-row sm:items-center"
            >
              {prevChapter ? (
                <button
                  type="button"
                  onClick={() => selectChapter(prevChapter.id)}
                  className="group inline-flex items-center gap-2 text-left text-sm font-medium text-secondary transition hover:text-primary"
                >
                  <ArrowLeft
                    className="h-4 w-4 shrink-0 text-accent transition-transform group-hover:-translate-x-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                      Previous · CH-{prevChapter.number}
                    </span>
                    <span className="text-primary">
                      {prevChapter.shortTitle}
                    </span>
                  </span>
                </button>
              ) : (
                <span className="hidden sm:block" />
              )}

              {nextChapter ? (
                <button
                  type="button"
                  onClick={() => selectChapter(nextChapter.id)}
                  className="group inline-flex items-center gap-2 text-left text-sm font-medium text-secondary transition hover:text-primary sm:text-right"
                >
                  <span>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                      Next · CH-{nextChapter.number}
                    </span>
                    <span className="text-primary">
                      {nextChapter.shortTitle}
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-accent transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => selectChapter(DOCS_CHAPTERS[0].id)}
                  className="inline-flex items-center gap-2 font-mono text-xs font-medium text-accent transition hover:text-primary"
                >
                  <span>Back to Chapter 01 · Operator Manual</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </nav>
          </article>
        </div>
      </main>

      <LandingFooter
        currentRoute={currentRoute}
        isAuthenticated={isAuthenticated}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />
    </div>
  );
}
