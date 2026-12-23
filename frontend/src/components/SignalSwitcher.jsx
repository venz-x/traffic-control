import { Pause, Play } from 'lucide-react';
import { cn } from '../lib/utils';
import {
  useTrafficSignalStore,
  SIGNALS,
  SIGNAL_META,
} from '../store/useTrafficSignalStore';

/** Subtle manual signal switcher pill for the hero corner. */
export default function SignalSwitcher({ className }) {
  const active = useTrafficSignalStore((s) => s.activeSignal);
  const autoCycle = useTrafficSignalStore((s) => s.autoCycle);
  const setActiveSignal = useTrafficSignalStore((s) => s.setActiveSignal);
  const toggleAutoCycle = useTrafficSignalStore((s) => s.toggleAutoCycle);

  return (
    <div
      role="group"
      aria-label="Traffic signal state"
      className={cn(
        'flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-[rgba(18,19,24,0.75)] p-1 shadow-[0_8px_30px_rgba(0,0,0,0.4)] backdrop-blur-xl',
        className
      )}
    >
      {SIGNALS.map((s) => {
        const meta = SIGNAL_META[s];
        const isActive = active === s;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={isActive}
            onClick={() => setActiveSignal(s)}
            className={cn(
              'flex h-8 items-center gap-2 rounded-full px-3 text-xs font-medium transition-colors',
              isActive ? 'bg-white/10 text-white' : 'text-[#8A8F98] hover:text-white'
            )}
          >
            <span
              className="h-2.5 w-2.5 rounded-full transition-all"
              style={{
                background: meta.hex,
                opacity: isActive ? 1 : 0.45,
                boxShadow: isActive ? `0 0 12px ${meta.hex}` : 'none',
              }}
            />
            <span className="hidden sm:inline">{meta.label}</span>
          </button>
        );
      })}
      <span className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />
      <button
        type="button"
        onClick={toggleAutoCycle}
        aria-pressed={autoCycle}
        aria-label={autoCycle ? 'Pause auto cycle' : 'Resume auto cycle'}
        className="flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#8A8F98] transition-colors hover:text-white"
      >
        {autoCycle ? <Pause size={13} /> : <Play size={13} />}
        <span className="hidden sm:inline">Auto</span>
      </button>
    </div>
  );
}
