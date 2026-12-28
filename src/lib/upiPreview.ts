export interface UpiPreviewFields {
  pa?: string;
  pn?: string;
  am?: string;
  cu?: string;
  tn?: string;
  mc?: string;
}

export type UpiAmountStatus = "missing" | "zero" | "positive" | "invalid";

export interface ParsedUpiAmount {
  status: UpiAmountStatus;
  rawAmount: string | null;
  currency: string;
  isInr: boolean;
  value: number | null;
  formatted: string | null;
}

const STRICT_POSITIVE_DECIMAL_RE = /^\d+(?:\.\d{1,2})?$/;
const STRICT_ISO_CURRENCY_RE = /^[A-Z]{3}$/;

export function parseUpiAmount(
  rawAmount?: string,
  rawCurrency?: string
): ParsedUpiAmount {
  const cleanCurrencyRaw = rawCurrency?.trim().toUpperCase() || "";
  const currency = cleanCurrencyRaw
    ? STRICT_ISO_CURRENCY_RE.test(cleanCurrencyRaw)
      ? cleanCurrencyRaw
      : cleanCurrencyRaw.replace(/[^A-Z0-9]/g, "").slice(0, 8) || "UNKNOWN"
    : "INR";
  const isInr = currency === "INR";

  const trimmedAmount = rawAmount?.trim() ?? "";
  if (!trimmedAmount) {
    return {
      status: "missing",
      rawAmount: null,
      currency,
      isInr,
      value: null,
      formatted: null,
    };
  }

  if (!STRICT_POSITIVE_DECIMAL_RE.test(trimmedAmount)) {
    return {
      status: "invalid",
      rawAmount: trimmedAmount,
      currency,
      isInr,
      value: null,
      formatted: null,
    };
  }

  const numeric = Number(trimmedAmount);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return {
      status: "invalid",
      rawAmount: trimmedAmount,
      currency,
      isInr,
      value: null,
      formatted: null,
    };
  }

  const decimalPlaces = trimmedAmount.includes(".")
    ? trimmedAmount.split(".")[1]?.length ?? 0
    : 0;
  const locale = isInr ? "en-IN" : "en-US";
  const numStr = numeric.toLocaleString(locale, {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: Math.max(decimalPlaces, 2),
  });
  const formatted = isInr ? `₹${numStr}` : `${currency} ${numStr}`;

  return {
    status: numeric === 0 ? "zero" : "positive",
    rawAmount: trimmedAmount,
    currency,
    isInr,
    value: numeric,
    formatted,
  };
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

/**
 * Reads a single query parameter without turning unencoded `+` into a space
 * (unlike URLSearchParams, which treats `+` as form-urlencoded whitespace).
 * This keeps values like `am=+50` intact so strict numeric validation rejects them.
 */
export function getRawUpiQueryParam(
  query: string,
  key: string
): string | undefined {
  const lowerKey = key.toLowerCase();
  for (const part of query.split("&")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const rawKey = part.slice(0, eqIdx).trim().toLowerCase();
    if (rawKey !== lowerKey) continue;
    const rawVal = part.slice(eqIdx + 1);
    try {
      return decodeURIComponent(rawVal).trim() || undefined;
    } catch {
      return rawVal.trim() || undefined;
    }
  }
  return undefined;
}

export function extractLocalUpiPreview(rawInput: string): UpiPreviewFields | null {
  const match = rawInput.match(/upi:\/\/pay\?[^\s<>"')\]}]+/i);
  if (!match) return null;
  try {
    const query = match[0].split("?")[1] ?? "";
    const params = new URLSearchParams(query);
    return {
      pa: params.get("pa")?.trim() || undefined,
      pn: params.get("pn")?.trim() || undefined,
      am: getRawUpiQueryParam(query, "am"),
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
