'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthContext';
import type { BookingDetail } from '@/types';
import { TicketPassCard } from '@/components/booking/TicketPassCard';

function BookingDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const justConfirmed = searchParams.get('confirmed') === '1';

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(`/bookings/${params.id}`)}`);
      return;
    }

    let mounted = true;
    api.bookings
      .get(params.id)
      .then((res) => {
        if (mounted) setBooking(res.booking);
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to load booking pass');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [authLoading, params.id, router, user]);

  if (loading || authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-[#0d121a]" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">Booking Unavailable</h1>
        <p className="mt-2 text-sm text-[#9aa7b8]">
          {error || 'This booking could not be located.'}
        </p>
        <Link
          href="/bookings"
          className="mt-6 inline-flex rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-sm font-bold text-[#07090d]"
        >
          Return to My Passes
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa7b8] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Passes
        </Link>
        <Link
          href="/events"
          className="text-xs font-semibold text-[#c4ff0e] hover:underline"
        >
          Browse More Events
        </Link>
      </div>

      {justConfirmed && (
        <div
          role="status"
          className="no-print mb-6 flex items-start gap-3 rounded-2xl border border-[#10b981]/40 bg-[#10b981]/15 p-4 text-sm text-[#a7f3d0]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#34d399]" aria-hidden="true" />
          <div>
            <h1 className="font-bold text-white">
              Seats Confirmed & Gate Pass Issued!
            </h1>
            <p className="mt-0.5 text-xs text-[#cbd5e1]">
              Booking reference <strong className="font-mono-tech">{booking.bookingRef}</strong>{' '}
              is permanently committed to PostgreSQL. Download or print your pass below.
            </p>
          </div>
        </div>
      )}

      {!justConfirmed && (
        <h1 className="mb-5 text-2xl font-extrabold text-white">
          Ticket Confirmation • {booking.bookingRef}
        </h1>
      )}

      <TicketPassCard booking={booking} />
    </div>
  );
}

export default function BookingDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-12"><div className="h-96 animate-pulse rounded-2xl bg-[#0d121a]" /></div>}>
      <BookingDetailContent />
    </Suspense>
  );
}
