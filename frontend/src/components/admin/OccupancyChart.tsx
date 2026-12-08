'use client';

import React from 'react';
import { formatCurrency, formatTierLabel } from '@/lib/format';

interface TierStat {
  tier: string;
  seatsSold: number;
  revenue: number;
}

interface StadiumStat {
  stadiumId: string;
  stadiumName: string;
  city: string;
  totalInventory: number;
  bookedInventory: number;
  occupancyPct: number;
  revenue: number;
}

const TIER_HEX: Record<string, string> = {
  vip: '#c4ff0e',
  premium: '#38bdf8',
  standard: '#a78bfa',
  economy: '#94a3b8',
};

export function OccupancyChart({
  overallOccupancyPct,
  tiers,
  stadiums,
}: {
  overallOccupancyPct: number;
  tiers: TierStat[];
  stadiums: StadiumStat[];
}) {
  const maxTierRev = Math.max(1, ...tiers.map((t) => t.revenue));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (Math.min(100, overallOccupancyPct) / 100) * circumference;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Radial Overall Occupancy + Tier Revenue */}
      <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-5">
        <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#38bdf8]">
          Seat Tier Distribution
        </p>
        <h2 className="mt-0.5 text-lg font-bold text-white">
          Inventory Utilization & Tier Mix
        </h2>

        <div className="mt-5 flex items-center gap-6">
          <svg
            role="img"
            aria-label={`Overall stadium occupancy ${overallOccupancyPct}%`}
            width="132"
            height="132"
            viewBox="0 0 132 132"
            className="shrink-0"
          >
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="12"
            />
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="#c4ff0e"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 66 66)"
            />
            <text
              x="66"
              y="64"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#ffffff"
              fontSize="22"
              fontWeight="800"
              fontFamily="monospace"
            >
              {overallOccupancyPct}%
            </text>
            <text
              x="66"
              y="84"
              textAnchor="middle"
              fill="#9aa7b8"
              fontSize="9"
              letterSpacing="1"
            >
              OCCUPIED
            </text>
          </svg>

          <div className="min-w-0 flex-1 space-y-3">
            {tiers.map((t) => (
              <div key={t.tier}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white">
                    {formatTierLabel(t.tier)}
                  </span>
                  <span className="font-mono-tech text-[#cbd5e1]">
                    {formatCurrency(t.revenue)}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(6, (t.revenue / maxTierRev) * 100)}%`,
                      backgroundColor: TIER_HEX[t.tier] || '#c4ff0e',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stadium Occupancy & Revenue Matrix */}
      <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-6 lg:col-span-7">
        <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#c4ff0e]">
          Venue Performance
        </p>
        <h2 className="mt-0.5 text-lg font-bold text-white">
          Stadium Occupancy & Gross Revenue
        </h2>

        <div className="mt-5 space-y-4">
          {stadiums.map((st) => (
            <div
              key={st.stadiumId}
              className="rounded-xl border border-white/[0.07] bg-[#080b10] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{st.stadiumName}</h3>
                  <p className="text-xs text-[#9aa7b8]">
                    {st.city} • {st.bookedInventory} / {st.totalInventory} mapped seats sold
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono-tech text-base font-bold text-[#c4ff0e]">
                    {formatCurrency(st.revenue)}
                  </span>
                  <span className="block font-mono-tech text-xs text-[#38bdf8]">
                    {st.occupancyPct}% fill
                  </span>
                </div>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#c4ff0e]"
                  style={{ width: `${Math.min(100, Math.max(3, st.occupancyPct))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
