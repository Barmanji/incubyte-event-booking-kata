import { sleep } from "k6";
import { mixedWorkloadIteration } from "../helpers/mixed-workload.js";
import { handleSummary } from "../helpers/summary.js";
import { readThresholds } from "../config/thresholds.js";

const sustainedUsers = Number(__ENV.SUSTAINED_VUS || "100");

export const options = {
  stages: [
    { duration: "30s", target: sustainedUsers },
    { duration: "10m", target: sustainedUsers },
    { duration: "30s", target: 0 },
  ],
  thresholds: readThresholds,
  tags: { scenario: "sustained-load-10min" },
};

export default function sustainedLoad() {
  mixedWorkloadIteration();
  sleep(Number(__ENV.THINK_TIME_SECONDS || "1"));
}

export { handleSummary };
