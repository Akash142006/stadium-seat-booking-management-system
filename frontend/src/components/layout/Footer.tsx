import Link from 'next/link';
import { Lock, ShieldCheck, Zap } from 'lucide-react';

export function Footer() {
  return (
    <footer className="no-print border-t border-white/[0.08] bg-[#06080c]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#c4ff0e] font-display text-sm font-black text-[#07090d]">
                SX
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                STADIUM<span className="text-[#c4ff0e]">X</span>
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#9aa7b8]">
              Precision interactive venue mapping, atomic PostgreSQL row-locked seat
              reservations, and real-time arena operations telemetry built for global
              sporting spectacles.
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-xs text-[#9aa7b8]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                ACID Row-Locked Seats
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#38bdf8]" aria-hidden="true" />
                8-Min Live Hold Timer
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" aria-hidden="true" />
                Signed QR Passes
              </span>
            </div>
          </div>

          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#9aa7b8]">
              Explore
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/events" className="text-[#cbd5e1] hover:text-[#c4ff0e]">
                  Upcoming Events
                </Link>
              </li>
              <li>
                <Link href="/stadiums" className="text-[#cbd5e1] hover:text-[#c4ff0e]">
                  Stadium Directory
                </Link>
              </li>
              <li>
                <Link href="/bookings" className="text-[#cbd5e1] hover:text-[#c4ff0e]">
                  My Ticket Passes
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#9aa7b8]">
              Account
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/login" className="text-[#cbd5e1] hover:text-[#c4ff0e]">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/register" className="text-[#cbd5e1] hover:text-[#c4ff0e]">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-[#cbd5e1] hover:text-[#c4ff0e]">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[#9aa7b8]">
              Platform Stack
            </h2>
            <p className="mt-3 font-mono-tech text-xs leading-relaxed text-[#7c899b]">
              Next.js • TypeScript • Tailwind CSS • Express.js • PostgreSQL
              SELECT FOR UPDATE • JWT + bcrypt
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-[#64748b] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} StadiumX Ticketing Systems. All rights reserved.</p>
          <p>Simulated checkout mode active for demonstration — zero real charges.</p>
        </div>
      </div>
    </footer>
  );
}
