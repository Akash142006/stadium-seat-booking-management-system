'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarPlus,
  CheckCircle2,
  DollarSign,
  Edit3,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Ticket,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';
import { formatCurrency, formatDateTimeCompact, formatSurfaceLabel } from '@/lib/format';
import type {
  AdminAnalyticsData,
  AdminDashboardData,
  EventItem,
  SportSurface,
  StadiumSummary,
  User,
} from '@/types';
import { RevenueChart } from '@/components/admin/RevenueChart';
import { OccupancyChart } from '@/components/admin/OccupancyChart';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmDialog } from '@/components/layout/ConfirmDialog';

type AdminTab = 'overview' | 'events' | 'stadiums' | 'bookings' | 'users';

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stadiums, setStadiums] = useState<StadiumSummary[]>([]);
  const [adminBookings, setAdminBookings] = useState<
    Array<{
      id: string;
      bookingRef: string;
      status: string;
      paymentStatus: string;
      totalAmount: number;
      attendeeName: string;
      attendeeEmail: string;
      createdAt: string;
      eventId: string;
      eventTitle: string;
      eventDate: string;
      stadiumName: string;
      seatCodes: string[];
    }>
  >([]);
  const [adminUsers, setAdminUsers] = useState<
    Array<User & { bookingsCount: number; totalSpent: number }>
  >([]);

  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');

  // Create Event Form
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [evForm, setEvForm] = useState({
    stadiumId: '',
    title: '',
    sportType: 'Football',
    tournament: '',
    homeTeam: '',
    awayTeam: '',
    homeCode: '',
    awayCode: '',
    eventDate: '',
    priceMultiplier: 1.0,
    status: 'scheduled',
    isFeatured: false,
    description: '',
  });
  const [creatingEvent, setCreatingEvent] = useState(false);

  // Create Stadium Form
  const [showNewStadium, setShowNewStadium] = useState(false);
  const [stForm, setStForm] = useState({
    name: '',
    city: '',
    country: '',
    address: '',
    sportSurface: 'football_pitch' as SportSurface,
    capacity: 45000,
    priceScale: 1.0,
    description: '',
  });
  const [creatingStadium, setCreatingStadium] = useState(false);

  // Confirm Dialogs
  const [cancelBookingTarget, setCancelBookingTarget] = useState<{
    id: string;
    ref: string;
  } | null>(null);
  const [deleteEventTarget, setDeleteEventTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [savingEditEvent, setSavingEditEvent] = useState(false);
  const editDialogRef = useRef<HTMLDialogElement | null>(null);
  const editTitleId = useId();
  const [editForm, setEditForm] = useState({
    title: '',
    tournament: '',
    sportType: 'Cricket',
    eventDate: '',
    priceMultiplier: 1.0,
    status: 'scheduled',
    isFeatured: false,
    description: '',
  });
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    const dialog = editDialogRef.current;
    if (!dialog) return;
    if (editingEvent && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!editingEvent && dialog.open) {
      dialog.close();
    }
  }, [editingEvent]);

  const openEditModal = (ev: EventItem) => {
    const localDt = new Date(ev.eventDate);
    const pad = (n: number) => String(n).padStart(2, '0');
    const dtValue = `${localDt.getFullYear()}-${pad(localDt.getMonth() + 1)}-${pad(
      localDt.getDate()
    )}T${pad(localDt.getHours())}:${pad(localDt.getMinutes())}`;

    setEditForm({
      title: ev.title,
      tournament: ev.tournament,
      sportType: ev.sportType,
      eventDate: dtValue,
      priceMultiplier: ev.priceMultiplier,
      status: ev.status,
      isFeatured: ev.isFeatured,
      description: ev.description,
    });
    setEditingEvent(ev);
  };

  const handleSaveEditEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    setSavingEditEvent(true);
    try {
      await api.events.update(editingEvent.id, {
        title: editForm.title.trim(),
        tournament: editForm.tournament.trim(),
        sportType: editForm.sportType,
        eventDate: new Date(editForm.eventDate).toISOString(),
        priceMultiplier: Number(editForm.priceMultiplier),
        status: editForm.status,
        isFeatured: editForm.isFeatured,
        description: editForm.description.trim(),
      });
      showToast({
        variant: 'success',
        title: 'Event updated',
        description: `"${editForm.title}" saved to PostgreSQL.`,
      });
      setEditingEvent(null);
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to update event',
        description: err instanceof Error ? err.message : 'Check fields',
      });
    } finally {
      setSavingEditEvent(false);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, anRes, evRes, stRes, bkRes, usrRes] = await Promise.all([
        api.admin.dashboard(),
        api.admin.analytics(),
        api.events.list({ includePast: 'true', status: 'all' }),
        api.stadiums.list(),
        api.admin.bookings(),
        api.admin.users(),
      ]);
      setDashboard(dashRes);
      setAnalytics(anRes);
      setEvents(evRes.events);
      setStadiums(stRes.stadiums);
      setAdminBookings(bkRes.bookings);
      setAdminUsers(usrRes.users);
      if (stRes.stadiums[0] && !evForm.stadiumId) {
        setEvForm((prev) => ({ ...prev, stadiumId: stRes.stadiums[0].id }));
      }
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Admin telemetry error',
        description: err instanceof Error ? err.message : 'Unable to load console',
      });
    } finally {
      setLoading(false);
    }
  }, [evForm.stadiumId, showToast]);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role === 'admin') {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [authLoading, loadAll, user]);

  const handleFilterBookings = async (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      const res = await api.admin.bookings({
        status: bookingStatusFilter,
        search: bookingSearch.trim() || undefined,
      });
      setAdminBookings(res.bookings);
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Booking search failed',
        description: err instanceof Error ? err.message : 'Try again',
      });
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingEvent(true);
    try {
      const isoDate = new Date(evForm.eventDate).toISOString();
      await api.events.create({
        ...evForm,
        eventDate: isoDate,
      });
      showToast({
        variant: 'success',
        title: 'Event published',
        description: 'Per-seat inventory has been initialized in PostgreSQL.',
      });
      setShowNewEvent(false);
      setEvForm((prev) => ({
        ...prev,
        title: '',
        tournament: '',
        homeTeam: '',
        awayTeam: '',
        homeCode: '',
        awayCode: '',
        description: '',
      }));
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to create event',
        description: err instanceof Error ? err.message : 'Check fields',
      });
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleCreateStadium = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStadium(true);
    try {
      await api.stadiums.create(stForm);
      showToast({
        variant: 'success',
        title: 'Stadium built & mapped',
        description: '8 curved stands and 348 seats generated in PostgreSQL.',
      });
      setShowNewStadium(false);
      setStForm({
        name: '',
        city: '',
        country: '',
        address: '',
        sportSurface: 'football_pitch',
        capacity: 45000,
        priceScale: 1.0,
        description: '',
      });
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to create stadium',
        description: err instanceof Error ? err.message : 'Check fields',
      });
    } finally {
      setCreatingStadium(false);
    }
  };

  const handleAdminCancelBooking = async () => {
    if (!cancelBookingTarget) return;
    setConfirmLoading(true);
    try {
      await api.bookings.cancel(
        cancelBookingTarget.id,
        'Cancelled by StadiumX Administrator'
      );
      showToast({
        variant: 'success',
        title: `Booking ${cancelBookingTarget.ref} cancelled`,
        description: 'Seats returned to available inventory.',
      });
      setCancelBookingTarget(null);
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Cancellation failed',
        description: err instanceof Error ? err.message : 'Unable to cancel',
      });
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!deleteEventTarget) return;
    setConfirmLoading(true);
    try {
      await api.events.remove(deleteEventTarget.id);
      showToast({
        variant: 'success',
        title: 'Event deleted',
      });
      setDeleteEventTarget(null);
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Cannot delete event',
        description: err instanceof Error ? err.message : 'Delete blocked',
      });
      setDeleteEventTarget(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleUpdateEventStatus = async (eventId: string, status: string) => {
    try {
      await api.events.update(eventId, { status });
      showToast({ variant: 'success', title: `Event status set to ${status}` });
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const handleToggleUserActive = async (target: User) => {
    try {
      await api.admin.updateUser(target.id, { isActive: !target.isActive });
      showToast({
        variant: 'success',
        title: `${target.fullName} ${target.isActive ? 'deactivated' : 'reactivated'}`,
      });
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'User update blocked',
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const handleToggleUserRole = async (target: User) => {
    const nextRole = target.role === 'admin' ? 'customer' : 'admin';
    try {
      await api.admin.updateUser(target.id, { role: nextRole });
      showToast({
        variant: 'success',
        title: `${target.fullName} role updated to ${nextRole}`,
      });
      await loadAll();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Role update blocked',
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-[#0d121a]" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-[#f43f5e]/40 bg-[#0d121a] p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#f43f5e]" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-bold text-white">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#9aa7b8]">
            This operations console is protected by JWT role-based access control.
            Sign in with an administrator account to continue.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login?next=/admin"
              className="rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-sm font-bold text-[#07090d]"
            >
              Sign In as Admin
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06080c]">
      {/* Operations Command Header */}
      <div className="border-b border-white/10 bg-[#0b1017]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:px-8">
          <div>
            <div className="flex items-center gap-2 font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#38bdf8]">
              <Activity className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
              StadiumX Operations Command
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Arena Analytics & Management
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Admin command sections"
            className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#07090d] p-1"
          >
            {(
              [
                { id: 'overview', label: 'Analytics', icon: BarChart3 },
                { id: 'events', label: `Events (${events.length})`, icon: CalendarPlus },
                { id: 'stadiums', label: `Stadiums (${stadiums.length})`, icon: Building2 },
                { id: 'bookings', label: `Bookings (${adminBookings.length})`, icon: Ticket },
                { id: 'users', label: `Users (${adminUsers.length})`, icon: Users },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#c4ff0e] text-[#07090d]'
                      : 'text-[#9aa7b8] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* TAB 1: OVERVIEW & ANALYTICS */}
        {tab === 'overview' && dashboard && analytics && (
          <div className="space-y-8">
            {/* Telemetry Strip */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
                <div className="flex items-center justify-between text-xs text-[#9aa7b8]">
                  <span>Confirmed Gross Revenue</span>
                  <DollarSign className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono-tech text-3xl font-extrabold text-white">
                  {formatCurrency(dashboard.kpis.totalRevenue)}
                </p>
                <p className="mt-1 text-xs text-[#34d399]">
                  {dashboard.kpis.confirmedBookings} confirmed orders
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
                <div className="flex items-center justify-between text-xs text-[#9aa7b8]">
                  <span>Total Bookings Ledger</span>
                  <Ticket className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono-tech text-3xl font-extrabold text-white">
                  {dashboard.kpis.totalBookings}
                </p>
                <p className="mt-1 text-xs text-[#9aa7b8]">
                  {dashboard.kpis.cancelledBookings} cancelled / refunded
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
                <div className="flex items-center justify-between text-xs text-[#9aa7b8]">
                  <span>Global Bowl Occupancy</span>
                  <Building2 className="h-4 w-4 text-[#a78bfa]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono-tech text-3xl font-extrabold text-[#c4ff0e]">
                  {dashboard.kpis.overallOccupancyPct}%
                </p>
                <p className="mt-1 text-xs text-[#9aa7b8]">
                  {dashboard.kpis.upcomingEvents} upcoming live events
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
                <div className="flex items-center justify-between text-xs text-[#9aa7b8]">
                  <span>Active Locks & Accounts</span>
                  <Lock className="h-4 w-4 text-[#f59e0b]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono-tech text-3xl font-extrabold text-white">
                  {dashboard.kpis.activeHolds}
                </p>
                <p className="mt-1 text-xs text-[#9aa7b8]">
                  {dashboard.kpis.totalUsers} registered accounts
                </p>
              </div>
            </div>

            <RevenueChart data={dashboard.revenueSeries} />

            <OccupancyChart
              overallOccupancyPct={dashboard.kpis.overallOccupancyPct}
              tiers={dashboard.tierBreakdown}
              stadiums={analytics.stadiumPerformance}
            />

            {/* Booking Status Distribution + Popular Events */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-5">
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#f59e0b]">
                  Order Lifecycle
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-white">
                  Booking Status Distribution
                </h2>
                {(() => {
                  const total = Math.max(1, dashboard.kpis.totalBookings);
                  const confirmed = dashboard.kpis.confirmedBookings;
                  const cancelled = dashboard.kpis.cancelledBookings;
                  const confPct = Math.round((confirmed / total) * 100);
                  const cancPct = Math.max(0, 100 - confPct);
                  return (
                    <div className="mt-5 space-y-4">
                      <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#c4ff0e]"
                          style={{ width: `${confPct}%` }}
                          title={`Confirmed ${confPct}%`}
                        />
                        <div
                          className="h-full bg-[#f43f5e]"
                          style={{ width: `${cancPct}%` }}
                          title={`Cancelled ${cancPct}%`}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl border border-white/10 bg-[#080b10] p-3.5">
                          <span className="inline-flex items-center gap-1.5 text-[#c4ff0e]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Confirmed
                          </span>
                          <p className="mt-1 font-mono-tech text-xl font-bold text-white">
                            {confirmed}{' '}
                            <span className="text-xs text-[#9aa7b8]">({confPct}%)</span>
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#080b10] p-3.5">
                          <span className="inline-flex items-center gap-1.5 text-[#fb7185]">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancelled / Refunded
                          </span>
                          <p className="mt-1 font-mono-tech text-xl font-bold text-white">
                            {cancelled}{' '}
                            <span className="text-xs text-[#9aa7b8]">({cancPct}%)</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-7">
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#c4ff0e]">
                  Demand Leaderboard
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-white">
                  Popular Sporting Events (Live Occupancy)
                </h2>
                <div className="mt-4 space-y-2.5">
                  {[...dashboard.eventOccupancy]
                    .sort((a, b) => b.bookedSeats - a.bookedSeats)
                    .slice(0, 5)
                    .map((ev) => (
                      <div
                        key={ev.eventId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#080b10] px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{ev.title}</p>
                          <p className="text-[#9aa7b8]">
                            {ev.stadiumName} • {ev.sportType}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-mono-tech font-bold text-[#c4ff0e]">
                            {ev.bookedSeats} seats sold
                          </span>
                          <span className="block font-mono-tech text-[11px] text-[#38bdf8]">
                            {ev.occupancyPct}% filled
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Sport Revenue & Stand Popularity */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6">
                <h2 className="text-lg font-bold text-white">Revenue by Sport</h2>
                <div className="mt-4 space-y-3">
                  {analytics.revenueBySport.map((sp) => (
                    <div
                      key={sp.sportType}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#080b10] px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-white">{sp.sportType}</p>
                        <p className="text-xs text-[#9aa7b8]">
                          {sp.seatsSold} seats sold • {sp.bookingsCount} orders
                        </p>
                      </div>
                      <span className="font-mono-tech font-bold text-[#c4ff0e]">
                        {formatCurrency(sp.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6">
                <h2 className="text-lg font-bold text-white">
                  Stand Popularity (North / South / East / West)
                </h2>
                <div className="mt-4 space-y-3">
                  {analytics.standPopularity.map((st) => (
                    <div
                      key={st.stand}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#080b10] px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold uppercase text-white">
                          {st.stand} Stand
                        </p>
                        <p className="text-xs text-[#9aa7b8]">
                          {st.seatsSold} active seats booked
                        </p>
                      </div>
                      <span className="font-mono-tech font-bold text-[#38bdf8]">
                        {formatCurrency(st.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EVENTS MANAGER */}
        {tab === 'events' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-white">Manage Sporting Events</h2>
              <button
                type="button"
                onClick={() => setShowNewEvent((p) => !p)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#c4ff0e] px-4 py-2 text-xs font-bold text-[#07090d]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {showNewEvent ? 'Close Event Form' : 'Create New Event'}
              </button>
            </div>

            {showNewEvent && (
              <form
                onSubmit={handleCreateEvent}
                className="grid gap-4 rounded-2xl border border-[#c4ff0e]/35 bg-[#0d121a] p-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                <div>
                  <label htmlFor="ev-stadium" className="block text-xs text-[#9aa7b8]">
                    Host Stadium
                  </label>
                  <select
                    id="ev-stadium"
                    required
                    value={evForm.stadiumId}
                    onChange={(e) => setEvForm({ ...evForm, stadiumId: e.target.value })}
                    className="sx-input mt-1"
                  >
                    {stadiums.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.city})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ev-title" className="block text-xs text-[#9aa7b8]">
                    Match Title
                  </label>
                  <input
                    id="ev-title"
                    type="text"
                    required
                    value={evForm.title}
                    onChange={(e) => setEvForm({ ...evForm, title: e.target.value })}
                    placeholder="London FC vs Paris Saint"
                    className="sx-input mt-1"
                  />
                </div>

                <div>
                  <label htmlFor="ev-sport" className="block text-xs text-[#9aa7b8]">
                    Sport Category
                  </label>
                  <select
                    id="ev-sport"
                    value={evForm.sportType}
                    onChange={(e) => setEvForm({ ...evForm, sportType: e.target.value })}
                    className="sx-input mt-1"
                  >
                    <option value="Football">Football</option>
                    <option value="Cricket">Cricket</option>
                    <option value="Basketball">Basketball</option>
                    <option value="Tennis">Tennis</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ev-tourney" className="block text-xs text-[#9aa7b8]">
                    Tournament
                  </label>
                  <input
                    id="ev-tourney"
                    type="text"
                    required
                    value={evForm.tournament}
                    onChange={(e) => setEvForm({ ...evForm, tournament: e.target.value })}
                    placeholder="Continental Cup • Semifinal"
                    className="sx-input mt-1"
                  />
                </div>

                <div>
                  <label htmlFor="ev-home" className="block text-xs text-[#9aa7b8]">
                    Home Team & Code (e.g., LFC)
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="ev-home"
                      type="text"
                      required
                      value={evForm.homeTeam}
                      onChange={(e) => setEvForm({ ...evForm, homeTeam: e.target.value })}
                      placeholder="Home Team"
                      className="sx-input"
                    />
                    <input
                      type="text"
                      required
                      maxLength={5}
                      aria-label="Home team short code"
                      value={evForm.homeCode}
                      onChange={(e) =>
                        setEvForm({ ...evForm, homeCode: e.target.value.toUpperCase() })
                      }
                      placeholder="HOM"
                      className="sx-input w-24 font-mono-tech uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ev-away" className="block text-xs text-[#9aa7b8]">
                    Away Team & Code
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="ev-away"
                      type="text"
                      required
                      value={evForm.awayTeam}
                      onChange={(e) => setEvForm({ ...evForm, awayTeam: e.target.value })}
                      placeholder="Away Team"
                      className="sx-input"
                    />
                    <input
                      type="text"
                      required
                      maxLength={5}
                      aria-label="Away team short code"
                      value={evForm.awayCode}
                      onChange={(e) =>
                        setEvForm({ ...evForm, awayCode: e.target.value.toUpperCase() })
                      }
                      placeholder="AWY"
                      className="sx-input w-24 font-mono-tech uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ev-date" className="block text-xs text-[#9aa7b8]">
                    Kickoff Date & Time
                  </label>
                  <input
                    id="ev-date"
                    type="datetime-local"
                    required
                    value={evForm.eventDate}
                    onChange={(e) => setEvForm({ ...evForm, eventDate: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>

                <div>
                  <label htmlFor="ev-mult" className="block text-xs text-[#9aa7b8]">
                    Dynamic Price Multiplier (e.g., 1.25)
                  </label>
                  <input
                    id="ev-mult"
                    type="number"
                    step="0.05"
                    min="0.25"
                    max="5"
                    value={evForm.priceMultiplier}
                    onChange={(e) =>
                      setEvForm({ ...evForm, priceMultiplier: Number(e.target.value) })
                    }
                    className="sx-input mt-1"
                  />
                </div>

                <div className="flex items-center gap-3 pt-5">
                  <input
                    id="ev-featured"
                    type="checkbox"
                    checked={evForm.isFeatured}
                    onChange={(e) =>
                      setEvForm({ ...evForm, isFeatured: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#c4ff0e]"
                  />
                  <label htmlFor="ev-featured" className="text-sm text-white">
                    Feature on Homepage Hero & Spotlight
                  </label>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="ev-desc" className="block text-xs text-[#9aa7b8]">
                    Event Overview
                  </label>
                  <textarea
                    id="ev-desc"
                    required
                    minLength={10}
                    rows={2}
                    value={evForm.description}
                    onChange={(e) => setEvForm({ ...evForm, description: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingEvent}
                    className="min-h-[44px] rounded-xl bg-[#c4ff0e] px-6 py-2.5 text-sm font-bold text-[#07090d]"
                  >
                    {creatingEvent ? 'Publishing Event...' : 'Publish Event & Generate Seats'}
                  </button>
                </div>
              </form>
            )}

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="events-table-cap"
              className="sx-table-wrapper"
            >
              <table className="sx-table">
                <caption id="events-table-cap" className="visually-hidden">
                  Admin sporting events ledger
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Venue</th>
                    <th scope="col">Date</th>
                    <th scope="col">Occupancy</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td data-label="Event">
                        <p className="font-semibold text-white">{ev.title}</p>
                        <p className="text-xs text-[#9aa7b8]">
                          {ev.sportType} • {ev.tournament}
                        </p>
                      </td>
                      <td data-label="Venue" className="text-[#cbd5e1]">{ev.stadium.name}</td>
                      <td data-label="Date" className="font-mono-tech text-xs text-[#9aa7b8]">
                        {formatDateTimeCompact(ev.eventDate)}
                      </td>
                      <td data-label="Occupancy">
                        <span className="font-mono-tech text-xs font-bold text-[#c4ff0e]">
                          {ev.availability.occupancyPct}%
                        </span>{' '}
                        <span className="text-xs text-[#7c899b]">
                          ({ev.availability.bookedSeats}/{ev.availability.totalSeats})
                        </span>
                      </td>
                      <td data-label="Status">
                        <select
                          aria-label={`Change status for ${ev.title}`}
                          value={ev.status}
                          onChange={(e) => handleUpdateEventStatus(ev.id, e.target.value)}
                          className="rounded-lg border border-white/15 bg-[#080b10] px-2.5 py-1 text-xs text-white"
                        >
                          <option value="scheduled">Scheduled</option>
                          <option value="selling_fast">Selling Fast</option>
                          <option value="sold_out">Sold Out</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td data-label="Actions">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            aria-label={`Edit ${ev.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-xs font-medium text-white hover:border-[#38bdf8]"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <Link
                            href={`/events/${ev.slug}`}
                            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-medium text-white hover:border-[#c4ff0e]"
                          >
                            Map
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteEventTarget({ id: ev.id, title: ev.title })
                            }
                            aria-label={`Delete ${ev.title}`}
                            className="rounded-lg border border-[#f43f5e]/30 p-1.5 text-[#fda4af] hover:bg-[#f43f5e]/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: STADIUMS MANAGER */}
        {tab === 'stadiums' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-white">Manage Stadiums & Bowls</h2>
              <button
                type="button"
                onClick={() => setShowNewStadium((p) => !p)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#c4ff0e] px-4 py-2 text-xs font-bold text-[#07090d]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {showNewStadium ? 'Close Stadium Form' : 'Add Stadium'}
              </button>
            </div>

            {showNewStadium && (
              <form
                onSubmit={handleCreateStadium}
                className="grid gap-4 rounded-2xl border border-[#38bdf8]/35 bg-[#0d121a] p-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                <div>
                  <label htmlFor="st-name" className="block text-xs text-[#9aa7b8]">
                    Stadium Name
                  </label>
                  <input
                    id="st-name"
                    type="text"
                    required
                    value={stForm.name}
                    onChange={(e) => setStForm({ ...stForm, name: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="st-city" className="block text-xs text-[#9aa7b8]">
                    City
                  </label>
                  <input
                    id="st-city"
                    type="text"
                    required
                    value={stForm.city}
                    onChange={(e) => setStForm({ ...stForm, city: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="st-country" className="block text-xs text-[#9aa7b8]">
                    Country
                  </label>
                  <input
                    id="st-country"
                    type="text"
                    required
                    value={stForm.country}
                    onChange={(e) => setStForm({ ...stForm, country: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="st-addr" className="block text-xs text-[#9aa7b8]">
                    Street Address
                  </label>
                  <input
                    id="st-addr"
                    type="text"
                    required
                    value={stForm.address}
                    onChange={(e) => setStForm({ ...stForm, address: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="st-surface" className="block text-xs text-[#9aa7b8]">
                    Playing Surface
                  </label>
                  <select
                    id="st-surface"
                    value={stForm.sportSurface}
                    onChange={(e) =>
                      setStForm({
                        ...stForm,
                        sportSurface: e.target.value as SportSurface,
                      })
                    }
                    className="sx-input mt-1"
                  >
                    <option value="football_pitch">Football Pitch</option>
                    <option value="cricket_oval">Cricket Oval</option>
                    <option value="arena_court">Basketball Arena Court</option>
                    <option value="tennis_court">Tennis Show Court</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="st-cap" className="block text-xs text-[#9aa7b8]">
                    Capacity
                  </label>
                  <input
                    id="st-cap"
                    type="number"
                    required
                    min={500}
                    value={stForm.capacity}
                    onChange={(e) =>
                      setStForm({ ...stForm, capacity: Number(e.target.value) })
                    }
                    className="sx-input mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="st-scale" className="block text-xs text-[#9aa7b8]">
                    Base Tier Price Scale
                  </label>
                  <input
                    id="st-scale"
                    type="number"
                    step="0.05"
                    min="0.4"
                    max="3.5"
                    value={stForm.priceScale}
                    onChange={(e) =>
                      setStForm({ ...stForm, priceScale: Number(e.target.value) })
                    }
                    className="sx-input mt-1"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="st-desc" className="block text-xs text-[#9aa7b8]">
                    Architectural Description
                  </label>
                  <textarea
                    id="st-desc"
                    required
                    minLength={10}
                    rows={2}
                    value={stForm.description}
                    onChange={(e) => setStForm({ ...stForm, description: e.target.value })}
                    className="sx-input mt-1"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingStadium}
                    className="min-h-[44px] rounded-xl bg-[#38bdf8] px-6 py-2.5 text-sm font-bold text-[#07090d]"
                  >
                    {creatingStadium
                      ? 'Building Bowl Geometry...'
                      : 'Create Stadium & Auto-Map 348 Seats'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              {stadiums.map((st) => {
                const perf = analytics?.stadiumPerformance.find(
                  (p) => p.stadiumId === st.id
                );
                return (
                  <div
                    key={st.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d121a] p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-xs text-[#38bdf8]">
                          {formatSurfaceLabel(st.sportSurface)}
                        </span>
                        <span className="font-mono-tech text-xs text-[#c4ff0e]">
                          {st.mappedSeatsCount} mapped seats • {st.sectionsCount} stands
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-white">{st.name}</h3>
                      <p className="text-xs text-[#9aa7b8]">
                        {st.address} • {st.city}, {st.country}
                      </p>
                      <p className="mt-2.5 text-sm text-[#cbd5e1]">{st.description}</p>
                      {perf && (
                        <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#080b10] p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-[#9aa7b8]">
                              Occupancy ({perf.bookedInventory}/{perf.totalInventory} seats)
                            </span>
                            <span className="font-mono-tech font-bold text-[#c4ff0e]">
                              {perf.occupancyPct}% • {formatCurrency(perf.revenue)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-[#9aa7b8]">
                      <span>Capacity: {st.capacity.toLocaleString()}</span>
                      <Link
                        href={`/stadiums/${st.slug}`}
                        className="font-semibold text-[#c4ff0e] hover:underline"
                      >
                        Inspect SVG Bowl →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: BOOKINGS LEDGER */}
        {tab === 'bookings' && (
          <div className="space-y-5">
            <form
              onSubmit={handleFilterBookings}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#0d121a] p-4"
            >
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search bookings by reference, attendee, or event"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search STX ref, attendee name, email, event..."
                  className="sx-input pl-10"
                />
              </div>
              <select
                aria-label="Filter bookings by status"
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                className="sx-input w-44"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-[#c4ff0e] px-5 text-xs font-bold text-[#07090d]"
              >
                Search Ledger
              </button>
            </form>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby="admin-bookings-cap"
              className="sx-table-wrapper"
            >
              <table className="sx-table">
                <caption id="admin-bookings-cap" className="visually-hidden">
                  All platform ticket bookings
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Ref</th>
                    <th scope="col">Attendee</th>
                    <th scope="col">Event & Seats</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminBookings.map((b) => (
                    <tr key={b.id}>
                      <td data-label="Ref" className="font-mono-tech font-bold text-[#c4ff0e]">
                        {b.bookingRef}
                      </td>
                      <td data-label="Attendee">
                        <p className="font-medium text-white">{b.attendeeName}</p>
                        <p className="text-xs text-[#9aa7b8]">{b.attendeeEmail}</p>
                      </td>
                      <td data-label="Event & Seats">
                        <p className="font-medium text-white">{b.eventTitle}</p>
                        <p className="mt-0.5 font-mono-tech text-xs text-[#9aa7b8]">
                          {b.seatCodes.join(', ')}
                        </p>
                      </td>
                      <td data-label="Amount" className="font-mono-tech font-bold text-white">
                        {formatCurrency(b.totalAmount)}
                      </td>
                      <td data-label="Status">
                        <StatusBadge status={b.status} />
                      </td>
                      <td data-label="Action">
                        {b.status === 'confirmed' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCancelBookingTarget({ id: b.id, ref: b.bookingRef })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#f43f5e]/35 px-2.5 py-1 text-xs font-semibold text-[#fda4af] hover:bg-[#f43f5e]/15"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-[#64748b]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: USERS & RBAC */}
        {tab === 'users' && (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="admin-users-cap"
            className="sx-table-wrapper"
          >
            <table className="sx-table">
              <caption id="admin-users-cap" className="visually-hidden">
                Registered platform users and roles
              </caption>
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">Bookings</th>
                  <th scope="col">Lifetime Spend</th>
                  <th scope="col">Account State</th>
                  <th scope="col">Controls</th>
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((u) => (
                  <tr key={u.id}>
                    <td data-label="User">
                      <p className="font-semibold text-white">{u.fullName}</p>
                      <p className="text-xs text-[#9aa7b8]">{u.email}</p>
                    </td>
                    <td data-label="Role">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono-tech text-xs font-bold uppercase ${
                          u.role === 'admin'
                            ? 'bg-[#38bdf8]/15 text-[#38bdf8]'
                            : 'bg-white/10 text-[#cbd5e1]'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td data-label="Bookings" className="font-mono-tech text-white">{u.bookingsCount}</td>
                    <td data-label="Spend" className="font-mono-tech font-bold text-[#c4ff0e]">
                      {formatCurrency(u.totalSpent)}
                    </td>
                    <td data-label="State">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#34d399]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#fb7185]">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Suspended
                        </span>
                      )}
                    </td>
                    <td data-label="Controls">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleUserRole(u)}
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-medium text-white hover:border-[#38bdf8]"
                        >
                          {u.role === 'admin' ? 'Set Customer' : 'Set Admin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(u)}
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-medium text-[#cbd5e1] hover:border-[#c4ff0e]"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Admin Cancellation */}
      <ConfirmDialog
        open={Boolean(cancelBookingTarget)}
        title={`Force-cancel booking ${cancelBookingTarget?.ref || ''}?`}
        description="This releases all booked seats back to available inventory immediately and marks the booking refunded."
        confirmLabel="Force Cancel Booking"
        cancelLabel="Keep Booking"
        destructive
        loading={confirmLoading}
        onConfirm={handleAdminCancelBooking}
        onClose={() => setCancelBookingTarget(null)}
      />

      {/* Confirm Event Delete */}
      <ConfirmDialog
        open={Boolean(deleteEventTarget)}
        title={`Delete event "${deleteEventTarget?.title || ''}"?`}
        description="Only events with zero confirmed bookings can be deleted permanently."
        confirmLabel="Delete Event"
        cancelLabel="Keep Event"
        destructive
        loading={confirmLoading}
        onConfirm={handleDeleteEvent}
        onClose={() => setDeleteEventTarget(null)}
      />

      {/* Native Edit Event Modal */}
      <dialog
        ref={editDialogRef}
        aria-labelledby={editTitleId}
        onClose={() => {
          if (editDialogRef.current) editDialogRef.current.returnValue = '';
          setEditingEvent(null);
        }}
        className="sx-dialog w-full"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h1 id={editTitleId} className="text-lg font-bold text-white">
              Edit Event Details
            </h1>
            <button
              type="button"
              onClick={() => editDialogRef.current?.close()}
              aria-label="Close edit event dialog"
              className="rounded-lg p-1.5 text-[#9aa7b8] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSaveEditEvent} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="edit-ev-title" className="block text-xs text-[#9aa7b8]">
                Event Title
              </label>
              <input
                id="edit-ev-title"
                type="text"
                required
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="sx-input mt-1"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-ev-sport" className="block text-xs text-[#9aa7b8]">
                  Sport
                </label>
                <select
                  id="edit-ev-sport"
                  value={editForm.sportType}
                  onChange={(e) => setEditForm({ ...editForm, sportType: e.target.value })}
                  className="sx-input mt-1"
                >
                  <option value="Cricket">Cricket</option>
                  <option value="Football">Football</option>
                  <option value="Basketball">Basketball</option>
                  <option value="Tennis">Tennis</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-ev-tourney" className="block text-xs text-[#9aa7b8]">
                  Tournament
                </label>
                <input
                  id="edit-ev-tourney"
                  type="text"
                  required
                  value={editForm.tournament}
                  onChange={(e) =>
                    setEditForm({ ...editForm, tournament: e.target.value })
                  }
                  className="sx-input mt-1"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-ev-date" className="block text-xs text-[#9aa7b8]">
                  Kickoff Date & Time
                </label>
                <input
                  id="edit-ev-date"
                  type="datetime-local"
                  required
                  value={editForm.eventDate}
                  onChange={(e) => setEditForm({ ...editForm, eventDate: e.target.value })}
                  className="sx-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="edit-ev-mult" className="block text-xs text-[#9aa7b8]">
                  Price Multiplier
                </label>
                <input
                  id="edit-ev-mult"
                  type="number"
                  step="0.05"
                  min="0.25"
                  max="5"
                  value={editForm.priceMultiplier}
                  onChange={(e) =>
                    setEditForm({ ...editForm, priceMultiplier: Number(e.target.value) })
                  }
                  className="sx-input mt-1"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-ev-desc" className="block text-xs text-[#9aa7b8]">
                Description
              </label>
              <textarea
                id="edit-ev-desc"
                rows={2}
                required
                minLength={10}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="sx-input mt-1"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-white">
              <input
                type="checkbox"
                checked={editForm.isFeatured}
                onChange={(e) =>
                  setEditForm({ ...editForm, isFeatured: e.target.checked })
                }
                className="h-4 w-4 accent-[#c4ff0e]"
              />
              Featured on Homepage
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => editDialogRef.current?.close()}
                className="min-h-[42px] rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-[#cbd5e1]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEditEvent}
                className="min-h-[42px] rounded-xl bg-[#c4ff0e] px-5 py-2 text-xs font-bold text-[#07090d]"
              >
                {savingEditEvent ? 'Saving...' : 'Save Event Changes'}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
