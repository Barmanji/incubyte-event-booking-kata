export const handleSummary = (data) => {
  const output = {};
  if (__ENV.K6_SUMMARY_PATH) output[__ENV.K6_SUMMARY_PATH] = JSON.stringify(data, null, 2);
  const requests = data.metrics.http_reqs?.values?.count ?? 0;
  const p95 = data.metrics.operation_latency_ms?.values?.["p(95)"] ?? "n/a";
  const p99 = data.metrics.operation_latency_ms?.values?.["p(99)"] ?? "n/a";
  output.stdout = `Requests: ${requests}\nOperation latency P95: ${p95} ms\nOperation latency P99: ${p99} ms\n`;
  return output;
};
