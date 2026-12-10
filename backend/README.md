# Backend

The backend will own authentication, event management, booking rules, and persistence for the ticket booking system. It uses Express and TypeScript, with PostgreSQL accessed through Drizzle ORM.

> **Current state:** scaffold only. `src/app.ts` exports an empty Express app, and the integration test describes a health check route that is not implemented yet. There is no database schema or environment template in the repository.

## Structure

```text
backend/
├── src/
│   ├── config/          # Runtime configuration
│   ├── controllers/     # Current health check controller scaffold
│   ├── db/              # Database connection scaffold
│   ├── routes/          # Current health check route scaffold
│   ├── app.ts           # Express app configuration
│   └── index.ts         # Application entry point
└── tests/integration/  # API integration tests (Vitest + Supertest)
```

The directories reflect the current scaffold and may evolve as features are organized around the event booking domain.

## Development

From the repository root, install dependencies once:

```bash
pnpm install
```

Backend commands:

```bash
pnpm --filter backend dev          # Run with tsx watch
pnpm --filter backend typecheck    # Type-check without emitting files
pnpm --filter backend test         # Run Vitest once
pnpm --filter backend test:watch   # Run Vitest in watch mode
pnpm --filter backend test:coverage
pnpm --filter backend build        # Compile TypeScript to dist/
pnpm --filter backend start        # Start compiled output
```

Database scripts are available for Drizzle generation, migration, and studio, but database schema and configuration must be added before they can be used:

```bash
pnpm --filter backend db:generate
pnpm --filter backend db:migrate
pnpm --filter backend db:studio
```

## Intended API

The planned REST API includes registration and login, event listing/search and admin event management, booking creation, admin seat additions, a user's bookings, and owner-only cancellation. These endpoints are not implemented yet. Authentication is intended to use JWTs, with bcrypt password hashing and role-based authorization.

## Booking safety

When implementing bookings, keep seat deduction and booking creation in one PostgreSQL transaction. Use database constraints and concurrency-safe inventory updates to prevent overselling. Cancellation should atomically transition a confirmed booking and restore seats once. Persist the charged total on each booking so later event price changes do not rewrite history.

Use integer minor units or an appropriate decimal representation for money. Store and compare event timestamps consistently, preferably as timezone-aware values. Return clear validation and authorization errors without leaking secrets.

## Tests

Integration tests live in `tests/integration/` and use Vitest with Supertest. Name test files `*.test.ts` and describe observable API behavior, including invalid requests and business-rule boundaries. Add tests before production changes and verify that they fail for the intended reason.

Keep secrets and local database credentials out of source control. Add a documented environment template when runtime configuration is introduced.
