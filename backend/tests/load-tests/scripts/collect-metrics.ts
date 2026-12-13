import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

interface PrometheusSeries {
  metric: Record<string, string>;
  values: Array<[number, string]>;
}

interface PrometheusResponse {
  status: "success" | "error";
  data?: { resultType: string; result: PrometheusSeries[] };
  error?: string;
}

const reportDirectory = process.env.REPORT_DIR;
const runId = process.env.TEST_RUN_ID;
const start = Number(process.env.TEST_START_EPOCH);
const end = Number(process.env.TEST_END_EPOCH);
if (!reportDirectory || !runId || !Number.isFinite(start) || !Number.isFinite(end) || end < start) {
  throw new Error(
    "Metrics collection requires REPORT_DIR, TEST_RUN_ID, TEST_START_EPOCH, and TEST_END_EPOCH.",
  );
}

const queryRange = async (query: string): Promise<PrometheusSeries[]> => {
  const url = new URL("http://127.0.0.1:9090/api/v1/query_range");
  url.search = new URLSearchParams({
    query,
    start: String(start),
    end: String(end),
    step: "5",
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Prometheus query failed with HTTP ${response.status}.`);
  const body = (await response.json()) as PrometheusResponse;
  if (body.status !== "success" || !body.data)
    throw new Error(`Prometheus query failed: ${body.error ?? "invalid response"}.`);
  return body.data.result;
};

const seriesMaximum = (series: PrometheusSeries[]) =>
  series.map((entry) => {
    const max = entry.values.reduce(
      (current, [, value]) => Math.max(current, Number(value)),
      Number.NEGATIVE_INFINITY,
    );
    return {
      labels: entry.metric,
      max: Number.isFinite(max) ? max : null,
      samples: entry.values.length,
    };
  });

const bestEffort = async (query: string) => {
  try {
    const values = await queryRange(query);
    return { available: values.length > 0, maxBySeries: seriesMaximum(values) };
  } catch (error) {
    return {
      available: false,
      error: error instanceof Error ? error.message : "query failed",
      maxBySeries: [],
    };
  }
};

const duration = Math.max(1, end - start);
const infra = {
  runId,
  start: new Date(start * 1000).toISOString(),
  end: new Date(end * 1000).toISOString(),
  source: "Prometheus range queries over cAdvisor and postgres_exporter scrapes",
  cpuCores: await bestEffort(
    'rate(container_cpu_usage_seconds_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m])',
  ),
  memoryWorkingSetBytes: await bestEffort(
    'container_memory_working_set_bytes{container_label_com_docker_compose_service=~"backend|postgres"}',
  ),
  cpuThrottledPeriods: await bestEffort(
    'rate(container_cpu_cfs_throttled_periods_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m]) / clamp_min(rate(container_cpu_cfs_periods_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m]), 1e-9) * 100',
  ),
  networkReceiveBytesPerSecond: await bestEffort(
    'rate(container_network_receive_bytes_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m])',
  ),
  networkTransmitBytesPerSecond: await bestEffort(
    'rate(container_network_transmit_bytes_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m])',
  ),
  diskReadBytesPerSecond: await bestEffort(
    'rate(container_fs_reads_bytes_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m])',
  ),
  diskWriteBytesPerSecond: await bestEffort(
    'rate(container_fs_writes_bytes_total{container_label_com_docker_compose_service=~"backend|postgres"}[1m])',
  ),
  postgresActiveConnections: await bestEffort("pg_stat_activity_count"),
  postgresLockWaits: await bestEffort('pg_locks_count{granted="false"}'),
  postgresOomEvents: await bestEffort(
    `increase(container_oom_events_total{container_label_com_docker_compose_service=~"backend|postgres"}[${duration}s])`,
  ),
};

const composeProject = "incubyte-event-booking-bench";
const findContainer = (service: string): string | null => {
  try {
    return (
      execFileSync(
        "docker",
        [
          "ps",
          "--filter",
          `label=com.docker.compose.project=${composeProject}`,
          "--filter",
          `label=com.docker.compose.service=${service}`,
          "--format",
          "{{.ID}}",
        ],
        { encoding: "utf8" },
      )
        .trim()
        .split("\n")[0] || null
    );
  } catch {
    return null;
  }
};

const containerState = (service: string) => {
  const id = findContainer(service);
  if (!id) return { available: false };
  try {
    const raw = execFileSync(
      "docker",
      ["inspect", "--format", "{{json .State}} {{.RestartCount}}", id],
      { encoding: "utf8" },
    ).trim();
    const separator = raw.lastIndexOf("}");
    const state = JSON.parse(raw.slice(0, separator + 1)) as {
      OOMKilled?: boolean;
      Status?: string;
      ExitCode?: number;
    };
    return {
      available: true,
      restartCount: Number(raw.slice(separator + 1).trim()),
      oomKilled: Boolean(state.OOMKilled),
      status: state.Status,
      exitCode: state.ExitCode,
    };
  } catch {
    return { available: false };
  }
};

const report = {
  runId,
  capturedAt: new Date().toISOString(),
  rangeSeconds: duration,
  containers: { backend: containerState("backend"), postgres: containerState("postgres") },
  prometheus: infra,
  note: "Metrics marked unavailable were not emitted by the exporter during this run. Container restart and OOMKilled values come from Docker inspect.",
};

await mkdir(reportDirectory, { recursive: true });
await writeFile(
  resolve(reportDirectory, "infrastructure-metrics.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.info("Saved sampled infrastructure metrics and container state.");
