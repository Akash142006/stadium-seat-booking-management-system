'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency, formatEventDate, formatSurfaceLabel, formatTierLabel } from '@/lib/format';
import type { SeatNode, StadiumSection, StadiumSummary } from '@/types';
import { InteractiveStadiumMap } from '@/components/stadium/InteractiveStadiumMap';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function StadiumDetailPage() {
  const params = useParams<{ id: string }>();

  const [stadium, setStadium] = useState<
    | (StadiumSummary & {
        sections: StadiumSection[];
        events: Array<{
          id: string;
          slug: string;
          title: string;
          sportType: string;
          tournament: string;
          eventDate: string;
          status: string;
        }>;
      })
    | null
  >(null);
  const [seats, setSeats] = useState<SeatNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([api.stadiums.get(params.id), api.stadiums.getSeats(params.id)])
      .then(([stRes, seatsRes]) => {
        if (!mounted) return;
        setStadium(stRes.stadium);
        setSeats(seatsRes.seats);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="h-96 animate-pulse rounded-2xl bg-[#0d121a]" />
      </div>
    );
  }

  if (!stadium) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-white">Stadium Not Found</h1>
        <Link
          href="/stadiums"
          className="mt-4 inline-flex rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-sm font-bold text-[#07090d]"
        >
          Back to Stadiums
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/stadiums"
        className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa7b8] hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All Stadiums
      </Link>

      {/* Hero Info Card */}
      <div className="mt-5 grid gap-6 overflow-hidden rounded-2xl border border-white/10 bg-[#0d121a] lg:grid-cols-12">
        <div className="relative h-64 lg:col-span-5 lg:h-auto">
          <img
            src={stadium.imageUrl || '/images/hero-stadium.jpg'}
            alt={stadium.name}
            width={800}
            height={520}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="p-6 sm:p-8 lg:col-span-7">
          <span className="rounded-md bg-[#c4ff0e]/15 px-2.5 py-1 font-mono-tech text-xs font-semibold text-[#c4ff0e]">
            {formatSurfaceLabel(stadium.sportSurface)}
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-white">{stadium.name}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#9aa7b8]">
            <MapPin className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
            {stadium.address} • {stadium.city}, {stadium.country}
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#cbd5e1]">
            {stadium.description}
          </p>
          <div className="mt-6 flex flex-wrap gap-6 border-t border-white/10 pt-5 text-xs text-[#9aa7b8]">
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
              Total Capacity:{' '}
              <strong className="font-mono-tech text-white">
                {stadium.capacity.toLocaleString()}
              </strong>
            </span>
            <span>
              Interactive Mapped Bowl:{' '}
              <strong className="font-mono-tech text-white">
                {seats.length} seats across {stadium.sections.length} sections
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Bowl Preview + Upcoming Events */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h2 className="mb-4 text-xl font-bold text-white">
            Architectural Bowl & Stand Layout
          </h2>
          <InteractiveStadiumMap
            sportSurface={stadium.sportSurface}
            sections={stadium.sections}
            seats={seats}
            selectedSeatIds={[]}
            onToggleSeat={() => {}}
            readOnly
          />
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
            <h2 className="text-lg font-bold text-white">Upcoming Events Here</h2>
            {stadium.events.length === 0 ? (
              <p className="mt-3 text-sm text-[#9aa7b8]">
                No upcoming fixtures currently scheduled.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {stadium.events.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-xl border border-white/10 bg-[#080b10] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[11px] font-semibold uppercase text-[#38bdf8]">
                        {ev.sportType}
                      </span>
                      <StatusBadge status={ev.status} />
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-white">{ev.title}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9aa7b8]">
                      <CalendarDays className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                      {formatEventDate(ev.eventDate)}
                    </p>
                    <Link
                      href={`/events/${ev.slug}`}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#c4ff0e] hover:underline"
                    >
                      Select seats
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
            <h2 className="text-lg font-bold text-white">Section Specifications</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {stadium.sections.map((sec) => (
                <li
                  key={sec.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                >
                  <div>
                    <p className="font-semibold text-white">{sec.name}</p>
                    <p className="text-[#9aa7b8]">
                      {sec.stand.toUpperCase()} • {formatTierLabel(sec.tier)} •{' '}
                      {sec.rowsCount} rows × {sec.seatsPerRow}
                    </p>
                  </div>
                  <span className="font-mono-tech font-bold text-[#c4ff0e]">
                    {formatCurrency(sec.basePrice)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
