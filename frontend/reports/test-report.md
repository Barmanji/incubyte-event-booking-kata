# Frontend Test Report

Run on 11 December 2026 from the repository workspace. These numbers come from executed commands, not estimated coverage.

| Check                                                                         | Result                                                            |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm --filter frontend test:coverage`                                        | 10 files passed, 23 tests passed                                  |
| First-party app statement coverage                                            | 69.93% (200/286)                                                  |
| Branch coverage                                                               | 62.78% (167/266)                                                  |
| Function coverage                                                             | 66.03% (70/106)                                                   |
| Line coverage                                                                 | 76.52% (163/213)                                                  |
| `pnpm --filter frontend test:e2e`                                             | 2 mocked API browser tests passed, 1 live test skipped by default |
| `RUN_LIVE_E2E=1 pnpm --filter frontend exec playwright test e2e/live.spec.ts` | 1 real backend and PostgreSQL browser test passed                 |
| `pnpm --filter frontend build`                                                | Passed                                                            |
| `pnpm --filter frontend lint`                                                 | Exited 0 with warnings in installed UI and existing starter code  |

Coverage includes `App.tsx`, the API client, auth context, app layout, money helpers, pages, and booking dialog. It excludes the installed shadcn and Liquid Glass source and unused Vite starter utilities. The default browser tests intercept `/api/v1` responses and verify UI journeys and request contracts. The opt-in live browser test used an isolated test-database backend on port 18081 and verified registration, login, session restoration after reload, search, booking, booking history, cancellation, and logout through real HTTP and PostgreSQL. It leaves its fixture event and test records in that isolated database.

The customer browser test covers login, search, exact price preview, booking, booking history, and cancellation. The admin browser test covers event creation, adding seats, editing, and deletion. The customer test also checks horizontal overflow at 375, 768, 1024, and 1440 pixels. Screenshots in `docs/images/` use identified test fixtures.

Further work: increase tests for API failure and retry states and run a more complete keyboard and contrast audit. The [backend test report](../../backend/reports/test-report.md) covers detailed database constraints and concurrency behavior.
