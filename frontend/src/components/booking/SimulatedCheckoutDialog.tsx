'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Clock, CreditCard, Lock, ShieldAlert, X } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import type { SeatHold } from '@/types';

interface SimulatedCheckoutDialogProps {
  open: boolean;
  hold: SeatHold | null;
  attendeeName: string;
  attendeeEmail: string;
  countdownFormatted: string;
  isExpired: boolean;
  submitting: boolean;
  onConfirm: (paymentMethodLabel: string) => Promise<void>;
  onClose: () => void;
}

const PAYMENT_OPTIONS = [
  {
    id: 'card',
    label: 'Simulated Card •••• 4242',
    sublabel: 'Instant demo authorization (no real payment)',
  },
  {
    id: 'wallet',
    label: 'Simulated Apple Pay / Wallet',
    sublabel: 'Instant demo pass issuance (no real charge)',
  },
];

export function SimulatedCheckoutDialog({
  open,
  hold,
  attendeeName,
  attendeeEmail,
  countdownFormatted,
  isExpired,
  submitting,
  onConfirm,
  onClose,
}: SimulatedCheckoutDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [paymentLabel, setPaymentLabel] = useState(PAYMENT_OPTIONS[0].label);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!hold) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="sx-dialog w-full"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#fbbf24]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Simulated Payment Checkout
            </span>
            <h1 id={titleId} className="mt-1.5 text-lg font-bold text-white">
              Confirm Ticket Reservation
            </h1>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close checkout dialog"
            className="rounded-lg p-1.5 text-[#9aa7b8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Countdown Banner */}
        <div
          className={`mt-3 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs ${
            isExpired
              ? 'border-[#f43f5e]/40 bg-[#f43f5e]/15 text-[#fda4af]'
              : 'border-[#c4ff0e]/30 bg-[#c4ff0e]/10 text-[#e4ff85]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="h-4 w-4" aria-hidden="true" />
            {isExpired ? 'Reservation Hold Expired' : 'Seats Locked Exclusively'}
          </span>
          <span className="font-mono-tech text-sm font-bold">{countdownFormatted}</span>
        </div>

        {/* Attendee + Seats Summary */}
        <div className="mt-3 space-y-2.5 rounded-xl border border-white/10 bg-[#080b10] p-3.5 text-sm">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2 text-xs">
            <span className="text-[#9aa7b8]">Pass Holder</span>
            <span className="truncate font-medium text-white">
              {attendeeName} ({attendeeEmail})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hold.seats.map((seat) => (
              <span
                key={seat.seatId}
                className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono-tech text-xs text-[#cbd5e1]"
              >
                {seat.seatCode} • {formatCurrency(seat.price)}
              </span>
            ))}
          </div>
          <div className="space-y-1 border-t border-white/[0.07] pt-2 text-xs text-[#9aa7b8]">
            <div className="flex justify-between">
              <span>Seats Subtotal</span>
              <span className="font-mono-tech text-white">
                {formatCurrency(hold.subtotalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Platform & Digital Pass Fee (6%)</span>
              <span className="font-mono-tech text-white">
                {formatCurrency(hold.serviceFee)}
              </span>
            </div>
            <div className="flex justify-between pt-1 text-sm font-bold text-white">
              <span>Total Simulated Charge</span>
              <span className="font-mono-tech text-[#c4ff0e]">
                {formatCurrency(hold.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Payment Method Choice */}
        <fieldset className="mt-3 space-y-1.5">
          <legend className="text-xs font-semibold uppercase tracking-wider text-[#9aa7b8]">
            Demo Payment Instrument
          </legend>
          {PAYMENT_OPTIONS.map((opt) => (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                paymentLabel === opt.label
                  ? 'border-[#c4ff0e] bg-[#c4ff0e]/10'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/25'
              }`}
            >
              <input
                type="radio"
                name="simulated-payment"
                value={opt.label}
                checked={paymentLabel === opt.label}
                onChange={() => setPaymentLabel(opt.label)}
                className="h-4 w-4 accent-[#c4ff0e]"
              />
              <CreditCard className="h-4 w-4 shrink-0 text-[#c4ff0e]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">{opt.label}</p>
                <p className="text-[11px] text-[#9aa7b8]">{opt.sublabel}</p>
              </div>
            </label>
          ))}
        </fieldset>

        <p className="mt-2.5 text-[11px] text-[#7c899b]">
          Simulated checkout for demonstration — no real payment card is charged.
        </p>

        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            disabled={submitting}
            className="min-h-[44px] rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-[#cbd5e1] hover:bg-white/5"
          >
            Back
          </button>
          <button
            type="button"
            disabled={isExpired || submitting}
            onClick={() => onConfirm(paymentLabel)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#c4ff0e] px-5 py-2 text-sm font-bold text-[#07090d] transition hover:bg-[#d2ff47] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? 'Locking & Issuing Pass...'
              : `Confirm & Pay ${formatCurrency(hold.totalAmount)} (Simulated)`}
          </button>
        </div>
      </div>
    </dialog>
  );
}
