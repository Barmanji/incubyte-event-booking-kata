# Backend

TypeScript, Express, Drizzle ORM, and PostgreSQL power the API. The code follows the request path below, keeping HTTP concerns in controllers and business rules and transaction boundaries in services.

```mermaid
flowchart LR
  Route --> Middleware[Validation and access checks]
  Middleware --> Controller
  Controller --> Service
  Service --> Drizzle
  Drizzle --> PostgreSQL[(PostgreSQL)]
```

## Structure

```text
src/
├── config/          # Validated environment configuration
├── controllers/     # HTTP request and response handling
├── db/schema/       # Three Drizzle tables, constraints, and relations
├── db/migrations/   # Generated, committed PostgreSQL migrations
├── middlewares/     # Auth, role checks, validation, errors, Origin, rate limit
├── routes/          # Auth, event, booking, and healthcheck routes
├── seeds/           # Controlled administrator seed
├── services/        # Authentication, event, and booking business rules
├── swagger_docs/    # OpenAPI endpoint descriptions
├── utils/           # Tokens, passwords, cookies, application errors
└── validators/      # Zod request schemas
```

## Local commands

From the repository root, copy `backend/.env.example` to `backend/.env`, configure PostgreSQL and token secrets, then run:

```bash
pnpm --filter backend dev
pnpm --filter backend db:migrate
pnpm --filter backend db:test:migrate
pnpm --filter backend db:seed:admin
pnpm --filter backend typecheck
pnpm --filter backend test
pnpm --filter backend test:coverage
pnpm --filter backend build
```

`dev` starts the backend Compose service and watches `src/index.ts`. Startup prints the bound API address, Swagger UI, OpenAPI JSON, and healthcheck URLs. The test configuration refuses to use the same database name as development. Migrations are committed; do not replace them with `drizzle-kit push`.

The seed leaves an existing ADMIN unchanged and refuses to promote a USER or reset credentials. Integration tests use the isolated PostgreSQL database. The frontend directory is outside this backend implementation phase.
