import type {
  ExtractedEntities,
  RuleEngineResult,
  Stage4Verdict,
  ThreatIntelResult,
  ThreatSource,
} from "@/lib/threat-engine/types";
import type { Language, LocalizedText } from "@/types/unityvault";

export const UNKNOWN_CALLER_CATEGORY: LocalizedText = {
  en: "Unknown Caller",
  hi: "अज्ञात कॉलर",
  mr: "अनोळखी कॉलर",
};

export const UNKNOWN_CALLER_LABEL: LocalizedText = {
  en: "Unknown",
  hi: "अज्ञात",
  mr: "अनोळखी",
};

export const UNKNOWN_PRIVATE_BADGE: LocalizedText = {
  en: "Unknown • Private",
  hi: "अज्ञात • निजी",
  mr: "अनोळखी • खाजगी",
};

const UNKNOWN_CATEGORY_VALUES = new Set([
  "unknown caller",
  "अज्ञात कॉलर",
  "अनोळखी कॉलर",
]);

const UNKNOWN_TITLE_PREFIXES = [
  "unknown caller",
  "अज्ञात कॉलर",
  "अनोळखी कॉलर",
];

export function isUnknownCallerRecord(input: {
  scamCategory?: LocalizedText | string | null;
  title?: LocalizedText | string | null;
  isUnknownCaller?: boolean;
  decision?: string;
}): boolean {
  if (input.isUnknownCaller || input.decision === "analyzed_unknown") {
    return true;
  }
  const catCandidates =
    typeof input.scamCategory === "string"
      ? [input.scamCategory]
      : [input.scamCategory?.en, input.scamCategory?.hi, input.scamCategory?.mr];
  if (
    catCandidates.some(
      (c) => c && UNKNOWN_CATEGORY_VALUES.has(c.trim().toLowerCase())
    )
  ) {
    return true;
  }
  const titleCandidates =
    typeof input.title === "string"
      ? [input.title]
      : [input.title?.en, input.title?.hi, input.title?.mr];
  return titleCandidates.some((t) => {
    const normalized = t?.trim().toLowerCase();
    return Boolean(
      normalized &&
        UNKNOWN_TITLE_PREFIXES.some((prefix) => normalized.startsWith(prefix))
    );
  });
}

export function resolveMatchedTimelineItem<
  T extends { id: string; title: string; category?: string }
>(params: {
  threatId?: string | null;
  threatTitle?: string;
  timeline: T[];
}): T | undefined {
  const { threatId, threatTitle, timeline } = params;
  // When a specific item is requested by id or title, never fall back to another alert.
  if (threatId) {
    return timeline.find((t) => t.id === threatId);
  }
  if (threatTitle?.trim()) {
    const normalized = threatTitle.trim().toLowerCase();
    return timeline.find((t) => t.title.trim().toLowerCase() === normalized);
  }
  return timeline[0];
}

export function isSafetyBotUnknownCaller(params: {
  isUnknownCaller?: boolean;
  matchedItem?: { category?: string; title?: string } | null;
  threatTitle?: string;
}): boolean {
  if (params.isUnknownCaller === true) return true;
  if (params.isUnknownCaller === false) return false;
  return isUnknownCallerRecord({
    scamCategory: params.matchedItem?.category,
    title: params.matchedItem?.title ?? params.threatTitle,
  });
}

export function buildAskSafetyBotPrompt(params: {
  titleText: string;
  language: Language;
  isUnknown: boolean;
  mode?: "inspect" | "timeline";
}): string {
  const { titleText, language, isUnknown, mode = "inspect" } = params;
  if (isUnknown) {
    if (language === "hi") {
      return `"${titleText}" के बारे में बताएं — अज्ञात कॉलर का क्या मतलब है और मुझे क्या सावधानी रखनी चाहिए?`;
    }
    if (language === "mr") {
      return `"${titleText}" बद्दल सांगा — अनोळखी कॉलर म्हणजे काय आणि मी कोणती काळजी घ्यावी?`;
    }
    return `Tell me about "${titleText}" — what does Unknown mean and what should I do safely?`;
  }
  if (mode === "timeline") {
    if (language === "hi") {
      return `इस अलर्ट "${titleText}" के बारे में मुझे बताएं — क्या यह सुरक्षित है या मुझे सावधान रहना चाहिए?`;
    }
    if (language === "mr") {
      return `या अलर्टबद्दल "${titleText}" मला थोडक्यात सांगा — हे सुरक्षित आहे का आणि मी काय करावे?`;
    }
    return `Explain "${titleText}" briefly — why was it flagged and what should I do next?`;
  }
  if (language === "hi") {
    return `"${titleText}" क्यों खतरनाक है और मुझे अभी क्या करना चाहिए?`;
  }
  if (language === "mr") {
    return `"${titleText}" का धोकादायक आहे आणि मी आता काय करावे?`;
  }
  return `Explain why "${titleText}" is flagged and what I should do safely.`;
}

