# Backend Test Report

**Run date:** 2026-12-11 (Asia/Kolkata)  
**Command:** `pnpm --filter backend run test:coverage`  
**Database:** Dedicated PostgreSQL test database configured through `TEST_DATABASE_URL`

## Result

- Test files: 22 passed
- Tests: 63 passed
- Failed or skipped tests: 0
- Duration: 4.16 seconds
- Build: `pnpm --filter backend run build` passed

## Coverage

| Measure | Result |
| --- | ---: |
| Statements | 89.65% (494 / 551) |
| Branches | 78.07% (178 / 228) |
| Functions | 95.65% (88 / 92) |
| Lines | 90.87% (458 / 504) |

Coverage comes from Vitest's V8 provider. The project currently defines no coverage threshold, so these figures are descriptive rather than a pass/fail gate.
