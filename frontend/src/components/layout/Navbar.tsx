'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  CalendarDays,
  Compass,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from './ToastProvider';

const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAuth();
  const { showToast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '/', label: 'Home', icon: Activity },
    { href: '/events', label: 'Events', icon: CalendarDays },
    { href: '/stadiums', label: 'Stadiums', icon: Compass },
    ...(IS_DEMO_MODE || user?.role === 'admin'
      ? [{ href: '/demo', label: 'Explore Demo', icon: Sparkles }]
      : []),
    ...(user ? [{ href: '/bookings', label: 'My Passes', icon: Ticket }] : []),
    ...(user?.role === 'admin'
      ? [{ href: '/admin', label: 'Admin Console', icon: ShieldCheck }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    showToast({
      variant: 'info',
      title: 'Signed out',
      description: 'Your StadiumX session has ended.',
    });
    router.push('/');
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/[0.08] bg-[#07090d]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-white no-underline"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#c4ff0e] text-[#07090d] transition-transform group-hover:scale-105">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <ellipse cx="12" cy="12" rx="9.5" ry="6.5" />
              <ellipse cx="12" cy="12" rx="4.5" ry="2.8" />
              <line x1="12" y1="5.5" x2="12" y2="18.5" />
            </svg>
          </span>
          <span className="font-display text-xl font-bold tracking-tight">
            STADIUM<span className="text-[#c4ff0e]">X</span>
          </span>
        </Link>

        {/* Desktop Primary Nav */}
        <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
          {navLinks.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-white/[0.07] text-[#c4ff0e]'
                    : 'text-[#9aa7b8] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2.5 -bottom-[1px] h-[2px] rounded-full bg-[#c4ff0e]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="hidden items-center gap-2.5 whitespace-nowrap lg:flex">
          {loading ? (
            <div className="h-9 w-28 animate-pulse rounded-lg bg-white/10" />
          ) : user ? (
            <div className="flex items-center gap-2.5">
              <Link
                href="/bookings"
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0d121a] px-3 py-1.5 text-sm text-[#f4f7fb] transition hover:border-white/25"
              >
                <UserIcon className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                <span className="max-w-[140px] truncate font-medium">
                  {user.fullName}
                </span>
                {user.role === 'admin' && (
                  <span className="rounded bg-[#c4ff0e]/15 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#c4ff0e]">
                    Admin
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm font-medium text-[#9aa7b8] transition hover:border-white/25 hover:text-white"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#f4f7fb] transition hover:bg-white/[0.06]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-[#c4ff0e] px-4 py-2 text-sm font-bold text-[#07090d] transition hover:bg-[#d4ff4f]"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-white lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-[#0d121a] px-4 py-4 lg:hidden"
        >
          <ul className="space-y-1">
            {navLinks.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-[#c4ff0e]/10 text-[#c4ff0e]'
                        : 'text-[#cbd5e1] hover:bg-white/5'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 border-t border-white/10 pt-4">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{user.fullName}</p>
                  <p className="text-xs text-[#9aa7b8]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-white/15 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-[#c4ff0e] py-2.5 text-center text-sm font-bold text-[#07090d]"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
