'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Building2, Calendar, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { EventItem, StadiumSummary } from '@/types';
import { EventCard } from '@/components/events/EventCard';
import { SkeletonEventGrid } from '@/components/ui/SkeletonCard';

const SPORTS = ['All', 'Cricket', 'Football', 'Basketball', 'Tennis'];

const DATE_WINDOWS = [
  { id: 'upcoming', label: 'All Upcoming' },
  { id: '14d', label: 'Next 14 Days' },
  { id: '30d', label: 'Next 30 Days' },
  { id: 'past', label: 'Completed Archive' },
] as const;

function EventsDiscoveryContent() {
  const searchParams = useSearchParams();
  const initialSport = searchParams.get('sport') || 'All';
  const initialStadium = searchParams.get('stadiumId') || 'all';

  const [events, setEvents] = useState<EventItem[]>([]);
  const [stadiums, setStadiums] = useState<StadiumSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState(initialSport);
  const [selectedStadiumId, setSelectedStadiumId] = useState(initialStadium);
  const [dateWindow, setDateWindow] =
    useState<(typeof DATE_WINDOWS)[number]['id']>('upcoming');

  useEffect(() => {
    api.stadiums
      .list()
      .then((res) => setStadiums(res.stadiums))
      .catch(() => {});
  }, []);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const now = new Date();
      let dateFrom: string | undefined;
      let dateTo: string | undefined;
      let includePast = 'false';

      if (dateWindow === '14d') {
        dateFrom = now.toISOString();
        dateTo = new Date(now.getTime() + 14 * 86400_000).toISOString();
      } else if (dateWindow === '30d') {
        dateFrom = now.toISOString();
        dateTo = new Date(now.getTime() + 30 * 86400_000).toISOString();
      } else if (dateWindow === 'past') {
        includePast = 'true';
        dateTo = now.toISOString();
      } else {
        dateFrom = now.toISOString();
      }

      const data = await api.events.list({
        search: searchQuery.trim() || undefined,
        sport: selectedSport === 'All' ? undefined : selectedSport,
        stadiumId: selectedStadiumId === 'all' ? undefined : selectedStadiumId,
        dateFrom,
        dateTo,
        includePast,
      });
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events');
    } finally {
      setLoading(false);
    }
  }, [dateWindow, searchQuery, selectedSport, selectedStadiumId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      fetchEvents();
    }, 180);
    return () => window.clearTimeout(id);
  }, [fetchEvents]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-8 md:flex-row md:items-end">
        <div>
          <p className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#c4ff0e]">
            Matchday Schedule
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Discover Sporting Events
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9aa7b8]">
            Filter across sports, stadiums, and dates, then open any matchup to inspect
            real-time seat availability on its interactive bowl map.
          </p>
        </div>
        <p className="font-mono-tech text-xs text-[#9aa7b8]" aria-live="polite">
          Showing <strong className="text-white">{events.length}</strong> fixture
          {events.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Semantic Search & Filters */}
      <search className="mt-6 rounded-2xl border border-white/10 bg-[#0d121a] p-4 sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchEvents();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 lg:grid-cols-12 lg:items-center">
            <div className="relative lg:col-span-5">
              <label htmlFor="event-search" className="visually-hidden">
                Search teams, tournaments, or stadiums
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]"
                aria-hidden="true"
              />
              <input
                id="event-search"
                type="search"
                name="q"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search teams, tournaments, cities, stadiums..."
                spellCheck={false}
                className="sx-input pl-10 pr-10"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#9aa7b8] hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Stadium Filter */}
            <div className="flex items-center gap-2 lg:col-span-4">
              <Building2 className="h-4 w-4 shrink-0 text-[#38bdf8]" aria-hidden="true" />
              <label htmlFor="stadium-filter" className="visually-hidden">
                Filter by stadium
              </label>
              <select
                id="stadium-filter"
                value={selectedStadiumId}
                onChange={(e) => setSelectedStadiumId(e.target.value)}
                className="sx-input min-h-[44px] py-1.5 text-sm"
              >
                <option value="all">All Stadiums</option>
                {stadiums.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} — {st.city}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Window */}
            <div className="flex items-center gap-2 lg:col-span-3">
              <Calendar className="h-4 w-4 shrink-0 text-[#c4ff0e]" aria-hidden="true" />
              <label htmlFor="date-window" className="visually-hidden">
                Filter by date
              </label>
              <select
                id="date-window"
                value={dateWindow}
                onChange={(e) =>
                  setDateWindow(e.target.value as (typeof DATE_WINDOWS)[number]['id'])
                }
                className="sx-input min-h-[44px] py-1.5 text-sm"
              >
                {DATE_WINDOWS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sport Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
            <SlidersHorizontal
              className="mr-1 h-4 w-4 text-[#9aa7b8]"
              aria-hidden="true"
            />
            {SPORTS.map((sport) => (
              <button
                key={sport}
                type="button"
                onClick={() => setSelectedSport(sport)}
                aria-pressed={selectedSport === sport}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedSport === sport
                    ? 'bg-[#c4ff0e] text-[#07090d]'
                    : 'bg-white/[0.05] text-[#cbd5e1] hover:bg-white/[0.1]'
                }`}
              >
                {sport}
              </button>
            ))}
          </div>
        </form>
      </search>

      {/* Results */}
      <div className="mt-8">
        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#f43f5e]/40 bg-[#f43f5e]/10 p-6 text-sm text-[#fda4af]"
          >
            {error}
          </div>
        ) : loading ? (
          <SkeletonEventGrid count={6} />
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-12 text-center">
            <p className="text-lg font-bold text-white">No matching events found</p>
            <p className="mt-1.5 text-sm text-[#9aa7b8]">
              Try clearing your search keyword or switching the sport, stadium, and date
              filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedSport('All');
                setSelectedStadiumId('all');
                setDateWindow('upcoming');
              }}
              className="mt-5 rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-xs font-bold text-[#07090d]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12"><SkeletonEventGrid count={6} /></div>}>
      <EventsDiscoveryContent />
    </Suspense>
  );
}
