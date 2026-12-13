import { execFileSync } from "node:child_process";
import { cpus, freemem, hostname, platform, release, totalmem, arch } from "node:os";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const reportDirectory = process.env.REPORT_DIR;
const runId = process.env.TEST_RUN_ID;
const scenario = process.env.TEST_SCENARIO;
const startedAt = Number(process.env.TEST_START_EPOCH);
if (!reportDirectory || !runId || !scenario || !Number.isFinite(startedAt)) {
  throw new Error(
    "Report metadata requires REPORT_DIR, TEST_RUN_ID, TEST_SCENARIO, and TEST_START_EPOCH.",
  );
}

const capture = (command, args) => {
  try {
    return execFileSync(command, args, { encoding: "utf8" }).trim();
  } catch {
    return "unavailable";
  }
};

const benchmarkPostgresContainer = capture("docker", [
  "ps",
  "--filter",
  "label=com.docker.compose.project=incubyte-event-booking-bench",
  "--filter",
  "label=com.docker.compose.service=postgres",
  "--format",
  "{{.ID}}",
]).split("\n")[0];

let dataset;
try {
  dataset = JSON.parse(
    await readFile(new URL("../.runtime/manifest.json", import.meta.url), "utf8"),
  ).counts;
} catch {
  dataset = "unavailable";
}

const metadata = {
  runId,
  scenario,
  startedAt: new Date(startedAt * 1000).toISOString(),
  gitCommit: capture("git", [
    "-C",
    resolve(new URL("../../../..", import.meta.url).pathname),
    "rev-parse",
    "HEAD",
  ]),
  host: {
    hostname: hostname(),
    operatingSystem: `${platform()} ${release()}`,
    architecture: arch(),
    cpuModel: cpus()[0]?.model ?? "unavailable",
    logicalCpuCount: cpus().length,
    totalMemoryBytes: totalmem(),
    freeMemoryBytesAtStart: freemem(),
  },
  versions: {
    node: process.version,
    pnpm: capture("pnpm", ["--version"]),
    k6: capture(process.env.K6_BIN || "k6", ["version"]),
    postgres:
      benchmarkPostgresContainer === "unavailable" || !benchmarkPostgresContainer
        ? "unavailable"
        : capture("docker", [
            "exec",
            benchmarkPostgresContainer,
            "psql",
            "-U",
            "benchmark",
            "-d",
            "event_booking_bench",
            "-Atqc",
            "select version()",
          ]),
  },
  resourceLimits: {
    backend: { cpus: 1, memory: "1 GiB", swap: "disabled" },
    postgres: { cpus: 1, memory: "1 GiB", swap: "disabled" },
    monitoringOutsideBudget: true,
  },
  dataset,
};

await mkdir(reportDirectory, { recursive: true });
await writeFile(
  resolve(reportDirectory, "metadata.json"),
  `${JSON.stringify(metadata, null, 2)}\n`,
);
console.info("Captured host, toolchain, resource-limit, and dataset metadata.");
