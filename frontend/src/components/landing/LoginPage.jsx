import { useId, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react';
import { APP_ROUTES } from '../../lib/appRoutes';
import { useTrafficStore } from '../../store/useTrafficStore';
import LandingNavbar from './LandingNavbar';

export default function LoginPage({
  currentRoute,
  fromDashboard = false,
  onNavigate,
  onNavigateAnchor,
  onLoginSuccess,
}) {
  const titleId = useId();
  const usernameId = useId();
  const passwordId = useId();

  const login = useTrafficStore((s) => s.login);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      setUsername('');
      setPassword('');
      onLoginSuccess();
    } catch (err) {
      setErrorMessage(err.message || 'Invalid username or password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-base text-primary hw-landing-dot-grid">
      <LandingNavbar
        currentRoute={currentRoute}
        isAuthenticated={false}
        user={null}
        onNavigate={onNavigate}
        onNavigateAnchor={onNavigateAnchor}
      />

      <main className="mx-auto flex max-w-[1360px] flex-col items-center justify-center px-3 py-10 sm:px-4 sm:py-16 lg:px-6">
        <div className="hw-matte-panel w-full max-w-md overflow-hidden rounded-2xl border border-line/25">
          {/* Top hardware faceplate header */}
          <div className="border-b border-line/20 bg-hw-oled/85 px-5 py-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-secondary">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-accent"
                />
                AUTH-01 // CONTROL DECK ACCESS
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                JWT ROLE GATE
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line/25 bg-hw-keycap text-accent">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h1
                  id={titleId}
                  className="text-lg font-semibold tracking-tight text-primary"
                >
                  Sign in to GreenWave AI
                </h1>
                <p className="text-xs text-muted">
                  Authenticate for live telemetry, overrides, and configuration
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            aria-labelledby={titleId}
            className="space-y-4 p-5 sm:p-6"
          >
            {fromDashboard && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-line/30 bg-hw-oled px-3.5 py-2.5 text-xs leading-relaxed text-primary"
              >
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>
                  Sign in with an operator or admin account to access the live
                  control deck.
                </span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-signal-red/40 bg-signal-red/15 px-3 py-2 text-xs font-medium text-signal-red-text"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <label
                htmlFor={usernameId}
                className="mb-1.5 block text-xs font-medium text-secondary"
              >
                Username
              </label>
              <input
                id={usernameId}
                name="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
                required
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="next"
                placeholder="officer or admin"
                className="field-input w-full rounded-lg border border-line/25 bg-hw-oled px-3 py-2 text-sm text-primary placeholder:text-muted/75 focus:border-accent/60 focus:outline-none"
              />
              <p className="field-error-msg mt-1 text-xs text-signal-red-text">
                Please enter your username.
              </p>
            </div>

            <div>
              <label
                htmlFor={passwordId}
                className="mb-1.5 block text-xs font-medium text-secondary"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  enterKeyHint="done"
                  placeholder="Enter password"
                  className="field-input w-full rounded-lg border border-line/25 bg-hw-oled py-2 pl-3 pr-10 text-sm text-primary placeholder:text-muted/75 focus:border-accent/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted transition hover:text-primary"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="field-error-msg mt-1 text-xs text-signal-red-text">
                Please enter your password.
              </p>
            </div>

            <div className="rounded-lg border border-line/15 bg-hw-oled/65 px-3 py-2 text-[11px] text-muted">
              Local dev roles:{' '}
              <span className="font-mono text-secondary">officer</span> (cycles
              &amp; overrides) ·{' '}
              <span className="font-mono text-secondary">admin</span> (full zone
              &amp; timing config)
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate(APP_ROUTES.HOME)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line/25 bg-hw-keycap px-3.5 py-2 text-xs font-medium text-secondary transition hover:border-line/40 hover:text-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Home
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition hover:bg-accent/90 disabled:opacity-50"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
