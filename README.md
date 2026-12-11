# Incubyte Event Ticket Booking System

This is my take-home project for the Incubyte Software Craftsperson Apprentice assessment. I am building it around a simple promise: a confirmed booking should mean the seats are reserved, the price is remembered, and the booking can be explained later. The backend is implemented; the frontend remains a starter scaffold and has not been changed in this backend phase.

## How the pieces fit

```mermaid
flowchart LR
  Client[Browser or API client] -->|REST and JWT| Routes[Express routes]
  Routes --> Middleware[Validation, authentication, authorization]
  Middleware --> Controllers[HTTP controllers]
  Controllers --> Services[Booking, event, and auth rules]
  Services -->|Drizzle queries and transactions| PostgreSQL[(PostgreSQL)]
  Client -->|Interactive API reference| Swagger[Swagger UI]
  Swagger --> Routes
```

Bookings connect users and events. The original ticket price is stored with each booking, so event price changes do not rewrite history.

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : makes
  EVENTS ||--o{ BOOKINGS : receives
  USERS {
    uuid id PK
    string email UK
    string role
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

For booking and cancellation, PostgreSQL performs the inventory change and booking write in one transaction. Inventory updates use database arithmetic, and booking totals use PostgreSQL `numeric` arithmetic.

## What works

- JWT access tokens, rotating refresh tokens in HttpOnly cookies, current-user lookup, logout, and database-backed role checks.
- Admin event creation, full editable updates, deletion when no booking history exists, upcoming-event listing, and combined search filters.
- Ticket booking, seat additions, personal booking history, and owner-only cancellation before the event starts.
- Swagger UI and OpenAPI JSON, including authentication and booking routes.

Event codes are trimmed and uppercased, with case-insensitive uniqueness. Free events are allowed. Search and the upcoming list omit started events, and started events cannot be booked. Event deletion returns `409 EVENT_HAS_BOOKINGS` when any booking history exists. Inventory changes use the dedicated add-seats endpoint, not event updates.

## Run locally

Use Node.js with pnpm `12.28.0`. Copy `backend/.env.example` to `backend/.env`, set separate development and test PostgreSQL URLs, and provide distinct random access-token and refresh-token secrets. Keep `.env` private.

```bash
pnpm install
docker compose -f backend/docker-compose.yml up -d
pnpm --filter backend db:migrate
pnpm --filter backend db:test:migrate
pnpm --filter backend dev
```

The development command starts the configured database container and API. On startup, the API prints its actual port and links. With the default port, the versioned API base is `http://localhost:8000/api/v1`, Swagger UI is at `http://localhost:8000/api/docs`, OpenAPI JSON is at `http://localhost:8000/api/docs.json`, and healthcheck is at `http://localhost:8000/api/v1/healthcheck`. The assessment's `/api/auth`, `/api/events`, and `/api/bookings` paths also work and share the same handlers.

Create the configured administrator with `pnpm --filter backend db:seed:admin`. The seed leaves an existing administrator unchanged and fails safely if the email belongs to a regular user.

## API overview

All event and booking routes require a Bearer access token. Authentication uses a refresh cookie; the browser sends it automatically to refresh and logout routes.

| Area | Routes |
| --- | --- |
| Authentication | `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`; `GET /api/v1/auth/me` |
| Events | `GET /api/v1/events`, `GET /api/v1/events/search`; admin `POST /api/v1/events`, `PUT /api/v1/events/:id`, `DELETE /api/v1/events/:id` |
| Inventory and bookings | `POST /api/v1/events/:id/book`, admin `POST /api/v1/events/:id/add-seats`, `GET /api/v1/bookings/me`, `POST /api/v1/bookings/:id/cancel` |

Booking requests use `{ "tickets": 2 }`. Prices are decimal strings in API responses, for example `"39.90"`. Errors use `{ "error": { "code": "...", "message": "...", "details": [] } }` when field details are available.

For Postman, import the [v1 collection](postman/Incubyte-Event-Booking-v1.postman_collection.json). The live OpenAPI JSON is also available at `http://localhost:8000/api/docs.json` while the backend is running.

## Checks

```bash
pnpm --filter backend typecheck
pnpm --filter backend test
pnpm --filter backend test:coverage
pnpm --filter backend build
```

Integration tests use the isolated PostgreSQL test database, not an in-memory substitute. The latest recorded run is in [backend/reports/test-report.md](backend/reports/test-report.md). Rate limiting uses an in-process store, so a multi-instance deployment should use a shared store and configure trusted proxy hops deliberately.

## My AI Usage

I used ChatGPT (OpenAI Codex) to inspect repository structure, explore implementation options, draft focused tests and code, diagnose test failures, and improve documentation. I also used web search to check current framework and rate-limiting guidance, preferring official documentation where available.

AI output was a starting point. I reviewed the changed files, required the tests to run against PostgreSQL, and used failures to correct mistakes. For example, an integration test showed that a PostgreSQL clock expression arrived as text through the selected Drizzle expression, so I changed the comparison to parse that timestamp explicitly. I chose the business rules, reviewed transaction boundaries and security behavior, and remain responsible for each implementation decision.

AI-assisted commits include the required Codex co-author trailer. The repository currently has no `prompts/` directory or exported conversation-history files. I cannot reconstruct an exact platform export from this checkout; the original unedited session exports still need to be added to `prompts/` before submission if the assessment requires them.
