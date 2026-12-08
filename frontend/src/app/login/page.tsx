'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';

const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '';
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailInvalid, setEmailInvalid] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast({
        variant: 'success',
        title: `Welcome back, ${user.fullName}`,
        description:
          user.role === 'admin'
            ? 'Signed in with Administrator privileges.'
            : 'Ready to book stadium passes.',
      });
      if (nextPath) {
        router.push(nextPath);
      } else {
        router.push(user.role === 'admin' ? '/admin' : '/bookings');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMsg(null);
    setEmailInvalid(false);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
      {/* Left Narrative */}
      <div className="space-y-5 lg:col-span-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#c4ff0e]/35 bg-[#c4ff0e]/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          JWT Protected Session
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Sign in to StadiumX
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-[#9aa7b8]">
          Access your live seat holds, scannable QR matchday passes, booking history,
          or administrator venue command center.
        </p>

        {/* Demo Accounts Box — strictly disabled unless NEXT_PUBLIC_DEMO_MODE === 'true' */}
        {IS_DEMO_MODE && (
          <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#38bdf8]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              DEMO ACCOUNTS
            </p>
            <p className="mt-1.5 text-xs text-[#9aa7b8]">
              Local demo environment active. Click an account below to prefill credentials:
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fillDemo('user@stadiumx.demo', 'User@123')}
                className="rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#c4ff0e]/50"
              >
                <span className="block text-xs font-bold text-white">Customer Demo</span>
                <span className="mt-0.5 block font-mono-tech text-[11px] text-[#c4ff0e]">
                  user@stadiumx.demo
                </span>
                <span className="mt-0.5 block font-mono-tech text-[11px] text-[#9aa7b8]">
                  Pass: User@123
                </span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@stadiumx.demo', 'Admin@123')}
                className="rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-3 text-left transition hover:border-[#38bdf8]/50"
              >
                <span className="block text-xs font-bold text-white">Admin Demo</span>
                <span className="mt-0.5 block font-mono-tech text-[11px] text-[#38bdf8]">
                  admin@stadiumx.demo
                </span>
                <span className="mt-0.5 block font-mono-tech text-[11px] text-[#9aa7b8]">
                  Pass: Admin@123
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Sign-In Form */}
      <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 shadow-2xl sm:p-8 lg:col-span-6">
        <form onSubmit={handleSubmit} className="space-y-5" aria-label="Sign in form">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#f43f5e]/45 bg-[#f43f5e]/15 p-3.5 text-xs text-[#fda4af]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
            >
              Email address
            </label>
            <span id="login-email-hint" className="mt-0.5 block text-xs text-[#7c899b]">
              Format: you@example.com
            </span>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              aria-describedby={
                emailInvalid ? 'login-email-hint login-email-err' : 'login-email-hint'
              }
              aria-invalid={emailInvalid ? 'true' : 'false'}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailInvalid && e.currentTarget.validity.valid) {
                  setEmailInvalid(false);
                }
              }}
              onBlur={(e) => {
                if (e.currentTarget.value && !e.currentTarget.validity.valid) {
                  setEmailInvalid(true);
                }
              }}
              className="sx-input mt-1.5"
            />
            {emailInvalid && (
              <p id="login-email-err" className="mt-1.5 text-xs text-[#fda4af]">
                Error: Enter a valid email address such as user@stadiumx.demo.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
              >
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#9aa7b8] hover:text-white"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Show
                  </>
                )}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              enterKeyHint="done"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="sx-input mt-1.5"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-3 text-sm font-bold text-[#07090d] transition hover:bg-[#d5ff54] disabled:opacity-55"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-[#9aa7b8]">
          New to StadiumX?{' '}
          <Link href="/register" className="font-semibold text-[#c4ff0e] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-20 text-center text-[#9aa7b8]">Loading sign in...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
