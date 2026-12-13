# Incubyte Event Ticket Booking System

An event booking should be boring in the best way: seats are actually reserved, the paid price is remembered, and a cancellation cannot put the same seats back twice. This repository is my Incubyte Software Craftsperson Apprentice kata.

**Current state:** The PostgreSQL-backed API and React application are implemented. Backend integration tests exercise the database. Browser tests cover both intercepted API responses and a real registration, session restoration, booking, cancellation, and logout flow against an isolated PostgreSQL test database.

| Explore | Current location |
| --- | --- |
| Interactive API | [Swagger UI](http://localhost:8000/api/v1/docs) after starting the backend |
| API collection | [Postman collection](postman/Incubyte-Event-Booking-v1.postman_collection.json) |
| Verified results | [Backend test report](backend/reports/test-report.md) · [Frontend test report](frontend/reports/test-report.md) |
| Package guides | [Backend](backend/README.md) · [Frontend](frontend/README.md) |

## How the system fits together

![Diagram of an API request moving through Express, middleware, controllers, services, and PostgreSQL.](docs/images/system-map.svg)

- **HTTP boundary:** Express routes select the handler; Zod validates inputs; JWT authentication and role checks protect actions.
- **Business boundary:** Services decide whether an event can be booked, updated, or cancelled. Controllers translate those results into HTTP responses.
- **Data boundary:** Drizzle queries PostgreSQL. Migrations and database constraints reinforce the service rules.
- **Client boundary:** React Router controls access to pages, TanStack Query holds server state, and an Axios client sends `/api/v1` requests. Access tokens stay in memory; the browser holds the refresh cookie.

### From screen to database

```mermaid
flowchart LR
  UI[React pages and forms] --> Query[TanStack Query]
  Query --> Client[Axios client]
  Client --> API[Express /api/v1]
  API --> Service[Business services]
  Service --> DB[(PostgreSQL)]
  Client -. refresh cookie .-> API
```

### Three tables, one price snapshot

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : makes
  EVENTS ||--o{ BOOKINGS : receives
  USERS {
    uuid id PK
    string email UK
    string role
    string refresh_token_hash
  }
  EVENTS {
    uuid id PK
    string event_code UK
    timestamptz starts_at
    numeric ticket_price
    integer available_seats
  }
  BOOKINGS {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    integer quantity
    numeric total_price
    string status
  }
```

- A booking stores its own `total_price`; changing an event's price never changes booking history.
- Event codes are normalized to uppercase and protected by a case-insensitive unique index.
- `numeric` money values remain decimal strings in the API, for example `"39.90"`.

## The two critical flows

![Diagram of atomic ticket booking and cancellation, including rollback and seat restoration.](docs/images/booking-flows.svg)

- **Book:** `POST /api/v1/events/:id/book` accepts `{ "tickets": 2 }`. A conditional database update checks the event time and remaining seats, then a booking is inserted in the same transaction.
- **Cancel:** `POST /api/v1/bookings/:id/cancel` checks the owner, status, and event time under row locks. It marks the record cancelled and restores the stored quantity once.
- **Fail safely:** A failed insert or cancellation rolls back the inventory change. Concurrent requests cannot oversell or restore seats twice.
- **Keep history:** Events with any booking history cannot be deleted; the API returns `409 EVENT_HAS_BOOKINGS`.

## The application

The interface uses a simple event-list-to-booking flow. Customers can register, sign in, filter upcoming events, book tickets, review history, and cancel eligible bookings. Administrators can create and edit upcoming events, add seats, and delete events without booking history. The admin screen only shows upcoming events because the backend has no all-events management route.

| Explore events | Book tickets |
| --- | --- |
| ![Desktop event discovery with popular category filters and event cards in a responsive grid](docs/images/frontend-events.png) | ![Booking dialog with exact total preview](docs/images/frontend-booking.png) |

| Sign in | Booking history |
| --- | --- |
| ![Sign-in page](docs/images/frontend-login.png) | ![Cancelled booking and preserved historical total](docs/images/frontend-history.png) |

The [375px mobile view](docs/images/frontend-mobile.png) uses the same event flow. These screenshots were captured by the Playwright UI test with clearly identified fixture data, not a live deployment.

![Administrator event table with inventory actions](docs/images/frontend-admin.png)

## Run it locally

1. Install Node.js, pnpm `12.28.0`, and Docker with Compose. From the repository root, run `pnpm install`.
2. Copy `backend/.env.example` to `backend/.env`. Replace its placeholders: `DATABASE_URL` must point to the Compose database `event-booking-kata`, and `TEST_DATABASE_URL` must point to a separate database such as `event_booking_test`. Set distinct access and refresh secrets of at least 32 characters. Keep this file private.
3. Start PostgreSQL and create the test database once. The Compose service persists its data in a named volume.

```bash
docker compose -f backend/docker-compose.yml up -d
docker exec event-booking-kata-db psql -U postgres -d postgres -c 'CREATE DATABASE event_booking_test;'
pnpm --filter backend db:migrate
pnpm --filter backend db:test:migrate
pnpm --filter backend dev
```

The default API base is `http://localhost:8000/api/v1`. The assessment's `/api/auth`, `/api/events`, and `/api/bookings` paths are also supported by the same handlers. Swagger UI is at `http://localhost:8000/api/v1/docs`; the live OpenAPI document is at `http://localhost:8000/api/v1/docs.json`. The server prints these URLs when it starts.

To create an administrator, configure `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` privately, then run `pnpm --filter backend db:seed:admin`. The seed will not promote an existing regular user. To add 54 insert-only India-focused demo events across Indian cities, run `pnpm --filter backend db:seed:demo` after migrations. The set includes free and sold-out options, plus a Doomsday-themed concert. It skips existing demo event codes and does not seed a dummy user. Demo seeding is disabled in production.

In another terminal, run `pnpm --filter frontend dev`. Vite serves the application at `http://localhost:5173` and proxies `/api` to the backend on port 8000. Keep both servers running. The backend's `FRONTEND_ORIGIN` must match the browser origin for cookie-based authentication.

## Try the API

1. Open [Swagger UI](http://localhost:8000/api/v1/docs), register, then log in.
2. Copy the returned access token into **Authorize**. The refresh token stays in an HttpOnly cookie.
3. List or search events, book tickets, view your bookings, and cancel an eligible booking.
4. Log in as the seeded administrator to create or update events and add seats.

| Area | Implemented routes under `/api/v1` |
| --- | --- |
| Authentication | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`; `GET /auth/me` |
| Events | `GET /events`, `/events/search`; admin `POST /events`, `PUT /events/:id`, `DELETE /events/:id` |
| Bookings | `POST /events/:id/book`, admin `POST /events/:id/add-seats`; `GET /bookings/me`; `POST /bookings/:id/cancel` |

Protected routes use `Authorization: Bearer <access-token>`. The API returns errors as `{ "error": { "code": "...", "message": "..." } }`, with `details` when validation provides them. Search combines name, venue, category, date, and price filters. Upcoming lists include sold-out events and exclude started events.

## How quality is checked

![Diagram of the red, green, refactor, and PostgreSQL verification workflow.](docs/images/verification-loop.svg)

| Command | Purpose |
| --- | --- |
| `pnpm --filter backend typecheck` | Check TypeScript without emitting files. |
| `pnpm --filter backend test` | Run Vitest and Supertest, including isolated PostgreSQL integration tests. |
| `pnpm --filter backend test:coverage` | Run tests with V8 coverage and generate `backend/coverage/index.html`. |
| `pnpm --filter backend build` | Compile the backend for production. |
| `pnpm --filter frontend test` | Run Vitest unit and component tests. |
| `pnpm --filter frontend test:coverage` | Report first-party frontend application coverage. |
| `pnpm --filter frontend test:e2e` | Run Playwright customer and admin browser flows with intercepted API responses. |
| `pnpm --filter frontend lint` | Lint application source and test configuration. |
| `pnpm --filter frontend build` | Type-check and bundle the frontend. |

The [recorded backend run](backend/reports/test-report.md) passed **64 tests in 23 files** with **89.71% statement coverage** and **77.77% branch coverage**. The [frontend run](frontend/reports/test-report.md) passed **23 Vitest tests**, **2 mocked API browser tests**, and **1 opt-in full-stack browser test**; first-party frontend statement coverage was **69.93%**. Coverage folders are ignored generated output.

## Decisions and limits

- Free events are allowed. Started events can exist, but cannot be booked and do not appear in upcoming search.
- Only administrators manage events and inventory. A user can cancel only their own confirmed booking before the event starts.
- Refresh tokens are hashed in PostgreSQL, rotated on use, and stored in HttpOnly cookies. A new login replaces the previous refresh token for that user.
- Authentication rate limits use an in-process store. A multi-instance deployment would need a shared store and deliberate proxy configuration.
- Prices are shown as INR as a single-currency UI convention. The backend stores decimal strings without a currency column; multi-currency support would need an explicit contract.
- The app uses the official [Liquid Glass UI Action Button](https://liquidglass.onemorethink.dev/docs/action-button) for the booking promise only. Its [MIT license](frontend/licenses/liquid-glass-MIT.txt) is retained. Other controls use the installed shadcn components and Lucide icons.

## My AI Usage

- **Tools:** I used ChatGPT in earlier design sessions and OpenAI Codex for repository exploration, frontend implementation, tests, debugging, and documentation. I checked the official Liquid Glass documentation and installed its registry component instead of recreating it.
- **Judgment:** I chose and approved policies for event-code normalization, free events, historical booking retention, exact money representation, and owner-only cancellation. AI suggestions did not replace these decisions.
- **Verification:** AI-assisted backend changes were checked with PostgreSQL integration tests, TypeScript, and transaction review. For the frontend I ran Vitest, coverage, lint, the production build, mocked browser flows, and one real browser flow against the isolated test database. Tests and live use exposed a non-submitting button, an overstrict login schema, stale registration state after navigation, and blank search parameters; these were corrected and rerun.
- **Effect on my workflow:** AI sped up exploration and drafting, but also required closer review of form behavior, package compatibility, and generated UI states. I approved the event policies, chose the INR display convention, and kept the backend authoritative for inventory and prices. The test reports and commit history show what was actually checked.

AI-assisted commits carry the required `Co-authored-by: Codex <AI@users.noreply.github.com>` trailer. Complete, original AI conversation exports or public share links still need to be added to `prompts/` before submission. They must not be reconstructed or summarized from this README.
