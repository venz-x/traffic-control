import { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { useTrafficStore } from '../store/useTrafficStore';

export default function LoginDialog({ open, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const usernameId = useId();
  const passwordId = useId();

  const login = useTrafficStore((s) => s.login);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setErrorMessage('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Mandatory fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const onPointerUp = (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    setPassword('');
    setShowPassword(false);
    setErrorMessage('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      setUsername('');
      setPassword('');
      dialogRef.current?.close();
    } catch (err) {
      setErrorMessage(err.message || 'Invalid username or password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      {...{ closedby: 'any' }}
      className="w-full max-w-md rounded-2xl"
    >
      <div className="overflow-hidden rounded-2xl border border-line/20 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-line/15 bg-recessed px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 id={titleId} className="text-base font-semibold text-primary">
                Sign in to GreenWave AI
              </h1>
              <p className="text-xs text-muted">
                Authenticate for cycle runs, overrides, and admin config
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 text-muted transition hover:bg-card hover:text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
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
              className="field-input w-full rounded-lg border border-line/20 bg-inset px-3 py-2 text-sm text-primary placeholder:text-muted/70"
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
                className="field-input w-full rounded-lg border border-line/20 bg-inset py-2 pl-3 pr-10 text-sm text-primary placeholder:text-muted/70"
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
          </div>

          <div className="rounded-lg border border-line/15 bg-recessed px-3 py-2 text-[11px] text-muted">
            Local dev roles: <span className="font-mono text-secondary">officer</span> (cycles &amp; overrides) ·{' '}
            <span className="font-mono text-secondary">admin</span> (full zone &amp; timing config)
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg border border-line/20 bg-recessed px-3.5 py-2 text-xs font-medium text-secondary transition hover:bg-card-hover hover:text-primary"
            >
              Cancel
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
    </dialog>
  );
}
