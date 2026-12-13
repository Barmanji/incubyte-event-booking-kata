import http from "k6/http";
import { BASE_URL } from "../config/environment.js";
import { recordOperationResult } from "./metrics.js";

export const apiRequest = (method, path, operation, token, body, allowedStatuses = [200]) => {
  const params = {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    tags: { operation },
    responseCallback: http.expectedStatuses(...allowedStatuses, 409),
    timeout: "10s",
  };

  let response;
  try {
    response = http.request(
      method,
      `${BASE_URL}${path}`,
      body ? JSON.stringify(body) : null,
      params,
    );
  } catch {
    recordOperationResult(operation, null, allowedStatuses);
    return null;
  }

  recordOperationResult(operation, response, allowedStatuses);
  return response;
};

export const apiGet = (path, operation, token) => apiRequest("GET", path, operation, token);
export const apiPost = (path, operation, token, body, allowedStatuses = [201]) =>
  apiRequest("POST", path, operation, token, body, allowedStatuses);
