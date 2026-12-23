import { create } from 'zustand';

export const useUiStore = create((set) => ({
  dashboardView: 'live', // 'live' | 'density' | 'override' | 'alerts'
  setDashboardView: (dashboardView) => set({ dashboardView }),
}));
