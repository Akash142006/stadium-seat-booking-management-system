'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [passwordInvalid, setPasswordInvalid] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await register({
        fullName,
        email,
        password,
        phone: phone.trim() || undefined,
      });
      showToast({
        variant: 'success',
        title: 'Account created',
        description: `Welcome to StadiumX, ${user.fullName}.`,
      });
      router.push('/events');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to register account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 shadow-2xl sm:p-8">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#c4ff0e]/35 bg-[#c4ff0e]/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Customer Pass Account
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
          Create your StadiumX account
        </h1>
        <p className="mt-1.5 text-sm text-[#9aa7b8]">
          Reserve seats in real time, receive verified QR passes, and manage upcoming
          fixtures.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" aria-label="Sign up form">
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
              htmlFor="register-name"
              className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
            >
              Full name <span aria-hidden="true" className="text-[#c4ff0e]">*</span>
            </label>
            <input
              id="register-name"
              name="fullName"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              enterKeyHint="next"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="sx-input mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
            >
              Email <span aria-hidden="true" className="text-[#c4ff0e]">*</span>
            </label>
            <span id="reg-email-hint" className="mt-0.5 block text-xs text-[#7c899b]">
              Used for login and digital pass delivery (you@example.com)
            </span>
            <input
              id="register-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              aria-describedby={
                emailInvalid ? 'reg-email-hint reg-email-err' : 'reg-email-hint'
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
              <p id="reg-email-err" className="mt-1.5 text-xs text-[#fda4af]">
                Error: Please enter a valid email address.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
            >
              Phone number (optional)
            </label>
            <input
              id="register-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              enterKeyHint="next"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="sx-input mt-1.5"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="register-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#cbd5e1]"
              >
                Password <span aria-hidden="true" className="text-[#c4ff0e]">*</span>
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
            <span id="reg-pass-hint" className="mt-0.5 block text-xs text-[#7c899b]">
              At least 8 characters
            </span>
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              enterKeyHint="done"
              aria-describedby={
                passwordInvalid ? 'reg-pass-hint reg-pass-err' : 'reg-pass-hint'
              }
              aria-invalid={passwordInvalid ? 'true' : 'false'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordInvalid && e.currentTarget.value.length >= 8) {
                  setPasswordInvalid(false);
                }
              }}
              onBlur={(e) => {
                if (e.currentTarget.value && e.currentTarget.value.length < 8) {
                  setPasswordInvalid(true);
                }
              }}
              className="sx-input mt-1.5"
            />
            {passwordInvalid && (
              <p id="reg-pass-err" className="mt-1.5 text-xs text-[#fda4af]">
                Error: Password must be at least 8 characters long.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-3 text-sm font-bold text-[#07090d] transition hover:bg-[#d5ff54] disabled:opacity-55"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-[#9aa7b8]">
          Already registered?{' '}
          <Link href="/login" className="font-semibold text-[#c4ff0e] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
