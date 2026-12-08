export type UserRole = 'customer' | 'admin';
export type StandDirection = 'north' | 'south' | 'east' | 'west';
export type SeatTier = 'vip' | 'premium' | 'standard' | 'economy';
export type SeatStatus = 'available' | 'held' | 'booked' | 'blocked';
export type SportSurface = 'football_pitch' | 'cricket_oval' | 'arena_court' | 'tennis_court';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface StadiumSummary {
  id: string;
  name: string;
  slug: string;
  city: string;
  country: string;
  address: string;
  sportSurface: SportSurface;
  capacity: number;
  description: string;
  imageUrl: string | null;
  mappedSeatsCount: number;
  sectionsCount: number;
  upcomingEventsCount: number;
}

export interface SectionLayoutMeta {
  startAngleDeg: number;
  endAngleDeg: number;
  innerRx: number;
  outerRx: number;
  innerRy: number;
  outerRy: number;
  ringOrder: number;
}

export interface StadiumSection {
  id: string;
  name: string;
  code: string;
  stand: StandDirection;
  tier: SeatTier;
  basePrice: number;
  colorHex: string;
  rowsCount: number;
  seatsPerRow: number;
  layoutMeta: SectionLayoutMeta;
  seatCount?: number;
  counts?: {
    available: number;
    held: number;
    booked: number;
    blocked: number;
    total: number;
  };
}

export interface SeatNode {
  id: string;
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  stand: StandDirection;
  tier: SeatTier;
  colorHex: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  isAccessible: boolean;
  posX: number;
  posY: number;
  price: number;
  status: SeatStatus;
  heldByMe: boolean;
  holdId: string | null;
  holdExpiresAt: string | null;
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  sportType: string;
  tournament: string;
  homeTeam: string;
  awayTeam: string;
  homeCode: string;
  awayCode: string;
  eventDate: string;
  doorsOpenAt: string;
  priceMultiplier: number;
  status: 'scheduled' | 'selling_fast' | 'sold_out' | 'completed' | 'cancelled';
  isFeatured: boolean;
  bannerImage: string | null;
  description: string;
  stadium: {
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    sportSurface: SportSurface;
    capacity: number;
  };
  availability: {
    totalSeats: number;
    availableSeats: number;
    heldSeats: number;
    bookedSeats: number;
    occupancyPct: number;
    minPrice: number;
    maxPrice: number;
  };
}

export interface EventDetail extends EventItem {
  sectionPricing: Array<{
    id: string;
    name: string;
    code: string;
    stand: StandDirection;
    tier: SeatTier;
    colorHex: string;
    price: number;
    availableSeats: number;
    totalSeats: number;
  }>;
}

export interface SeatHold {
  holdId: string;
  eventId: string;
  status: string;
  subtotalAmount: number;
  serviceFee: number;
  totalAmount: number;
  expiresAt: string;
  holdDurationSeconds: number;
  seats: Array<{
    seatId: string;
    seatCode: string;
    sectionName: string;
    stand: StandDirection;
    tier: SeatTier;
    rowLabel: string;
    seatNumber: number;
    price: number;
  }>;
}

export interface BookingDetail {
  id: string;
  bookingRef: string;
  status: 'confirmed' | 'cancelled' | 'refunded';
  paymentStatus: string;
  paymentMethodLabel: string;
  subtotalAmount: number;
  serviceFee: number;
  totalAmount: number;
  attendeeName: string;
  attendeeEmail: string;
  qrSignature: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  event: {
    id: string;
    slug: string;
    title: string;
    sportType: string;
    tournament: string;
    homeTeam: string;
    awayTeam: string;
    homeCode: string;
    awayCode: string;
    eventDate: string;
    doorsOpenAt: string;
    status: string;
    bannerImage: string | null;
  };
  stadium: {
    id: string;
    name: string;
    city: string;
    country: string;
    address: string;
  };
  seats: Array<{
    seatId: string;
    seatCode: string;
    sectionName: string;
    tier: SeatTier;
    unitPrice: number;
    status: string;
  }>;
}

export interface AdminDashboardData {
  kpis: {
    totalBookings: number;
    confirmedBookings: number;
    cancelledBookings: number;
    totalRevenue: number;
    activeHolds: number;
    upcomingEvents: number;
    totalUsers: number;
    overallOccupancyPct: number;
  };
  revenueSeries: Array<{
    day: string;
    revenue: number;
    bookingsCount: number;
  }>;
  tierBreakdown: Array<{
    tier: string;
    seatsSold: number;
    revenue: number;
  }>;
  eventOccupancy: Array<{
    eventId: string;
    title: string;
    sportType: string;
    eventDate: string;
    stadiumName: string;
    totalSeats: number;
    bookedSeats: number;
    heldSeats: number;
    availableSeats: number;
    occupancyPct: number;
  }>;
  recentBookings: Array<{
    id: string;
    bookingRef: string;
    attendeeName: string;
    attendeeEmail: string;
    totalAmount: number;
    status: string;
    createdAt: string;
    eventTitle: string;
    seatCount: number;
  }>;
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
}

export interface ConcurrencyRaceParticipant {
  label: string;
  userEmail: string;
  userName: string;
  httpStatus: number;
  outcome: 'HOLD_ACQUIRED' | 'CONFLICT_409' | 'ERROR';
  code: string;
  message: string;
  holdId: string | null;
  durationMs: number;
}

export interface ConcurrencyRaceResult {
  eventId: string;
  seatId: string;
  seatCode: string;
  sectionName: string;
  price: number;
  requestA: ConcurrencyRaceParticipant;
  requestB: ConcurrencyRaceParticipant;
  finalSeatState: {
    status: string;
    holdId: string | null;
    heldByEmail: string | null;
    holdExpiresAt: string | null;
  };
  winningHoldId: string | null;
}

export interface AdminAnalyticsData {
  revenueBySport: Array<{
    sportType: string;
    bookingsCount: number;
    seatsSold: number;
    revenue: number;
  }>;
  stadiumPerformance: Array<{
    stadiumId: string;
    stadiumName: string;
    city: string;
    totalInventory: number;
    bookedInventory: number;
    occupancyPct: number;
    revenue: number;
  }>;
  standPopularity: Array<{
    stand: string;
    seatsSold: number;
    revenue: number;
  }>;
}
