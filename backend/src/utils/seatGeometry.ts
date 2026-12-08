export type StandDirection = 'north' | 'south' | 'east' | 'west';
export type SeatTier = 'vip' | 'premium' | 'standard' | 'economy';

export interface SectionLayoutMeta {
  startAngleDeg: number;
  endAngleDeg: number;
  innerRx: number;
  outerRx: number;
  innerRy: number;
  outerRy: number;
  ringOrder: number;
}

export interface SectionBlueprint {
  name: string;
  code: string;
  stand: StandDirection;
  tier: SeatTier;
  basePrice: number;
  colorHex: string;
  rowsCount: number;
  seatsPerRow: number;
  layoutMeta: SectionLayoutMeta;
}

export interface GeneratedSeatSpec {
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  isAccessible: boolean;
  posX: number;
  posY: number;
}

export const STADIUM_VIEWBOX = {
  width: 1000,
  height: 760,
  cx: 500,
  cy: 380,
};

export const TIER_COLORS: Record<SeatTier, string> = {
  vip: '#c4ff0e',       // Electric Lime
  premium: '#38bdf8',   // Broadcast Sky Blue
  standard: '#a78bfa',  // Royal Violet
  economy: '#94a3b8',   // Brushed Titanium
};

export function createDefaultSectionBlueprints(priceScale = 1): SectionBlueprint[] {
  const scale = (amount: number) => Math.round(amount * priceScale);

  return [
    {
      name: 'North Pitchside VIP',
      code: 'N-VIP',
      stand: 'north',
      tier: 'vip',
      basePrice: scale(340),
      colorHex: TIER_COLORS.vip,
      rowsCount: 2,
      seatsPerRow: 12,
      layoutMeta: {
        startAngleDeg: -125,
        endAngleDeg: -55,
        innerRx: 220,
        outerRx: 262,
        innerRy: 138,
        outerRy: 174,
        ringOrder: 1,
      },
    },
    {
      name: 'North Lower Bowl',
      code: 'N-PRM',
      stand: 'north',
      tier: 'premium',
      basePrice: scale(195),
      colorHex: TIER_COLORS.premium,
      rowsCount: 3,
      seatsPerRow: 16,
      layoutMeta: {
        startAngleDeg: -128,
        endAngleDeg: -52,
        innerRx: 286,
        outerRx: 368,
        innerRy: 196,
        outerRy: 268,
        ringOrder: 2,
      },
    },
    {
      name: 'East Executive Suite',
      code: 'E-VIP',
      stand: 'east',
      tier: 'vip',
      basePrice: scale(320),
      colorHex: TIER_COLORS.vip,
      rowsCount: 2,
      seatsPerRow: 10,
      layoutMeta: {
        startAngleDeg: -36,
        endAngleDeg: 36,
        innerRx: 222,
        outerRx: 266,
        innerRy: 160,
        outerRy: 196,
        ringOrder: 1,
      },
    },
    {
      name: 'East Grandstand',
      code: 'E-STD',
      stand: 'east',
      tier: 'standard',
      basePrice: scale(125),
      colorHex: TIER_COLORS.standard,
      rowsCount: 3,
      seatsPerRow: 14,
      layoutMeta: {
        startAngleDeg: -38,
        endAngleDeg: 38,
        innerRx: 294,
        outerRx: 382,
        innerRy: 222,
        outerRy: 292,
        ringOrder: 2,
      },
    },
    {
      name: 'South Club Terrace',
      code: 'S-PRM',
      stand: 'south',
      tier: 'premium',
      basePrice: scale(185),
      colorHex: TIER_COLORS.premium,
      rowsCount: 3,
      seatsPerRow: 14,
      layoutMeta: {
        startAngleDeg: 54,
        endAngleDeg: 126,
        innerRx: 224,
        outerRx: 296,
        innerRy: 142,
        outerRy: 204,
        ringOrder: 1,
      },
    },
    {
      name: 'South Supporters Curve',
      code: 'S-ECO',
      stand: 'south',
      tier: 'economy',
      basePrice: scale(68),
      colorHex: TIER_COLORS.economy,
      rowsCount: 4,
      seatsPerRow: 18,
      layoutMeta: {
        startAngleDeg: 50,
        endAngleDeg: 130,
        innerRx: 322,
        outerRx: 430,
        innerRy: 228,
        outerRy: 324,
        ringOrder: 2,
      },
    },
    {
      name: 'West Pavilion',
      code: 'W-STD',
      stand: 'west',
      tier: 'standard',
      basePrice: scale(135),
      colorHex: TIER_COLORS.standard,
      rowsCount: 3,
      seatsPerRow: 12,
      layoutMeta: {
        startAngleDeg: 144,
        endAngleDeg: 216,
        innerRx: 224,
        outerRx: 300,
        innerRy: 170,
        outerRy: 230,
        ringOrder: 1,
      },
    },
    {
      name: 'West Upper Deck',
      code: 'W-ECO',
      stand: 'west',
      tier: 'economy',
      basePrice: scale(62),
      colorHex: TIER_COLORS.economy,
      rowsCount: 4,
      seatsPerRow: 16,
      layoutMeta: {
        startAngleDeg: 142,
        endAngleDeg: 218,
        innerRx: 326,
        outerRx: 436,
        innerRy: 252,
        outerRy: 334,
        ringOrder: 2,
      },
    },
  ];
}

export function generateSeatsForSection(section: SectionBlueprint): GeneratedSeatSpec[] {
  const seats: GeneratedSeatSpec[] = [];
  const { startAngleDeg, endAngleDeg, innerRx, outerRx, innerRy, outerRy } = section.layoutMeta;
  const { cx, cy } = STADIUM_VIEWBOX;

  for (let rowIdx = 0; rowIdx < section.rowsCount; rowIdx++) {
    const rowLabel = String.fromCharCode(65 + rowIdx); // A, B, C...
    const radialRatio =
      section.rowsCount === 1 ? 0.5 : rowIdx / (section.rowsCount - 1);

    // Slight padding inside inner/outer radii so seats sit centered inside architectural wedge
    const rx = innerRx + 10 + radialRatio * Math.max(outerRx - innerRx - 20, 12);
    const ry = innerRy + 10 + radialRatio * Math.max(outerRy - innerRy - 20, 12);

    for (let seatIdx = 0; seatIdx < section.seatsPerRow; seatIdx++) {
      const seatNumber = seatIdx + 1;
      const angleRatio =
        section.seatsPerRow === 1 ? 0.5 : seatIdx / (section.seatsPerRow - 1);

      // Keep 2deg margin on both edges so seats never collide with aisle dividers
      const padStart = startAngleDeg + 2.2;
      const padEnd = endAngleDeg - 2.2;
      const angleDeg = padStart + angleRatio * (padEnd - padStart);
      const angleRad = (angleDeg * Math.PI) / 180;

      const posX = Number((cx + rx * Math.cos(angleRad)).toFixed(2));
      const posY = Number((cy + ry * Math.sin(angleRad)).toFixed(2));

      // Designate front-row aisle edge seats as accessible-friendly
      const isAccessible =
        rowIdx === 0 && (seatNumber === 1 || seatNumber === section.seatsPerRow);

      seats.push({
        rowLabel,
        seatNumber,
        seatCode: `${section.code}-${rowLabel}${seatNumber}`,
        isAccessible,
        posX,
        posY,
      });
    }
  }

  return seats;
}
