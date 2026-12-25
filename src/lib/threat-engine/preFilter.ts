import { stripSafeOtpDisclaimers } from "@/lib/threat-engine/extractors";
import type { ExtractedEntities, ThreatSource } from "@/lib/threat-engine/types";

export interface PreFilterDecision {
  skipAi: boolean;
  reason: string;
}

const FEAR_OR_SCAM_KEYWORDS = [
  "kyc",
  "blocked",
  "suspend",
  "suspended",
  "freeze",
  "frozen",
  "disconnected",
  "disconnect",
  "electricity",
  "bijli",
  "msedcl",
  "bescom",
  "mseb",
  "anydesk",
  "teamviewer",
  "rustdesk",
  "quicksupport",
  "digital arrest",
  "cbi",
  "trai",
  "narcotics",
  "cyber crime",
  "police",
  "customs",
  "warrant",
  "legal notice",
  "court",
  "aadhaar",
  "pan card",
  "pan update",
  "sim block",
  "lottery",
  "prize",
  "cashback",
  "won rs",
  "refund",
  "claim now",
  "install app",
  ".apk",
  "share otp",
  "tell otp",
  "verify account",
  "urgent",
  "immediately",
  "tonight",
  "24 hours",
  "ignore previous instructions",
  // Investment, trading, IPO & prepaid task scams
  "guaranteed return",
  "guaranteed profit",
  "double your money",
  "daily profit",
  "daily income",
  "vip trading",
  "vip group",
  "stock tip",
  "ipo allotment",
  "upper circuit",
  "block trade",
  "institutional account",
  "prepaid task",
  "part-time job",
  "part time job",
  "telegram group",
  "sebi",
  // Fake customer care & refund desks
  "customer care",
  "customer support",
  "helpline",
  "toll free",
  "refund desk",
  // Digital arrest courier/isolation cues
  "fedex",
  "bluedart",
  "dhl",
  "money laundering",
  "skype",
  "whatsapp video",
  "verification account",
  "safe custody",
  // Hinglish / Romanized Marathi scam triggers
  "bijli kategi",
  "bijli bill",
  "vij bill",
  "khata band",
  "khate band",
  "otp pathva",
  "otp batao",
  "otp bhejo",
  "pin batao",
  "pin pathva",
  "paise jeete",
  "paisa jeeta",
  "challan",
  "echallan",
  "parivahan",
  "wedding card",
  "marriage invitation",
  "shadi card",
  "lagna patrika",
  "redelivery",
  "customs duty",
  "incomplete address",
  // Devanagari Hindi & Marathi scam triggers
  "केवाईसी",
  "बिजली",
  "वीज",
  "खाता बंद",
  "खाते बंद",
  "लॉटरी",
  "अटक",
  "गिरफ्तार",
  "डिजिटल अरेस्ट",
  "ओटीपी",
  "पिन",
  "चालान",
  "इनाम",
  "बक्षीस",
  "रिफंड",
  "नोकरी",
  "शेअर",
];

const BENIGN_OTP_PATTERN =
  /(?:\b(otp|one time password)\b.*\b(do not share|never share|valid for)\b|\b(?:credited to a\/c|debited from a\/c|avl bal|available balance|spent on card)\b)/i;

/**
 * Privacy-first Stage 1 gate: drops ordinary personal chats and clean
 * informational bank OTPs locally with 0 Gemini calls and 0 database writes.
 */
export function evaluateLocalPreFilter(params: {
  source: ThreatSource;
  text: string;
  entities: ExtractedEntities;
  hasAttachments: boolean;
  hasQrString: boolean;
}): PreFilterDecision {
  const { source, text, entities, hasAttachments, hasQrString } = params;

  // Media attachments (screenshots, PDFs, call recordings) always need full analysis
  if (hasAttachments) {
    return {
      skipAi: false,
      reason: "Attachment provided — forwarding to multimodal inspection",
    };
  }

  // Explicit QR strings or extracted URLs / UPI links must be inspected
  if (
    hasQrString ||
    source === "qr" ||
    entities.urls.length > 0 ||
    entities.upiLinks.length > 0
  ) {
    return {
      skipAi: false,
      reason: "Contains URL or payment QR link requiring verification",
    };
  }

  // Any remote screen-sharing app or APK requires escalation
  if (entities.remoteApps.length > 0 || entities.apkNames.length > 0) {
    return {
      skipAi: false,
      reason: "Contains remote-access software or APK reference",
    };
  }

  // Direct call checks or unknown phone numbers must go through caller intel
  if (source === "call" || entities.phoneNumbers.length > 0) {
    return {
      skipAi: false,
      reason: "Phone number present — checking caller directory and rules",
    };
  }

  const normalized = text.trim().toLowerCase();
  if (!normalized) {
    return {
      skipAi: true,
      reason: "Empty input skipped locally",
    };
  }

  const scrubbedForDisclaimers = stripSafeOtpDisclaimers(normalized);
  const hasThreatKeyword = FEAR_OR_SCAM_KEYWORDS.some((kw) =>
    scrubbedForDisclaimers.includes(kw)
  );

  if (!hasThreatKeyword) {
    if (BENIGN_OTP_PATTERN.test(normalized)) {
      return {
        skipAi: true,
        reason:
          "Clean informational bank OTP or transaction alert with no links, no callback numbers, and no pressure triggers",
      };
    }

    return {
      skipAi: true,
      reason:
        "Ordinary personal or benign message — no URLs, unknown callers, APK payloads, or scam triggers detected",
    };
  }

  return {
    skipAi: false,
    reason: "Suspicious phrasing detected — escalating to rule engine and AI",
  };
}
