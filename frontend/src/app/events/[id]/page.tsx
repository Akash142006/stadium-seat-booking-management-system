'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';
import { useHoldCountdown } from '@/hooks/useHoldCountdown';
import { formatCurrency, formatEventDate, formatEventTime, formatTierLabel } from '@/lib/format';
import type { EventDetail, SeatHold, SeatNode, StadiumSection } from '@/types';
import { InteractiveStadiumMap } from '@/components/stadium/InteractiveStadiumMap';
import { BookingStepper } from '@/components/booking/BookingStepper';
import { SimulatedCheckoutDialog } from '@/components/booking/SimulatedCheckoutDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function EventBookingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [sections, setSections] = useState<StadiumSection[]>([]);
  const [seats, setSeats] = useState<SeatNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshingSeats, setRefreshingSeats] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeHold, setActiveHold] = useState<SeatHold | null>(null);
  const [holdingInFlight, setHoldingInFlight] = useState(false);

  // Step 3 review form
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');

  // Step 4 modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const countdown = useHoldCountdown(activeHold?.expiresAt ?? null);

  useEffect(() => {
    if (user) {
      setAttendeeName((prev) => prev || user.fullName);
      setAttendeeEmail((prev) => prev || user.email);
    }
  }, [user]);

  const loadSeatInventory = useCallback(async (ev: EventDetail) => {
    setRefreshingSeats(true);
    try {
      const seatData = await api.stadiums.getSeats(ev.stadium.id, ev.id);
      setSections(seatData.sections);
      setSeats(seatData.seats);

      // Sync any seats already held by the current logged-in user
      const myHeld = seatData.seats.filter((s) => s.heldByMe);
      if (myHeld.length > 0 && myHeld[0].holdId && myHeld[0].holdExpiresAt) {
        const subtotal = myHeld.reduce((acc, s) => acc + s.price, 0);
        const serviceFee = Number((subtotal * 0.06).toFixed(2));
        setSelectedIds(myHeld.map((s) => s.id));
        setActiveHold((prev) =>
          prev?.holdId === myHeld[0].holdId
            ? prev
            : {
                holdId: myHeld[0].holdId!,
                eventId: ev.id,
                status: 'active',
                subtotalAmount: subtotal,
                serviceFee,
                totalAmount: Number((subtotal + serviceFee).toFixed(2)),
                expiresAt: myHeld[0].holdExpiresAt!,
                holdDurationSeconds: 480,
                seats: myHeld.map((s) => ({
                  seatId: s.id,
                  seatCode: s.seatCode,
                  sectionName: s.sectionName,
                  stand: s.stand,
                  tier: s.tier,
                  rowLabel: s.rowLabel,
                  seatNumber: s.seatNumber,
                  price: s.price,
                })),
              }
        );
      }
    } finally {
      setRefreshingSeats(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.events
      .get(params.id)
      .then(async ({ event: ev }) => {
        if (!mounted) return;
        setEvent(ev);
        await loadSeatInventory(ev);
      })
      .catch((err) => {
        if (!mounted) return;
        showToast({
          variant: 'error',
          title: 'Could not load event',
          description: err instanceof Error ? err.message : 'Event unavailable',
        });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [loadSeatInventory, params.id, showToast]);

  // Periodic live inventory refresh every 15s while selecting seats
  useEffect(() => {
    if (!event) return;
    const id = window.setInterval(() => {
      loadSeatInventory(event).catch(() => {});
    }, 15000);
    return () => window.clearInterval(id);
  }, [event, loadSeatInventory]);

  const seatById = useMemo(() => {
    const map = new Map<string, SeatNode>();
    for (const s of seats) map.set(s.id, s);
    return map;
  }, [seats]);

  const selectedSeats = useMemo(
    () =>
      selectedIds
        .map((id) => seatById.get(id))
        .filter((s): s is SeatNode => Boolean(s)),
    [seatById, selectedIds]
  );

  const selectedSubtotal = useMemo(
    () => Number(selectedSeats.reduce((sum, s) => sum + s.price, 0).toFixed(2)),
    [selectedSeats]
  );
  const estimatedFee = Number((selectedSubtotal * 0.06).toFixed(2));
  const estimatedTotal = Number((selectedSubtotal + estimatedFee).toFixed(2));

  const currentStep: 1 | 2 | 3 | 4 | 5 = checkoutOpen
    ? 4
    : activeHold && !countdown.isExpired
      ? 3
      : 2;

  const isEventClosed =
    !event ||
    event.status === 'cancelled' ||
    event.status === 'completed' ||
    new Date(event.eventDate).getTime() <= Date.now();

  const toggleSeat = (seat: SeatNode) => {
    if (isEventClosed) return;
    if (activeHold && !countdown.isExpired) {
      showToast({
        variant: 'info',
        title: 'Release current hold to modify seats',
        description: 'Click "Edit Selection" in the reservation panel first.',
      });
      return;
    }

    setSelectedIds((prev) => {
      if (prev.includes(seat.id)) {
        return prev.filter((id) => id !== seat.id);
      }
      if (prev.length >= 8) {
        showToast({
          variant: 'error',
          title: 'Maximum 8 seats per reservation',
          description: 'Deselect a seat before adding another.',
        });
        return prev;
      }
      return [...prev, seat.id];
    });
  };

  const handleHoldSeats = async () => {
    if (!event) return;
    if (!user) {
      showToast({
        variant: 'info',
        title: 'Sign in required to reserve seats',
        description: 'Sign in to lock your selected seats for 8 minutes.',
      });
      router.push(`/login?next=${encodeURIComponent(`/events/${event.slug}`)}`);
      return;
    }

    if (selectedIds.length === 0) return;

    setHoldingInFlight(true);
    try {
      const { hold } = await api.bookings.hold({
        eventId: event.id,
        seatIds: selectedIds,
      });
      setActiveHold(hold);
      await loadSeatInventory(event);
      showToast({
        variant: 'success',
        title: `${hold.seats.length} seat${hold.seats.length > 1 ? 's' : ''} locked`,
        description: 'Seats are exclusively reserved for 8 minutes while you review.',
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        showToast({
          variant: 'error',
          title: 'Seat reservation conflict (409)',
          description: err.message,
        });
        await loadSeatInventory(event);
        setSelectedIds((prev) =>
          prev.filter((id) => {
            const s = seatById.get(id);
            return s && s.status === 'available';
          })
        );
      } else {
        showToast({
          variant: 'error',
          title: 'Unable to lock seats',
          description: err instanceof Error ? err.message : 'Please try again.',
        });
      }
    } finally {
      setHoldingInFlight(false);
    }
  };

  const handleReleaseHold = async () => {
    if (!activeHold || !event) {
      setActiveHold(null);
      return;
    }
    try {
      await api.bookings.releaseHold(activeHold.holdId);
    } catch {
      // Hold may already be expired
    }
    setActiveHold(null);
    setSelectedIds([]);
    await loadSeatInventory(event);
    showToast({
      variant: 'info',
      title: 'Hold released',
      description: 'You can now select different seats.',
    });
  };

  const handleOpenCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHold || countdown.isExpired) {
      showToast({
        variant: 'error',
        title: 'Reservation expired',
        description: 'Please reselect seats to start a fresh reservation.',
      });
      return;
    }
    setCheckoutOpen(true);
  };

  const handleConfirmBooking = async (paymentMethodLabel: string) => {
    if (!activeHold || !event) return;
    if (countdown.isExpired) {
      setCheckoutOpen(false);
      showToast({
        variant: 'error',
        title: 'Reservation Hold Expired',
        description: 'Your hold window elapsed before confirmation.',
      });
      return;
    }

    setConfirming(true);
    try {
      const { booking } = await api.bookings.confirm({
        holdId: activeHold.holdId,
        attendeeName: attendeeName.trim(),
        attendeeEmail: attendeeEmail.trim(),
        paymentMethodLabel,
      });
      setCheckoutOpen(false);
      showToast({
        variant: 'success',
        title: `Booking Confirmed (${booking.bookingRef})`,
        description: 'Your verified QR ticket pass is ready.',
      });
      router.push(`/bookings/${booking.id}?confirmed=1`);
    } catch (err) {
      setCheckoutOpen(false);
      showToast({
        variant: 'error',
        title: 'Booking confirmation failed',
        description:
          err instanceof Error ? err.message : 'Could not confirm booking.',
      });
      await loadSeatInventory(event);
      if (err instanceof ApiError && err.code === 'HOLD_EXPIRED') {
        setActiveHold(null);
        setSelectedIds([]);
      }
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-2xl bg-[#0d121a]" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-white">Event Not Found</h1>
        <Link
          href="/events"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-2.5 text-sm font-bold text-[#07090d]"
        >
          Back to Events
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back + Stepper */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-center lg:justify-between">
        <Link
          href="/events"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa7b8] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All Events
        </Link>
        <div className="lg:w-[62%]">
          <BookingStepper currentStep={currentStep} />
        </div>
      </div>

      {/* Match Context Strip */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-white/10 bg-[#0d121a] p-5 sm:p-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-white/10 px-2.5 py-0.5 font-mono-tech text-xs font-bold uppercase text-[#c4ff0e]">
              {event.sportType}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#38bdf8]">
              {event.tournament}
            </span>
            <StatusBadge status={event.status} />
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {event.title}
          </h1>

          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-[#9aa7b8] sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
              {formatEventDate(event.eventDate)} at {formatEventTime(event.eventDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
              {event.stadium.name}, {event.stadium.city}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-xl border border-white/10 bg-[#080b10] px-4 py-2.5 text-right">
            <span className="block text-[11px] uppercase tracking-wider text-[#7c899b]">
              Live Availability
            </span>
            <span className="font-mono-tech text-lg font-bold text-[#c4ff0e]">
              {event.availability.availableSeats} / {event.availability.totalSeats}
            </span>
          </div>
          <button
            type="button"
            onClick={() => loadSeatInventory(event)}
            disabled={refreshingSeats}
            aria-label="Refresh live seat availability"
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshingSeats ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Sync
          </button>
        </div>
      </div>

      {/* Main Workspace: Interactive Stadium Map (Left) + Booking Rail (Right) */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8">
          <InteractiveStadiumMap
            sportSurface={event.stadium.sportSurface}
            sections={sections}
            seats={seats}
            selectedSeatIds={selectedIds}
            onToggleSeat={toggleSeat}
            readOnly={isEventClosed}
          />
        </div>

        {/* Sticky Reservation & Checkout Sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-20 lg:col-span-4">
          {isEventClosed ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6">
              <h2 className="text-lg font-bold text-white">Ticket Sales Closed</h2>
              <p className="mt-2 text-sm text-[#9aa7b8]">
                This event is marked as <strong>{event.status}</strong> and is in
                read-only inspection mode.
              </p>
              <Link
                href="/events"
                className="mt-5 inline-flex w-full justify-center rounded-xl bg-[#c4ff0e] px-4 py-3 text-sm font-bold text-[#07090d]"
              >
                Browse Upcoming Matches
              </Link>
            </div>
          ) : activeHold ? (
            /* STEP 3: Active Hold Review & Countdown */
            <div className="rounded-2xl border border-[#c4ff0e]/40 bg-[#0d121a] p-6 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-white">Reservation Locked</h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-xs font-bold ${
                    countdown.isExpired
                      ? 'bg-[#f43f5e]/20 text-[#fda4af]'
                      : countdown.isUrgent
                        ? 'bg-[#f59e0b]/25 text-[#fbbf24]'
                        : 'bg-[#c4ff0e]/15 text-[#c4ff0e]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {countdown.isExpired ? 'EXPIRED' : countdown.formatted}
                </span>
              </div>

              {countdown.isExpired ? (
                <div className="mt-4 rounded-xl border border-[#f43f5e]/40 bg-[#f43f5e]/15 p-4 text-xs text-[#fda4af]">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    Hold Window Expired
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Your 8-minute exclusive seat lock expired and seats have returned to
                    general inventory. Please reselect seats to book.
                  </p>
                  <button
                    type="button"
                    onClick={handleReleaseHold}
                    className="mt-3 w-full rounded-lg bg-[#f43f5e] py-2 text-xs font-bold text-white"
                  >
                    Reselect Available Seats
                  </button>
                </div>
              ) : (
                <form onSubmit={handleOpenCheckout} className="mt-4 space-y-4">
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#080b10] p-3.5">
                    {activeHold.seats.map((seat) => (
                      <div
                        key={seat.seatId}
                        className="flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono-tech font-bold text-white">
                            {seat.seatCode}
                          </span>
                          <span className="ml-2 text-[#9aa7b8]">
                            {seat.sectionName}
                          </span>
                        </div>
                        <span className="font-mono-tech font-semibold text-[#c4ff0e]">
                          {formatCurrency(seat.price)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="attendee-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]"
                    >
                      Pass Holder Name
                    </label>
                    <input
                      id="attendee-name"
                      name="attendeeName"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={attendeeName}
                      onChange={(e) => setAttendeeName(e.target.value)}
                      className="sx-input mt-1.5"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="attendee-email"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]"
                    >
                      Ticket Delivery Email
                    </label>
                    <input
                      id="attendee-email"
                      name="attendeeEmail"
                      type="email"
                      required
                      autoComplete="email"
                      spellCheck={false}
                      value={attendeeEmail}
                      onChange={(e) => setAttendeeEmail(e.target.value)}
                      className="sx-input mt-1.5"
                    />
                  </div>

                  <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#9aa7b8]">
                    <div className="flex justify-between">
                      <span>
                        Subtotal ({activeHold.seats.length}{' '}
                        {activeHold.seats.length === 1 ? 'seat' : 'seats'})
                      </span>
                      <span className="font-mono-tech text-white">
                        {formatCurrency(activeHold.subtotalAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Platform Service Fee (6%)</span>
                      <span className="font-mono-tech text-white">
                        {formatCurrency(activeHold.serviceFee)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 text-base font-bold text-white">
                      <span>Total</span>
                      <span className="font-mono-tech text-[#c4ff0e]">
                        {formatCurrency(activeHold.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-3 text-sm font-bold text-[#07090d] transition hover:bg-[#d5ff54]"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Proceed to Checkout
                  </button>

                  <button
                    type="button"
                    onClick={handleReleaseHold}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-transparent px-4 py-2 text-xs font-semibold text-[#9aa7b8] hover:border-white/30 hover:text-white"
                  >
                    Edit Selection / Release Hold
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* STEP 2: Live Seat Selection Summary */
            <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">Selected Seats</h2>
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono-tech text-xs font-bold text-[#c4ff0e]">
                  {selectedSeats.length} / 8
                </span>
              </div>

              {selectedSeats.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-white/15 bg-[#080b10] p-6 text-center">
                  <Ticket
                    className="mx-auto h-7 w-7 text-[#64748b]"
                    aria-hidden="true"
                  />
                  <p className="mt-2.5 text-sm font-medium text-white">
                    No seats selected yet
                  </p>
                  <p className="mt-1 text-xs text-[#9aa7b8]">
                    Click any available seat on the North, South, East, or West stand
                    to build your pass order.
                  </p>
                </div>
              ) : (
                <>
                  <ul className="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1">
                    {selectedSeats.map((seat) => (
                      <li
                        key={seat.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080b10] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tech font-bold text-white">
                            {seat.seatCode}
                          </p>
                          <p className="truncate text-[#9aa7b8]">
                            {seat.sectionName} • {formatTierLabel(seat.tier)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono-tech font-semibold text-[#c4ff0e]">
                            {formatCurrency(seat.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleSeat(seat)}
                            aria-label={`Remove seat ${seat.seatCode}`}
                            className="rounded-md p-1 text-[#9aa7b8] hover:bg-white/10 hover:text-[#fb7185]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 space-y-1.5 border-t border-white/10 pt-4 text-xs text-[#9aa7b8]">
                    <div className="flex justify-between">
                      <span>Seats Subtotal</span>
                      <span className="font-mono-tech text-white">
                        {formatCurrency(selectedSubtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Est. Platform Fee (6%)</span>
                      <span className="font-mono-tech text-white">
                        {formatCurrency(estimatedFee)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 text-base font-bold text-white">
                      <span>Total</span>
                      <span className="font-mono-tech text-[#c4ff0e]">
                        {formatCurrency(estimatedTotal)}
                      </span>
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                disabled={selectedSeats.length === 0 || holdingInFlight}
                onClick={handleHoldSeats}
                className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-3 text-sm font-bold text-[#07090d] transition hover:bg-[#d5ff54] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                {holdingInFlight
                  ? 'Acquiring PostgreSQL Seat Lock...'
                  : user
                    ? 'Hold Seats & Continue (8:00)'
                    : 'Sign In to Hold Seats'}
              </button>

              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#7c899b]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10b981]" aria-hidden="true" />
                Seats are verified transactionally against concurrent bookings.
              </p>
            </div>
          )}

          {/* Section Tier Pricing Table */}
          <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-[#9aa7b8]">
              Stand & Tier Pricing
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {event.sectionPricing.map((sec) => (
                <li
                  key={sec.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: sec.colorHex }}
                    />
                    <span className="font-medium text-white">{sec.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono-tech font-bold text-white">
                      {formatCurrency(sec.price)}
                    </span>
                    <span className="ml-2 text-[11px] text-[#7c899b]">
                      ({sec.availableSeats} left)
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* Step 4 Native Modal Simulated Checkout */}
      <SimulatedCheckoutDialog
        open={checkoutOpen}
        hold={activeHold}
        attendeeName={attendeeName}
        attendeeEmail={attendeeEmail}
        countdownFormatted={countdown.formatted}
        isExpired={countdown.isExpired}
        submitting={confirming}
        onConfirm={handleConfirmBooking}
        onClose={() => setCheckoutOpen(false)}
      />
    </div>
  );
}
