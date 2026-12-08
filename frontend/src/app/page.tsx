'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency, formatEventDate, formatSurfaceLabel } from '@/lib/format';
import type { EventItem, StadiumSummary } from '@/types';
import { EventCard } from '@/components/events/EventCard';
import { SkeletonEventGrid } from '@/components/ui/SkeletonCard';
import { DemoTourBar } from '@/components/demo/DemoTourBar';

const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

const TOURNAMENTS = [
  {
    name: 'Premier T20 League',
    sport: 'Cricket',
    tag: 'Night Blockbusters',
    accent: '#c4ff0e',
  },
  {
    name: 'Champions ODI & Test Trophy',
    sport: 'Cricket',
    tag: 'International Series',
    accent: '#38bdf8',
  },
  {
    name: 'Indian Super League',
    sport: 'Football',
    tag: 'Southern Derby',
    accent: '#f59e0b',
  },
  {
    name: 'Heritage & Club Cup',
    sport: 'Football',
    tag: 'Archive & Live',
    accent: '#a78bfa',
  },
];

export default function HomePage() {
  const prefersReducedMotion = useReducedMotion();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stadiums, setStadiums] = useState<StadiumSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.events.list(), api.stadiums.list()])
      .then(([evData, stData]) => {
        if (!active) return;
        setEvents(evData.events);
        setStadiums(stData.stadiums);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const upcomingEvents = events.filter((e) => e.status !== 'completed');
  const featuredEvents = upcomingEvents.filter((e) => e.isFeatured).slice(0, 3);
  const heroSpotlight = featuredEvents[0] || upcomingEvents[0];
  const totalAvailable = upcomingEvents.reduce(
    (sum, e) => sum + e.availability.availableSeats,
    0
  );

  return (
    <div className="bg-[#07090d]">
      {/* 1. Full-Screen Cinematic Stadium Hero */}
      <section className="relative flex min-h-[88dvh] items-end overflow-hidden border-b border-white/[0.08] pb-14 pt-24 sm:items-center sm:py-24">
        {/* Background Stadium Photography (LCP Optimized) */}
        <img
          src="/images/hero-stadium.jpg"
          alt="Floodlit championship stadium at night"
          width={1920}
          height={1080}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#07090d] via-[#07090d]/85 to-[#07090d]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07090d] via-transparent to-[#07090d]/70"
        />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-end gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c4ff0e]/35 bg-[#c4ff0e]/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest text-[#c4ff0e] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#c4ff0e]" />
              Live Stadium Seat Telemetry
            </div>

            <h1 className="mt-5 font-display text-[clamp(2.4rem,1.4rem+3.8vw,4.75rem)] font-extrabold leading-[1.03] tracking-tight text-white">
              OWN THE ARENA.
              <br />
              <span className="text-[#c4ff0e]">LOCK YOUR SEAT.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#cbd5e1] sm:text-lg">
              Explore architectural North, South, East, and West seating bowls in real
              time. Select exact seats on interactive SVG maps backed by atomic
              PostgreSQL concurrency locks.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/events"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#c4ff0e] px-6 py-3 text-sm font-bold text-[#07090d] transition hover:bg-[#d5ff54]"
              >
                Explore Live Events
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/stadiums"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/20 bg-[#0d121a]/80 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:border-white/40 hover:bg-white/10"
              >
                <Compass className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                Inspect Stadiums
              </Link>
              {IS_DEMO_MODE && (
                <Link
                  href="/demo"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#c4ff0e]/45 bg-[#c4ff0e]/10 px-5 py-3 text-sm font-bold text-[#c4ff0e] backdrop-blur-md transition hover:bg-[#c4ff0e]/20"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Explore Demo
                </Link>
              )}
              {IS_DEMO_MODE && <DemoTourBar />}
            </div>

            {/* Trust & Live Inventory Strip */}
            <div className="mt-10 flex flex-wrap gap-6 border-t border-white/10 pt-6 text-xs text-[#9aa7b8]">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                <span>Zero Double-Booking Row Locks</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                <span className="font-mono-tech text-white">
                  {totalAvailable > 0 ? totalAvailable.toLocaleString() : '1,800+'}
                </span>
                <span>Live Bookable Seats</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#10b981]" aria-hidden="true" />
                <span>Instant QR Gate Passes</span>
              </div>
            </div>
          </motion.div>

          {/* Right Spotlight Fixture Card */}
          {heroSpotlight && (
            <motion.aside
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              aria-label="Next flagship matchup"
              className="lg:col-span-5"
            >
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0b1017]/90 p-6 backdrop-blur-xl">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tech font-semibold uppercase tracking-widest text-[#c4ff0e]">
                    Headliner Fixture
                  </span>
                  <span className="rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2.5 py-0.5 font-semibold text-[#fbbf24]">
                    {heroSpotlight.availability.availableSeats} seats remaining
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#07090d]/80 px-4 py-4">
                  <div>
                    <span className="font-mono-tech text-2xl font-black text-white">
                      {heroSpotlight.homeCode}
                    </span>
                    <p className="mt-0.5 text-xs text-[#9aa7b8]">
                      {heroSpotlight.homeTeam}
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#c4ff0e]/15 px-2.5 py-1 font-mono-tech text-xs font-bold text-[#c4ff0e]">
                    VS
                  </span>
                  <div className="text-right">
                    <span className="font-mono-tech text-2xl font-black text-white">
                      {heroSpotlight.awayCode}
                    </span>
                    <p className="mt-0.5 text-xs text-[#9aa7b8]">
                      {heroSpotlight.awayTeam}
                    </p>
                  </div>
                </div>

                <h2 className="mt-4 text-xl font-bold text-white">
                  {heroSpotlight.title}
                </h2>
                <p className="mt-1 text-xs text-[#38bdf8]">{heroSpotlight.tournament}</p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aa7b8]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                    {formatEventDate(heroSpotlight.eventDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                    {heroSpotlight.stadium.name}
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-[#7c899b]">
                      Tickets from
                    </span>
                    <span className="font-mono-tech text-xl font-bold text-white">
                      {formatCurrency(heroSpotlight.availability.minPrice)}
                    </span>
                  </div>
                  <Link
                    href={`/events/${heroSpotlight.slug}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-xs font-bold text-[#07090d] transition hover:bg-[#d5ff54]"
                  >
                    Open Seat Map
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </motion.aside>
          )}
        </div>
      </section>

      {/* 2. Featured Upcoming Matches */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
              Live Fixtures
            </p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Featured Upcoming Matches
            </h2>
          </div>
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#c4ff0e] hover:underline"
          >
            View all {upcomingEvents.length} fixtures
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <SkeletonEventGrid count={3} />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {(featuredEvents.length > 0 ? featuredEvents : upcomingEvents.slice(0, 3)).map(
                (event) => (
                  <EventCard key={event.id} event={event} />
                )
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. Stadium Discovery Architectural Section */}
      <section className="border-y border-white/[0.07] bg-[#0a0e15] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#38bdf8]">
                Architectural Venues
              </p>
              <h2 className="mt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Explore Interactive Stadium Bowls
              </h2>
            </div>
            <Link
              href="/stadiums"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#38bdf8] hover:underline"
            >
              Browse venue specs
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {stadiums.map((stadium) => (
              <Link
                key={stadium.id}
                href={`/stadiums/${stadium.slug}`}
                className="group relative flex h-80 flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-[#0d121a] p-5 transition hover:border-[#c4ff0e]/50"
              >
                <img
                  src={stadium.imageUrl || '/images/hero-stadium.jpg'}
                  alt={stadium.name}
                  width={600}
                  height={480}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-50 transition duration-500 group-hover:scale-105 group-hover:opacity-65"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#07090d] via-[#07090d]/70 to-transparent"
                />
                <div className="relative z-10">
                  <span className="inline-block rounded-md bg-white/10 px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-[#c4ff0e] backdrop-blur-md">
                    {formatSurfaceLabel(stadium.sportSurface)}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-white group-hover:text-[#c4ff0e]">
                    {stadium.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#cbd5e1]">
                    {stadium.city}, {stadium.country}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 font-mono-tech text-xs text-[#9aa7b8]">
                    <span>{stadium.capacity.toLocaleString()} cap</span>
                    <span>{stadium.mappedSeatsCount} mapped seats</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Popular Tournaments & Engineering Highlight */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
              Competitions
            </p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-white">
              Popular Tournaments
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9aa7b8]">
              Jump directly to verified tournament fixtures across global football,
              T20 cricket, pro hardwood playoffs, and grand slam show courts.
            </p>
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#0d121a] p-5">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                Atomic Seat Hold Engine
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#9aa7b8]">
                Every seat selection triggers a PostgreSQL{' '}
                <code className="font-mono-tech text-[#c4ff0e]">SELECT ... FOR UPDATE</code>{' '}
                row lock inside an ACID transaction, guaranteeing an 8-minute exclusive
                reservation window with zero double bookings.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {TOURNAMENTS.map((t) => (
              <Link
                key={t.name}
                href={`/events?sport=${encodeURIComponent(t.sport)}`}
                className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d121a] p-5 transition hover:border-white/25"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono-tech text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: `${t.accent}18`,
                      color: t.accent,
                    }}
                  >
                    <Trophy className="h-3 w-3" aria-hidden="true" />
                    {t.sport}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[#64748b] transition group-hover:translate-x-0.5 group-hover:text-white"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-6">
                  <p className="text-xs text-[#9aa7b8]">{t.tag}</p>
                  <h3 className="mt-1 text-lg font-bold text-white group-hover:text-[#c4ff0e]">
                    {t.name}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
