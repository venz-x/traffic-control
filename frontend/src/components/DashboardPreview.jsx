import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  BatteryFull,
  Check,
  ChevronDown,
  ChevronLeft,
  Command,
  CornerDownLeft,
  List,
  MapPin,
  Siren,
  SlidersHorizontal,
  TriangleAlert,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import Logo from './Logo';
import { clamp, cn } from '../lib/utils';
import { useTrafficSignalStore, SIGNALS, SIGNAL_META } from '../store/useTrafficSignalStore';
import { useUiStore } from '../store/useUiStore';

/* ------------------------------------------------------------------ data */

const VIEWS = [
  { id: 'live', label: 'Live Intersections', icon: MapPin, placeholder: 'Type to filter intersections…' },
  { id: 'density', label: 'Vehicle Density', icon: BarChart3, placeholder: 'Type to filter corridors…' },
  { id: 'override', label: 'Signal Override', icon: SlidersHorizontal, placeholder: 'Choose an intersection to override…' },
  { id: 'alerts', label: 'Alerts', icon: Bell, placeholder: 'Search alerts…' },
];

const ZONES = ['All Zones', 'Downtown', 'Harbor', 'Airport', 'Campus'];

const INTERSECTIONS = [
  { id: 'a1', name: '5th Ave & Main St', zone: 'Downtown', offset: 0, queue: 14, flow: 1240, cycle: 96 },
  { id: 'a2', name: 'Central Station Plaza', zone: 'Downtown', offset: 4, queue: 22, flow: 1710, cycle: 110 },
  { id: 'a3', name: 'Elm St & Grand Ave', zone: 'Downtown', offset: 8, queue: 9, flow: 860, cycle: 84 },
  { id: 'b1', name: 'Harbor Blvd & Pier 9', zone: 'Harbor', offset: 2, queue: 6, flow: 540, cycle: 72 },
  { id: 'b2', name: 'Riverside Dr & Oak', zone: 'Harbor', offset: 6, queue: 11, flow: 930, cycle: 90 },
  { id: 'c1', name: 'Airport Rd & Terminal Way', zone: 'Airport', offset: 10, queue: 18, flow: 1480, cycle: 104 },
  { id: 'd1', name: 'University Ave & 12th', zone: 'Campus', offset: 5, queue: 7, flow: 690, cycle: 78 },
];

const INITIAL_ALERTS = [
  { id: 1, level: 'critical', title: 'Loop detector offline', detail: 'Detector N-2 at 5th Ave & Main St stopped reporting.', time: '2m ago' },
  { id: 2, level: 'warning', title: 'Queue spillback', detail: 'Central Station Plaza queue is above 20 vehicles.', time: '6m ago' },
  { id: 3, level: 'warning', title: 'Emergency preemption', detail: 'Ambulance route cleared along Airport Rd.', time: '9m ago' },
  { id: 4, level: 'info', title: 'Adaptive retiming applied', detail: 'Harbor corridor offsets shifted by +3s.', time: '14m ago' },
];

const LEVELS = {
  critical: { icon: Siren, color: '#FF5A5A' },
  warning: { icon: TriangleAlert, color: '#FFB020' },
  info: { icon: Zap, color: '#7DA2FF' },
};

// Demo cycle for the mock intersections (12s)
const PHASES = [
  { s: 'red', d: 5 },
  { s: 'green', d: 5 },
  { s: 'amber', d: 2 },
];

function phaseAt(tick, offset) {
  let t = (tick + offset) % 12;
  for (const p of PHASES) {
    if (t < p.d) return { signal: p.s, left: p.d - t };
    t -= p.d;
  }
  return { signal: 'red', left: 5 };
}

const densityColor = (d) => (d < 45 ? '#22C55E' : d < 70 ? '#FFB020' : '#FF3B3B');

let releaseTimer = null;

/* ----------------------------------------------------------- small parts */

function SignalDot({ signal }) {
  const hex = SIGNAL_META[signal].hex;
  return (
    <span
      className="h-2.5 w-2.5 shrink-0 rounded-full transition-colors duration-500"
      style={{ background: hex, boxShadow: `0 0 10px ${hex}99` }}
    />
  );
}

function Empty({ icon: Icon = List, text }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-[#8A8F98]">
      <Icon size={20} />
      {text}
    </div>
  );
}

/* ----------------------------------------------------------------- views */

