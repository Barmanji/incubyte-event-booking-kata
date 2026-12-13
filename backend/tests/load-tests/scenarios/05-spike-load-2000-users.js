import { sleep } from "k6";
import { mixedWorkloadIteration } from "../helpers/mixed-workload.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

export const options = {
  stages: [
    { duration: "30s", target: 20 },
    { duration: "5s", target: 2_000 },
    { duration: "30s", target: 2_000 },
    { duration: "5s", target: 20 },
    { duration: "50s", target: 20 },
  ],
  thresholds: readThresholds,
  tags: { scenario: "spike-load-2000-users" },
};

export default function spikeLoad() {
  mixedWorkloadIteration();
  sleep(Number(__ENV.THINK_TIME_SECONDS || "1"));
}

export { handleSummary };