export function isBareUnknownMobileCheck(params: {
  source: ThreatSource;
  text?: string;
  explicitBarePhoneCheck?: boolean;
  hasAttachments: boolean;
  entities: ExtractedEntities;
  rules: RuleEngineResult;
  intel: ThreatIntelResult;
}): boolean {
  const {
    source,
    text,
    explicitBarePhoneCheck = false,
    hasAttachments,
    entities,
    rules,
    intel,
  } = params;
  if (source !== "call" || hasAttachments) return false;

  if (!explicitBarePhoneCheck) {
    const stripped = (text ?? "")
      .trim()
      .replace(/^incoming call check for number\s+/i, "")
      .trim();
    const isBarePhoneOnlyText =
      !stripped || /^[+\d\s\-()]{6,20}$/.test(stripped);
    if (!isBarePhoneOnlyText) return false;
  }

  if (
    entities.urls.length > 0 ||
    entities.upiLinks.length > 0 ||
    entities.apkNames.length > 0 ||
    entities.remoteApps.length > 0
  ) {
    return false;
  }

  if (
    entities.seriesFlags.length !== 1 ||
    entities.seriesFlags[0] !== "10-digit-mobile"
  ) {
    return false;
  }

  const hasEvidence =
    rules.ruleScore > 0 ||
    rules.hardFloor > 0 ||
    rules.hits.length > 0 ||
    intel.intelScore > 0 ||
    intel.hardFloor > 0 ||
    Boolean(intel.scamNumberMatch) ||
    intel.urlChecks.some((u) => u.isMalicious);

  return !hasEvidence;
}

