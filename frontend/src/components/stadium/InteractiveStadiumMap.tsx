'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  Check,
  Lock,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  SeatNode,
  SeatTier,
  SportSurface,
  StandDirection,
  StadiumSection,
} from '@/types';
import { formatCurrency, formatTierLabel } from '@/lib/format';

interface InteractiveStadiumMapProps {
  sportSurface: SportSurface;
  sections: StadiumSection[];
  seats: SeatNode[];
  selectedSeatIds: string[];
  onToggleSeat: (seat: SeatNode) => void;
  readOnly?: boolean;
}

const STAND_FOCUS_CENTERS: Record<StandDirection | 'all', { x: number; y: number; scale: number }> = {
  all: { x: 0, y: 0, scale: 1 },
  north: { x: 0, y: 165, scale: 1.8 },
  south: { x: 0, y: -165, scale: 1.8 },
  west: { x: 220, y: 0, scale: 1.8 },
  east: { x: -220, y: 0, scale: 1.8 },
};

function describeEllipticalAnnulus(
  cx: number,
  cy: number,
  innerRx: number,
  innerRy: number,
  outerRx: number,
  outerRy: number,
  startDeg: number,
  endDeg: number
): string {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const s = rad(startDeg);
  const e = rad(endDeg);

  const x1 = cx + outerRx * Math.cos(s);
  const y1 = cy + outerRy * Math.sin(s);
  const x2 = cx + outerRx * Math.cos(e);
  const y2 = cy + outerRy * Math.sin(e);

  const x3 = cx + innerRx * Math.cos(e);
  const y3 = cy + innerRy * Math.sin(e);
  const x4 = cx + innerRx * Math.cos(s);
  const y4 = cy + innerRy * Math.sin(s);

  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;

  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `A ${outerRx} ${outerRy} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    `L ${x3.toFixed(1)} ${y3.toFixed(1)}`,
    `A ${innerRx} ${innerRy} 0 ${largeArc} 0 ${x4.toFixed(1)} ${y4.toFixed(1)}`,
    'Z',
  ].join(' ');
}

function CenterSurface({ surface }: { surface: SportSurface }) {
  if (surface === 'cricket_oval') {
    return (
      <g aria-hidden="true">
        <ellipse cx="500" cy="380" rx="166" ry="102" fill="#0e3b26" stroke="#c4ff0e" strokeOpacity="0.45" strokeWidth="2" />
        <ellipse cx="500" cy="380" rx="126" ry="74" fill="none" stroke="rgba(255,255,255,0.22)" strokeDasharray="5 5" strokeWidth="1.2" />
        <rect x="468" y="366" width="64" height="28" rx="3" fill="#6b5c43" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
        <line x1="482" y1="366" x2="482" y2="394" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
        <line x1="518" y1="366" x2="518" y2="394" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
      </g>
    );
  }

  if (surface === 'arena_court') {
    return (
      <g aria-hidden="true">
        <rect x="348" y="294" width="304" height="172" rx="10" fill="#2a1d14" stroke="#c4ff0e" strokeOpacity="0.5" strokeWidth="2" />
        <rect x="358" y="304" width="284" height="152" rx="4" fill="#3a2719" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
        <line x1="500" y1="304" x2="500" y2="456" stroke="rgba(255,255,255,0.4)" strokeWidth="1.4" />
        <circle cx="500" cy="380" r="24" fill="#1b2433" fillOpacity="0.5" stroke="#c4ff0e" strokeOpacity="0.6" strokeWidth="1.5" />
        <path d="M 358 332 L 404 332 A 48 48 0 0 1 404 428 L 358 428" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
        <path d="M 642 332 L 596 332 A 48 48 0 0 0 596 428 L 642 428" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
        <rect x="358" y="354" width="48" height="52" fill="#c4ff0e" fillOpacity="0.12" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
        <rect x="594" y="354" width="48" height="52" fill="#c4ff0e" fillOpacity="0.12" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
      </g>
    );
  }

  if (surface === 'tennis_court') {
    return (
      <g aria-hidden="true">
        <rect x="348" y="294" width="304" height="172" rx="14" fill="#102b3f" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="2" />
        <rect x="372" y="316" width="256" height="128" fill="#164666" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" />
        <line x1="372" y1="332" x2="628" y2="332" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <line x1="372" y1="428" x2="628" y2="428" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <line x1="432" y1="332" x2="432" y2="428" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
        <line x1="568" y1="332" x2="568" y2="428" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
        <line x1="432" y1="380" x2="568" y2="380" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
        <line x1="500" y1="308" x2="500" y2="452" stroke="#c4ff0e" strokeWidth="2" strokeDasharray="3 2" />
      </g>
    );
  }

  // Default Football Pitch
  return (
    <g aria-hidden="true">
      <defs>
        <pattern id="pitchStripes" width="28" height="200" patternUnits="userSpaceOnUse">
          <rect width="14" height="200" fill="#0d3522" />
          <rect x="14" width="14" height="200" fill="#103f29" />
        </pattern>
      </defs>
      <rect x="344" y="290" width="312" height="180" rx="14" fill="#092418" stroke="#c4ff0e" strokeOpacity="0.4" strokeWidth="1.5" />
      <rect x="358" y="302" width="284" height="156" fill="url(#pitchStripes)" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" />
      <line x1="500" y1="302" x2="500" y2="458" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <circle cx="500" cy="380" r="28" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <circle cx="500" cy="380" r="2.5" fill="#c4ff0e" />
      <rect x="358" y="340" width="42" height="80" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <rect x="358" y="358" width="16" height="44" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <rect x="600" y="340" width="42" height="80" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <rect x="626" y="358" width="16" height="44" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
    </g>
  );
}

export function InteractiveStadiumMap({
  sportSurface,
  sections,
  seats,
  selectedSeatIds,
  onToggleSeat,
  readOnly = false,
}: InteractiveStadiumMapProps) {
  const [standFilter, setStandFilter] = useState<StandDirection | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<SeatTier | 'all'>('all');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredSeat, setHoveredSeat] = useState<SeatNode | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);

  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.16 : -0.16;
        setZoom((prev) =>
          Math.min(2.8, Math.max(0.85, Number((prev + delta).toFixed(2))))
        );
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const focusStand = (stand: StandDirection | 'all') => {
    setStandFilter(stand);
    const target = STAND_FOCUS_CENTERS[stand];
    setPan({ x: target.x, y: target.y });
    setZoom(target.scale);
  };

  const resetView = () => {
    setStandFilter('all');
    setTierFilter('all');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-seat-interactive="true"]')) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.pointerX;
    const dy = e.clientY - origin.pointerY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      origin.moved = true;
    }
    setPan({
      x: Math.max(-360, Math.min(360, origin.panX + dx)),
      y: Math.max(-280, Math.min(280, origin.panY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  const visibleSeatMatches = (seat: SeatNode) => {
    if (standFilter !== 'all' && seat.stand !== standFilter) return false;
    if (tierFilter !== 'all' && seat.tier !== tierFilter) return false;
    return true;
  };

  return (
    <section
      aria-label="Interactive Stadium Seating Map"
      className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b1017] shadow-2xl"
    >
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0e141d] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'north', 'east', 'south', 'west'] as const).map((stand) => (
            <button
              key={stand}
              type="button"
              onClick={() => focusStand(stand)}
              aria-pressed={standFilter === stand}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
                standFilter === stand
                  ? 'bg-[#c4ff0e] text-[#07090d]'
                  : 'bg-white/[0.05] text-[#cbd5e1] hover:bg-white/[0.1]'
              }`}
            >
              {stand === 'all' ? 'Full Bowl' : `${stand} Stand`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'vip', 'premium', 'standard', 'economy'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              aria-pressed={tierFilter === tier}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition ${
                tierFilter === tier
                  ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-[#38bdf8]'
                  : 'border-white/10 bg-transparent text-[#9aa7b8] hover:border-white/25 hover:text-white'
              }`}
            >
              {tier === 'all' ? 'All Tiers' : tier}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Canvas Stage */}
      <div
        ref={stageRef}
        className="sx-arena-grid relative h-[460px] w-full overflow-hidden sm:h-[560px] lg:h-[620px]"
      >
        {/* Zoom Controls */}
        <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#0d121a]/90 p-1.5 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in stadium map"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#cbd5e1] hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out stadium map"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#cbd5e1] hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Reset stadium map view"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#cbd5e1] hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Live Scale Badge */}
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-lg border border-white/10 bg-[#0d121a]/90 px-3 py-1.5 text-xs text-[#9aa7b8] backdrop-blur-md">
          <Maximize2 className="h-3.5 w-3.5 text-[#c4ff0e]" aria-hidden="true" />
          <span className="font-mono-tech">{Math.round(zoom * 100)}%</span>
          <span className="hidden sm:inline">• Drag to pan, click seats to select</span>
        </div>

        {/* Live Seat Inspector HUD */}
        <div
          aria-live="polite"
          className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b1017]/95 px-4 py-2.5 text-xs backdrop-blur-md sm:right-auto sm:min-w-[340px]"
        >
          {hoveredSeat ? (
            <>
              <div>
                <p className="font-semibold text-white">
                  {hoveredSeat.sectionName} •{' '}
                  <span className="font-mono-tech text-[#c4ff0e]">
                    {hoveredSeat.seatCode}
                  </span>
                </p>
                <p className="mt-0.5 text-[#9aa7b8]">
                  Row {hoveredSeat.rowLabel}, Seat {hoveredSeat.seatNumber} •{' '}
                  {formatTierLabel(hoveredSeat.tier)}
                  {hoveredSeat.isAccessible ? ' • Accessible' : ''}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-tech text-sm font-bold text-white">
                  {formatCurrency(hoveredSeat.price)}
                </p>
                <p
                  className={`font-semibold uppercase tracking-wider ${
                    hoveredSeat.heldByMe
                      ? 'text-[#f59e0b]'
                      : hoveredSeat.status === 'available'
                        ? 'text-[#c4ff0e]'
                        : 'text-[#fb7185]'
                  }`}
                >
                  {hoveredSeat.heldByMe
                    ? 'Your Hold'
                    : selectedSet.has(hoveredSeat.id)
                      ? 'Selected'
                      : hoveredSeat.status === 'held'
                        ? 'Reserved'
                        : hoveredSeat.status}
                </p>
              </div>
            </>
          ) : (
            <p className="text-[#9aa7b8]">
              Hover or focus any seat inside the North, South, East, or West stands to
              inspect pricing and row coordinates.
            </p>
          )}
        </div>

        {/* Interactive Architectural Bowl SVG */}
        <svg
          role="img"
          aria-label="Interactive stadium seating bowl with North, South, East, and West stands"
          viewBox="0 0 1000 760"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`h-full w-full touch-none select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <g
            transform={`translate(${500 + pan.x}, ${380 + pan.y}) scale(${zoom}) translate(-500, -380)`}
            style={{ transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
          >
            {/* Outer Architectural Canopy Shell */}
            <ellipse
              cx="500"
              cy="380"
              rx="474"
              ry="362"
              fill="#0a0f17"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="2"
            />
            <ellipse
              cx="500"
              cy="380"
              rx="456"
              ry="346"
              fill="none"
              stroke="rgba(196,255,14,0.12)"
              strokeDasharray="6 10"
              strokeWidth="1.2"
            />

            {/* Floodlight Towers (4 Diagonal Vomitory Corners) */}
            {[
              { x: 145, y: 120, label: 'NW' },
              { x: 855, y: 120, label: 'NE' },
              { x: 145, y: 640, label: 'SW' },
              { x: 855, y: 640, label: 'SE' },
            ].map((tower) => (
              <g key={tower.label} aria-hidden="true">
                <circle
                  cx={tower.x}
                  cy={tower.y}
                  r="14"
                  fill="#121a26"
                  stroke="rgba(255,255,255,0.15)"
                />
                <circle cx={tower.x} cy={tower.y} r="4" fill="#c4ff0e" fillOpacity="0.6" />
              </g>
            ))}

            {/* Compass Stand Labels */}
            <text x="500" y="34" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="700" letterSpacing="3">
              NORTH STAND
            </text>
            <text x="500" y="736" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="700" letterSpacing="3">
              SOUTH STAND
            </text>
            <text
              x="28"
              y="380"
              textAnchor="middle"
              fill="#64748b"
              fontSize="11"
              fontWeight="700"
              letterSpacing="3"
              transform="rotate(-90 28 380)"
            >
              WEST STAND
            </text>
            <text
              x="972"
              y="380"
              textAnchor="middle"
              fill="#64748b"
              fontSize="11"
              fontWeight="700"
              letterSpacing="3"
              transform="rotate(90 972 380)"
            >
              EAST STAND
            </text>

            {/* Section Wedge Ribbons */}
            {sections.map((sec) => {
              const meta = sec.layoutMeta;
              if (!meta || typeof meta.startAngleDeg !== 'number') return null;

              const matchesStand = standFilter === 'all' || sec.stand === standFilter;
              const matchesTier = tierFilter === 'all' || sec.tier === tierFilter;
              const active = matchesStand && matchesTier;

              const pathD = describeEllipticalAnnulus(
                500,
                380,
                meta.innerRx,
                meta.innerRy,
                meta.outerRx,
                meta.outerRy,
                meta.startAngleDeg,
                meta.endAngleDeg
              );

              const midRad = (((meta.startAngleDeg + meta.endAngleDeg) / 2) * Math.PI) / 180;
              const isInnerRing = meta.ringOrder === 1;
              const labelRx = isInnerRing ? meta.innerRx - 16 : meta.outerRx + 16;
              const labelRy = isInnerRing ? meta.innerRy - 15 : meta.outerRy + 14;
              const lx = 500 + labelRx * Math.cos(midRad);
              const ly = 380 + labelRy * Math.sin(midRad);

              return (
                <g key={sec.id} opacity={active ? 1 : 0.25}>
                  <path
                    d={pathD}
                    fill={sec.colorHex}
                    fillOpacity={0.07}
                    stroke={sec.colorHex}
                    strokeOpacity={0.32}
                    strokeWidth="1.2"
                    onClick={() => focusStand(sec.stand)}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  />
                  <rect
                    x={lx - 26}
                    y={ly - 9}
                    width="52"
                    height="18"
                    rx="5"
                    fill="#07090d"
                    fillOpacity="0.9"
                    stroke={sec.colorHex}
                    strokeOpacity="0.45"
                    strokeWidth="0.9"
                    className="pointer-events-none"
                  />
                  <text
                    x={lx}
                    y={ly + 0.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={sec.colorHex}
                    fontSize="10"
                    fontWeight="800"
                    letterSpacing="1"
                    className="pointer-events-none select-none"
                  >
                    {sec.code}
                  </text>
                </g>
              );
            })}

            {/* Center Playing Surface */}
            <CenterSurface surface={sportSurface} />

            {/* Individual Clickable Seats */}
            {seats.map((seat) => {
              const inFilter = visibleSeatMatches(seat);
              const isSelected = selectedSet.has(seat.id);
              const isSelectable =
                !readOnly &&
                (seat.status === 'available' || seat.heldByMe);

              let fill = '#111827';
              let stroke = seat.colorHex;
              let strokeWidth = 1.6;

              if (isSelected) {
                fill = '#c4ff0e';
                stroke = '#ffffff';
                strokeWidth = 1.8;
              } else if (seat.heldByMe) {
                fill = '#f59e0b';
                stroke = '#fef3c7';
                strokeWidth = 1.8;
              } else if (seat.status === 'booked') {
                fill = '#331620';
                stroke = '#9f1239';
                strokeWidth = 1.1;
              } else if (seat.status === 'held') {
                fill = '#262933';
                stroke = '#64748b';
                strokeWidth = 1.1;
              } else if (seat.status === 'blocked') {
                fill = '#181e29';
                stroke = '#334155';
                strokeWidth = 1;
              }

              return (
                <g
                  key={seat.id}
                  data-seat-interactive="true"
                  transform={`translate(${seat.posX}, ${seat.posY})`}
                  opacity={inFilter ? 1 : 0.16}
                  role={readOnly ? undefined : 'button'}
                  tabIndex={readOnly ? undefined : isSelectable ? 0 : -1}
                  aria-pressed={readOnly ? undefined : isSelected}
                  aria-disabled={readOnly ? undefined : !isSelectable}
                  aria-label={`${seat.sectionName}, Row ${seat.rowLabel} Seat ${seat.seatNumber}, ${formatTierLabel(seat.tier)}, ${formatCurrency(seat.price)}, ${
                    isSelected
                      ? 'selected'
                      : seat.heldByMe
                        ? 'held by your session'
                        : seat.status
                  }`}
                  onMouseEnter={() => setHoveredSeat(seat)}
                  onFocus={() => setHoveredSeat(seat)}
                  onMouseLeave={() => setHoveredSeat((curr) => (curr?.id === seat.id ? null : curr))}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isSelectable) onToggleSeat(seat);
                  }}
                  onKeyDown={(e) => {
                    if (isSelectable && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onToggleSeat(seat);
                    }
                  }}
                  className={
                    readOnly
                      ? 'cursor-default'
                      : isSelectable
                        ? 'cursor-pointer focus:outline-none'
                        : 'cursor-not-allowed'
                  }
                >
                  <g className={isSelectable ? 'transition-transform duration-150 hover:scale-125' : ''}>
                  {/* Accessible Outer Ring */}
                  {seat.isAccessible && (
                    <circle
                      r="9.2"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1"
                      strokeDasharray="2 1.5"
                    />
                  )}

                  {/* Selected Halo */}
                  {isSelected && (
                    <circle r="10.2" fill="#c4ff0e" fillOpacity="0.24" />
                  )}

                  {/* Seat Shape */}
                  {seat.status === 'blocked' ? (
                    <rect
                      x="-5.5"
                      y="-5.5"
                      width="11"
                      height="11"
                      rx="2"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                    />
                  ) : (
                    <circle
                      r={isSelected || seat.heldByMe ? 7.2 : 6.4}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                    />
                  )}

                  {/* Distinct Non-Color Status Glyphs (WCAG 1.4.1) */}
                  {seat.heldByMe && !isSelected && (
                    <circle r="2.2" fill="#07090d" />
                  )}
                  {isSelected && (
                    <path
                      d="M -2.6 0.2 L -0.7 2.2 L 2.9 -2.1"
                      fill="none"
                      stroke="#07090d"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {seat.status === 'booked' && !isSelected && (
                    <path
                      d="M -2.2 -2.2 L 2.2 2.2 M 2.2 -2.2 L -2.2 2.2"
                      stroke="#fb7185"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  )}
                  {seat.status === 'held' && !seat.heldByMe && (
                    <line
                      x1="-2.8"
                      y1="2.8"
                      x2="2.8"
                      y2="-2.8"
                      stroke="#94a3b8"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  )}
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Clear Multi-Cue Seat State & Tier Legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] bg-[#0e141d] px-4 py-3 text-xs text-[#cbd5e1]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#c4ff0e] bg-[#111827]" />
            VIP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#38bdf8] bg-[#111827]" />
            Premium
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#a78bfa] bg-[#111827]" />
            Standard
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#94a3b8] bg-[#111827]" />
            Economy
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#c4ff0e] text-[#07090d]">
              <Check className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#fef3c7] bg-[#f59e0b]">
              <Lock className="h-2.5 w-2.5 text-[#07090d]" aria-hidden="true" />
            </span>
            Held
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#9f1239] bg-[#331620] text-[#fb7185]">
              <X className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            Booked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-sm border border-[#334155] bg-[#181e29]" />
            Unavailable
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Accessibility className="h-3.5 w-3.5 text-[#38bdf8]" aria-hidden="true" />
            Accessible
          </span>
        </div>
      </div>
    </section>
  );
}
