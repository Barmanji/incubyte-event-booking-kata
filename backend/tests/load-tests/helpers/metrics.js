import { Counter, Rate, Trend } from "k6/metrics";

export const operationRequests = new Counter("operation_requests");
export const successfulOperations = new Counter("successful_operations");
export const expectedBusinessRejections = new Counter("expected_business_rejections");
export const unexpectedErrors = new Counter("unexpected_errors");
export const successfulBookings = new Counter("successful_bookings");
export const successfulCancellations = new Counter("successful_cancellations");
export const successfulSeatAdds = new Counter("successful_seat_additions");
export const unexpectedErrorRate = new Rate("unexpected_error_rate");
export const operationLatency = new Trend("operation_latency_ms", true);
export const responseStatusCounts = new Counter("response_status_total");
export const timedOutRequests = new Counter("timed_out_requests");

const expectedBusinessCodes = new Set([
  "INSUFFICIENT_SEATS",
  "EVENT_ALREADY_STARTED",
  "BOOKING_ALREADY_CANCELLED",
  "EVENT_HAS_BOOKINGS",
]);

export const recordOperationResult = (operation, response, allowedStatuses) => {
  const tags = { operation };
  operationRequests.add(1, tags);

  if (!response || response.status === 0) {
    timedOutRequests.add(1, tags);
    unexpectedErrors.add(1, tags);
    unexpectedErrorRate.add(true, tags);
    return false;
  }

  operationLatency.add(response.timings.duration, tags);
  responseStatusCounts.add(1, { ...tags, status: String(response.status) });

  let errorCode;
  try {
    errorCode = response.json("error.code");
  } catch {
    errorCode = undefined;
  }
  const isExpectedRejection = response.status === 409 && expectedBusinessCodes.has(errorCode);
  if (isExpectedRejection) expectedBusinessRejections.add(1, { ...tags, code: errorCode });

  const allowed = allowedStatuses.includes(response.status) || isExpectedRejection;
  if (!allowed) unexpectedErrors.add(1, tags);
  if (response.status >= 200 && response.status < 300) {
    successfulOperations.add(1, tags);
    if (operation === "book_tickets") successfulBookings.add(1);
    if (operation === "cancel_booking") successfulCancellations.add(1);
    if (operation === "add_seats") successfulSeatAdds.add(1);
  }
  unexpectedErrorRate.add(!allowed, tags);

  return allowed;
};
