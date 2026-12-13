import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiError } from "./types";

const api = axios.create({ baseURL: "/api/v1", withCredentials: true });
let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let sessionVersion = 0;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}
export function invalidateSession() {
  sessionVersion++;
  accessToken = null;
  refreshPromise = null;
}
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

export async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    const version = sessionVersion;
    refreshPromise = api
      .post<{ accessToken: string }>("/auth/refresh")
      .then(({ data }) => {
        if (version !== sessionVersion) throw new Error("Session changed during refresh");
        accessToken = data.accessToken;
        return data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(undefined, async (error: AxiosError<ApiError>) => {
  const request = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
  const isAuthEndpoint =
    request?.url?.startsWith("/auth/refresh") ||
    request?.url?.startsWith("/auth/login") ||
    request?.url?.startsWith("/auth/register") ||
    request?.url?.startsWith("/auth/logout");
  if (
    error.response?.status !== 401 ||
    !request ||
    request._retried ||
    isAuthEndpoint ||
    !accessToken
  )
    return Promise.reject(error);
  request._retried = true;
  try {
    const token = await refreshAccessToken();
    request.headers.Authorization = `Bearer ${token}`;
    return api(request);
  } catch {
    invalidateSession();
    onSessionExpired?.();
    return Promise.reject(error);
  }
});

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiError>(error)) {
    const problem = error.response?.data?.error;
    if (!problem) return "Could not connect to the server. Try again.";
    const details = problem.details?.map(({ path, message }) => `${path}: ${message}`).join("; ");
    const reference = problem.requestId ? ` Reference: ${problem.requestId}` : "";
    return `${problem.message}${details ? ` ${details}` : ""}${reference}`;
  }
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
export default api;
