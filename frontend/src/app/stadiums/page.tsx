'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Compass, Layers, MapPin, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { formatSurfaceLabel } from '@/lib/format';
import type { StadiumSummary } from '@/types';

export default function StadiumsPage() {
  const [stadiums, setStadiums] = useState<StadiumSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.stadiums
      .list()
      .then((res) => setStadiums(res.stadiums))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/[0.08] pb-8">
        <p className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#38bdf8]">
          Venue Network
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Flagship Stadiums & Arenas
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#9aa7b8]">
          Inspect architectural seating bowls, stand capacities, and upcoming sporting
          events hosted across every StadiumX venue.
        </p>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#0d121a]" />
          ))}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {stadiums.map((stadium) => (
            <article
              key={stadium.id}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0d121a] transition hover:border-[#c4ff0e]/45"
            >
              <div className="relative h-56 overflow-hidden">
                <img
                  src={stadium.imageUrl || '/images/hero-stadium.jpg'}
                  alt={stadium.name}
                  width={800}
                  height={480}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d121a] via-[#0d121a]/45 to-transparent" />
                <div className="absolute left-4 top-4">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#07090d]/85 px-2.5 py-1 font-mono-tech text-xs font-semibold text-[#c4ff0e] backdrop-blur-md">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatSurfaceLabel(stadium.sportSurface)}
                  </span>
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-white group-hover:text-[#c4ff0e]">
                      {stadium.name}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9aa7b8]">
                      <MapPin className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                      {stadium.address} • {stadium.city}, {stadium.country}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#9aa7b8]">
                  {stadium.description}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-white/[0.08] bg-[#080b10] p-3.5 text-xs">
                  <div>
                    <span className="flex items-center gap-1 text-[#7c899b]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Capacity
                    </span>
                    <span className="mt-0.5 block font-mono-tech text-sm font-bold text-white">
                      {stadium.capacity.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1 text-[#7c899b]">
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      Mapped Seats
                    </span>
                    <span className="mt-0.5 block font-mono-tech text-sm font-bold text-white">
                      {stadium.mappedSeatsCount}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#7c899b]">Upcoming</span>
                    <span className="mt-0.5 block font-mono-tech text-sm font-bold text-[#c4ff0e]">
                      {stadium.upcomingEventsCount} matches
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex justify-end">
                  <Link
                    href={`/stadiums/${stadium.slug}`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#c4ff0e] px-5 py-2 text-xs font-bold text-[#07090d] transition hover:bg-[#d5ff54]"
                  >
                    Explore Bowl Layout
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
