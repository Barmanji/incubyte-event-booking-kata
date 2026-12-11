# Incubyte Event Ticket Booking System

A full-stack event ticket booking application, built as a craft-focused project for the Incubyte Software Craftsperson Apprentice assessment. The goal is to make booking rules clear, protect seat inventory, and keep each change small enough to explain and verify.

> **Project status:** early scaffold. The frontend is still the Vite starter screen, and the backend does not yet expose the booking API. The feature descriptions below are the intended product behavior, not a claim that it is implemented.

## Product at a glance

People will be able to discover events, book seats, and manage their bookings. Administrators will manage events and inventory. The system is expected to enforce ownership and role permissions, prevent overselling, and preserve the price paid when a booking is made.

```mermaid
flowchart LR
  Visitor[Visitor] --> Web[React web app]
  Customer[Customer] --> Web
  Admin[Administrator] --> Web
  Web -->|REST over HTTP| API[Express API]
  API --> DB[(PostgreSQL)]
```

## Repository layout

| Path | Purpose |
| --- | --- |
| `frontend/` | React, Vite, TypeScript, Tailwind CSS, and UI components |
| `backend/` | Express and TypeScript API scaffold, with Vitest and Supertest tests |
| `pnpm-workspace.yaml` | Declares the frontend and backend workspace packages |

See the [frontend guide](frontend/README.md) and [backend guide](backend/README.md) for package-specific commands and notes.

## Get started

Requirements: Node.js compatible with the installed toolchain and pnpm `12.28.0`.

```bash
pnpm install
```

Run either package in a separate terminal:

```bash
pnpm --filter frontend dev
pnpm --filter backend dev
```

The frontend Vite server is available at the URL printed by Vite, usually `http://localhost:5173`. The backend is currently a scaffold; its entry point and API routes still need implementation. Database configuration and migrations are also not set up yet.

## Quality checks

```bash
pnpm --filter frontend lint
pnpm --filter frontend build
pnpm --filter backend typecheck
pnpm --filter backend test
pnpm --filter backend build
```

The root `test` script is a placeholder. Run checks from the relevant package as shown above.

## Booking flow and invariants

The intended booking operation validates the request, then creates the booking and deducts seats as one database transaction. Cancellation should similarly change booking status and restore seats atomically.

```mermaid
sequenceDiagram
  actor Customer
  participant Web as React app
  participant API as Express API
  participant DB as PostgreSQL
  Customer->>Web: Choose event and ticket quantity
  Web->>API: Submit booking request
  API->>API: Authenticate and validate request
  API->>DB: Create booking and reserve seats atomically
  DB-->>API: Commit or reject
  API-->>Web: Booking result
  Web-->>Customer: Show confirmation or actionable error
```

Core rules include positive ticket quantities, no booking of past events, no booking beyond available inventory, owner-only cancellation before the event starts, and no duplicate cancellation. Search is intended to support event name, venue, category, date range, and price range.

## Technology

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, Axios, React Hook Form, Zod, and shadcn/ui components.
- **Backend:** Node.js, Express, TypeScript, PostgreSQL, Drizzle ORM, Zod, JWT, and bcrypt.
- **Workspace and tests:** pnpm workspaces, Vitest, Supertest, React Testing Library, and Playwright dependencies.

## Engineering approach

Build behavior in small increments. Write a focused failing test first, make the smallest change that passes, then refactor while keeping checks green. Discuss ambiguous product rules, such as what happens to bookings when an event is deleted, before encoding a decision.

## My AI Usage

I used ChatGPT (OpenAI) as a pair-programming assistant to inspect the existing repository, draft tests and implementation for PostgreSQL schemas and authentication, review configuration and security trade-offs, and update project documentation. I also used it to research current official guidance for bcrypt, JWT validation, Drizzle queries, Helmet, and Swagger UI.

I reviewed the repository structure and diffs, corrected an incorrect middleware directory choice, and required integration tests against the dedicated PostgreSQL test database before treating the behavior as complete. The backend suite, TypeScript typecheck, and build were run for the authentication stages. AI sped up small implementation and test iterations, but it also made mistakes that needed correction. I made the product and security decisions, checked the behavior against the assessment, and remain responsible for explaining every committed choice.
