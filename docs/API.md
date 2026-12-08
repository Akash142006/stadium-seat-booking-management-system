# StadiumX REST API Reference

Base URL: `http://localhost:4000/api`

## Response Envelope

All endpoints return consistent JSON:
```json
{
  "success": true,
  "data": {}
}
```
Errors return structured codes with semantic HTTP statuses (`400`, `401`, `403`, `404`, `409`, `500`):
```json
{
  "success": false,
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "message": "Seat(s) N-VIP-A1 are no longer available"
  }
}
```

## Endpoints

### Authentication
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create customer account (`bcrypt` hashed password + JWT) |
| `POST` | `/api/auth/login` | Public | Verify credentials and issue JWT |
| `POST` | `/api/auth/logout` | Public | Session sign-out acknowledgment |
| `GET` | `/api/auth/me` | Bearer JWT | Fetch current user profile |
| `PATCH` | `/api/auth/me` | Bearer JWT | Update `fullName` or `phone` |

### Events
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Public | List events (`search`, `sport`, `stadiumId`, `dateFrom`, `dateTo`, `featured`, `status`, `includePast`) |
| `GET` | `/api/events/:id` | Public | Fetch event details (UUID or slug) + section pricing & availability |
| `POST` | `/api/events` | Admin | Create event and initialize `event_seats` inventory |
| `PUT` | `/api/events/:id` | Admin | Update event metadata, status, or price multiplier |
| `DELETE` | `/api/events/:id` | Admin | Delete event if no active confirmed bookings exist |

### Stadiums
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/stadiums` | Public | List all stadiums with capacity & mapped seat totals |
| `GET` | `/api/stadiums/:id` | Public | Fetch stadium profile, sections, and hosted events |
| `GET` | `/api/stadiums/:id/seats` | Optional JWT | Return sections & all seats (`?eventId=` includes live availability & `heldByMe`) |
| `POST` | `/api/stadiums` | Admin | Create stadium + auto-generate 8 sections & 348 SVG bowl seats |
| `PUT` | `/api/stadiums/:id` | Admin | Update stadium metadata |

### Bookings & Seat Holds
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/bookings/hold` | Bearer JWT | Atomically lock up to 8 seats (`SELECT ... FOR UPDATE`) for 8 minutes |
| `DELETE` | `/api/bookings/hold/:holdId` | Bearer JWT | Voluntarily release an active hold |
| `POST` | `/api/bookings/confirm` | Bearer JWT | Confirm unexpired hold into booking + signed QR pass (`409` if expired/conflicted) |
| `GET` | `/api/bookings/my-bookings` | Bearer JWT | List customer's upcoming, past, and cancelled bookings |
| `GET` | `/api/bookings/:id` | Owner/Admin | Fetch booking confirmation & QR gate payload |
| `DELETE` | `/api/bookings/:id` | Owner/Admin | Cancel eligible booking and atomically restore seat availability |

### Demo Concurrency Lab (Demo / Admin Only)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/demo/concurrency-test` | Demo or Admin | Fires two simultaneous `holdSeats()` PostgreSQL transactions against the same seat (`201` vs `409 Conflict`) |
| `DELETE` | `/api/demo/concurrency-test/:holdId` | Demo or Admin | Releases a demo concurrency test hold back to available inventory |

### Admin Operations
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/dashboard` | Admin | KPI totals, 14-day revenue series, tier mix, event occupancy, recent bookings |
| `GET` | `/api/admin/analytics` | Admin | Revenue by sport, stadium utilization, stand popularity |
| `GET` | `/api/admin/bookings` | Admin | Search & filter all platform bookings |
| `GET` | `/api/admin/users` | Admin | List user accounts with booking counts & spend |
| `PATCH` | `/api/admin/users/:id` | Admin | Update user `role` or `isActive` status |
| `PATCH` | `/api/admin/seats/:seatId` | Admin | Block/unblock seat maintenance availability for an event |
