'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';
import { formatCurrency, formatEventDate, formatTierLabel } from '@/lib/format';
import type {
  ConcurrencyRaceResult,
  EventItem,
  SeatNode,
  StadiumSummary,
} from '@/types';
import { DemoTourBar } from '@/components/demo/DemoTourBar';

const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export default function DemoShowcasePage() {
  const router = useRouter();
  const { user, login } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [stadiums, setStadiums] = useState<StadiumSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Concurrency Lab State
  const [selectedEventId, setSelectedEventId] = useState('');
  const [availableSeats, setAvailableSeats] = useState<SeatNode[]>([]);
  const [selectedSeatId, setSelectedSeatId] = useState('');
  const [racing, setRacing] = useState(false);
  const [raceResult, setRaceResult] = useState<ConcurrencyRaceResult | null>(null);
  const [releasing, setReleasing] = useState(false);
  const [loggingInDemo, setLoggingInDemo] = useState(false);

  useEffect(() => {
    Promise.all([api.events.list(), api.stadiums.list()])
      .then(([evRes, stRes]) => {
        const bookable = evRes.events.filter(
          (e) =>
            e.status !== 'completed' &&
            e.status !== 'cancelled' &&
            new Date(e.eventDate).getTime() > Date.now()
        );
        setEvents(bookable);
        setStadiums(stRes.stadiums);
        if (bookable[0]) {
          setSelectedEventId(bookable[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadAvailableSeatsForEvent = async (eventId: string) => {
    const ev = events.find((e) => e.id === eventId);
    if (!ev) return;
    try {
      const seatData = await api.stadiums.getSeats(ev.stadium.id, ev.id);
      const free = seatData.seats.filter((s) => s.status === 'available').slice(0, 24);
      setAvailableSeats(free);
      if (free[0]) setSelectedSeatId(free[0].id);
    } catch {
      setAvailableSeats([]);
    }
  };

  useEffect(() => {
    if (selectedEventId && events.length > 0) {
      loadAvailableSeatsForEvent(selectedEventId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEventId, events.length]);

  const canRunConcurrencyLab =
    Boolean(user) &&
    (user?.role === 'admin' ||
      (IS_DEMO_MODE && user?.email.toLowerCase().endsWith('@stadiumx.demo')));

  const handleQuickDemoSignIn = async (role: 'customer' | 'admin', redirectTo?: string) => {
    if (!IS_DEMO_MODE) return;
    setLoggingInDemo(true);
    try {
      const email = role === 'admin' ? 'admin@stadiumx.demo' : 'user@stadiumx.demo';
      const password = role === 'admin' ? 'Admin@123' : 'User@123';
      const logged = await login(email, password);
      showToast({
        variant: 'success',
        title: `Signed in as ${logged.fullName}`,
        description:
          role === 'admin'
            ? 'Administrator console and demo concurrency tools unlocked.'
            : 'Demo customer session active.',
      });
      if (redirectTo) router.push(redirectTo);
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Demo login failed',
        description: err instanceof Error ? err.message : 'Check backend connection',
      });
    } finally {
      setLoggingInDemo(false);
    }
  };

  const handleRunRace = async () => {
    if (!selectedEventId || !selectedSeatId) return;
    setRacing(true);
    try {
      const result = await api.demo.runConcurrencyRace(selectedEventId, selectedSeatId);
      setRaceResult(result);
      showToast({
        variant: 'success',
        title: `Race resolved on ${result.seatCode}`,
        description: 'Strictly 1 PostgreSQL transaction won (201); the rival received 409 Conflict.',
      });
      await loadAvailableSeatsForEvent(selectedEventId);
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Concurrency test failed',
        description: err instanceof Error ? err.message : 'Unable to execute race',
      });
    } finally {
      setRacing(false);
    }
  };

  const handleReleaseHold = async () => {
    if (!raceResult?.winningHoldId) return;
    setReleasing(true);
    try {
      await api.demo.releaseHold(raceResult.winningHoldId);
      setRaceResult(null);
      await loadAvailableSeatsForEvent(selectedEventId);
      showToast({
        variant: 'info',
        title: 'Test seat hold released',
        description: 'Seat returned to available inventory for another test run.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to release hold',
        description: err instanceof Error ? err.message : 'Try again',
      });
    } finally {
      setReleasing(false);
    }
  };

  const recommendedEvent = events[0];
  const highlightedStadium =
    stadiums.find((s) => s.slug.includes('narendra-modi')) || stadiums[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="rounded-2xl border border-[#c4ff0e]/30 bg-gradient-to-br from-[#0e1520] via-[#0b1017] to-[#07090d] p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#c4ff0e]/40 bg-[#c4ff0e]/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Interactive Interview & Demo Showcase
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Explore StadiumX End-to-End
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#cbd5e1]">
              Walk through live sporting fixtures, test the interactive SVG stadium bowl,
              switch between Customer and Administrator experiences, and fire a real
              PostgreSQL concurrent double-booking race against{' '}
              <code className="font-mono-tech text-[#c4ff0e]">SELECT ... FOR UPDATE</code>.
            </p>
          </div>
          <DemoTourBar />
        </div>

        {/* One-Click Demo Role Launchers */}
        {IS_DEMO_MODE && (
          <div className="mt-8 grid gap-4 border-t border-white/10 pt-6 md:grid-cols-2">
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#080b10] p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#c4ff0e]">
                  Customer Experience
                </p>
                <p className="mt-1 font-mono-tech text-xs text-white">
                  user@stadiumx.demo • User@123
                </p>
                <p className="mt-0.5 text-xs text-[#9aa7b8]">
                  Book seats, test 8-min countdown, view QR passes & cancel bookings.
                </p>
              </div>
              <button
                type="button"
                disabled={loggingInDemo}
                onClick={() => handleQuickDemoSignIn('customer', '/bookings')}
                className="shrink-0 rounded-xl bg-[#c4ff0e] px-4 py-2.5 text-xs font-bold text-[#07090d] transition hover:bg-[#d5ff54]"
              >
                <UserCheck className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
                Enter as Customer
              </button>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#080b10] p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
                  Administrator Console
                </p>
                <p className="mt-1 font-mono-tech text-xs text-white">
                  admin@stadiumx.demo • Admin@123
                </p>
                <p className="mt-0.5 text-xs text-[#9aa7b8]">
                  Inspect live DB analytics, create/edit events, manage users & ledgers.
                </p>
              </div>
              <button
                type="button"
                disabled={loggingInDemo}
                onClick={() => handleQuickDemoSignIn('admin', '/admin')}
                className="shrink-0 rounded-xl bg-[#38bdf8] px-4 py-2.5 text-xs font-bold text-[#07090d] transition hover:bg-[#7dd3fc]"
              >
                <ShieldCheck className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
                Enter as Admin
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Recommended Event + Highlighted Stadium + Example Booking Workflow */}
      <section className="mt-10 grid gap-6 lg:grid-cols-12">
        {/* Recommended Event */}
        <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-4">
          <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#c4ff0e]">
            Recommended Fixture
          </span>
          {loading || !recommendedEvent ? (
            <div className="mt-4 h-44 animate-pulse rounded-xl bg-white/5" />
          ) : (
            <div className="mt-3">
              <h2 className="text-xl font-bold text-white">{recommendedEvent.title}</h2>
              <p className="mt-1 text-xs text-[#38bdf8]">
                {recommendedEvent.tournament}
              </p>
              <p className="mt-2 text-xs text-[#9aa7b8]">
                {formatEventDate(recommendedEvent.eventDate)} •{' '}
                {recommendedEvent.stadium.name}, {recommendedEvent.stadium.city}
              </p>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-[#080b10] px-4 py-3 text-xs">
                <span className="text-[#9aa7b8]">Live Available Seats</span>
                <span className="font-mono-tech font-bold text-[#c4ff0e]">
                  {recommendedEvent.availability.availableSeats} /{' '}
                  {recommendedEvent.availability.totalSeats}
                </span>
              </div>
              <Link
                href={`/events/${recommendedEvent.slug}`}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#c4ff0e] px-4 py-2.5 text-xs font-bold text-[#07090d]"
              >
                Open Interactive Seat Map
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        {/* Highlighted Stadium */}
        <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-4">
          <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#38bdf8]">
            Highlighted Stadium
          </span>
          {loading || !highlightedStadium ? (
            <div className="mt-4 h-44 animate-pulse rounded-xl bg-white/5" />
          ) : (
            <div className="mt-3">
              <h2 className="text-xl font-bold text-white">{highlightedStadium.name}</h2>
              <p className="mt-1 text-xs text-[#9aa7b8]">
                {highlightedStadium.city}, {highlightedStadium.country}
              </p>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#cbd5e1]">
                {highlightedStadium.description}
              </p>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-[#080b10] px-4 py-3 text-xs">
                <span className="text-[#9aa7b8]">Bowl Capacity</span>
                <span className="font-mono-tech font-bold text-white">
                  {highlightedStadium.capacity.toLocaleString()} •{' '}
                  {highlightedStadium.mappedSeatsCount} mapped
                </span>
              </div>
              <Link
                href={`/stadiums/${highlightedStadium.slug}`}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#38bdf8]/45 bg-[#38bdf8]/10 px-4 py-2.5 text-xs font-bold text-[#7dd3fc] hover:bg-[#38bdf8]/20"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Explore Architectural Bowl
              </Link>
            </div>
          )}
        </div>

        {/* Example Booking Workflow */}
        <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-4">
          <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#f59e0b]">
            5-Step Booking Workflow
          </span>
          <h2 className="mt-2 text-xl font-bold text-white">How Ticket Locking Works</h2>
          <ol className="mt-3 space-y-2.5 text-xs text-[#cbd5e1]">
            <li className="flex items-start gap-2">
              <span className="font-mono-tech font-bold text-[#c4ff0e]">01</span>
              <span>Discover & filter events by sport, date, and venue.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tech font-bold text-[#c4ff0e]">02</span>
              <span>Zoom into North, South, East, or West stands on the SVG map.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tech font-bold text-[#c4ff0e]">03</span>
              <span>Acquire an 8-minute row-locked hold with live countdown.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tech font-bold text-[#c4ff0e]">04</span>
              <span>Complete clearly labeled simulated checkout inside the modal.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono-tech font-bold text-[#c4ff0e]">05</span>
              <span>Receive a signed QR ticket pass & downloadable HTML ticket.</span>
            </li>
          </ol>
        </div>
      </section>

      {/* DEVELOPER / INTERVIEW SECTION: CONCURRENCY EXPLANATION & LIVE SIMULATOR */}
      <section
        id="concurrency-lab"
        className="mt-12 rounded-2xl border border-white/15 bg-[#0b1017] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
              <Database className="h-4 w-4" aria-hidden="true" />
              SDE Interview Deep Dive • Real PostgreSQL Transactions
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
              Concurrency & Double-Booking Prevention Lab
            </h2>
          </div>
          <span className="rounded-lg border border-[#10b981]/35 bg-[#10b981]/10 px-3 py-1.5 font-mono-tech text-xs font-semibold text-[#34d399]">
            Isolation: READ COMMITTED + FOR UPDATE
          </span>
        </div>

        {/* Architectural Explanation */}
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#080b10] p-4">
            <p className="font-mono-tech text-xs font-bold text-[#c4ff0e]">
              1. Materialized Rows
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9aa7b8]">
              Every physical seat is pre-materialized per event in{' '}
              <code className="text-white">event_seats</code>, ensuring PostgreSQL always
              has concrete rows to lock before a booking exists.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080b10] p-4">
            <p className="font-mono-tech text-xs font-bold text-[#38bdf8]">
              2. SELECT ... FOR UPDATE
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9aa7b8]">
              Transactions sort requested <code className="text-white">seat_id</code>{' '}
              values ascending (preventing deadlocks) and acquire exclusive row locks via{' '}
              <code className="text-white">ORDER BY seat_id ASC FOR UPDATE</code>.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080b10] p-4">
            <p className="font-mono-tech text-xs font-bold text-[#f59e0b]">
              3. HTTP 409 Conflict
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9aa7b8]">
              The second concurrent request wakes up after Transaction A commits, sees{' '}
              <code className="text-white">status = &apos;held&apos;</code>, rolls back,
              and returns <code className="text-[#fb7185]">409 SEAT_UNAVAILABLE</code>.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#080b10] p-4">
            <p className="font-mono-tech text-xs font-bold text-[#a78bfa]">
              4. Unique Index Safety Net
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9aa7b8]">
              A partial unique index{' '}
              <code className="text-white">uq_booking_seats_active_event_seat</code>{' '}
              guarantees at storage level that only 1 active ticket can ever exist per seat.
            </p>
          </div>
        </div>

        {/* Interactive Race Tool */}
        <div className="mt-8 rounded-2xl border border-white/10 bg-[#07090d] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white">
                Live Dual-Request Concurrency Simulator
              </h3>
              <p className="mt-1 text-xs text-[#9aa7b8]">
                Executes two real concurrent <code className="text-white">POST</code>{' '}
                booking hold transactions against PostgreSQL using{' '}
                <code className="text-white">user@stadiumx.demo</code> (Request A) and{' '}
                <code className="text-white">priya@stadiumx.demo</code> (Request B).
              </p>
            </div>
            <span className="rounded-md bg-white/5 px-2.5 py-1 font-mono-tech text-[11px] text-[#9aa7b8]">
              POST /api/demo/concurrency-test
            </span>
          </div>

          {!canRunConcurrencyLab ? (
            <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-xl border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#fbbf24]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-white">
                    Restricted to Demo or Administrator Accounts
                  </p>
                  <p className="mt-0.5 text-xs text-[#fde68a]">
                    Sign in with a demo account or administrator credentials to invoke
                    the live backend concurrency simulator.
                  </p>
                </div>
              </div>
              {IS_DEMO_MODE ? (
                <button
                  type="button"
                  disabled={loggingInDemo}
                  onClick={() => handleQuickDemoSignIn('admin')}
                  className="shrink-0 rounded-xl bg-[#c4ff0e] px-4 py-2.5 text-xs font-bold text-[#07090d]"
                >
                  Sign In as Demo Admin
                </button>
              ) : (
                <Link
                  href="/login?next=/demo"
                  className="shrink-0 rounded-xl bg-[#c4ff0e] px-4 py-2.5 text-xs font-bold text-[#07090d]"
                >
                  Sign In
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="mt-5 grid gap-4 md:grid-cols-12 md:items-end">
                <div className="md:col-span-5">
                  <label
                    htmlFor="race-event"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]"
                  >
                    Target Event
                  </label>
                  <select
                    id="race-event"
                    value={selectedEventId}
                    onChange={(e) => {
                      setSelectedEventId(e.target.value);
                      setRaceResult(null);
                    }}
                    className="sx-input mt-1.5"
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({ev.stadium.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="race-seat"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]"
                  >
                    Contested Available Seat
                  </label>
                  <select
                    id="race-seat"
                    value={selectedSeatId}
                    onChange={(e) => setSelectedSeatId(e.target.value)}
                    className="sx-input mt-1.5 font-mono-tech text-sm"
                  >
                    {availableSeats.map((seat) => (
                      <option key={seat.id} value={seat.id}>
                        {seat.seatCode} • {formatTierLabel(seat.tier)} •{' '}
                        {formatCurrency(seat.price)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <button
                    type="button"
                    disabled={racing || !selectedSeatId}
                    onClick={handleRunRace}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c4ff0e] px-4 py-2.5 text-xs font-bold text-[#07090d] transition hover:bg-[#d5ff54] disabled:opacity-50"
                  >
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    {racing ? 'Running DB Race...' : 'Fire Simultaneous Race'}
                  </button>
                </div>
              </div>

              {raceResult && (
                <div className="mt-6 space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    {[raceResult.requestA, raceResult.requestB].map((req) => {
                      const won = req.httpStatus === 201;
                      return (
                        <div
                          key={req.label}
                          className={`rounded-xl border p-5 ${
                            won
                              ? 'border-[#10b981]/45 bg-[#10b981]/10'
                              : 'border-[#f43f5e]/45 bg-[#f43f5e]/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tech text-sm font-bold text-white">
                              {req.label} ({req.userName})
                            </span>
                            <span
                              className={`rounded-md px-2.5 py-0.5 font-mono-tech text-xs font-bold ${
                                won
                                  ? 'bg-[#10b981] text-[#07090d]'
                                  : 'bg-[#f43f5e] text-white'
                              }`}
                            >
                              HTTP {req.httpStatus}
                            </span>
                          </div>
                          <p className="mt-1 font-mono-tech text-xs text-[#9aa7b8]">
                            Account: {req.userEmail} • Latency: {req.durationMs}ms
                          </p>
                          <p className="mt-3 text-sm font-medium text-white">
                            {req.message}
                          </p>
                          <p className="mt-1 font-mono-tech text-[11px] text-[#cbd5e1]">
                            Code: {req.code}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Final PostgreSQL Row State */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/15 bg-[#0d121a] p-4">
                    <div className="space-y-1 text-xs">
                      <p className="flex items-center gap-2 font-bold text-white">
                        <CheckCircle2
                          className="h-4 w-4 text-[#c4ff0e]"
                          aria-hidden="true"
                        />
                        Final PostgreSQL Seat State ({raceResult.seatCode} •{' '}
                        {raceResult.sectionName})
                      </p>
                      <p className="font-mono-tech text-[#9aa7b8]">
                        status=<strong className="text-[#fbbf24]">{raceResult.finalSeatState.status}</strong>{' '}
                        • locked_by=<strong className="text-white">{raceResult.finalSeatState.heldByEmail}</strong>{' '}
                        • hold_id={raceResult.finalSeatState.holdId?.slice(0, 8)}
                      </p>
                    </div>

                    {raceResult.winningHoldId && (
                      <button
                        type="button"
                        disabled={releasing}
                        onClick={handleReleaseHold}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-[#c4ff0e]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        {releasing ? 'Releasing...' : 'Release Test Hold & Reset Seat'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
