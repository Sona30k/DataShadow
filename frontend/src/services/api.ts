export const baseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
// Deliberately accepts no form data and sends no credentials, body or query parameters.
export async function getHealth(signal: AbortSignal): Promise<void> {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "GET",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok) throw new Error("Health check failed");
  const result: unknown = await response.json();
  if (
    typeof result !== "object" ||
    result === null ||
    !("status" in result) ||
    result.status !== "ok"
  )
    throw new Error("Unexpected health response");
}
