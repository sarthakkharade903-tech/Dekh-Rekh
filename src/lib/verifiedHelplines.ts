export interface VerifiedHelplineEntry {
  id: string;
  brand: string;
  patterns: RegExp[];
  officialNumbers: string[];
  officialDomain: string;
}

/**
 * Verified official Indian banking, payment, utility, and government helplines.
 * Used for UK-159-style "Safe Swap" guidance when fake customer-care scams are flagged.
 */
export const VERIFIED_INDIAN_HELPLINES: VerifiedHelplineEntry[] = [
  {
    id: "sbi",
    brand: "State Bank of India (SBI)",
    patterns: [/\bsbi\b/i, /\bstate bank\b/i, /\byono\b/i],
    officialNumbers: ["1800 1234", "1800 2100", "1800 11 2211"],
    officialDomain: "sbi.co.in",
  },
  {
    id: "hdfc",
    brand: "HDFC Bank",
    patterns: [/\bhdfc\b/i],
    officialNumbers: ["1800 1600", "1800 2600", "1800 202 6161"],
    officialDomain: "hdfcbank.com",
  },
  {
    id: "icici",
    brand: "ICICI Bank",
    patterns: [/\bicici\b/i, /\bimobile\b/i],
    officialNumbers: ["1800 210 0104", "1800 1080"],
    officialDomain: "icicibank.com",
  },
  {
    id: "axis",
    brand: "Axis Bank",
    patterns: [/\baxis\s*bank\b/i, /\baxis\b/i],
    officialNumbers: ["1800 4030", "1800 4080", "1800 103 5577"],
    officialDomain: "axis.bank.in",
  },
  {
    id: "npci",
    brand: "NPCI / BHIM UPI / DigiSaathi",
    patterns: [/\bnpci\b/i, /\bbhim\b/i, /\bdigisaathi\b/i, /\bupi\b/i],
    officialNumbers: ["1800 120 1740", "1800 891 3333"],
    officialDomain: "npci.org.in",
  },
  {
    id: "rbi",
    brand: "RBI Ombudsman",
    patterns: [/\brbi\b/i, /\breserve bank\b/i, /\bombudsman\b/i],
    officialNumbers: ["14448", "14440"],
    officialDomain: "cms.rbi.org.in",
  },
  {
    id: "uidai",
    brand: "UIDAI (Aadhaar)",
    patterns: [/\buidai\b/i, /\baadhaar\b/i],
    officialNumbers: ["1947"],
    officialDomain: "uidai.gov.in",
  },
  {
    id: "msedcl",
    brand: "MSEDCL (Mahavitaran)",
    patterns: [/\bmsedcl\b/i, /\bmahavitaran\b/i, /\bmseb\b/i],
    officialNumbers: ["1912", "19120", "1800 233 3435"],
    officialDomain: "mahadiscom.in",
  },
  {
    id: "cyber",
    brand: "National Cyber Crime Helpline",
    patterns: [/\bcyber\s*(crime|police|cell|helpline)\b/i, /\bi4c\b/i, /\bncrp\b/i],
    officialNumbers: ["1930"],
    officialDomain: "cybercrime.gov.in",
  },
];

const OFFICIAL_DIGITS_SET = new Set(
  VERIFIED_INDIAN_HELPLINES.flatMap((entry) =>
    entry.officialNumbers.map((num) => num.replace(/\D/g, ""))
  )
);

/**
 * Matches a brand mentioned in a suspected support/refund message and returns
 * its verified official helpline entry (if present in the registry).
 */
export function findVerifiedHelplineMatch(
  text: string
): VerifiedHelplineEntry | null {
  for (const entry of VERIFIED_INDIAN_HELPLINES) {
    if (entry.patterns.some((re) => re.test(text))) {
      return entry;
    }
  }
  return null;
}

/**
 * Returns true if the extracted digit sequence matches a known official toll-free
 * or statutory helpline number in our curated registry.
 */
export function isOfficialVerifiedNumber(rawDigits: string): boolean {
  const digits = rawDigits.replace(/\D/g, "");
  if (!digits) return false;
  const trimmed91 = digits.startsWith("91") && digits.length > 10 ? digits.slice(2) : digits;
  return OFFICIAL_DIGITS_SET.has(digits) || OFFICIAL_DIGITS_SET.has(trimmed91);
}
