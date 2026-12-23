# Greenwave: Traffic Control frontend

React + Zustand + Tailwind CSS + Framer Motion + Lucide React, built with Vite.

## Run

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Structure

```
src/
  components/
    Navbar.jsx               floating glass nav
    HeroTrafficReveal.jsx    WebGL fluted-glass traffic light reveal (4 phases)
    SignalSwitcher.jsx       manual red/amber/green pill + auto toggle
    GlowParticleCard.jsx     reusable glow + particle wrapper
    DashboardPreview.jsx     mock dashboard with icon dock (4 views)
    AuthForm.jsx             shared sign in / sign up form
    AuthLayout.jsx, Logo.jsx, OAuthIcons.jsx
  pages/  Home.jsx  SignIn.jsx  SignUp.jsx
  store/  useTrafficSignalStore.js  useAuthStore.js  useUiStore.js
  lib/    heroShader.js  utils.js
  hooks/  useAmbientCycle.js
```

## Notes

- Hero timeline (seconds): 0.7 reveal starts, 2.6 red/amber/green ignite in sequence, 5.6 ambient loop (red, green, amber).
  Tweak the constants at the top of `HeroTrafficReveal.jsx`; rib angle, pitch and grain live in `lib/heroShader.js`.
- If WebGL is unavailable the hero falls back to a static CSS ribbed background.
- `prefers-reduced-motion` skips the intro and stops auto-cycling.
- Auth is mocked (`useAuthStore`); session persists in localStorage under `greenwave-auth`.
- The Signal Override view writes to `useTrafficSignalStore`, so the card glow and hero lamp follow it.
