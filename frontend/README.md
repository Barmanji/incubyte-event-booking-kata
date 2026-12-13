# Frontend

This React application lets customers discover upcoming events, book tickets, and manage their booking history. Administrators get a focused upcoming-events management screen. The [root README](../README.md) explains the complete architecture and business rules.

## Run locally

Start the backend on port 8000 first. From the repository root:

```bash
pnpm install
pnpm --filter frontend dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend. Set `API_PROXY_TARGET` on the Vite process to use another backend URL. The backend's `FRONTEND_ORIGIN` must match the browser origin for cookie-authenticated requests.

## Where to look

| Path                           | Responsibility                                             |
| ------------------------------ | ---------------------------------------------------------- |
| `src/api/`                     | Versioned API requests and in-memory access-token refresh. |
| `src/context/`                 | Signed-in user and session restoration.                    |
| `src/pages/`                   | Authentication, discovery, bookings, and admin screens.    |
| `src/components/events/`       | Booking dialog and ticket quantity behavior.               |
| `src/components/ui/`           | Installed shadcn controls.                                 |
| `src/components/liquid-glass/` | Unmodified official booking action component source.       |
| `e2e/`                         | Browser tests with intercepted API responses.              |

## Checks

```bash
pnpm --filter frontend test           # Unit and component tests
pnpm --filter frontend test:coverage  # First-party application coverage
pnpm --filter frontend test:e2e       # Playwright browser flows
pnpm --filter frontend lint           # Oxlint
pnpm --filter frontend build          # Type-check and production bundle
```

The [frontend test report](reports/test-report.md) records the latest verified results. Coverage output is written to the hidden `.coverage/` folder, and Playwright run artifacts are written to `reports/test-results/`. Playwright downloads Chromium once with `pnpm --filter frontend exec playwright install chromium`. The default browser tests intercept API responses. To run the opt-in real backend test, start the backend on an **isolated test database** with `NODE_ENV=test PORT=18081 FRONTEND_ORIGIN=http://localhost:5175`, seed a future event named `Browser Smoke Event`, then run `RUN_LIVE_E2E=1 pnpm --filter frontend exec playwright test e2e/live.spec.ts`. This creates test user and booking records. Backend integration tests and their report live in `backend/`.
