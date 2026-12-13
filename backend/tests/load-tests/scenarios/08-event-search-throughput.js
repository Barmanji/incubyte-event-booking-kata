import { getUserToken } from "../helpers/auth.js";
import { apiGet } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

const targetRate = Number(__ENV.TARGET_RPS || "50");
const duration = __ENV.RATE_DURATION || "2m";
const filterKind = __ENV.SEARCH_FILTER || "combined";
const fromDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
const toDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
const filters = {
  name: "name=Indie",
  venue: "venue=Mumbai",
  category: "category=concert",
  date: `fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`,
  price: "minPrice=100.00&maxPrice=1500.00",
  combined: `name=Indie&venue=Mumbai&category=concert&fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}&minPrice=100.00&maxPrice=1500.00`,
};

if (!Object.hasOwn(filters, filterKind))
  throw new Error(`Unsupported SEARCH_FILTER: ${filterKind}`);

const preAllocatedVUs = Math.min(2_000, Math.max(50, targetRate * 2));

export const options = {
  scenarios: {
    event_search: {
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
  tags: { scenario: `event-search-${filterKind}` },
};

export default function eventSearch() {
  apiGet(`/events/search?${filters[filterKind]}`, "event_search", getUserToken());
}

export { handleSummary };
