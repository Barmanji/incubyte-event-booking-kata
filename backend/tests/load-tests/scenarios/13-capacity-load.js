import { sleep } from "k6";
import { mixedWorkloadIteration } from "../helpers/mixed-workload.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

const targetVus = Number(__ENV.TARGET_VUS || "1000");

if (!Number.isInteger(targetVus) || targetVus < 1) {
  throw new Error("TARGET_VUS must be a positive integer.");
}

export const options = {
  stages: [
    { duration: "30s", target: targetVus },
    { duration: "90s", target: targetVus },
    { duration: "30s", target: 0 },
  ],
  thresholds: readThresholds,
  tags: { scenario: `capacity-${targetVus}-vus` },
};

export default function capacityLoad() {
  mixedWorkloadIteration();
  sleep(Number(__ENV.THINK_TIME_SECONDS || "1"));
}

export { handleSummary };
