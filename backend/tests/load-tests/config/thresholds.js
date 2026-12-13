export const readThresholds = {
  "operation_latency_ms{operation:events_list}": ["p(95)<200", "p(99)<500"],
  "operation_latency_ms{operation:event_search}": ["p(95)<200", "p(99)<500"],
  unexpected_error_rate: ["rate<0.01"],
};

export const bookingThresholds = {
  "operation_latency_ms{operation:book_tickets}": ["p(95)<500", "p(99)<1000"],
  unexpected_error_rate: ["rate<0.01"],
};

export const smokeThresholds = {
  operation_latency_ms: ["p(95)<1000"],
  unexpected_error_rate: ["rate==0"],
};
