import { sleep } from "k6";
import { mixedWorkloadIteration } from "../helpers/mixed-workload.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

export const options = {
  stages: [
    { duration: "30s", target: 100 },
    { duration: "30s", target: 250 },
    { duration: "60s", target: 500 },
    { duration: "60s", target: 1_000 },
    { duration: "60s", target: 1_000 },
    { duration: "60s", target: 0 },
  ],
  thresholds: readThresholds,
  tags: { scenario: "stress-load-1000-users" },
};

export default function stressLoad() {
  mixedWorkloadIteration();
  sleep(Number(__ENV.THINK_TIME_SECONDS || "1"));
}

export { handleSummary };
