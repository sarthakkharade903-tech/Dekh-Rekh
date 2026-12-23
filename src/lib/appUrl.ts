const LOCAL_FALLBACK_ORIGIN = "http://localhost:3000";

export function normalizeOriginUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith("localhost") || trimmed.startsWith("127.0.0.1")
      ? `http://${trimmed}`
      : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (!parsed.origin || parsed.origin === "null") return null;
    return parsed.origin.replace(/\/$/, "");
  } catch {
    return null;
  }
}

/**
 * Resolves the active origin consistently across local dev, Vercel Preview,
 * and Production HTTPS deployments (used for metadataBase, OAuth callbacks, etc.).
 */
export function getAppOrigin(requestUrl?: string): string {
  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (parsed.origin && parsed.origin !== "null") {
        return parsed.origin.replace(/\/$/, "");
      }
    } catch {
      // fall through to environment origins
    }
  }

  return (
    normalizeOriginUrl(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeOriginUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOriginUrl(process.env.VERCEL_URL) ||
    LOCAL_FALLBACK_ORIGIN
  );
}

export function getMetadataBaseUrl(): URL {
  return new URL(getAppOrigin());
}
