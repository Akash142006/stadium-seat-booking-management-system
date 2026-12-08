import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, MapPin, Users } from 'lucide-react';
import type { EventItem } from '@/types';
import { formatCurrency, formatEventDate, formatEventTime } from '@/lib/format';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function EventCard({ event }: { event: EventItem }) {
  const occupancy = event.availability.occupancyPct;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0d121a] transition duration-200 hover:-translate-y-0.5 hover:border-[#c4ff0e]/45">
      {/* Visual Banner */}
      <div className="relative h-44 w-full overflow-hidden bg-[#131a25]">
        <img
          src={event.bannerImage || '/images/hero-stadium.jpg'}
          alt={`${event.stadium.name} hosting ${event.title}`}
          width={640}
          height={360}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d121a] via-[#0d121a]/45 to-transparent" />

        <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between gap-2">
          <span className="rounded-md bg-[#07090d]/85 px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
            {event.sportType}
          </span>
          <StatusBadge status={event.status} />
        </div>

        {/* Team Matchup Monogram Strip */}
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-white">
            <span>{event.homeCode}</span>
            <span className="text-xs font-semibold text-[#c4ff0e]">VS</span>
            <span>{event.awayCode}</span>
          </div>
          <span className="font-mono-tech text-xs text-[#cbd5e1]">
            {event.availability.availableSeats} seats left
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#38bdf8]">
          {event.tournament}
        </p>
        <h3 className="mt-1.5 text-lg font-bold leading-snug text-white group-hover:text-[#c4ff0e]">
          <Link href={`/events/${event.slug}`} className="focus:outline-none">
            {event.title}
          </Link>
        </h3>

        <div className="mt-3 space-y-1.5 text-xs text-[#9aa7b8]">
          <p className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
            {formatEventDate(event.eventDate)} • {formatEventTime(event.eventDate)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
            {event.stadium.name} • {event.stadium.city}
          </p>
        </div>

        {/* Live Occupancy Meter */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" aria-hidden="true" />
              Arena Fill
            </span>
            <span className="font-mono-tech text-white">{occupancy}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#c4ff0e]"
              style={{ width: `${Math.min(100, Math.max(4, occupancy))}%` }}
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4">
          <div>
            <span className="block text-[11px] uppercase tracking-wider text-[#7c899b]">
              From
            </span>
            <span className="font-mono-tech text-lg font-bold text-white">
              {formatCurrency(event.availability.minPrice)}
            </span>
          </div>
          <Link
            href={`/events/${event.slug}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#c4ff0e] px-4 py-2 text-xs font-bold text-[#07090d] transition hover:bg-[#d2ff47]"
          >
            Select Seats
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
