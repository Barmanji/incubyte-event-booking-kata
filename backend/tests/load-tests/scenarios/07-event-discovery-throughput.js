import { getUserToken } from "../helpers/auth.js";
import { apiGet } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

const targetRate = Number(__ENV.TARGET_RPS || "50");
const duration = __ENV.RATE_DURATION || "2m";
const preAllocatedVUs = Math.min(2_000, Math.max(50, targetRate * 2));

export const options = {
  scenarios: {
    event_discovery: {
      executor: "constant-arrival-rate",
      rate: targetRate,
      timeUnit: "1s",
      duration,
      preAllocatedVUs,
      maxVUs: Math.min(2_000, Math.max(preAllocatedVUs, targetRate * 3)),
      gracefulStop: "30s",
    },
  },
  thresholds: readThresholds,
  tags: { scenario: "event-discovery-throughput" },
};

export default function eventDiscovery() {
  apiGet("/events", "events_list", getUserToken());
}

export { handleSummary };
