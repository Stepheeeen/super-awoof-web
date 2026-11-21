/**
 * Pulls the useful sentence out of an API error.
 *
 * The API answers a failed validation with {message: "Validation failed",
 * error: "<the actual reason>"}. Every screen was showing `message` first,
 * so the real explanation was fetched, ignored and thrown away.
 */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  const data = (error as { response?: { data?: Record<string, unknown> } })
    ?.response?.data;
  if (!data) return fallback;

  const detail = typeof data.error === "string" ? data.error : "";
  const message = typeof data.message === "string" ? data.message : "";

  // "Validation failed" on its own tells the user nothing they can act on.
  const generic = /^validation failed\.?$/i;
  if (detail && (!message || generic.test(message))) return detail;
  return message || detail || fallback;
};
