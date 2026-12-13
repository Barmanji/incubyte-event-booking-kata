# Backend Test Report

**Run date:** 2026-12-11 (Asia/Kolkata)  
**Command:** `pnpm --filter backend run test:coverage`  
**Database:** Dedicated PostgreSQL test database configured through `TEST_DATABASE_URL`

## Result

- Test files: 23 passed
- Tests: 64 passed
- Failed or skipped tests: 0
- Duration: 4.16 seconds
- Build: `pnpm --filter backend run build` passed

## Coverage

| Measure    |             Result |
| ---------- | -----------------: |
| Statements | 89.71% (497 / 554) |
| Branches   | 77.77% (182 / 234) |
| Functions  |   95.65% (88 / 92) |
| Lines      | 90.92% (461 / 507) |

Coverage comes from Vitest's V8 provider. The project currently defines no coverage threshold, so these figures are descriptive rather than a pass/fail gate.
