import { create } from "zustand";

export const SIGNALS = ["red", "amber", "green"];

export const SIGNAL_META = {
    red: { label: "Red", status: "Stop", hex: "#FF3B3B", rgb: [255, 59, 59] },
    amber: {
        label: "Amber",
        status: "Clear",
        hex: "#FFB020",
        rgb: [255, 176, 32],
    },
    green: { label: "Green", status: "Go", hex: "#22C55E", rgb: [34, 197, 94] },
};

// Ambient cycle order: red -> green -> amber -> red
export const NEXT_SIGNAL = { red: "green", green: "amber", amber: "red" };

// Seconds each state is held while auto-cycling
export const SIGNAL_HOLD = { red: 4.4, green: 4.4, amber: 1.8 };

export const useTrafficSignalStore = create((set) => ({
    activeSignal: "red",
    revealProgress: 0, // 0..1, written by the hero loop (quantised to 1%)
    phase: "dark", // 'dark' | 'revealing' | 'igniting' | 'live'
    autoCycle: true,
    setActiveSignal: (activeSignal) => set({ activeSignal }),
    setRevealProgress: (revealProgress) => set({ revealProgress }),
    setPhase: (phase) => set({ phase }),
    setAutoCycle: (autoCycle) => set({ autoCycle }),
    toggleAutoCycle: () => set((s) => ({ autoCycle: !s.autoCycle })),
}));
