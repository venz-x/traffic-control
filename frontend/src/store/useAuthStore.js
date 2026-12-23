import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const nameFromEmail = (email) =>
  email
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Mock auth store. Nothing here talks to a server; swap the bodies of
 * signIn / signUp / oauth for real API calls when you have a backend.
 */
export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      isLoading: false,
      error: null,
      notice: null,

      clearFeedback: () => set({ error: null, notice: null }),

      signIn: async ({ email, password }) => {
        set({ isLoading: true, error: null, notice: null });
        await wait(900);
        if (!EMAIL_RE.test(email.trim())) {
          set({ isLoading: false, error: 'Enter a valid email address.' });
          return;
        }
        if (!password) {
          set({ isLoading: false, notice: `Magic link sent to ${email.trim()}. Check your inbox.` });
          return;
        }
        if (password.length < 6) {
          set({ isLoading: false, error: 'Password must be at least 6 characters.' });
          return;
        }
        set({
          isLoading: false,
          user: { name: nameFromEmail(email.trim()), email: email.trim(), provider: 'password' },
        });
      },

      signUp: async ({ name, email, password }) => {
        set({ isLoading: true, error: null, notice: null });
        await wait(1000);
        if (!name.trim()) {
          set({ isLoading: false, error: 'Please enter your full name.' });
          return;
        }
        if (!EMAIL_RE.test(email.trim())) {
          set({ isLoading: false, error: 'Enter a valid email address.' });
          return;
        }
        if (!password) {
          set({
            isLoading: false,
            notice: `Welcome, ${name.trim().split(' ')[0]}. Magic link sent to ${email.trim()}.`,
          });
          return;
        }
        if (password.length < 6) {
          set({ isLoading: false, error: 'Password must be at least 6 characters.' });
          return;
        }
        set({
          isLoading: false,
          user: { name: name.trim(), email: email.trim(), provider: 'password' },
        });
      },

      oauth: async (provider) => {
        set({ isLoading: true, error: null, notice: null });
        await wait(700);
        set({
          isLoading: false,
          user: {
            name: `${provider} User`,
            email: `demo@${provider.toLowerCase()}.mock`,
            provider,
          },
        });
      },

      signOut: () => set({ user: null, error: null, notice: null }),
    }),
    {
      name: 'greenwave-auth',
      partialize: (state) => ({ user: state.user }),
    }
  )
);
