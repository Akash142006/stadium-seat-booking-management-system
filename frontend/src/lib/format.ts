export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatEventDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatEventTime(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatDateTimeCompact(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatSurfaceLabel(surface: string): string {
  switch (surface) {
    case 'football_pitch':
      return 'Championship Pitch';
    case 'cricket_oval':
      return '360° Turf Oval';
    case 'arena_court':
      return 'Indoor Hardwood Bowl';
    case 'tennis_court':
      return 'Grand Slam Hardcourt';
    default:
      return surface;
  }
}

export function formatTierLabel(tier: string): string {
  switch (tier) {
    case 'vip':
      return 'VIP Pitchside';
    case 'premium':
      return 'Premium Bowl';
    case 'standard':
      return 'Standard';
    case 'economy':
      return 'Economy';
    default:
      return tier;
  }
}
