import { useEffect } from 'react';
import { useTrafficSignalStore, NEXT_SIGNAL, SIGNAL_HOLD } from '../store/useTrafficSignalStore';

/**
 * Lightweight signal auto-cycle for pages that don't run the hero render loop
 * (sign in / sign up), so the card glow keeps drifting red -> green -> amber.
 */
export default function useAmbientCycle() {
  useEffect(() => {
    let elapsed = 0;
    let last = useTrafficSignalStore.getState().activeSignal;
    const id = setInterval(() => {
      const s = useTrafficSignalStore.getState();
      if (s.activeSignal !== last) {
        last = s.activeSignal;
        elapsed = 0;
      }
      elapsed += 0.25;
      if (s.autoCycle && elapsed >= SIGNAL_HOLD[s.activeSignal]) {
        s.setActiveSignal(NEXT_SIGNAL[s.activeSignal]);
      }
    }, 250);
    return () => clearInterval(id);
  }, []);
}
