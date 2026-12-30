import { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Radio,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { LANE_LABELS, LANES, VEHICLE_LABELS } from '../../constants/traffic';
import { APP_ROUTES, getDashboardEntryRoute } from '../../lib/appRoutes';
import {
  API_ENDPOINTS,
  DOCS_CHAPTERS,
  FAILURE_PLAYBOOK,
  FAQ_ITEMS,
  GOLDEN_CYCLE,
  OPERATOR_GUIDE_CARDS,
  OPERATOR_ROLES_MATRIX,
  WS_EVENTS,
  verifyGoldenCycleMath,
} from '../../lib/docsManualData';
import LandingFooter from '../landing/LandingFooter';
import LandingNavbar from '../landing/LandingNavbar';
import DocsErDiagram from './DocsErDiagram';

const METHOD_BADGE_TONE = Object.freeze({
  GET: 'border-info/40 bg-info/15 text-info',
  POST: 'border-accent/45 bg-accent/15 text-accent',
  PUT: 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text',
  DELETE: 'border-signal-red/45 bg-signal-red/15 text-signal-red-text',
});

const ROLE_BADGE_TONE = Object.freeze({
  Public: 'border-line/25 bg-hw-keycap text-secondary',
  'Public*': 'border-line/25 bg-hw-keycap text-secondary',
  'Officer | Admin': 'border-info/40 bg-info/15 text-info',
  Admin: 'border-signal-amber/45 bg-signal-amber/15 text-signal-amber-text',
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
    <div className="hw-matte-oled overflow-hidden rounded-xl border border-line/25">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 bg-hw-chassis/55 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate font-mono text-[11px] font-medium text-secondary">
            {label}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line/25 bg-hw-keycap px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-secondary transition hover:border-line/40 hover:text-primary"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-accent" aria-hidden="true" />
              <span className="text-accent">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="ops-scroll overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-primary">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ChapterChassis({ chapter, children }) {
  const headingId = `docs-chapter-${chapter.id}`;
  return (
    <section
      id={chapter.id}
      aria-labelledby={headingId}
      className="hw-matte-panel scroll-mt-24 rounded-2xl border border-line/25 p-5 sm:p-6 lg:p-7"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-4">
        <div className="inline-flex items-center gap-2 rounded-md border border-line/25 bg-hw-oled px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-secondary">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-accent"
          />
          {chapter.code}
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
          SECTION {chapter.number} / 0{DOCS_CHAPTERS.length}
        </span>
      </div>

      <div className="mb-6 space-y-1.5">
        <h2
          id={headingId}
          className="text-xl font-semibold tracking-tight text-primary sm:text-2xl"
        >
          {chapter.title}
        </h2>
        <p className="text-[13px] leading-relaxed text-secondary sm:text-sm">
          {chapter.subtitle}
        </p>
      </div>

      {children}
    </section>
  );
}

export default function DocsPage({
  currentRoute,
  isAuthenticated,
  user,
  onNavigate,
  onNavigateAnchor,
}) {
  const faqGroupId = useId();
  const [activeChapterId, setActiveChapterId] = useState(DOCS_CHAPTERS[0].id);
  const [openFaqIds, setOpenFaqIds] = useState(() => new Set([FAQ_ITEMS[0].id]));

  const mathResult = useMemo(() => verifyGoldenCycleMath(GOLDEN_CYCLE), []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver !== 'function') {
      return undefined;
    }

    const elements = DOCS_CHAPTERS.map((ch) => document.getElementById(ch.id)).filter(
      Boolean
    );
    if (elements.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveChapterId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-96px 0px -55% 0px',
        threshold: 0.05,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleChapterJump = (event, chapterId) => {
    event.preventDefault();
    setActiveChapterId(chapterId);
    const hash = `#${chapterId}`;
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `${APP_ROUTES.DOCS}${hash}`);
      const target = document.getElementById(chapterId);
      if (target) {
        target.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
      }
    }
  };

  const handleDashboardClick = () => {
    const targetRoute = getDashboardEntryRoute(isAuthenticated);
    onNavigate(targetRoute, { fromDashboard: !isAuthenticated });
  };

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

  const allFaqsExpanded = openFaqIds.size === FAQ_ITEMS.length;

  const handleToggleAllFaqs = () => {
    if (allFaqsExpanded) {
      setOpenFaqIds(new Set());
    } else {
      setOpenFaqIds(new Set(FAQ_ITEMS.map((item) => item.id)));
    }
  };

  const northSampleCorner = GOLDEN_CYCLE.northZoneNormalized[0];
  const northCorner1080p = [
    Math.round(northSampleCorner[0] * 1920),
    Math.round(northSampleCorner[1] * 1080),
  ];

  return (
    <div className="min-h-screen bg-base text-primary hw-landing-dot-grid">
      <LandingNavbar
        currentRoute={currentRoute}
        isAuthenticated={isAuthenticated}
        user={user}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />

      <main className="mx-auto max-w-[1360px] px-3 pb-16 pt-6 sm:px-4 sm:pt-10 lg:px-6">
        {/* Matte Rack-Mount Header Chassis: DOC-MK1 */}
        <section aria-labelledby="docs-hero-heading" className="mb-6 sm:mb-8">
          <div className="flex items-stretch">
            <DocsRackEar side="left" />

            <div className="hw-matte-panel min-w-0 flex-1 rounded-2xl border border-line/25 p-5 sm:rounded-none sm:border-x-0 sm:p-7 lg:p-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-4">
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

              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <div className="max-w-3xl space-y-3">
                  <h1
                    id="docs-hero-heading"
                    className="text-2xl font-semibold leading-tight tracking-tight text-primary sm:text-3xl lg:text-4xl"
                  >
                    GreenWave AI Technical Manual &amp; Architecture Reference
                  </h1>
                  <p className="text-[13px] leading-relaxed text-secondary sm:text-[15px]">
                    Complete operational guide, single-cycle telemetry trace,
                    PostgreSQL schema, deterministic PCU allocation math,
                    fail-safe playbook, and API/WebSocket contracts verified
                    directly against the running{' '}
                    <span className="font-mono text-primary">ml/</span> and{' '}
                    <span className="font-mono text-primary">backend/</span>{' '}
                    codebase.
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
                  <a
                    href="#api"
                    onClick={(event) => handleChapterJump(event, 'api')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line/25 bg-hw-keycap px-3.5 py-2 text-xs font-medium text-primary transition hover:border-line/40 hover:bg-card-hover"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                    API Cheat Sheet
                  </a>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-line/15 pt-5 lg:grid-cols-4">
                <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Vision Model
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-primary">
                    yolo26n.pt · 5 Classes
                  </p>
                </div>
                <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Default Cycle
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-primary">
                    300s · G_total 276s
                  </p>
                </div>
                <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Storage Layer
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-primary">
                    PostgreSQL · 4 Tables
                  </p>
                </div>
                <div className="rounded-lg border border-line/15 bg-hw-oled/70 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Live Transport
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-primary">
                    REST + WS /ws/cycles
                  </p>
                </div>
              </div>
            </div>

            <DocsRackEar side="right" />
          </div>
        </section>

        {/* Compact Mobile Horizontal Chapter Jump Strip */}
        <nav
          aria-label="Documentation chapters"
          className="ops-scroll mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden"
        >
          {DOCS_CHAPTERS.map((ch) => {
            const isActive = activeChapterId === ch.id;
            return (
              <a
                key={ch.id}
                href={`#${ch.id}`}
                onClick={(event) => handleChapterJump(event, ch.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'border-accent/45 bg-hw-oled text-primary'
                    : 'border-line/25 bg-hw-keycap text-secondary hover:border-line/40 hover:text-primary'
                }`}
              >
                <span className="font-mono text-[10px] text-accent">
                  {ch.number}
                </span>
                <span>{ch.shortTitle}</span>
              </a>
            );
          })}
        </nav>

        {/* Sticky Desktop Sidebar + 6-Chapter Documentation Stack */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
          {/* Desktop Sticky Chapter Rail */}
          <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start">
            <div className="hw-matte-panel rounded-2xl border border-line/25 p-4">
              <div className="mb-3 flex items-center justify-between border-b border-line/15 pb-2.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-secondary">
                  MANUAL INDEX
                </span>
                <span className="font-mono text-[10px] text-muted">
                  01–0{DOCS_CHAPTERS.length}
                </span>
              </div>

              <nav aria-label="Chapter index" className="space-y-1.5">
                {DOCS_CHAPTERS.map((ch) => {
                  const isActive = activeChapterId === ch.id;
                  return (
                    <a
                      key={ch.id}
                      href={`#${ch.id}`}
                      onClick={(event) => handleChapterJump(event, ch.id)}
                      className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                        isActive
                          ? 'border-accent/45 bg-hw-oled text-primary'
                          : 'border-transparent bg-hw-keycap/45 text-secondary hover:border-line/25 hover:bg-hw-keycap hover:text-primary'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] font-semibold ${
                          isActive ? 'text-accent' : 'text-muted'
                        }`}
                      >
                        {ch.number}
                      </span>
                      <span className="truncate">{ch.shortTitle}</span>
                    </a>
                  );
                })}
              </nav>

              <div className="mt-4 rounded-lg border border-line/15 bg-hw-oled/75 p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-secondary">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-accent"
                    aria-hidden="true"
                  />
                  ZERO LIVE SOCKET
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  This page is public and read-only. WebSockets activate only
                  after signing in to{' '}
                  <span className="font-mono text-secondary">/dashboard</span>.
                </p>
              </div>
            </div>
          </aside>

          {/* Main Chapters Column */}
          <div className="min-w-0 space-y-6">
            {/* CHAPTER 1: OPERATOR MANUAL */}
            <ChapterChassis chapter={DOCS_CHAPTERS[0]}>
              <div className="space-y-6">
                {/* Roles Matrix Table */}
                <div>
                  <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                    Role Access Matrix
                  </h3>
                  <div className="hw-matte-oled ops-scroll overflow-x-auto rounded-xl border border-line/25">
                    <table className="w-full min-w-[600px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line/20 bg-hw-chassis/70 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <th scope="col" className="px-4 py-3">
                            Role
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Access Scope
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Live Control Actions
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Calibration &amp; Admin
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line/15 text-xs">
                        {OPERATOR_ROLES_MATRIX.map((row) => (
                          <tr key={row.role} className="align-top">
                            <th
                              scope="row"
                              className="whitespace-nowrap px-4 py-3 font-semibold text-primary"
                            >
                              <div>{row.role}</div>
                              <span className="mt-1 inline-block rounded border border-line/25 bg-hw-keycap px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-secondary">
                                {row.badge}
                              </span>
                            </th>
                            <td className="px-4 py-3 leading-relaxed text-secondary">
                              {row.accessScope}
                            </td>
                            <td className="px-4 py-3 leading-relaxed text-secondary">
                              {row.liveControl}
                            </td>
                            <td className="px-4 py-3 leading-relaxed text-secondary">
                              {row.adminCalibration}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 6 Numbered Operational Cards */}
                <div>
                  <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                    Operational Workflow (Steps 01–06)
                  </h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {OPERATOR_GUIDE_CARDS.map((card) => (
                      <article
                        key={card.step}
                        className="rounded-xl border border-line/20 bg-hw-keycap/55 p-4"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="inline-flex h-6 items-center rounded border border-accent/40 bg-hw-oled px-2 font-mono text-[11px] font-semibold text-accent">
                            {card.step}
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                            {card.tag}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-primary">
                          {card.title}
                        </h4>
                        <p className="mt-2 text-xs leading-relaxed text-secondary">
                          {card.body}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </ChapterChassis>

            {/* CHAPTER 2: DEVELOPER END-TO-END DATA FLOW */}
            <ChapterChassis chapter={DOCS_CHAPTERS[1]}>
              <div className="space-y-5">
                {/* Golden Cycle Summary Banner */}
                <div className="hw-matte-oled rounded-xl border border-line/25 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                      GOLDEN CYCLE REFERENCE · {GOLDEN_CYCLE.cyclePayload.junction_id}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      cycle_id: {GOLDEN_CYCLE.cyclePayload.cycle_id} · 300s Cycle
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {GOLDEN_CYCLE.cyclePayload.priority_order.map((lane, idx) => {
                      const info = GOLDEN_CYCLE.cyclePayload.lanes[lane];
                      return (
                        <div
                          key={lane}
                          className="rounded-lg border border-line/20 bg-hw-chassis/70 px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-secondary">
                              #{idx + 1} {LANE_LABELS[lane]}
                            </span>
                            {info.clamped && (
                              <span className="rounded border border-signal-amber/40 bg-signal-amber/15 px-1.5 py-px font-mono text-[9px] uppercase text-signal-amber-text">
                                {info.clamped}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-mono text-xs font-semibold text-primary">
                            {info.pcu_score.toFixed(1)} PCU -&gt; {info.green_s}s
                          </p>
                          <p className="font-mono text-[10px] text-muted">
                            phase_total_s: {info.phase_total_s}s
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6 Structured Handoff Cards */}
                <div className="space-y-4">
                  {GOLDEN_CYCLE.handoffSteps.map((step) => (
                    <article
                      key={step.step}
                      className="rounded-xl border border-line/25 bg-hw-keycap/45 p-4 sm:p-5"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line/15 pb-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-accent/40 bg-hw-oled px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
                            STEP {step.step}
                          </span>
                          <span className="font-mono text-[11px] uppercase tracking-wider text-secondary">
                            {step.code}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-muted">
                          {step.sourceModule}
                        </span>
                      </div>

                      <h3 className="text-[15px] font-semibold text-primary">
                        {step.title}
                      </h3>

                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="rounded-lg border border-line/15 bg-hw-oled/65 p-3">
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-info">
                            Input
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-secondary">
                            {step.inputSummary}
                          </p>
                        </div>
                        <div className="rounded-lg border border-line/15 bg-hw-oled/65 p-3">
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                            What Happens
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-secondary">
                            {step.whatHappens}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <CodeOledBlock
                          label={step.outputLabel}
                          code={step.outputJson}
                        />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </ChapterChassis>

            {/* CHAPTER 3: DATABASE SCHEMA & ER DIAGRAM */}
            <ChapterChassis chapter={DOCS_CHAPTERS[2]}>
              <DocsErDiagram />
            </ChapterChassis>

            {/* CHAPTER 4: THE MATH BEHIND GREENWAVE AI */}
            <ChapterChassis chapter={DOCS_CHAPTERS[3]}>
              <div className="space-y-4">
                {/* 1. PCU Formula */}
                <article className="rounded-xl border border-line/20 bg-hw-keycap/45 p-4 sm:p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                      FORMULA 01 // CONGESTION WEIGHTING
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      ml/timing.py · calculate_pcu()
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-primary">
                    1. Why PCU Instead of Raw Vehicle Count?
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    <span className="font-semibold text-primary">
                      Why we do it this way:
                    </span>{' '}
                    Counting raw vehicles treats a bicycle and a heavy freight
                    truck equally, even though a truck or bus occupies 3–3.5x
                    more lane length and clears an intersection much slower.
                    Converting each class into Passenger Car Units (PCU) yields
                    a fair measure of actual queue clearance demand.
                  </p>

                  <div className="hw-matte-oled ops-scroll mt-3 overflow-x-auto rounded-lg border border-line/20 px-4 py-3 font-mono text-xs text-primary">
                    <div>
                      PCU(lane) = Σ (count_i × weight_i) | weights: bicycle 0.2 ·
                      motorcycle 0.5 · car 1.0 · bus 3.0 · truck 3.5
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {mathResult.priorityOrder.map((lane) => {
                      const counts = GOLDEN_CYCLE.engineInput.lane_counts[lane];
                      const terms = VEHICLE_LABELS.filter(
                        (label) => counts[label] > 0
                      )
                        .map(
                          (label) =>
                            `${counts[label]}×${GOLDEN_CYCLE.timingConfig.pcu_weights[label]}`
                        )
                        .join(' + ');
                      return (
                        <div
                          key={lane}
                          className="rounded-lg border border-line/15 bg-hw-oled/70 px-3 py-2 font-mono text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold uppercase text-primary">
                              {LANE_LABELS[lane]}
                            </span>
                            <span className="text-accent">
                              {mathResult.pcuScores[lane].toFixed(1)} PCU
                            </span>
                          </div>
                          <p className="mt-1 text-secondary">{terms}</p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-2.5 font-mono text-xs text-secondary">
                    Total Junction Demand:{' '}
                    <span className="font-semibold text-primary">
                      62.0 + 30.5 + 20.5 + 4.0 = {mathResult.totalPcu.toFixed(1)}{' '}
                      PCU
                    </span>
                  </p>
                </article>

                {/* 2. Normalized Polygons */}
                <article className="rounded-xl border border-line/20 bg-hw-keycap/45 p-4 sm:p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                      FORMULA 02 // RESOLUTION INDEPENDENCE
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      ml/detector.py · scale_polygon()
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-primary">
                    2. Why Normalized 0.0–1.0 Polygons?
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    <span className="font-semibold text-primary">
                      Why we do it this way:
                    </span>{' '}
                    Roadside cameras stream at 720p or 1080p while the Admin
                    Calibration Deck renders smaller responsive preview boxes in
                    the browser. Storing every corner as a fraction in{' '}
                    <span className="font-mono text-primary">[0.0, 1.0]</span>{' '}
                    means one saved polygon stays pixel-accurate across every
                    camera resolution and viewport size without recalibration.
                  </p>
                  <div className="hw-matte-oled ops-scroll mt-3 overflow-x-auto rounded-lg border border-line/20 px-4 py-3 font-mono text-xs leading-relaxed text-primary">
                    <div>
                      pixel_x = round(nx × frame_width), pixel_y = round(ny ×
                      frame_height)
                    </div>
                    <div className="mt-1 text-secondary">
                      North corner P0 = ({northSampleCorner[0]},{' '}
                      {northSampleCorner[1]}) -&gt; 1280×720:{' '}
                      <span className="text-accent">
                        ({GOLDEN_CYCLE.northZonePixels720p[0][0]},{' '}
                        {GOLDEN_CYCLE.northZonePixels720p[0][1]})
                      </span>{' '}
                      | 1920×1080:{' '}
                      <span className="text-info">
                        ({northCorner1080p[0]}, {northCorner1080p[1]})
                      </span>
                    </div>
                  </div>
                </article>

                {/* 3. Green Pool & Safety Bounds */}
                <article className="rounded-xl border border-line/20 bg-hw-keycap/45 p-4 sm:p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                      FORMULA 03 // SAFETY ENVELOPE
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      ml/timing.py · schemas.py
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-primary">
                    3. Why the Green Pool (G_total) &amp; Safety Bounds?
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    <span className="font-semibold text-primary">
                      Why we do it this way:
                    </span>{' '}
                    Every approach must always receive mandatory Yellow warning
                    and All-Red intersection clearance before conflicting traffic
                    moves. Subtracting total clearance upfront leaves the true
                    Green Pool (<span className="font-mono text-primary">G_total</span>
                    ), and enforcing{' '}
                    <span className="font-mono text-primary">
                      4 × min_green_s &lt;= G_total &lt;= 4 × max_green_s
                    </span>{' '}
                    mathematically guarantees a feasible solution exists before
                    saving any config.
                  </p>
                  <div className="hw-matte-oled ops-scroll mt-3 overflow-x-auto rounded-lg border border-line/20 px-4 py-3 font-mono text-xs leading-relaxed text-primary">
                    <div>
                      Clearance = 4 × (yellow_s + all_red_s) = 4 × (
                      {GOLDEN_CYCLE.timingConfig.yellow_s} +{' '}
                      {GOLDEN_CYCLE.timingConfig.all_red_s}) ={' '}
                      <span className="text-signal-amber-text">
                        {mathResult.clearanceTotal} s
                      </span>
                    </div>
                    <div className="mt-1">
                      G_total = cycle_seconds − Clearance ={' '}
                      {GOLDEN_CYCLE.timingConfig.cycle_seconds} −{' '}
                      {mathResult.clearanceTotal} ={' '}
                      <span className="text-accent">
                        {mathResult.greenPool} s
                      </span>
                    </div>
                    <div className="mt-1 text-secondary">
                      Bounds check: 4 × {GOLDEN_CYCLE.timingConfig.min_green_s} (
                      {mathResult.minRequired} s) &lt;= {mathResult.greenPool} s
                      &lt;= 4 × {GOLDEN_CYCLE.timingConfig.max_green_s} (
                      {mathResult.maxAllowed} s) -&gt;{' '}
                      <span className="text-accent">
                        {mathResult.boundsValid ? 'VALID' : 'INVALID'}
                      </span>
                    </div>
                  </div>
                </article>

                {/* 4. Proportional Allocation, Clamping & Remainder Adjustment */}
                <article className="rounded-xl border border-line/20 bg-hw-keycap/45 p-4 sm:p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                      FORMULA 04 // CLAMPING &amp; REDISTRIBUTION
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      _allocate_proportional_greens · _reconcile_rounding
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-primary">
                    4. Proportional Allocation, Clamping &amp; Remainder Adjustment
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    <span className="font-semibold text-primary">
                      Why we do it this way:
                    </span>{' '}
                    Pure proportional division can hand a near-empty side street
                    an unsafe 9-second green or let one jammed arterial hog
                    146 seconds. Iterative clamping locks any out-of-bounds lane
                    at <span className="font-mono text-primary">min_green_s</span>{' '}
                    or <span className="font-mono text-primary">max_green_s</span>{' '}
                    (prioritizing the larger side when both excess and deficit
                    appear simultaneously) and redistributes the remaining green
                    pool proportionally among unlocked lanes. Finally, integer
                    rounding reconciles any ±1 s residual onto the highest-PCU
                    unlocked lane so the sum equals{' '}
                    <span className="font-mono text-primary">G_total</span> to the
                    exact second.
                  </p>

                  <div className="hw-matte-oled ops-scroll mt-3 overflow-x-auto rounded-lg border border-line/20 px-4 py-3 font-mono text-xs leading-relaxed text-primary">
                    <div>
                      raw_green(lane) = (lane_pcu / unlocked_pcu) × remaining_green
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {mathResult.passes.map((pass) => (
                      <div
                        key={pass.pass}
                        className="rounded-lg border border-line/15 bg-hw-oled/75 p-3 font-mono text-[11px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-secondary">
                          <span className="font-semibold text-accent">
                            PASS {pass.pass} · Pool {pass.remainingGreen}s ·
                            Unlocked PCU {pass.unlockedPcu.toFixed(1)}
                          </span>
                          <span>
                            {pass.lockedThisPass.length > 0
                              ? pass.lockedThisPass
                                  .map(
                                    (item) =>
                                      `Lock ${LANE_LABELS[item.lane]} = ${item.value}s (${item.bound})`
                                  )
                                  .join(', ')
                              : 'All unlocked lanes within [15s, 120s]'}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-primary">
                          {Object.entries(pass.raw).map(([lane, val]) => (
                            <span key={lane}>
                              {LANE_LABELS[lane]}: {val.toFixed(2)}s
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 rounded-lg border border-accent/30 bg-hw-oled/85 px-4 py-3 font-mono text-xs">
                    <div className="text-primary">
                      Final Integer Allocation:{' '}
                      <span className="text-accent">
                        East {mathResult.greens.east}s (max) + North{' '}
                        {mathResult.greens.north}s + South{' '}
                        {mathResult.greens.south}s + West {mathResult.greens.west}s
                        (min) = {mathResult.totalGreenSum}s === G_total (
                        {mathResult.greenPool}s)
                      </span>
                    </div>
                    <div className="mt-1 text-secondary">
                      Full Phase Check (green + 4s yellow + 2s all-red): 126 + 90
                      + 63 + 21 = {mathResult.totalPhaseSum}s === cycle_seconds (
                      {GOLDEN_CYCLE.timingConfig.cycle_seconds}s). Rounding
                      remainder = 0 s (if ±1 s ever occurs, _reconcile_rounding
                      credits/debits the highest-PCU unlocked lane within bounds).
                    </div>
                  </div>
                </article>

                {/* 5. Priority Ordering */}
                <article className="rounded-xl border border-line/20 bg-hw-keycap/45 p-4 sm:p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                      FORMULA 05 // QUEUE DISCHARGE ORDER
                    </span>
                    <span className="font-mono text-[10px] text-muted">
                      ml/timing.py · priority_order
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-primary">
                    5. Priority Ordering
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    <span className="font-semibold text-primary">
                      Why we do it this way:
                    </span>{' '}
                    Serving the heaviest approach first drains long queues before
                    they spill backward and gridlock neighboring intersections.
                    Ties break deterministically in canonical order{' '}
                    <span className="font-mono text-primary">
                      ({LANES.join(' -> ')})
                    </span>
                    .
                  </p>
                  <div className="hw-matte-oled ops-scroll mt-3 overflow-x-auto rounded-lg border border-line/20 px-4 py-3 font-mono text-xs text-primary">
                    priority_order ={' '}
                    <span className="text-accent">
                      [{mathResult.priorityOrder.map((l) => `"${l}"`).join(', ')}]
                    </span>{' '}
                    <span className="text-secondary">
                      (62.0 &gt; 30.5 &gt; 20.5 &gt; 4.0 PCU)
                    </span>
                  </div>
                </article>
              </div>
            </ChapterChassis>

            {/* CHAPTER 5: FAILURE MODES, SAFETY PLAYBOOK & FAQ */}
            <ChapterChassis chapter={DOCS_CHAPTERS[4]}>
              <div className="space-y-6">
                {/* Failure Modes Table */}
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <AlertTriangle
                      className="h-4 w-4 text-signal-amber-text"
                      aria-hidden="true"
                    />
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                      Failure Modes Playbook — What Happens If X Breaks?
                    </h3>
                  </div>

                  <div className="hw-matte-oled ops-scroll overflow-x-auto rounded-xl border border-line/25">
                    <table className="w-full min-w-[620px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line/20 bg-hw-chassis/70 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <th scope="col" className="px-4 py-3">
                            Failure / Edge Scenario
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Detection Trigger
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Guaranteed System Behavior
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line/15 text-xs">
                        {FAILURE_PLAYBOOK.map((item) => (
                          <tr key={item.scenario} className="align-top">
                            <th
                              scope="row"
                              className="px-4 py-3 font-semibold text-primary"
                            >
                              {item.scenario}
                            </th>
                            <td className="px-4 py-3 font-mono text-[11px] leading-relaxed text-info">
                              {item.detection}
                            </td>
                            <td className="px-4 py-3 leading-relaxed text-secondary">
                              {item.behavior}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Interactive Q&A Accordion */}
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                      Frequently Asked Questions ({FAQ_ITEMS.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleToggleAllFaqs}
                      className="rounded-md border border-line/25 bg-hw-keycap px-3 py-1 font-mono text-[11px] font-medium text-secondary transition hover:border-line/40 hover:text-primary"
                    >
                      {allFaqsExpanded ? 'Collapse All' : 'Expand All'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {FAQ_ITEMS.map((item, idx) => {
                      const isOpen = openFaqIds.has(item.id);
                      const panelId = `${faqGroupId}-${item.id}`;
                      return (
                        <div
                          key={item.id}
                          className="overflow-hidden rounded-xl border border-line/20 bg-hw-keycap/55"
                        >
                          <button
                            type="button"
                            onClick={() => toggleFaqItem(item.id)}
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-hw-keycap"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="shrink-0 font-mono text-[10px] font-semibold text-accent">
                                Q{String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="text-[13px] font-medium text-primary">
                                {item.question}
                              </span>
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-secondary transition-transform ${
                                isOpen ? 'rotate-180 text-accent' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>

                          {isOpen && (
                            <div
                              id={panelId}
                              className="border-t border-line/15 bg-hw-oled/75 px-4 py-3 text-xs leading-relaxed text-secondary"
                            >
                              {item.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </ChapterChassis>

            {/* CHAPTER 6: API & WEBSOCKET CONTRACT CHEAT SHEET */}
            <ChapterChassis chapter={DOCS_CHAPTERS[5]}>
              <div className="space-y-6">
                {/* REST Endpoints Table */}
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                      FastAPI REST Endpoints ({API_ENDPOINTS.length} Routes)
                    </h3>
                    <span className="font-mono text-[10px] text-muted">
                      Auth header: Authorization: Bearer &lt;jwt&gt;
                    </span>
                  </div>

                  <div className="hw-matte-oled ops-scroll overflow-x-auto rounded-xl border border-line/25">
                    <table className="w-full min-w-[660px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line/20 bg-hw-chassis/70 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <th scope="col" className="px-3.5 py-3">
                            Method
                          </th>
                          <th scope="col" className="px-3.5 py-3">
                            Path
                          </th>
                          <th scope="col" className="px-3.5 py-3">
                            Required Role
                          </th>
                          <th scope="col" className="px-3.5 py-3">
                            Purpose
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line/15 text-xs">
                        {API_ENDPOINTS.map((ep) => (
                          <tr
                            key={`${ep.method}-${ep.path}`}
                            className="align-top"
                          >
                            <td className="whitespace-nowrap px-3.5 py-2.5">
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                  METHOD_BADGE_TONE[ep.method] ||
                                  METHOD_BADGE_TONE.GET
                                }`}
                              >
                                {ep.method}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] font-medium text-primary">
                              {ep.path}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2.5">
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                                  ROLE_BADGE_TONE[ep.role] ||
                                  ROLE_BADGE_TONE.Public
                                }`}
                              >
                                {ep.role}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 leading-relaxed text-secondary">
                              {ep.purpose}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">
                    * <span className="font-mono text-secondary">Public*</span>{' '}
                    denotes read-only telemetry endpoints exposed by FastAPI
                    without a JWT dependency; the frontend UI still gates{' '}
                    <span className="font-mono text-secondary">/dashboard</span>{' '}
                    behind operator sign-in so visitors remain on{' '}
                    <span className="font-mono text-secondary">/</span> and{' '}
                    <span className="font-mono text-secondary">/docs</span>.
                  </p>
                </div>

                {/* WebSocket Contract */}
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Radio
                        className="h-4 w-4 text-accent"
                        aria-hidden="true"
                      />
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                        WebSocket Live Stream — WS /ws/cycles
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-muted">
                      Envelope: {'{ "type": string, "data": any }'}
                    </span>
                  </div>

                  <div className="mb-3 rounded-xl border border-line/20 bg-hw-keycap/45 p-3.5 text-xs leading-relaxed text-secondary">
                    <span className="font-semibold text-primary">
                      Handshake &amp; Lifecycle:
                    </span>{' '}
                    On connect,{' '}
                    <span className="font-mono text-primary">
                      backend/app/routers/cycles.py
                    </span>{' '}
                    accepts the socket, opens a short-lived async DB session to
                    read the latest cycle, active override, and junction config,
                    immediately pushes an{' '}
                    <span className="font-mono text-accent">initial_state</span>{' '}
                    frame, and then broadcasts live mutations across all active
                    subscribers while pruning closed sockets automatically.
                  </div>

                  <div className="hw-matte-oled ops-scroll overflow-x-auto rounded-xl border border-line/25">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line/20 bg-hw-chassis/70 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <th scope="col" className="px-3.5 py-3">
                            Event Type
                          </th>
                          <th scope="col" className="px-3.5 py-3">
                            Server Trigger
                          </th>
                          <th scope="col" className="px-3.5 py-3">
                            data Payload Shape
                          </th>
                          <th scope="col" className="px-3.5 py-3">
                            Zustand Client Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line/15 text-xs">
                        {WS_EVENTS.map((ev) => (
                          <tr key={ev.type} className="align-top">
                            <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[11px] font-semibold text-accent">
                              {ev.type}
                            </td>
                            <td className="px-3.5 py-3 leading-relaxed text-secondary">
                              {ev.trigger}
                            </td>
                            <td className="px-3.5 py-3 font-mono text-[11px] leading-relaxed text-primary">
                              {ev.payloadShape}
                            </td>
                            <td className="px-3.5 py-3 leading-relaxed text-secondary">
                              {ev.clientAction}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </ChapterChassis>
          </div>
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
