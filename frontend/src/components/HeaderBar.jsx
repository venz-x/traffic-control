import {
  Activity,
  Cpu,
  LogIn,
  LogOut,
  Radio,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { DEFAULT_JUNCTION_ID } from '../constants/traffic';
import { useTrafficStore } from '../store/useTrafficStore';

const WS_BADGE_MAP = {
  connected: {
    label: 'Live WS',
    classes: 'border-signal-green/35 bg-signal-green/15 text-signal-green-text',
    Icon: Radio,
  },
  connecting: {
    label: 'Connecting',
    classes: 'border-info/35 bg-info/15 text-info',
    Icon: Radio,
  },
  reconnecting: {
    label: 'Reconnecting',
    classes: 'border-signal-amber/35 bg-signal-amber/15 text-signal-amber-text',
    Icon: WifiOff,
  },
};

export default function HeaderBar({ onOpenLogin }) {
  const health = useTrafficStore((s) => s.health);
  const wsStatus = useTrafficStore((s) => s.wsStatus);
  const user = useTrafficStore((s) => s.user);
  const cycle = useTrafficStore((s) => s.cycle);
  const config = useTrafficStore((s) => s.config);
  const uiVersion = useTrafficStore((s) => s.uiVersion);
  const setUiVersion = useTrafficStore((s) => s.setUiVersion);
  const logout = useTrafficStore((s) => s.logout);

  const junctionId = config?.junction_id || cycle?.junction_id || DEFAULT_JUNCTION_ID;
  const wsMeta = WS_BADGE_MAP[wsStatus] || WS_BADGE_MAP.connecting;
  const WsIcon = wsMeta.Icon;

  const dbOk = health?.database === 'ok';
  const yoloLoaded = Boolean(health?.detector_loaded);
  const healthOk = health?.status === 'ok';

  return (
    <header className="sticky top-0 z-30 border-b border-line/15 bg-recessed/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-base font-semibold tracking-tight text-primary">
                GreenWave AI
              </span>
              <span className="rounded-md border border-line/20 bg-inset px-2 py-0.5 font-mono text-xs font-medium text-secondary">
                {junctionId}
              </span>
            </div>
            <p className="text-xs text-muted">
              4-Way Adaptive Signal Control Room
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Interface version"
            className="inline-flex items-center rounded-lg border border-line/20 bg-inset p-0.5"
          >
            {[
              { id: 'v1', label: 'V1' },
              { id: 'v2', label: 'V2' },
            ].map((option) => {
              const active = uiVersion === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setUiVersion(option.id)}
                  className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    active
                      ? 'bg-accent/20 text-accent shadow-sm'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${wsMeta.classes}`}
          >
            <WsIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {wsMeta.label}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              healthOk
                ? 'border-signal-green/35 bg-signal-green/15 text-signal-green-text'
                : 'border-signal-amber/35 bg-signal-amber/15 text-signal-amber-text'
            }`}
            title={`Database: ${health?.database ?? 'checking'}, YOLO: ${yoloLoaded ? 'loaded' : 'not loaded'}`}
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            {health
              ? `API ${dbOk ? 'OK' : 'ERR'} · YOLO ${yoloLoaded ? 'Ready' : 'Off'}`
              : 'Checking API...'}
          </span>

          {user ? (
            <div className="flex items-center gap-2 rounded-lg border border-line/20 bg-inset px-2.5 py-1">
              <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="text-xs font-medium text-primary">{user.username}</span>
              <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wide text-accent">
                {user.role}
              </span>
              <button
                type="button"
                onClick={logout}
                className="ml-1 inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-secondary transition hover:bg-card hover:text-primary"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/25"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
