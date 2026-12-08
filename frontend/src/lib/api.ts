import type {
  AdminAnalyticsData,
  AdminDashboardData,
  BookingDetail,
  ConcurrencyRaceResult,
  EventDetail,
  EventItem,
  SeatHold,
  SeatNode,
  SportSurface,
  StadiumSection,
  StadiumSummary,
  User,
} from '@/types';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

const TOKEN_STORAGE_KEY = 'stadiumx_jwt_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const token = options.token !== undefined ? options.token : getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok || !payload?.success) {
    const errObj = payload?.error;
    throw new ApiError(
      res.status,
      errObj?.message || `Request failed with status ${res.status}`,
      errObj?.code || 'REQUEST_FAILED',
      errObj?.details
    );
  }

  return payload.data as T;
}

export const api = {
  auth: {
    register(data: { fullName: string; email: string; password: string; phone?: string }) {
      return request<{ user: User; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    login(data: { email: string; password: string }) {
      return request<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    logout() {
      return request<{ message: string }>('/auth/logout', { method: 'POST' });
    },
    me() {
      return request<{ user: User }>('/auth/me');
    },
    updateProfile(data: { fullName?: string; phone?: string | null }) {
      return request<{ user: User }>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
  },

  events: {
    list(params?: Record<string, string | undefined>) {
      const qs = new URLSearchParams();
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          if (v && v !== 'all') qs.set(k, v);
        }
      }
      const query = qs.toString();
      return request<{ events: EventItem[]; count: number }>(
        `/events${query ? `?${query}` : ''}`
      );
    },
    get(idOrSlug: string) {
      return request<{ event: EventDetail }>(`/events/${idOrSlug}`);
    },
    create(data: {
      stadiumId: string;
      title: string;
      sportType: string;
      tournament: string;
      homeTeam: string;
      awayTeam: string;
      homeCode: string;
      awayCode: string;
      eventDate: string;
      priceMultiplier: number;
      status: string;
      isFeatured: boolean;
      description: string;
    }) {
      return request<{ event: EventItem }>('/events', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    update(id: string, data: Record<string, unknown>) {
      return request<{ event: EventItem }>(`/events/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },
    remove(id: string) {
      return request<{ message: string }>(`/events/${id}`, {
        method: 'DELETE',
      });
    },
  },

  stadiums: {
    list() {
      return request<{ stadiums: StadiumSummary[]; count: number }>('/stadiums');
    },
    get(idOrSlug: string) {
      return request<{
        stadium: StadiumSummary & {
          sections: StadiumSection[];
          events: Array<{
            id: string;
            slug: string;
            title: string;
            sportType: string;
            tournament: string;
            eventDate: string;
            status: string;
          }>;
        };
      }>(`/stadiums/${idOrSlug}`);
    },
    getSeats(idOrSlug: string, eventId?: string) {
      const qs = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
      return request<{
        stadium: {
          id: string;
          name: string;
          slug: string;
          sportSurface: SportSurface;
        };
        eventId: string | null;
        sections: StadiumSection[];
        seats: SeatNode[];
      }>(`/stadiums/${idOrSlug}/seats${qs}`);
    },
    create(data: {
      name: string;
      city: string;
      country: string;
      address: string;
      sportSurface: SportSurface;
      capacity: number;
      description: string;
      priceScale: number;
    }) {
      return request<{ stadium: StadiumSummary }>('/stadiums', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  },

  bookings: {
    hold(data: { eventId: string; seatIds: string[] }) {
      return request<{ hold: SeatHold }>('/bookings/hold', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    releaseHold(holdId: string) {
      return request<{ message: string }>(`/bookings/hold/${holdId}`, {
        method: 'DELETE',
      });
    },
    confirm(data: {
      holdId: string;
      attendeeName: string;
      attendeeEmail: string;
      paymentMethodLabel: string;
    }) {
      return request<{ booking: BookingDetail }>('/bookings/confirm', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    myBookings() {
      return request<{ bookings: BookingDetail[]; count: number }>(
        '/bookings/my-bookings'
      );
    },
    get(id: string) {
      return request<{ booking: BookingDetail }>(`/bookings/${id}`);
    },
    cancel(id: string, reason?: string) {
      return request<{ booking: BookingDetail }>(`/bookings/${id}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason }),
      });
    },
  },

  admin: {
    dashboard() {
      return request<AdminDashboardData>('/admin/dashboard');
    },
    analytics() {
      return request<AdminAnalyticsData>('/admin/analytics');
    },
    bookings(params?: { status?: string; search?: string }) {
      const qs = new URLSearchParams();
      if (params?.status && params.status !== 'all') qs.set('status', params.status);
      if (params?.search) qs.set('search', params.search);
      const q = qs.toString();
      return request<{
        bookings: Array<{
          id: string;
          bookingRef: string;
          status: string;
          paymentStatus: string;
          totalAmount: number;
          attendeeName: string;
          attendeeEmail: string;
          createdAt: string;
          eventId: string;
          eventTitle: string;
          eventDate: string;
          stadiumName: string;
          seatCodes: string[];
        }>;
        count: number;
      }>(`/admin/bookings${q ? `?${q}` : ''}`);
    },
    users() {
      return request<{
        users: Array<
          User & {
            bookingsCount: number;
            totalSpent: number;
          }
        >;
      }>('/admin/users');
    },
    updateUser(id: string, data: { role?: 'customer' | 'admin'; isActive?: boolean }) {
      return request<{ user: User }>(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
  },

  demo: {
    runConcurrencyRace(eventId: string, seatId: string) {
      return request<ConcurrencyRaceResult>('/demo/concurrency-test', {
        method: 'POST',
        body: JSON.stringify({ eventId, seatId }),
      });
    },
    releaseHold(holdId: string) {
      return request<{ message: string }>(`/demo/concurrency-test/${holdId}`, {
        method: 'DELETE',
      });
    },
  },
};
