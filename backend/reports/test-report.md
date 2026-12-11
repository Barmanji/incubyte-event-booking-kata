# Backend Test Report

**Run date:** 2026-12-11 (Asia/Kolkata)  
**Command:** `pnpm --filter backend run test:coverage`  
**Database:** Dedicated PostgreSQL test database configured through `TEST_DATABASE_URL`

## Result

- Test files: 21 passed
- Tests: 54 passed
- Failed or skipped tests: 0
- Duration: 3.42 seconds

## Coverage

| Measure | Result |
| --- | ---: |
| Statements | 87.91% (473 / 538) |
| Branches | 72.39% (160 / 221) |
| Functions | 95.60% (87 / 91) |
| Lines | 89.20% (438 / 491) |

Coverage comes from Vitest's V8 provider. The project currently defines no coverage threshold, so these figures are descriptive rather than a pass/fail gate.
