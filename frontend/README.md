# Frontend

The frontend will give customers a clear way to find events and manage bookings, with event and inventory tools for administrators. It is built with React, Vite, TypeScript, Tailwind CSS, and reusable shadcn-style UI components.

> **Current state:** this package is still the Vite starter screen. Booking pages, routing, API integration, and application-specific tests have not been implemented yet.

## Structure

```text
frontend/src/
├── assets/       # Images and starter assets
├── components/   # Reusable UI components
├── hooks/        # Shared React hooks
├── lib/          # Shared helpers
├── App.tsx       # Current starter screen
└── main.tsx      # React entry point
```

## Development

Install workspace dependencies from the repository root with `pnpm install`, then run:

```bash
pnpm --filter frontend dev       # Start Vite with hot reload
pnpm --filter frontend lint      # Run Oxlint
pnpm --filter frontend build     # Type-check and create a production build
pnpm --filter frontend preview  # Preview the production build locally
```

Vite prints the local development URL, usually `http://localhost:5173`.

## Planned application shape

The frontend is expected to use React Router for navigation, TanStack Query for server state, Axios for HTTP requests, and React Hook Form with Zod for form handling and validation. Keep loading, empty, success, and error states visible and understandable. Enforce authorization on the server as well as presenting role-appropriate UI.

```mermaid
flowchart TD
  Routes[React Router pages] --> Query[TanStack Query]
  Forms[React Hook Form + Zod] --> Routes
  Query --> Axios[Axios API client]
  Axios --> API[Backend REST API]
  Components[Reusable UI components] --> Routes
```

## UI direction

Aim for a calm, trustworthy SaaS interface: generous spacing, readable hierarchy, light surfaces, muted blue and indigo accents, and restrained shadows. Prefer accessible labels, keyboard-friendly controls, and helpful validation messages. Avoid adding UI complexity before the booking flows and their states are clear.

## Testing

React Testing Library, Vitest, and Playwright are installed as development dependencies, but no frontend tests are present yet. Add focused tests for user-visible behavior and use Playwright for important end-to-end booking journeys as those flows are implemented.
