import React from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  XCircle,
} from 'lucide-react';

export function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'selling_fast':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2.5 py-0.5 text-xs font-semibold text-[#fbbf24]">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          Selling Fast
        </span>
      );
    case 'scheduled':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c4ff0e]/35 bg-[#c4ff0e]/10 px-2.5 py-0.5 text-xs font-semibold text-[#c4ff0e]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          On Sale
        </span>
      );
    case 'sold_out':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f43f5e]/40 bg-[#f43f5e]/15 px-2.5 py-0.5 text-xs font-semibold text-[#fb7185]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Sold Out
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-[#9aa7b8]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Completed
        </span>
      );
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10b981]/35 bg-[#10b981]/15 px-2.5 py-0.5 text-xs font-semibold text-[#34d399]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Confirmed
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f43f5e]/35 bg-[#f43f5e]/15 px-2.5 py-0.5 text-xs font-semibold text-[#fb7185]">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Cancelled
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-[#cbd5e1]">
          {status}
        </span>
      );
  }
}
