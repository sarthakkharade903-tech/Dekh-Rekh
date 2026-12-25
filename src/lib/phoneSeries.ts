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
      badgeLabel: "TRAI 1600 Financial Series",
      badgeTone: "safe",
      headline: "TRAI-Regulated Banking & Financial Service Number",
      guidance:
        "India's 1600 series is reserved by TRAI for RBI/SEBI/IRDAI regulated banks, mutual funds, and insurers for legitimate service calls. Still never share any OTP or UPI PIN.",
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
      badgeLabel: "Indian 1800 / 1860 Toll-Free",
      badgeTone: "safe",
      headline: "Standard Indian Toll-Free / Customer Service Number",
      guidance:
        "1800/1860 prefixes are used by registered banks, utilities, and businesses for customer care. Still cross-check the exact number on your bank card or official .co.in/.gov.in site and never share OTP or PIN.",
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

  if (
    (trimmed.startsWith("+") && !trimmed.startsWith("+91")) ||
    (digits.length >= 11 && !digits.startsWith("91"))
  ) {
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
