# Backend

The backend is the system of record for users, events, bookings, and ticket inventory. It exposes a TypeScript and Express REST API, stores data in PostgreSQL through Drizzle ORM, and publishes interactive API documentation with Swagger. Booking and cancellation operations keep the booking record and seat count in the same database transaction.

## How a request moves

```mermaid
flowchart LR
  Client[Web client or API caller] --> Routes[Express routes]
  Routes --> Middleware[Validation and access checks]
  Middleware --> Controllers[HTTP controllers]
  Controllers --> Services[Business rules]
  Services --> Drizzle[Drizzle ORM]
  Drizzle --> DB[(PostgreSQL)]
```

Routes connect HTTP endpoints to middleware and controllers. Controllers translate HTTP input and output; services own business decisions and database transactions. Drizzle schema and migrations define the persisted model. Swagger UI is served by the API so a reviewer can explore and call documented endpoints.

## Main areas

```text
src/controllers/   HTTP request and response handling
src/middlewares/   Authentication, authorization, validation, and errors
src/routes/        Auth, event, booking, and healthcheck endpoints
src/services/      Authentication, event, and booking behavior
src/db/schema/     Users, events, bookings, and relations
src/db/migrations/ PostgreSQL schema migrations
src/swagger_docs/  OpenAPI endpoint documentation
```

## Run the API

From the repository root, configure `backend/.env` using `backend/.env.example`, then run:

```bash
pnpm --filter backend dev
```

The development command starts the configured database container and the API. On startup, the server prints its actual API, Swagger UI, OpenAPI JSON, and healthcheck URLs. Database migration, test, and API behavior details are in the [main repository guide](../README.md).
