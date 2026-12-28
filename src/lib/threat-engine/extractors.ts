import { parseUpiLinks } from "@/lib/threat-engine/upiParser";
import type { ExtractedEntities, PhoneSeriesType } from "@/lib/threat-engine/types";

const HTTP_URL_REGEX = /\bhttps?:\/\/[^\s<>"')\]}]+/gi;
const SHORT_OR_BARE_DOMAIN_REGEX =
  /(?:^|[\s(])((?:bit\.ly|tinyurl\.com|cutt\.ly|t\.co|rb\.gy|is\.gd|shorturl\.at|ow\.ly|goo\.gl)\/[^\s<>"')\]}]+|(?:[a-z0-9-]+\.)+(?:com|in|co\.in|net|org|xyz|top|live|online|info|site|app|apk|shop|club|vip|support|cc|me)(?:\/[^\s<>"')\]}]+)?)/gi;

const REMOTE_APPS = [
  { key: "anydesk", label: "AnyDesk" },
  { key: "teamviewer", label: "TeamViewer" },
  { key: "rustdesk", label: "RustDesk" },
  { key: "quicksupport", label: "QuickSupport" },
  { key: "ultraviewer", label: "UltraViewer" },
  { key: "ammyy", label: "Ammyy Admin" },
  { key: "airdroid", label: "AirDroid" },
];

const APK_REGEX = /\b[\w.-]{1,64}\.apk\b/gi;
const PHONE_CANDIDATE_REGEX =
  /(?:\+(?!91\b)[1-9]\d{0,2}[\s-]?\d{6,12}|(?:\+91[\s-]?)?(?:0[\s-]?)?(?:18(?:00|60)(?:[\s-]?\d{2,4}){1,2}|1600[\s-]?\d{4,7}|140[\s-]?\d{4,7}|[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9}))\b/g;

export function normalizeUrlCandidate(raw: string): string | null {
  const cleaned = raw.trim().replace(/[.,;:!?)'"\]]+$/, "");
  if (!cleaned) return null;
  const withScheme = /^https?:\/\//i.test(cleaned)
    ? cleaned
    : `https://${cleaned}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizePhoneDigits(phone: string): {
  raw: string;
  digitsOnly: string;
  last10: string | null;
  formatted91: string | null;
  series: PhoneSeriesType;
} {
  const trimmed = phone.trim();
  const digitsOnly = trimmed.replace(/\D/g, "");
  if (
    (trimmed.startsWith("+") && !trimmed.startsWith("+91")) ||
    (digitsOnly.startsWith("00") &&
      !digitsOnly.startsWith("0091") &&
      digitsOnly.length >= 9)
  ) {
    return {
      raw: trimmed,
      digitsOnly,
      last10: null,
      formatted91: null,
      series: "international",
    };
  }
  if (
    digitsOnly.startsWith("1800") ||
    digitsOnly.startsWith("911800") ||
    digitsOnly.startsWith("1860") ||
    digitsOnly.startsWith("911860")
  ) {
    return {
      raw: trimmed,
      digitsOnly,
      last10: null,
      formatted91: null,
      series: "1800-tollfree",
    };
  }
  if (digitsOnly.startsWith("1600") || digitsOnly.startsWith("911600")) {
    return {
      raw: trimmed,
      digitsOnly,
      last10: null,
      formatted91: null,
      series: "1600-financial",
    };
  }
  if (digitsOnly.startsWith("140") || digitsOnly.startsWith("91140")) {
    return {
      raw: trimmed,
      digitsOnly,
      last10: digitsOnly.slice(-10),
      formatted91: null,
      series: "140-promo",
    };
  }
  if (digitsOnly.length >= 11 && !digitsOnly.startsWith("91")) {
    return {
      raw: trimmed,
      digitsOnly,
      last10: null,
      formatted91: null,
      series: "international",
    };
  }
  const stripped = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
  if (/^[6-9]\d{9}$/.test(stripped)) {
    return {
      raw: trimmed,
      digitsOnly,
      last10: stripped,
      formatted91: `+91 ${stripped.slice(0, 5)} ${stripped.slice(5)}`,
      series: "10-digit-mobile",
    };
  }
  return {
    raw: trimmed,
    digitsOnly,
    last10: digitsOnly.length >= 8 ? digitsOnly : null,
    formatted91: null,
    series: "unknown",
  };
}

export function extractEntities(
  combinedText: string,
  explicitPhone?: string,
  explicitQr?: string
): ExtractedEntities {
  const urlSet = new Set<string>();
  const domainSet = new Set<string>();

  for (const match of combinedText.matchAll(HTTP_URL_REGEX)) {
    const normalized = normalizeUrlCandidate(match[0]);
    if (normalized) {
      urlSet.add(normalized);
      domainSet.add(new URL(normalized).hostname.toLowerCase());
    }
  }

  for (const match of combinedText.matchAll(SHORT_OR_BARE_DOMAIN_REGEX)) {
    const fullMatch = match[0] ?? "";
    const candidate = match[1] ?? "";
    // Avoid grabbing email hostnames like name@gmail.com
    const idx = match.index ?? 0;
    if (idx > 0 && combinedText[idx - 1] === "@") continue;
    if (fullMatch.includes("@")) continue;
    const normalized = normalizeUrlCandidate(candidate);
    if (normalized) {
      urlSet.add(normalized);
      domainSet.add(new URL(normalized).hostname.toLowerCase());
    }
  }

  if (explicitQr) {
    for (const match of explicitQr.matchAll(HTTP_URL_REGEX)) {
      const normalized = normalizeUrlCandidate(match[0]);
      if (normalized) {
        urlSet.add(normalized);
        domainSet.add(new URL(normalized).hostname.toLowerCase());
      }
    }
  }

  const phoneMap = new Map<string, ReturnType<typeof normalizePhoneDigits>>();
  const phoneText = [combinedText, explicitPhone ?? ""].join(" ");
  for (const match of phoneText.matchAll(PHONE_CANDIDATE_REGEX)) {
    const norm = normalizePhoneDigits(match[0]);
    const key = norm.last10 ?? norm.digitsOnly;
    if (key && !phoneMap.has(key)) {
      phoneMap.set(key, norm);
    }
  }
  if (explicitPhone?.trim()) {
    const norm = normalizePhoneDigits(explicitPhone);
    const key = norm.last10 ?? norm.digitsOnly;
    if (key && !phoneMap.has(key)) {
      phoneMap.set(key, norm);
    }
  }

  const phoneNumbers: string[] = [];
  const phoneDigitsLast10: string[] = [];
  const seriesSet = new Set<PhoneSeriesType>();
  for (const item of phoneMap.values()) {
    phoneNumbers.push(item.formatted91 ?? item.raw);
    if (item.last10) phoneDigitsLast10.push(item.last10);
    seriesSet.add(item.series);
  }

  const lower = combinedText.toLowerCase();
  const remoteApps = REMOTE_APPS.filter((app) => lower.includes(app.key)).map(
    (app) => app.label
  );

  const apkSet = new Set<string>();
  for (const m of combinedText.matchAll(APK_REGEX)) {
    apkSet.add(m[0]);
  }

  const upiLinks = parseUpiLinks(
    [combinedText, explicitQr ?? ""].filter(Boolean).join("\n")
  );

  return {
    urls: Array.from(urlSet).slice(0, 6),
    domains: Array.from(domainSet),
    phoneNumbers,
    phoneDigitsLast10,
    seriesFlags: Array.from(seriesSet),
    upiLinks,
    apkNames: Array.from(apkSet),
    remoteApps,
  };
}

/**
 * Redacts Aadhaar numbers (12 digits), payment card numbers (16 digits),
 * and OTP / PIN / verification codes before persisting flagged_snippet.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return "";
  let out = input;

  // Mask 16-digit card numbers (with optional spaces/dashes)
  out = out.replace(
    /\b(?:\d{4}[-\s]?){3}(\d{4})\b/g,
    "XXXX-XXXX-XXXX-$1"
  );

  // Mask 12-digit Aadhaar numbers (with optional spaces/dashes)
  out = out.replace(
    /\b\d{4}[-\s]?\d{4}[-\s]?(\d{4})\b/g,
    "XXXX-XXXX-$1"
  );

  // Mask 4-8 digit OTPs/PINs only when adjacent to OTP/PIN/code keywords
  out = out.replace(
    /\b(otp|pin|passcode|mpin|cvv|verification\s*code|secret\s*code)\b(\s*(?:is|:|-|for\s+tx)?\s*)(\d{4,8})\b/gi,
    (_m, label: string, sep: string, digits: string) =>
      `${label}${sep}${"*".repeat(digits.length)}`
  );

  return out.slice(0, 900);
}

/**
 * Strips genuine bank advisory disclaimers ("never share OTP", "do not share PIN")
 * on a scratch string so legitimate alerts are not misread as credential theft.
 */
export function stripSafeOtpDisclaimers(text: string): string {
  return text.replace(
    /\b(?:never|do\s+not|don'?t)\s+(?:share|disclose|tell|reveal|give)\s+(?:your\s+)?(?:otp|upi\s*pin|mpin|atm\s*pin|pin|cvv|passcode)(?:\s*(?:or|\/|,)\s*(?:otp|upi\s*pin|mpin|atm\s*pin|pin|cvv|passcode))*\b/gi,
    " "
  );
}
