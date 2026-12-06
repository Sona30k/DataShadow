import { controlledRequest } from "./controlledApi";
export { baseUrl } from "./controlledApi";
export async function getHealth(signal: AbortSignal): Promise<void> {
  const { data } = await controlledRequest(
    { endpoint: "/api/health", method: "GET" },
    signal,
  );
  if (
    !data ||
    typeof data !== "object" ||
    !("status" in data) ||
    data.status !== "ok"
  )
    throw new Error("Unexpected health response");
}
