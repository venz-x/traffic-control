import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Loader2 } from 'lucide-react';
import GlowParticleCard from './GlowParticleCard';
import Logo from './Logo';
import { AppleIcon, GithubIcon, GoogleIcon } from './OAuthIcons';
import { APP_NAME } from '../config';
import { cn } from '../lib/utils';
import { useAuthStore } from '../store/useAuthStore';

const OAUTH = [
  { id: 'Apple', label: 'Continue with Apple', Icon: AppleIcon },
  { id: 'GitHub', label: 'Continue with GitHub', Icon: GithubIcon },
  { id: 'Google', label: 'Continue with Google', Icon: GoogleIcon },
  { id: 'Passkey', label: 'Continue with a passkey', Icon: KeyRound },
];

const inputCls =
  'h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm text-white outline-none transition placeholder:text-[#6B7079] focus:border-white/30 focus:bg-white/[0.06] focus:ring-2 focus:ring-white/10';

export default function AuthForm({ mode }) {
  const isSignUp = mode === 'signup';
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const notice = useAuthStore((s) => s.notice);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const oauth = useAuthStore((s) => s.oauth);
  const clearFeedback = useAuthStore((s) => s.clearFeedback);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    clearFeedback();
  }, [mode, clearFeedback]);

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const onSubmit = (e) => {
    e.preventDefault();
    if (isLoading) return;
    if (isSignUp) signUp({ name, email, password });
    else signIn({ email, password });
  };

  const primaryLabel = password ? (isSignUp ? 'Create account' : 'Log in') : 'Send Magic Link';

  return (
    <GlowParticleCard glow="signal" particles={52} className="w-full max-w-[380px]">
      <div className="px-7 pb-7 pt-9">
        <div className="flex flex-col items-center">
          <Logo size={48} />
          <h1 className="mt-5 text-center text-[22px] font-semibold tracking-tight text-white">
            {isSignUp ? 'Create your account' : `Log in to ${APP_NAME}`}
          </h1>
        </div>

        <div className="mt-7 grid grid-cols-4 gap-2.5">
          {OAUTH.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              title={label}
              disabled={isLoading}
              onClick={() => oauth(id)}
              className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#C5C9D0] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/20 disabled:opacity-50"
            >
              <Icon size={20} />
            </button>
          ))}
        </div>

        <div className="my-4 flex items-center justify-center text-xs text-[#6B7079]">or</div>

        <form onSubmit={onSubmit} noValidate className="space-y-2.5">
          {isSignUp && (
            <input
              type="text"
              name="name"
              autoComplete="name"
              placeholder="Full name"
              aria-label="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          )}
          <input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Email address"
            aria-label="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
          />
          <input
            type="password"
            name="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            placeholder="Password (optional)"
            aria-label="Password (optional)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />

          {error && (
            <p role="alert" className="pt-1 text-[13px] text-[#FF6B6B]">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="pt-1 text-[13px] text-[#4ADE80]">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className={cn(
              'flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E5E7EB] text-sm font-medium text-[#0B0C10] transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-70'
            )}
          >
            {isLoading ? <Loader2 size={16} className="animate-spin" /> : null}
            {isLoading ? 'Please wait' : primaryLabel}
          </button>
        </form>

        <Link
          to={isSignUp ? '/signin' : '/signup'}
          className="mt-7 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 text-sm text-[#B4B9C2] transition hover:bg-white/[0.05] hover:text-white"
        >
          {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          <ArrowRight size={14} />
        </Link>
      </div>
    </GlowParticleCard>
  );
}
