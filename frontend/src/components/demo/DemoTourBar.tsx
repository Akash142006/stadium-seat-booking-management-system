'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass, Play, X } from 'lucide-react';

interface TourStep {
  title: string;
  targetPath: string;
  targetLabel: string;
  tip: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: '1. Discover Live Fixtures',
    targetPath: '/events',
    targetLabel: 'Open Events Page',
    tip: 'Filter across Cricket & Football matches by sport, stadium (Chinnaswamy, Narendra Modi, Wankhede, Eden Gardens), and kickoff date.',
  },
  {
    title: '2. Interactive SVG Bowl Map',
    targetPath: '/events/rcb-vs-mumbai-indians',
    targetLabel: 'Inspect Live Seat Map',
    tip: 'Explore North, South, East & West stands across VIP, Premium, Standard & Economy tiers. Hover any seat for pricing and lock seats for 8 minutes.',
  },
  {
    title: '3. Manage Passes & Cancel Seats',
    targetPath: '/bookings',
    targetLabel: 'Open My Passes',
    tip: 'Sign in as user@stadiumx.demo (User@123) to view upcoming QR passes, download passes, edit your profile, or cancel bookings atomically.',
  },
  {
    title: '4. Admin Telemetry & Analytics',
    targetPath: '/admin',
    targetLabel: 'Open Admin Console',
    tip: 'Sign in as admin@stadiumx.demo (Admin@123) to inspect live PostgreSQL revenue trends, stadium occupancy gauges, booking status splits, and event CRUD.',
  },
  {
    title: '5. PostgreSQL Concurrency Lab',
    targetPath: '/demo#concurrency-lab',
    targetLabel: 'Run Double-Booking Race',
    tip: 'Fire two real simultaneous seat-hold transactions against PostgreSQL SELECT ... FOR UPDATE and watch 1 win (201) and 1 reject (409 Conflict).',
  },
];

export function DemoTourBar() {
  const [active, setActive] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  if (!active) {
    return (
      <button
        type="button"
        onClick={() => {
          setStepIdx(0);
          setActive(true);
        }}
        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/10 px-5 py-3 text-sm font-semibold text-[#7dd3fc] backdrop-blur-md transition hover:border-[#38bdf8] hover:bg-[#38bdf8]/20"
      >
        <Play className="h-4 w-4" aria-hidden="true" />
        Interactive Tour
      </button>
    );
  }

  const current = TOUR_STEPS[stepIdx];

  return (
    <aside
      aria-label="Guided Demo Tour"
      className="mt-6 rounded-2xl border border-[#38bdf8]/45 bg-[#0b1017]/95 p-5 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#38bdf8]">
          <Compass className="h-4 w-4" aria-hidden="true" />
          Guided Walkthrough ({stepIdx + 1} / {TOUR_STEPS.length})
        </div>
        <button
          type="button"
          onClick={() => setActive(false)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1 text-xs font-medium text-[#cbd5e1] hover:bg-white/10"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Skip Tour
        </button>
      </div>

      <h3 className="mt-3 text-lg font-bold text-white">{current.title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-[#cbd5e1]">{current.tip}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <div className="flex items-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStepIdx(idx)}
              aria-label={`Jump to tour step ${idx + 1}: ${s.title}`}
              className={`h-2.5 rounded-full transition-all ${
                idx === stepIdx ? 'w-7 bg-[#c4ff0e]' : 'w-2.5 bg-white/20 hover:bg-white/40'
              }`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={current.targetPath}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#c4ff0e] px-4 py-2 text-xs font-bold text-[#07090d] hover:bg-[#d5ff54]"
          >
            {current.targetLabel}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {stepIdx < TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => i + 1)}
              className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              Next Tip
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActive(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#10b981]/40 bg-[#10b981]/15 px-3.5 py-2 text-xs font-semibold text-[#34d399]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Finish Tour
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
