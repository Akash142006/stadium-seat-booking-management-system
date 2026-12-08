'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CalendarDays, Download, MapPin, Printer, ShieldCheck, Ticket } from 'lucide-react';
import type { BookingDetail } from '@/types';
import { formatCurrency, formatEventDate, formatEventTime, formatTierLabel } from '@/lib/format';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function TicketPassCard({ booking }: { booking: BookingDetail }) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvgMarkup, setQrSvgMarkup] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(booking.qrSignature, {
      width: 240,
      margin: 1,
      color: {
        dark: '#07090d',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {});

    QRCode.toString(booking.qrSignature, {
      type: 'svg',
      margin: 1,
      width: 200,
      color: { dark: '#07090d', light: '#ffffff' },
    })
      .then((svg) => {
        if (mounted) setQrSvgMarkup(svg);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [booking.qrSignature]);

  const downloadTicket = () => {
    const seatsHtml = booking.seats
      .map(
        (s) =>
          `<li><strong>${s.seatCode}</strong> — ${s.sectionName} (${formatTierLabel(
            s.tier
          )}) • ${formatCurrency(s.unitPrice)}</li>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>StadiumX Pass ${booking.bookingRef}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #07090d; color: #f4f7fb; padding: 32px; }
  .pass { max-width: 720px; margin: 0 auto; border: 1px solid #263142; border-radius: 18px; overflow: hidden; background: #0d121a; }
  .header { background: #131a25; padding: 24px 28px; border-bottom: 2px dashed #2b384d; display: flex; justify-content: space-between; align-items: center; }
  .brand { font-weight: 800; font-size: 20px; letter-spacing: 0.04em; }
  .brand span { color: #c4ff0e; }
  .ref { font-family: monospace; font-size: 16px; color: #c4ff0e; font-weight: 700; }
  .body { padding: 28px; display: grid; grid-template-columns: 1fr 210px; gap: 24px; align-items: start; }
  h1 { margin: 0 0 8px; font-size: 24px; }
  .meta { color: #9aa7b8; font-size: 14px; line-height: 1.6; }
  ul { margin: 16px 0; padding-left: 18px; line-height: 1.8; }
  .qr { background: #ffffff; padding: 12px; border-radius: 12px; text-align: center; }
  .sig { font-family: monospace; font-size: 11px; color: #7c899b; word-break: break-all; margin-top: 12px; }
</style>
</head>
<body>
  <div class="pass">
    <div class="header">
      <div class="brand">STADIUM<span>X</span> OFFICIAL PASS</div>
      <div class="ref">${booking.bookingRef}</div>
    </div>
    <div class="body">
      <div>
        <h1>${booking.event.title}</h1>
        <div class="meta">
          <div>${booking.event.tournament}</div>
          <div>${formatEventDate(booking.event.eventDate)} at ${formatEventTime(
            booking.event.eventDate
          )}</div>
          <div>${booking.stadium.name} • ${booking.stadium.address}, ${booking.stadium.city}</div>
          <div>Pass Holder: ${booking.attendeeName} (${booking.attendeeEmail})</div>
        </div>
        <ul>${seatsHtml}</ul>
        <div><strong>Total Paid (${booking.paymentMethodLabel}):</strong> ${formatCurrency(
          booking.totalAmount
        )}</div>
        <div class="sig">QR Payload: ${booking.qrSignature}</div>
      </div>
      <div class="qr">${qrSvgMarkup}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.bookingRef}-stadiumx-pass.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-white/15 bg-[#0d121a] shadow-2xl">
      {/* Pass Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dashed border-white/15 bg-[#121924] px-6 py-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#c4ff0e] text-[#07090d]">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9aa7b8]">
              Digital Matchday Pass
            </p>
            <p className="font-mono-tech text-lg font-bold text-[#c4ff0e]">
              {booking.bookingRef}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={booking.status} />
          <button
            type="button"
            onClick={downloadTicket}
            className="no-print inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#c4ff0e]/50 hover:text-[#c4ff0e]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download Ticket
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#c4ff0e] px-3.5 py-2 text-xs font-bold text-[#07090d] transition hover:bg-[#d2ff47]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Pass
          </button>
        </div>
      </div>

      {/* Main Ticket Body */}
      <div className="grid gap-8 p-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#38bdf8]">
              {booking.event.sportType} • {booking.event.tournament}
            </span>
            <h2 className="mt-1.5 text-2xl font-bold text-white sm:text-3xl">
              {booking.event.title}
            </h2>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#cbd5e1]">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                {formatEventDate(booking.event.eventDate)} •{' '}
                {formatEventTime(booking.event.eventDate)}
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#c4ff0e]" aria-hidden="true" />
                {booking.stadium.name}, {booking.stadium.city}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#9aa7b8]">
              Gates Open: {formatEventTime(booking.event.doorsOpenAt)} • Venue Address:{' '}
              {booking.stadium.address}
            </p>
          </div>

          {/* Seat Roster */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-[#9aa7b8]">
              Assigned Seats ({booking.seats.length})
            </h3>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
              {booking.seats.map((seat) => (
                <div
                  key={seat.seatId}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080b10] px-4 py-3"
                >
                  <div>
                    <p className="font-mono-tech text-sm font-bold text-white">
                      {seat.seatCode}
                    </p>
                    <p className="text-xs text-[#9aa7b8]">
                      {seat.sectionName} • {formatTierLabel(seat.tier)}
                    </p>
                  </div>
                  <span className="font-mono-tech text-sm font-semibold text-[#c4ff0e]">
                    {formatCurrency(seat.unitPrice)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Billing & Holder */}
          <div className="grid gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-[#9aa7b8]">Attendee</p>
              <p className="mt-0.5 font-semibold text-white">{booking.attendeeName}</p>
              <p className="text-xs text-[#7c899b]">{booking.attendeeEmail}</p>
            </div>
            <div>
              <p className="text-xs text-[#9aa7b8]">Payment Reference</p>
              <p className="mt-0.5 font-medium text-white">
                {booking.paymentMethodLabel}
              </p>
              <p className="text-xs uppercase tracking-wider text-[#34d399]">
                {booking.paymentStatus.replace('_', ' ')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-[#9aa7b8]">Total Paid</p>
              <p className="mt-0.5 font-mono-tech text-xl font-bold text-[#c4ff0e]">
                {formatCurrency(booking.totalAmount)}
              </p>
              <p className="text-xs text-[#7c899b]">
                Incl. {formatCurrency(booking.serviceFee)} service fee
              </p>
            </div>
          </div>
        </div>

        {/* Scannable QR Gate Verification Column */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#080b10] p-6 text-center lg:col-span-4">
          <div className="rounded-2xl bg-white p-3.5 shadow-lg">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Scannable QR pass for booking ${booking.bookingRef}`}
                width={190}
                height={190}
                className="h-[190px] w-[190px]"
              />
            ) : (
              <div className="h-[190px] w-[190px] animate-pulse bg-slate-200" />
            )}
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#c4ff0e]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            HMAC Verified Gate Token
          </p>
          <p className="mt-1.5 break-all font-mono-tech text-[11px] text-[#7c899b]">
            {booking.qrSignature}
          </p>
        </div>
      </div>
    </article>
  );
}
