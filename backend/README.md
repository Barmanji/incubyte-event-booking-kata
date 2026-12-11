# Backend

The backend is a TypeScript Express API backed by PostgreSQL and Drizzle ORM. Authentication is implemented through Stage 10. Event and booking endpoints remain planned work.

## Structure

```text
src/
├── config/          # Validated runtime configuration
├── controllers/     # HTTP request and response handling
├── db/schema/       # Drizzle tables, constraints, and relations
├── db/migrations/   # Generated, committed PostgreSQL migrations
├── middlewares/     # Request validation, auth, authorization, errors, Origin checks
├── routes/          # Healthcheck and authentication endpoints
├── seeds/           # Administrator seed command
├── services/        # Registration, login, and session business logic
├── swagger_docs/    # OpenAPI paths and schemas
├── utils/           # Passwords, JWTs, cookies, and application errors
└── validators/      # Zod request schemas
```

The database currently defines `users`, `events`, and `bookings`. The authentication API currently implements `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, and `GET /api/auth/me`. Interactive documentation is available at `/api/docs`; the OpenAPI JSON is at `/api/docs.json`.

## Development

From the repository root, install the workspace dependencies with `pnpm install`. Copy `backend/.env.example` to `backend/.env`, then configure separate PostgreSQL URLs and distinct random access-token and refresh-token secrets. Do not commit `.env` or share its contents.

```bash
pnpm --filter backend dev
pnpm --filter backend typecheck
pnpm --filter backend test
pnpm --filter backend test:coverage
pnpm --filter backend build
pnpm --filter backend start
```

`pnpm --filter backend db:migrate` applies development migrations. `pnpm --filter backend db:test:migrate` applies the same committed migrations to `TEST_DATABASE_URL`; the runtime configuration rejects using the same database name for tests and development. Run `pnpm --filter backend db:seed:admin` to create the configured administrator. It leaves an existing ADMIN unchanged and refuses to promote or reset an existing USER.

## Testing and changes

Integration tests use Vitest, Supertest, and the dedicated PostgreSQL test database. Add a focused failing test before changing behavior, verify the failure, implement the smallest passing change, then run the relevant tests and typecheck. Keep migrations reviewable and never use `drizzle-kit push` as a substitute. Every AI-assisted commit includes its co-author trailer; see the root README's **My AI Usage** section for the review process.
