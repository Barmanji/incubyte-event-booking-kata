export const getPostgresError = (error: unknown): { code?: unknown; constraint?: unknown } => {
  const cause =
    typeof error === "object" && error !== null && "cause" in error ? error.cause : error;
  if (typeof cause !== "object" || cause === null) return {};
  return {
    ...("code" in cause ? { code: cause.code } : {}),
    ...("constraint" in cause ? { constraint: cause.constraint } : {}),
  };
};