function LiveView({ items, selected, onSelect, tick }) {
  if (!items.length) return <Empty text="No intersections match your filter." />;
  const info = phaseAt(tick, selected.offset);
  const meta = SIGNAL_META[info.signal];
  const rows = [
    ['Zone', selected.zone],
    ['Cycle length', `${selected.cycle}s`],
    ['Queue', `${selected.queue} vehicles`],
    ['Throughput', `${selected.flow.toLocaleString()} veh/h`],
    ['Mode', 'Adaptive'],
  ];
  return (
    <div className="flex h-full">
      <div className="thin-scroll w-full shrink-0 overflow-y-auto p-2 sm:w-[46%] sm:border-r sm:border-white/[0.06]">
        <p className="px-3 pb-2 pt-3 text-xs text-[#8A8F98]">Live now</p>
        {items.map((i) => {
          const p = phaseAt(tick, i.offset);
          return (
            <button
              key={i.id}
              type="button"
              onClick={() => onSelect(i.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors',
                i.id === selected.id ? 'bg-white/[0.08] text-white' : 'text-[#D5D8DE] hover:bg-white/[0.04]'
              )}
            >
              <SignalDot signal={p.signal} />
              <span className="flex-1 truncate">{i.name}</span>
              <span className="font-mono text-[11px] text-[#8A8F98]">{String(p.left).padStart(2, '0')}s</span>
            </button>
          );
        })}
      </div>

      <div className="hidden flex-1 flex-col gap-5 p-5 sm:flex">
        <div className="w-[176px] overflow-hidden rounded-xl bg-white shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
          <div
            className="flex h-[110px] items-center justify-center gap-2.5 transition-colors duration-500"
            style={{ background: meta.hex }}
          >
            {SIGNALS.map((s) => (
              <span
                key={s}
                className={cn(
                  'h-6 w-6 rounded-full transition-all duration-500',
                  s === info.signal ? 'bg-white shadow-[0_0_18px_rgba(255,255,255,0.9)]' : 'bg-black/25'
                )}
              />
            ))}
          </div>
          <div className="px-2.5 py-2 font-mono text-[11px] text-[#111]">
            {meta.label.toUpperCase()} · {String(info.left).padStart(2, '0')}s
          </div>
        </div>

        <div className="mt-auto">
          <p className="mb-2 text-[11px] text-[#8A8F98]">Information</p>
          <div className="space-y-px overflow-hidden rounded-lg text-xs">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between bg-white/[0.04] px-3 py-2">
                <span className="text-[#8A8F98]">{k}</span>
                <span className="text-[#E6E8EC]">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DensityView({ items, tick }) {
  if (!items.length) return <Empty text="No corridors match your filter." />;
  const dens = items.map((i, idx) => clamp(Math.round(i.queue * 3.4 + 16 + 7 * Math.sin(tick / 3 + idx * 1.7)), 6, 98));
  const avg = Math.round(dens.reduce((a, b) => a + b, 0) / dens.length);
  const series = Array.from({ length: 28 }, (_, i) => 50 + 16 * Math.sin((i + tick * 0.5) / 3.2) + 7 * Math.sin((i + tick * 0.5) / 1.4));
  const line = series.map((y, i) => `${i === 0 ? 'M' : 'L'}${((i / 27) * 240).toFixed(1)} ${(70 - (y - 30) * 0.9).toFixed(1)}`).join(' ');

  return (
    <div className="flex h-full">
      <div className="thin-scroll w-full shrink-0 space-y-3 overflow-y-auto p-5 sm:w-[56%] sm:border-r sm:border-white/[0.06]">
        <p className="text-xs text-[#8A8F98]">Vehicle density by intersection</p>
        {items.map((i, idx) => (
          <div key={i.id}>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="truncate text-[#D5D8DE]">{i.name}</span>
              <span className="font-mono text-[11px] text-[#8A8F98]">{dens[idx]}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full"
                animate={{ width: `${dens[idx]}%` }}
                transition={{ type: 'spring', stiffness: 90, damping: 20 }}
                style={{ background: densityColor(dens[idx]) }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="hidden flex-1 flex-col justify-center p-5 sm:flex">
        <p className="text-xs text-[#8A8F98]">Network density</p>
        <p className="mt-1 text-5xl font-semibold tracking-tight">
          {avg}
          <span className="text-2xl text-[#8A8F98]">%</span>
        </p>
        <svg viewBox="0 0 240 80" className="mt-5 w-full" aria-hidden="true">
          <defs>
            <linearGradient id="dens-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.16" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line} L240 80 L0 80 Z`} fill="url(#dens-fill)" />
          <path d={line} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        <p className="mt-2 font-mono text-[10px] text-[#6B7079]">Last 14 minutes</p>
      </div>
    </div>
  );
}

function OverrideView({ items }) {
  const active = useTrafficSignalStore((s) => s.activeSignal);
  const autoCycle = useTrafficSignalStore((s) => s.autoCycle);
  const setActiveSignal = useTrafficSignalStore((s) => s.setActiveSignal);
  const setAutoCycle = useTrafficSignalStore((s) => s.setAutoCycle);

  const candidates = (items.length ? items : INTERSECTIONS).slice(0, 4);
  const [target, setTarget] = useState(candidates[0].id);
  const [choice, setChoice] = useState(active);
  const [hold, setHold] = useState(30);
  const [priority, setPriority] = useState(false);
  const [status, setStatus] = useState(null);
  const targetItem = candidates.find((i) => i.id === target) ?? candidates[0];

  const apply = () => {
    setActiveSignal(choice);
    setAutoCycle(false);
    if (releaseTimer) clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => useTrafficSignalStore.getState().setAutoCycle(true), hold * 1000);
    setStatus(`${SIGNAL_META[choice].label} held at ${targetItem.name} for ${hold}s`);
  };

  const release = () => {
    if (releaseTimer) clearTimeout(releaseTimer);
    setAutoCycle(true);
    setStatus(null);
  };

  return (
    <div className="thin-scroll h-full space-y-4 overflow-y-auto p-5">
      <div className="flex flex-wrap gap-2">
        {candidates.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => setTarget(i.id)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs transition-colors',
              i.id === targetItem.id
                ? 'border-white/25 bg-white/10 text-white'
                : 'border-white/[0.08] text-[#8A8F98] hover:text-white'
            )}
          >
            {i.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {SIGNALS.map((s) => {
          const meta = SIGNAL_META[s];
          const selected = choice === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setChoice(s)}
              aria-pressed={selected}
              className="flex flex-col items-center gap-2 rounded-xl border bg-white/[0.03] py-4 text-xs transition-colors"
              style={{ borderColor: selected ? `${meta.hex}99` : 'rgba(255,255,255,0.08)' }}
            >
              <span
                className="h-8 w-8 rounded-full transition-all"
                style={{
                  background: meta.hex,
                  opacity: selected ? 1 : 0.35,
                  boxShadow: selected ? `0 0 26px ${meta.hex}` : 'none',
                }}
              />
              <span className="font-medium text-white">{meta.label}</span>
              <span className="text-[#8A8F98]">{meta.status}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#8A8F98]">
        <div className="flex items-center gap-1.5">
          Hold for
          {[15, 30, 60].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setHold(s)}
              className={cn(
                'rounded-md px-2 py-1 transition-colors',
                hold === s ? 'bg-white/10 text-white' : 'hover:text-white'
              )}
            >
              {s}s
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2">
          Emergency priority
          <button
            type="button"
            role="switch"
            aria-checked={priority}
            onClick={() => setPriority((p) => !p)}
            className={cn('relative h-5 w-9 rounded-full transition-colors', priority ? 'bg-white/80' : 'bg-white/10')}
          >
            <span
              className={cn(
                'absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-[#0B0C10] transition-transform',
                priority ? 'translate-x-4' : 'bg-white/70 translate-x-0'
              )}
              style={priority ? undefined : { background: 'rgba(255,255,255,0.7)' }}
            />
          </button>
        </label>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={apply}
          className="h-10 flex-1 rounded-xl bg-[#E5E7EB] text-sm font-medium text-[#0B0C10] transition-colors hover:bg-white"
        >
          Apply override
        </button>
        <button
          type="button"
          onClick={release}
          className="h-10 rounded-xl border border-white/10 px-4 text-sm text-[#D5D8DE] transition-colors hover:bg-white/[0.06]"
        >
          Release to auto
        </button>
      </div>

      <p className="flex items-center gap-2 text-xs text-[#8A8F98]">
        <SignalDot signal={active} />
        Live signal: <span className="text-white">{SIGNAL_META[active].label}</span>
        <span>· auto-cycle {autoCycle ? 'on' : 'off'}</span>
      </p>
      {status && (
        <p className="flex items-center gap-1.5 text-xs text-[#4ADE80]">
          <Check size={13} /> {status}
        </p>
      )}
    </div>
  );
}

function AlertsView({ alerts, onDismiss }) {
  if (!alerts.length) return <Empty icon={Check} text="All clear. No active alerts." />;
  return (
    <div className="thin-scroll h-full overflow-y-auto p-2">
      <AnimatePresence initial={false} mode="popLayout">
        {alerts.map((a) => {
          const L = LEVELS[a.level];
          const Icon = L.icon;
          return (
            <motion.div
              key={a.id}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: 28 }}
              transition={{ duration: 0.22 }}
              className="mb-1 flex items-start gap-3 rounded-lg px-3 py-3 hover:bg-white/[0.04]"
            >
              <span
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{ background: `${L.color}22`, color: L.color }}
              >
                <Icon size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-white">{a.title}</p>
                <p className="mt-0.5 text-xs leading-snug text-[#8A8F98]">{a.detail}</p>
              </div>
              <span className="shrink-0 pt-0.5 font-mono text-[10px] text-[#6B7079]">{a.time}</span>
              <button
                type="button"
                onClick={() => onDismiss(a.id)}
                aria-label={`Dismiss ${a.title}`}
                className="rounded-md p-1 text-[#6B7079] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------------------------------- zone dropdown */

function ZoneDropdown({ zone, onPick, onClose }) {
  const [q, setQ] = useState('');
  const list = ZONES.filter((z) => z.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <div className="absolute inset-0 z-20" onClick={onClose} aria-hidden="true" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4 }}
        transition={{ duration: 0.15 }}
        className="absolute right-3 top-[60px] z-30 w-[200px] origin-top-right overflow-hidden rounded-xl border border-white/10 bg-[rgba(30,31,37,0.97)] shadow-2xl"
      >
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search…"
          className="w-full border-b border-white/[0.07] bg-transparent px-4 py-3 text-xs text-white outline-none placeholder:text-[#6B7079]"
        />
        <ul className="p-1.5">
          {list.map((z) => (
            <li key={z}>
              <button
                type="button"
                onClick={() => onPick(z)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                  z === zone ? 'bg-white/10 text-white' : 'text-[#C5C9D0] hover:bg-white/[0.06]'
                )}
              >
                {z === 'All Zones' ? <List size={14} /> : <MapPin size={14} />}
                {z}
              </button>
            </li>
          ))}
          {!list.length && <li className="px-3 py-2 text-xs text-[#6B7079]">No zones found</li>}
        </ul>
      </motion.div>
    </>
  );
}

/* ------------------------------------------------------------------ dock */

function Dock({ view, onSelect, alertCount }) {
  const [hover, setHover] = useState(null);
  return (
    <div
      role="tablist"
      aria-label="Dashboard views"
      className="flex items-end gap-2.5 rounded-[22px] border border-white/10 bg-black/45 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl"
    >
      {VIEWS.map((v) => {
        const Icon = v.icon;
        const active = v.id === view;
        return (
          <div key={v.id} className="relative">
            <span className="pointer-events-none absolute -top-11 left-1/2 z-20 -translate-x-1/2">
              <AnimatePresence>
                {hover === v.id && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className="block whitespace-nowrap rounded-lg border border-white/10 bg-[#0B0C10] px-3 py-1.5 text-[13px] font-medium text-white"
                  >
                    {v.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <motion.button
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={v.label}
              onClick={() => onSelect(v.id)}
              onMouseEnter={() => setHover(v.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(v.id)}
              onBlur={() => setHover(null)}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.95 }}
              className={cn(
                'relative flex items-center justify-center rounded-2xl border transition-all duration-300',
                active ? 'h-16 w-16 border-white/20 text-white' : 'h-[52px] w-[52px] border-white/10 text-[#9CA1AB] hover:text-white'
              )}
              style={{
                background: active
                  ? 'linear-gradient(180deg,#4A4C54,#25262B)'
                  : 'linear-gradient(180deg,#26272C,#17181C)',
                boxShadow: active
                  ? 'inset 0 1px 0 rgba(255,255,255,0.35), 0 10px 30px rgba(0,0,0,0.5)'
                  : 'inset 0 1px 0 rgba(255,255,255,0.08)',
              }}
            >
              <Icon size={active ? 24 : 21} />
              {v.id === 'alerts' && alertCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF3B3B] px-1 text-[10px] font-semibold text-white">
                  {alertCount}
                </span>
              )}
            </motion.button>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------- component */

export default function DashboardPreview() {
  const view = useUiStore((s) => s.dashboardView);
  const setView = useUiStore((s) => s.setDashboardView);
  const signal = useTrafficSignalStore((s) => s.activeSignal);

  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState('All Zones');
  const [zoneOpen, setZoneOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(INTERSECTIONS[0].id);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setQuery('');
    setZoneOpen(false);
  }, [view]);

  const filtered = useMemo(
    () =>
      INTERSECTIONS.filter(
        (i) =>
          (zone === 'All Zones' || i.zone === zone) &&
          i.name.toLowerCase().includes(query.trim().toLowerCase())
      ),
    [zone, query]
  );
  const filteredAlerts = useMemo(
    () =>
      alerts.filter((a) =>
        `${a.title} ${a.detail}`.toLowerCase().includes(query.trim().toLowerCase())
      ),
    [alerts, query]
  );
  const selected = filtered.find((i) => i.id === selectedId) ?? filtered[0];

  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0];
  const CurrentIcon = current.icon;
  const showZone = view !== 'alerts';
  const clock = new Date().toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const dismiss = (id) => setAlerts((list) => list.filter((a) => a.id !== id));

  let content;
  if (view === 'density') content = <DensityView items={filtered} tick={tick} />;
  else if (view === 'override') content = <OverrideView items={filtered} />;
  else if (view === 'alerts') content = <AlertsView alerts={filteredAlerts} onDismiss={dismiss} />;
  else content = <LiveView items={filtered} selected={selected} onSelect={setSelectedId} tick={tick} />;

  return (
    <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-[#0A0B0E]">
      {/* signal-synced bloom at the bottom of the screen */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute bottom-[-28%] left-1/2 h-[62%] w-[72%] -translate-x-1/2 rounded-full opacity-30 blur-[90px]"
          style={{ backgroundColor: SIGNAL_META[signal].hex, transition: 'background-color 1000ms ease' }}
        />
      </div>

      {/* menu bar */}
      <div className="relative z-10 flex h-12 items-center justify-between px-5 text-[13px] text-[#B4B9C2]">
        <div className="flex items-center gap-5">
          <Logo size={16} />
          <span className="font-semibold text-white">Control Room</span>
          <span className="hidden gap-5 md:flex">
            {['File', 'Edit', 'View', 'Network', 'Window', 'Help'].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-1.5 md:flex">
            <Siren size={14} /> {alerts.length}
          </span>
          <span className="hidden lg:inline">Peak · 37m left</span>
          <Wifi size={15} />
          <BatteryFull size={17} />
          <span className="hidden sm:inline">{clock}</span>
        </div>
      </div>

      {/* launcher window */}
      <div className="relative z-10 mx-auto mt-5 w-[min(750px,calc(100%-24px))]">
        <div className="relative flex h-[475px] flex-col rounded-2xl border border-white/10 bg-[rgba(22,23,28,0.85)] shadow-[0_30px_80px_rgba(0,0,0,0.55)] backdrop-blur-xl">
          {/* header */}
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] px-4">
            <ChevronLeft size={20} className="shrink-0 text-[#8A8F98]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={current.placeholder}
              aria-label="Filter"
              className="min-w-0 flex-1 bg-transparent text-lg text-white outline-none placeholder:text-[#6B7079]"
            />
            {showZone && (
              <button
                type="button"
                onClick={() => setZoneOpen((o) => !o)}
                aria-expanded={zoneOpen}
                className="flex h-9 shrink-0 items-center gap-2 rounded-lg bg-white/[0.06] px-3 text-[13px] text-[#C5C9D0] transition-colors hover:bg-white/10"
              >
                <List size={15} />
                {zone}
                <ChevronDown size={14} className={cn('transition-transform', zoneOpen && 'rotate-180')} />
              </button>
            )}
          </div>

          {/* body */}
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
                transition={{ duration: 0.22 }}
                className="absolute inset-0"
              >
                {content}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* footer */}
          <div className="flex h-14 shrink-0 items-center justify-between border-t border-white/[0.06] px-3" aria-hidden="true">
            <div className="flex items-center gap-2 rounded-full bg-white/[0.07] py-1.5 pl-1.5 pr-3 text-xs text-[#D5D8DE]">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-b from-[#FFB020] to-[#FF7A1A] text-[#0B0C10]">
                <CurrentIcon size={14} />
              </span>
              {current.label}
            </div>
            <div className="flex items-center gap-3 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-[#C5C9D0]">
              <span className="flex items-center gap-2">
                Open Intersection
                <span className="flex h-5 w-6 items-center justify-center rounded border border-white/15">
                  <CornerDownLeft size={11} />
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-[#8A8F98]">
                Actions
                <span className="flex h-5 w-5 items-center justify-center rounded border border-white/15">
                  <Command size={10} />
                </span>
                <span className="flex h-5 w-5 items-center justify-center rounded border border-white/15 text-[10px]">K</span>
              </span>
            </div>
          </div>

          <AnimatePresence>
            {zoneOpen && showZone && (
              <ZoneDropdown
                zone={zone}
                onClose={() => setZoneOpen(false)}
                onPick={(z) => {
                  setZone(z);
                  setZoneOpen(false);
                }}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* floating icon dock */}
      <div className="relative z-10 flex justify-center pb-7 pt-9">
        <Dock view={view} onSelect={setView} alertCount={alerts.length} />
      </div>
    </div>
  );
}