export function buildUnknownCallerContent(firstPhone?: string): {
  title: LocalizedText;
  scamCategory: LocalizedText;
  ruleSignals: LocalizedText[];
  explanation: LocalizedText;
  recommendedActions: LocalizedText[];
  followUpQuestions: { en: string[]; hi: string[]; mr: string[] };
  voiceSummary: LocalizedText;
  aiContextSummary: string;
} {
  const label = firstPhone?.trim() || "this number";
  const title: LocalizedText = {
    en: "Unknown Caller — No Evidence Yet",
    hi: "अज्ञात कॉलर — कोई ठोस सबूत नहीं",
    mr: "अनोळखी कॉलर — कोणताही पुरावा नाही",
  };
  const explanation: LocalizedText = {
    en: `A plain 10-digit mobile number (${label}) alone is Unknown—there is not enough evidence to call it a scam or call it verified. Treat it cautiously and only raise alarm if the caller asks for OTP/PIN, money, remote apps, or impersonates an official.`,
    hi: `केवल 10-अंकीय मोबाइल नंबर (${label}) के आधार पर यह अज्ञात है—इसे ठग या सत्यापित कहने के लिए पर्याप्त सबूत नहीं है। सावधानी बरतें; यदि कॉलर OTP/PIN, पैसे, स्क्रीन-शेयरिंग ऐप मांगे या अधिकारी बनकर धमकाए तभी इसे खतरा मानें।`,
    mr: `फक्त १०-अंकी मोबाइल नंबरवरून (${label}) हा कॉलर अनोळखी आहे—याला फसवा किंवा सत्यापित म्हणण्यासाठी पुरेसा पुरावा नाही. सावध राहा; कॉलरने OTP/PIN, पैसे, रिमोट अ‍ॅप मागितल्यास किंवा अधिकारी असल्याचे सांगितल्यासच धोका माना.`,
  };
  const ruleSignals: LocalizedText[] = [
    {
      en: `No scam reports, VoIP flags, or suspicious context found for ${label} yet`,
      hi: `${label} के लिए अभी कोई स्कैम रिपोर्ट, VoIP संकेत या संदिग्ध संदेश नहीं मिला`,
      mr: `${label} साठी अद्याप कोणतीही फसवणूक तक्रार, VoIP संकेत किंवा संशयास्पद संदर्भ आढळला नाही`,
    },
    {
      en: "Standard 10-digit mobile format alone does not establish risk or identity",
      hi: "केवल सामान्य 10-अंकीय मोबाइल नंबर से जोखिम या पहचान तय नहीं होती",
      mr: "फक्त सामान्य १०-अंकी मोबाइल नंबरवरून धोका किंवा ओळख ठरत नाही",
    },
  ];
  const recommendedActions: LocalizedText[] = [
    {
      en: "Treat as an Unknown caller; answer only if expecting a call and never share OTP, UPI PIN, or passwords.",
      hi: "इसे अज्ञात कॉलर मानें; ज़रूरत हो तभी बात करें और OTP, UPI PIN या पासवर्ड कभी न बताएं।",
      mr: "हा अनोळखी कॉलर समजा; गरज असल्यासच बोला आणि OTP, UPI PIN किंवा पासवर्ड कधीही सांगू नका.",
    },
    {
      en: "If the caller makes threats or claims to be bank/police, hang up and re-check here with their message or recording.",
      hi: "यदि कॉलर धमकी दे या बैंक/पुलिस बनकर बात करे, तो फोन काट दें और संदेश या रिकॉर्डिंग के साथ दोबारा जांचें।",
      mr: "कॉलरने धमकी दिली किंवा बँक/पोलीस असल्याचे सांगितल्यास फोन बंद करा आणि मेसेज किंवा रेकॉर्डिंगसह पुन्हा तपासा.",
    },
  ];
  const followUpQuestions = {
    en: [
      `What should I ask to verify ${label} without sharing personal details?`,
      "When should I report an unknown mobile number as spam or scam?",
      "Could a legitimate bank or police officer call from a personal 10-digit number?",
    ],
    hi: [
      `निजी जानकारी दिए बिना ${label} की पहचान कैसे जांचें?`,
      "किसी अज्ञात मोबाइल नंबर की रिपोर्ट कब करनी चाहिए?",
      "क्या असली बैंक या पुलिस निजी 10-अंकीय नंबर से कॉल करते हैं?",
    ],
    mr: [
      `वैयक्तिक माहिती न देता ${label} ची ओळख कशी तपासावी?`,
      "अनोळखी मोबाइल नंबरची तक्रार कधी नोंदवावी?",
      "खरी बँक किंवा पोलीस खाजगी १०-अंकी नंबरवरून कॉल करतात का?",
    ],
  };
  const voiceSummary: LocalizedText = {
    en: `This number (${label}) is Unknown because there are no scam reports, VoIP flags, or suspicious messages attached to it yet. Answer cautiously and never share OTP, UPI PIN, or money.`,
    hi: `यह नंबर (${label}) अज्ञात है क्योंकि अभी तक इसके खिलाफ कोई स्कैम रिपोर्ट, VoIP संकेत या संदिग्ध संदेश नहीं मिला है। सावधानी से बात करें और कभी OTP, UPI PIN या पैसे न दें।`,
    mr: `हा नंबर (${label}) अनोळखी आहे कारण याबद्दल अद्याप कोणतीही फसवणूक तक्रार, VoIP संकेत किंवा संशयास्पद मेसेज आढळला नाही. सावधपणे बोला आणि OTP, UPI PIN किंवा पैसे कधीही देऊ नका.`,
  };

  return {
    title,
    scamCategory: UNKNOWN_CALLER_CATEGORY,
    ruleSignals,
    explanation,
    recommendedActions,
    followUpQuestions,
    voiceSummary,
    aiContextSummary: explanation.en.slice(0, 600),
  };
}

export function buildUnknownCallerVerdict(
  firstPhone?: string,
  provider: Stage4Verdict["provider"] = "deterministic-fallback"
): Stage4Verdict {
  const c = buildUnknownCallerContent(firstPhone);
  return {
    aiScore: 10,
    verdict: "unknown",
    title: c.title,
    scamCategory: c.scamCategory,
    ruleSignals: c.ruleSignals,
    explanation: c.explanation,
    recommendedActions: c.recommendedActions,
    followUpQuestions: c.followUpQuestions,
    usedFallback: provider === "deterministic-fallback",
    provider,
  };
}
