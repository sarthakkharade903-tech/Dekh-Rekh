export interface UpiPreviewFields {
  pa?: string;
  pn?: string;
  am?: string;
  cu?: string;
  tn?: string;
  mc?: string;
}

export type LocalQrTarget =
  | { kind: "empty" }
  | { kind: "upi"; raw: string; upi: UpiPreviewFields }
  | {
      kind: "url";
      raw: string;
      hostname: string;
      isHttps: boolean;
      isShortener: boolean;
    }
  | { kind: "text"; raw: string };

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "cutt.ly",
  "t.co",
  "rb.gy",
  "shorturl.at",
  "is.gd",
  "ow.ly",
  "tiny.cc",
]);

export function extractLocalUpiPreview(rawInput: string): UpiPreviewFields | null {
  const match = rawInput.match(/upi:\/\/pay\?[^\s<>"')\]}]+/i);
  if (!match) return null;
  try {
    const query = match[0].split("?")[1] ?? "";
    const params = new URLSearchParams(query);
    return {
      pa: params.get("pa")?.trim() || undefined,
      pn: params.get("pn")?.trim() || undefined,
      am: params.get("am")?.trim() || undefined,
      cu: params.get("cu")?.trim() || undefined,
      tn: params.get("tn")?.trim() || undefined,
      mc: params.get("mc")?.trim() || undefined,
    };
  } catch {
    return null;
  }
}

export function extractLocalQrTarget(rawInput: string): LocalQrTarget {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: "empty" };

  const upi = extractLocalUpiPreview(trimmed);
  if (upi) {
    return { kind: "upi", raw: trimmed, upi };
  }

  const urlMatch = trimmed.match(/https?:\/\/[^\s<>"')\]}]+/i);
  if (urlMatch) {
    try {
      const parsed = new URL(urlMatch[0]);
      const host = parsed.hostname.toLowerCase();
      return {
        kind: "url",
        raw: urlMatch[0],
        hostname: host,
        isHttps: parsed.protocol === "https:",
        isShortener: SHORTENER_HOSTS.has(host),
      };
    } catch {
      // fall through to generic text
    }
  }

  return { kind: "text", raw: trimmed };
}
