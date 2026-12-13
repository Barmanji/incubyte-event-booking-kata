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
  users ||--o{ bookings : "id to user_id"
  events ||--o{ bookings : "id to event_id"

  users {
    uuid id PK
    varchar name
    varchar email UK
    text password_hash
    text refresh_token_hash "nullable"
    user_role role
    timestamptz created_at
    timestamptz updated_at
  }

  events {
    uuid id PK
    varchar event_code UK
    varchar name
    varchar venue
    varchar category
    timestamptz starts_at
    numeric(12-2) ticket_price
    integer available_seats
    timestamptz created_at
    timestamptz updated_at
  }

  bookings {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    integer quantity
    numeric(12-2) total_price
    booking_status status
    timestamptz booked_at
    timestamptz cancelled_at "nullable"
  }
```

- `PK`, `FK`, and `UK` mark primary, foreign, and unique keys. The email and event-code unique indexes are case-insensitive.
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

<table>
  <tr><th width="50%">Explore events</th><th width="50%">Book tickets</th></tr>
  <tr>
    <td width="50%"><img src="docs/images/frontend-events.png" alt="Event discovery with Indian demo events, category shortcuts, sold-out toggle, and responsive event cards" width="100%"></td>
    <td width="50%"><img src="docs/images/frontend-booking.png" alt="Booking dialog showing two tickets and the exact total for an Indian demo event" width="100%"></td>
  </tr>
</table>

<table>
  <tr><th width="50%">Sign in</th><th width="50%">Booking history</th></tr>
  <tr>
    <td width="50%"><img src="docs/images/frontend-login.png" alt="Eventline sign-in page" width="100%"></td>
    <td width="50%"><img src="docs/images/frontend-history.png" alt="Booking history with a cancelled demo booking and preserved total" width="100%"></td>
  </tr>
</table>

The [375px mobile view](docs/images/frontend-mobile.png) uses the same event flow. All desktop screenshots use the same 1960×1080 viewport. Customer screenshots use fixture events based on the India-focused demo seed, and the admin screenshot uses an India-themed event fixture. These are current UI captures, not a live deployment.

![Administrator event table with inventory actions](docs/images/frontend-admin.png)

### Load Test

Completed locally with k6 against the Dockerized backend and PostgreSQL, each capped at 1 CPU and 1 GiB RAM. The mixed workload used 100 VUs for two minutes on an Arch Linux host.

| Requests | Throughput | P95 | P99 | Unexpected errors | Database integrity |
|---:|---:|---:|---:|---:|---|
| 3,980 | 32.99 req/s | 138.71 ms | 236.73 ms | 0% | Passed |

The benchmark also verified inventory consistency. A separate 1,000-VU attempt was killed by the host OOM handler after k6 reached about 7.2 GiB RSS. That is a load-generator limit, not a backend capacity result; 3,000 and 5,000 VUs were not run. Detailed local reports are kept under the ignored `backend/tests/load-tests/reports/` directory.

![Grafana live view for a separate 100-VU run, showing the VU ramp, 3,363 requests at capture time, and 57.1 req/s peak.](docs/images/load-test-live-grafana.png)

*Live Grafana capture from run `20261213T112415Z-5037b7cc`. The request count is the value at capture time, not the completed-run total above.*

## API tools

<table>
  <tr><th width="50%">Swagger</th><th width="50%">Postman</th></tr>
  <tr>
    <td width="50%"><img src="docs/images/swagger.png" alt="Swagger UI login response with access token" width="100%"></td>
    <td width="50%"><img src="docs/images/postman.png" alt="Postman API request and response" width="100%"></td>
  </tr>
</table>

- **Swagger:** Log in, copy `accessToken`, click **Authorize**, and paste it to call protected routes such as `/api/v1/auth/me`.
- **Postman:** Import the [collection](postman/Incubyte-Event-Booking-v1.postman_collection.json). Login saves the token for protected requests. To add this to your own collection, use the Login request's post-response script:

  ```javascript
  if (pm.response.code === 200) {
    pm.collectionVariables.set("accessToken", pm.response.json().accessToken);
  }
  ```

Use your own local credentials and keep them private.

## Run it locally

### 1. Clone and install

```bash
git clone https://github.com/Barmanji/incubyte-event-booking-kata.git
cd incubyte-event-booking-kata
corepack enable
corepack prepare pnpm@12.28.0 --activate
pnpm install
```

The workspace uses pnpm `12.28.0`. Install Node.js and Docker Compose as well.

### 2. Configure the backend

Copy `backend/.env.example` to `backend/.env`, then fill in local values. The Compose database uses the database name `event-booking-kata`, user `postgres`, password `postgres123`, and port `5432`, so set:

```dotenv
DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/event-booking-kata
TEST_DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/event_booking_test
FRONTEND_ORIGIN=http://localhost:5173
```

Set `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` to different random values, each at least 32 characters. You can generate them with `openssl rand -base64 36`. Keep `backend/.env` private and never commit it.

### 3. Start PostgreSQL and prepare databases

The Compose service stores database files in a named volume. Create the test database once, and keep it separate from the development database:

```bash
docker compose -f backend/docker-compose.yml up -d
docker exec event-booking-kata-db psql -U postgres -d postgres -c 'CREATE DATABASE event_booking_test;'
pnpm --filter backend db:migrate
pnpm --filter backend db:test:migrate
```

If `event_booking_test` already exists, skip its `CREATE DATABASE` command. The test migration command uses `TEST_DATABASE_URL` and must never point to your development database.

### 4. Create an administrator and demo events

In `backend/.env`, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to the administrator account you want. Use a password of at least 8 characters and at most 72 UTF-8 bytes. Then run:

```bash
pnpm --filter backend db:seed:admin
pnpm --filter backend db:seed:demo-events
```

The administrator seed creates the account if it does not exist. It will not promote an existing regular user or reset credentials. The demo seed adds 54 upcoming India-focused events, skips existing event codes, and is disabled in production. No dummy user is seeded. Register a regular account through the app or `POST /api/v1/auth/register`.

### 5. Run the backend and frontend

Start the backend in one terminal:

```bash
pnpm --filter backend dev
```

In a second terminal, from the repository root, run:

```bash
pnpm --filter frontend dev
```

Open `http://localhost:5173`. Vite proxies API calls to `http://localhost:8000`. The backend prints its API, Swagger, OpenAPI JSON, and healthcheck URLs on startup. The default API base is `http://localhost:8000/api/v1`; the assessment's unversioned `/api` routes are also supported. Keep both servers running, and make sure `FRONTEND_ORIGIN` matches the browser origin.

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
