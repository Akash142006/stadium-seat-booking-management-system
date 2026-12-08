import crypto from 'crypto';
import { env } from '../config/env';

export interface TicketQrData {
  bookingRef: string;
  eventId: string;
  seats: string[];
  issuedAt: string;
}

export function signQrPayload(data: TicketQrData): string {
  const canonical = JSON.stringify({
    r: data.bookingRef,
    e: data.eventId,
    s: [...data.seats].sort(),
    t: data.issuedAt,
  });
  const sig = crypto
    .createHmac('sha256', env.qrSigningSecret)
    .update(canonical)
    .digest('hex')
    .slice(0, 24);
  return `${data.bookingRef}|${data.eventId}|${data.seats.join(',')}|${sig}`;
}
