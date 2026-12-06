/** Shared explicit eligibility predicate, embedded in the generated production SW. */
export function cacheEligible(
  url: string,
  method: string,
  origin: string,
  approved: readonly string[],
): boolean {
  const parsed = new URL(url, origin);
  return (
    method === "GET" &&
    parsed.origin === origin &&
    !parsed.search &&
    !parsed.hash &&
    approved.includes(parsed.pathname) &&
    !parsed.pathname.startsWith("/api/")
  );
}

export const cacheNameForVersion = (contentHash: string) =>
  "datashadow-public-v7-" + contentHash;
