export type PhoneSeriesClass =
  | "empty"
  | "1600-financial"
  | "140-promo"
  | "1930-helpline"
  | "1800-tollfree"
  | "10-digit-mobile"
  | "international"
  | "unknown";

export interface PhoneSeriesAssessment {
  kind: PhoneSeriesClass;
  normalizedDisplay: string;
  digitsOnly: string;
  e164Candidate: string | null;
  badgeLabel: string;
  badgeTone: "safe" | "warning" | "danger" | "neutral";
  headline: string;
  guidance: string;
}

export function analyzePhoneFormatAndSeries(
  rawInput: string
): PhoneSeriesAssessment {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      kind: "empty",
      normalizedDisplay: "",
      digitsOnly: "",
      e164Candidate: null,
      badgeLabel: "Waiting for number",
      badgeTone: "neutral",
      headline: "Enter any incoming caller number",
      guidance:
        "Dekh-Rekh checks India TRAI prefixes (1600 banking vs 140 promo), fraud directories, and VoIP/spoofing risk before you answer or pay.",
    };
  }

  const digits = trimmed.replace(/\D/g, "");
  const isExplicitNonIndiaIntl =
    (trimmed.startsWith("+") && !trimmed.startsWith("+91")) ||
    (digits.startsWith("00") &&
      !digits.startsWith("0091") &&
      digits.length >= 9);
  const isNorthAmericaPlus1 =
    /^\+\s*1/.test(trimmed) ||
    (digits.startsWith("001") && digits.length >= 11);

  if (isExplicitNonIndiaIntl) {
    const intlDigits = digits.startsWith("00") ? digits.slice(2) : digits;
    if (isNorthAmericaPlus1) {
      return {
        kind: "international",
        normalizedDisplay: trimmed,
        digitsOnly: digits,
        e164Candidate: intlDigits ? `+${intlDigits}` : null,
        badgeLabel: "North America (+1) / International",
        badgeTone: "danger",
        headline: "North American Country Code (+1 — US / Canada / Caribbean)",
        guidance:
          "This number uses the +1 North American calling code—it is NOT an Indian 1600/1800/140 banking or helpline number. Prefix format alone never proves caller identity; high spoofing alert if claiming to be an Indian bank, police, TRAI, or customs.",
      };
    }
    return {
      kind: "international",
      normalizedDisplay: trimmed,
      digitsOnly: digits,
      e164Candidate: intlDigits ? `+${intlDigits}` : null,
      badgeLabel: "International / Possible VoIP",
      badgeTone: "danger",
      headline: "Foreign Country Code / Overseas Routing",
      guidance:
        "High spoofing alert if someone using a non-+91 or VoIP number claims to be Indian Police, TRAI, FedEx Customs, or a local electricity/bank officer. Never trust caller ID alone.",
    };
  }

  const without91 =
    digits.startsWith("91") && digits.length > 10 ? digits.slice(2) : digits;

  if (digits === "1930" || digits === "112") {
    return {
      kind: "1930-helpline",
      normalizedDisplay: digits,
      digitsOnly: digits,
      e164Candidate: digits,
      badgeLabel: "Official Indian Helpline",
      badgeTone: "safe",
      headline:
        digits === "1930"
          ? "India National Cyber Crime Helpline (1930)"
          : "India National Emergency Helpline (112)",
      guidance:
        "Verified government helpline number. Note: callers claiming to be cyber police rarely dial FROM 1930 to demand money transfers or video arrests.",
    };
  }

  if (
    without91.startsWith("1600") ||
    digits.startsWith("1600") ||
    without91.startsWith("160")
  ) {
    return {
      kind: "1600-financial",
      normalizedDisplay: trimmed,
      digitsOnly: digits,
      e164Candidate: `+91${without91}`,
      badgeLabel: "TRAI 1600 Series Format (Verify)",
      badgeTone: "safe",
      headline: "Matches India TRAI 1600 Financial Prefix Format",
      guidance:
        "India's 1600 prefix is reserved by TRAI for RBI/SEBI/IRDAI regulated entities, but caller-ID format alone does NOT prove a call is legitimate. Independently verify the number on your bank card/official site and never share any OTP or UPI PIN.",
    };
  }

  if (
    without91.startsWith("1800") ||
    digits.startsWith("1800") ||
    without91.startsWith("1860") ||
    digits.startsWith("1860")
  ) {
    return {
      kind: "1800-tollfree",
      normalizedDisplay: trimmed,
      digitsOnly: digits,
      e164Candidate: null,
      badgeLabel: "Indian 1800 / 1860 Format (Verify)",
      badgeTone: "safe",
      headline: "Matches Indian Toll-Free / Service Prefix Format",
      guidance:
        "1800/1860 prefixes are used by registered businesses in India, but prefix format alone does NOT verify legitimacy (scammers can spoof caller IDs). Always cross-check on your bank card or official .co.in/.gov.in site and never share OTP or PIN.",
    };
  }

  if (
    without91.startsWith("140") ||
    digits.startsWith("140")
  ) {
    return {
      kind: "140-promo",
      normalizedDisplay: trimmed,
      digitsOnly: digits,
      e164Candidate: `+91${without91}`,
      badgeLabel: "TRAI 140 Promotional Series",
      badgeTone: "warning",
      headline: "Registered Telemarketing / Promotional Caller",
      guidance:
        "140-series callers are commercial telemarketers (loans, insurance, credit card sales). Official police, RBI fraud desks, or courts NEVER call from 140 numbers.",
    };
  }

  const last10 = without91.length === 10 ? without91 : digits.length === 10 ? digits : null;
  if (last10 && /^[6-9]\d{9}$/.test(last10)) {
    const formatted = `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`;
    return {
      kind: "10-digit-mobile",
      normalizedDisplay: formatted,
      digitsOnly: digits,
      e164Candidate: `+91${last10}`,
      badgeLabel: "Personal 10-Digit Mobile",
      badgeTone: "warning",
      headline: "Standard Personal Mobile Number (+91)",
      guidance:
        "Real electricity boards, banks, TRAI, CBI, and police do NOT threaten disconnections or demand verification deposits from personal 10-digit mobile numbers.",
    };
  }

  if (digits.length >= 11 && !digits.startsWith("91")) {
    return {
      kind: "international",
      normalizedDisplay: trimmed,
      digitsOnly: digits,
      e164Candidate: `+${digits}`,
      badgeLabel: "International / Possible VoIP",
      badgeTone: "danger",
      headline: "Foreign Country Code / Overseas Routing",
      guidance:
        "High spoofing alert if someone using a non-+91 or VoIP number claims to be Indian Police, TRAI, FedEx Customs, or a local electricity/bank officer.",
    };
  }

  return {
    kind: "unknown",
    normalizedDisplay: trimmed,
    digitsOnly: digits,
    e164Candidate: digits.length >= 6 ? `+${digits}` : null,
    badgeLabel: "Unrecognized Format",
    badgeTone: "neutral",
    headline: "Non-Standard or Short Caller ID",
    guidance:
      "Inspect full context before answering or sharing any personal details. Legitimate entities never ask for remote apps or OTPs.",
  };
}

export function buildPhoneMatchCandidates(rawInput: string): string[] {
  const trimmed = rawInput.trim();
  const series = analyzePhoneFormatAndSeries(trimmed);
  const last10 =
    series.digitsOnly.length >= 10 ? series.digitsOnly.slice(-10) : null;
  const canonical =
    series.kind === "10-digit-mobile"
      ? series.normalizedDisplay
      : series.e164Candidate || trimmed;

  return Array.from(
    new Set(
      [
        canonical,
        trimmed,
        series.e164Candidate,
        ...(last10
          ? [
              last10,
              `+91${last10}`,
              `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`,
            ]
          : []),
      ].filter((val): val is string => Boolean(val && val.trim()))
    )
  );
}
