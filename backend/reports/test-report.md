# Backend Test Report

**Run date:** 2026-12-11 (Asia/Kolkata)  
**Command:** `pnpm --filter backend run test:coverage`  
**Database:** Dedicated PostgreSQL test database configured through `TEST_DATABASE_URL`

## Result

- Test files: 21 passed
- Tests: 53 passed
- Failed or skipped tests: 0
- Duration: 3.71 seconds

## Coverage

| Measure | Result |
| --- | ---: |
| Statements | 87.64% (461 / 526) |
| Branches | 72.39% (160 / 221) |
| Functions | 95.40% (83 / 87) |
| Lines | 89.00% (429 / 482) |

Coverage comes from Vitest's V8 provider. The project currently defines no coverage threshold, so these figures are descriptive rather than a pass/fail gate.
