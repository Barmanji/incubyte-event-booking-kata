import { sleep } from "k6";
import { mixedWorkloadIteration } from "../helpers/mixed-workload.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

export const options = {
  stages: [
    { duration: "20s", target: 20 },
    { duration: "30s", target: 20 },
    { duration: "20s", target: 100 },
    { duration: "30s", target: 100 },
    { duration: "20s", target: 0 },
  ],
  thresholds: readThresholds,
  tags: { scenario: "normal-load-100-users" },
};

export default function normalLoad() {
  mixedWorkloadIteration();
  sleep(Number(__ENV.THINK_TIME_SECONDS || "1"));
}

export { handleSummary };
