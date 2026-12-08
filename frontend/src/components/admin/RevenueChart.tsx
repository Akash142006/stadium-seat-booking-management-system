'use client';

import React, { useState } from 'react';
import { formatCurrency } from '@/lib/format';

interface RevenuePoint {
  day: string;
  revenue: number;
  bookingsCount: number;
}

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxRev = Math.max(100, ...data.map((d) => d.revenue));
  const width = 680;
  const height = 230;
  const padX = 22;
  const padTop = 24;
  const padBottom = 34;
  const chartH = height - padTop - padBottom;
  const slotW = (width - padX * 2) / Math.max(1, data.length);
  const barW = Math.min(28, slotW * 0.56);

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d121a] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-widest text-[#c4ff0e]">
            14-Day Ticket Revenue Telemetry
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            Daily Gross Bookings (PostgreSQL Ledger)
          </h2>
        </div>

        <div className="min-h-[36px] rounded-lg border border-white/10 bg-[#080b10] px-3 py-1.5 text-right font-mono-tech text-xs">
          {hovered ? (
            <span className="text-white">
              {hovered.day}: <strong className="text-[#c4ff0e]">{formatCurrency(hovered.revenue)}</strong>{' '}
              ({hovered.bookingsCount} orders)
            </span>
          ) : (
            <span className="text-[#7c899b]">Hover bar to inspect day total</span>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          role="img"
          aria-label="14-day revenue bar chart"
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full min-w-[480px]"
        >
          {/* Horizontal Reference Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + chartH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray={ratio === 0 ? undefined : '4 4'}
              />
            );
          })}

          {data.map((point, idx) => {
            const barH = Math.max(4, (point.revenue / maxRev) * chartH);
            const x = padX + idx * slotW + (slotW - barW) / 2;
            const y = padTop + chartH - barH;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={point.day}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x - 4}
                  y={padTop}
                  width={barW + 8}
                  height={chartH}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="4"
                  fill={
                    point.revenue === 0
                      ? '#1b2433'
                      : isHovered
                        ? '#d8ff66'
                        : '#c4ff0e'
                  }
                  fillOpacity={point.revenue === 0 ? 0.6 : isHovered ? 1 : 0.85}
                />
                <text
                  x={x + barW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fill={isHovered ? '#ffffff' : '#64748b'}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {idx % 2 === 0 || isHovered ? point.day.replace(' ', '\u00A0') : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
