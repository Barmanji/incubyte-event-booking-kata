export const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:18000/api/v1";
export const THINK_TIME_SECONDS = Number(__ENV.THINK_TIME_SECONDS || "1");

if (!Number.isFinite(THINK_TIME_SECONDS) || THINK_TIME_SECONDS < 0) {
  throw new Error("THINK_TIME_SECONDS must be a non-negative number.");
}

export const reportRunId = __ENV.TEST_RUN_ID || "local-unassigned";
