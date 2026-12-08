'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CalendarDays,
  Edit3,
  MapPin,
  QrCode,
  Ticket,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';
import { formatCurrency, formatEventDate, formatEventTime } from '@/lib/format';
import type { BookingDetail } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConfirmDialog } from '@/components/layout/ConfirmDialog';

type BookingTab = 'upcoming' | 'past' | 'cancelled';

export default function MyBookingsPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<BookingDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<BookingTab>('upcoming');

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<BookingDetail | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Profile edit toggle
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.bookings.myBookings();
      setBookings(data.bookings);
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Unable to load bookings',
        description: err instanceof Error ? err.message : 'Please try again',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login?next=/bookings');
      return;
    }
    setProfileName(user.fullName);
    setProfilePhone(user.phone || '');
    loadBookings();
  }, [authLoading, loadBookings, router, user]);

  const nowMs = Date.now();
  const upcoming = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status === 'confirmed' &&
          b.event.status !== 'completed' &&
          new Date(b.event.eventDate).getTime() > nowMs
      ),
    [bookings, nowMs]
  );

  const past = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status === 'confirmed' &&
          (b.event.status === 'completed' ||
            new Date(b.event.eventDate).getTime() <= nowMs)
      ),
    [bookings, nowMs]
  );

  const cancelled = useMemo(
    () => bookings.filter((b) => b.status !== 'confirmed'),
    [bookings]
  );

  const visibleList =
    activeTab === 'upcoming' ? upcoming : activeTab === 'past' ? past : cancelled;

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.bookings.cancel(
        cancelTarget.id,
        'Cancelled by customer via My Passes portal'
      );
      showToast({
        variant: 'success',
        title: `Booking ${cancelTarget.bookingRef} cancelled`,
        description: 'Seats have been released back to the stadium pool.',
      });
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Cancellation failed',
        description: err instanceof Error ? err.message : 'Unable to cancel',
      });
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.auth.updateProfile({
        fullName: profileName.trim(),
        phone: profilePhone.trim() || null,
      });
      await refreshProfile();
      setEditingProfile(false);
      showToast({
        variant: 'success',
        title: 'Profile updated',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Profile update failed',
        description: err instanceof Error ? err.message : 'Please try again',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  if (authLoading || (!user && loading)) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-2xl bg-[#0d121a]" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Profile & Account Header */}
      <section className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#c4ff0e]/15 text-[#c4ff0e]">
              <UserIcon className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                  {user.fullName}
                </h1>
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono-tech text-[11px] uppercase text-[#c4ff0e]">
                  {user.role}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#9aa7b8]">
                {user.email} {user.phone ? `• ${user.phone}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingProfile((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            {editingProfile ? 'Cancel Edit' : 'Edit Profile'}
          </button>
        </div>

        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-6 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3 sm:items-end"
          >
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="sx-input mt-1.5"
              />
            </div>
            <div>
              <label
                htmlFor="profile-phone"
                className="block text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]"
              >
                Phone
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="sx-input mt-1.5"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[48px] rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-sm font-bold text-[#07090d]"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        )}
      </section>

      {/* Tabs */}
      <div className="mt-8 border-b border-white/10">
        <div role="tablist" aria-label="Booking categories" className="flex gap-6">
          {(
            [
              { id: 'upcoming', label: `Upcoming Passes (${upcoming.length})` },
              { id: 'past', label: `Past Matches (${past.length})` },
              { id: 'cancelled', label: `Cancelled (${cancelled.length})` },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-3 text-sm font-semibold transition ${
                  selected ? 'text-[#c4ff0e]' : 'text-[#9aa7b8] hover:text-white'
                }`}
              >
                {tab.label}
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 border-b-[3px] border-[#c4ff0e]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bookings List */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-[#0d121a]" />
            ))}
          </div>
        ) : visibleList.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-12 text-center">
            <Ticket className="mx-auto h-8 w-8 text-[#64748b]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-white">
              No {activeTab} bookings yet
            </h2>
            <p className="mt-1 text-sm text-[#9aa7b8]">
              Explore upcoming matches and reserve exact seats on our interactive bowl maps.
            </p>
            <Link
              href="/events"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-xs font-bold text-[#07090d]"
            >
              Browse Events
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          visibleList.map((booking) => (
            <article
              key={booking.id}
              className="flex flex-col justify-between gap-5 rounded-2xl border border-white/10 bg-[#0d121a] p-5 sm:flex-row sm:items-center sm:p-6"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono-tech text-xs font-bold text-[#c4ff0e]">
                    {booking.bookingRef}
                  </span>
                  <StatusBadge status={booking.status} />
                  <span className="text-xs text-[#9aa7b8]">
                    {booking.event.sportType} • {booking.event.tournament}
                  </span>
                </div>

                <h2 className="text-xl font-bold text-white">{booking.event.title}</h2>

                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#9aa7b8]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                    {formatEventDate(booking.event.eventDate)} at{' '}
                    {formatEventTime(booking.event.eventDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
                    {booking.stadium.name}, {booking.stadium.city}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {booking.seats.map((seat) => (
                    <span
                      key={seat.seatId}
                      className="rounded-md border border-white/10 bg-[#080b10] px-2.5 py-1 font-mono-tech text-xs text-[#cbd5e1]"
                    >
                      {seat.seatCode}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                <div className="sm:text-right">
                  <span className="block text-[11px] uppercase tracking-wider text-[#7c899b]">
                    Total Paid
                  </span>
                  <span className="font-mono-tech text-xl font-bold text-white">
                    {formatCurrency(booking.totalAmount)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href={`/bookings/${booking.id}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#c4ff0e] px-4 py-2 text-xs font-bold text-[#07090d] transition hover:bg-[#d5ff54]"
                  >
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    View Pass & QR
                  </Link>
                  {activeTab === 'upcoming' && booking.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(booking)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#f43f5e]/35 bg-[#f43f5e]/10 px-3.5 py-2 text-xs font-semibold text-[#fda4af] transition hover:bg-[#f43f5e]/20"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel booking ${cancelTarget?.bookingRef || ''}?`}
        description="Cancelling will immediately release your reserved seats back to the stadium inventory and mark this simulated payment as refunded."
        confirmLabel="Confirm Cancellation"
        cancelLabel="Keep Pass"
        destructive
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}
