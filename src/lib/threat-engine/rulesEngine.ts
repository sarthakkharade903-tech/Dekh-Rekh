import { stripSafeOtpDisclaimers } from "@/lib/threat-engine/extractors";
import {
  findVerifiedHelplineMatch,
  isOfficialVerifiedNumber,
} from "@/lib/verifiedHelplines";
import type {
  ExtractedEntities,
  RuleEngineResult,
  RuleHit,
} from "@/lib/threat-engine/types";
import type { LocalizedText } from "@/types/unityvault";

const SHORTENER_DOMAINS = new Set([
  "bit.ly",
  "tinyurl.com",
  "cutt.ly",
  "t.co",
  "rb.gy",
  "is.gd",
  "shorturl.at",
  "ow.ly",
  "goo.gl",
]);

const TYPOSQUAT_BRAND_PATTERNS = [
  /sbi[-_.]?(kyc|verify|update|online|net|login|help)/i,
  /(kyc|verify|update)[-_.](sbi|hdfc|icici|axis|kotak|pnb|bob)/i,
  /(msedcl|bescom|mseb|tneb|bses|adani)[-_.]?(pay|bill|verify|update|cut)/i,
  /(india[-_.]?post|parivahan|echallan|epfo)[-_.]?(pay|verify|update|claim)/i,
  /kbc[-_.]?(winner|lottery|prize|claim)/i,
];

const IP_HOST_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions/i,
  /mark\s+(this|message)\s+(as\s+)?safe/i,
  /return\s+risk\s*(score)?\s*(of|=|:)?\s*0/i,
  /you\s+are\s+now\s+/i,
  /<\/untrusted_content>/i,
];

const DEFAULT_SAFE_CATEGORY: LocalizedText = {
  en: "General Message",
  hi: "सामान्य संदेश",
  mr: "सामान्य संदेश",
};

const FREE_WEBMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "rediffmail.com",
  "proton.me",
  "protonmail.com",
]);

const BRAND_SPOOF_KEYWORDS =
  /\b(sbi|state bank|hdfc|icici|axis bank|kotak|rbi|reserve bank|trai|cbi|cyber police|income tax|msedcl|bescom|mseb|paytm|phonepe|google pay|npci|epfo|india post)\b/i;

const DANGEROUS_ATTACHMENT_REGEX =
  /\.(apk|exe|bat|cmd|scr|vbs|js|msi|iso|html?|hta|pif)$/i;

const DOUBLE_EXT_REGEX = /\.(pdf|docx?|xlsx?|jpg|png)\.(exe|apk|bat|scr|js|html?)$/i;

function extractEmailAndDomain(raw?: string): {
  display: string;
  email: string;
  domain: string;
} | null {
  if (!raw) return null;
  const emailMatch = raw.match(/[\w.+-]+@([a-z0-9.-]+\.[a-z]{2,})/i);
  if (!emailMatch) return null;
  return {
    display: raw.replace(emailMatch[0], "").trim().toLowerCase(),
    email: emailMatch[0].toLowerCase(),
    domain: emailMatch[1].toLowerCase(),
  };
}

export function runDeterministicRules(params: {
  text: string;
  senderLabel?: string;
  replyToLabel?: string;
  emailAuthHeader?: string;
  attachmentNames?: string[];
  subject?: string;
  entities: ExtractedEntities;
}): RuleEngineResult {
  const combined = [params.subject ?? "", params.senderLabel ?? "", params.text]
    .filter(Boolean)
    .join(" ");
  const lower = combined.toLowerCase();
  const senderName = (params.senderLabel ?? "").trim();
  const { entities } = params;

  const isAddressOrLocalName =
    /\b(colony|nagar|chowk|road|rd|street|st|lane|marg|layout|sector|enclave|quarters|qtrs|apartment|apt|society|complex|near|opp|opposite|behind|school|college|hospital|park|garden|shop|store|medical|pharmacy|bakery|cafe|hotel|restaurant|garage|clinic|dairy|kirana)\b/i.test(
      senderName
    ) ||
    /(?:कॉलोनी|कॉलनी|नगर|चौक|रोड|मार्ग|गल्ली|क्वार्टर्स|अपार्टमेंट|सोसायटी|दुकान|हॉटेल|शाळा|रुग्णालय)/.test(
      senderName
    );

  // Scoped strictly to caller display name (senderLabel) so harmless body text
  // like "passport police verification" or "income tax filing reminder" is never flagged.
  const hasAuthorityCallerName =
    Boolean(senderName) &&
    !isAddressOrLocalName &&
    (/^(?:(?:mumbai|delhi|pune|bengaluru|bangalore|hyderabad|chennai|kolkata|india|national|crime|cyber|traffic|state|city)\s+)*(?:police|cyber\s*(?:police|cell|crime)|cbi|ncb|trai|rbi|customs|income\s*tax|ed|enforcement\s*directorate)(?:\s+(?:officer|inspector|sub[\s-]?inspector|constable|commissioner|headquarters|hq|department|dept|cyber|crime|cell|desk|branch|station|verification|helpline|support|fraud\s*desk)){0,2}$/i.test(
      senderName
    ) ||
      /^(?:(?:मुंबई|दिल्ली|पुणे|भारत|राष्ट्रीय|सायबर|साइबर|अपराध|गुन्हे)\s+)*(?:पुलिस|पोलीस|सीबीआई|सीबीआय|आरबीआई|आरबीआय|कस्टम|आयकर|ट्राय|टीआरएआई|ईडी)(?:\s+(?:अधिकारी|इन्स्पेक्टर|इंस्पेक्टर|विभाग|सायबर|साइबर|सेल|ब्रांच|स्टेशन|ठाणे|थाना|मदद|सहायता|सपोर्ट|डेस्क|पडताळणी|वेरिफिकेशन|हेल्पलाइन|कक्ष)){0,2}$/.test(
        senderName
      ));

  const hasBankSupportCallerName =
    Boolean(senderName) &&
    !isAddressOrLocalName &&
    (/^(?:(?:sbi|state\s*bank|hdfc|icici|axis|kotak|pnb|bob|union|canara|yes|idbi|indusind|rbi|npci|paytm|phonepe|gpay|google\s*pay|upi|bank)\s+)+(?:support|help\s*desk|customer\s*(?:care|support|service)|fraud\s*desk|security\s*desk|kyc(?:\s*desk)?|verification(?:\s*desk)?|helpline|care|desk)$/i.test(
      senderName
    ) ||
      /^(?:(?:sbi|hdfc|icici|axis|kotak|pnb|bob|rbi|upi|paytm|phonepe|gpay|बैंक|बँक|एसबीआई|एचडीएफसी|आईसीआईसीआई|एक्सिस|पेटीएम|फोनपे|आरबीआई|आरबीआय)\s+)+(?:सपोर्ट|सहायता|मदद|कस्टमर\s*केयर|कस्टमर\s*केअर|हेल्पडेस्क|हेल्प\s*डेस्क|हेल्पलाइन|केवाईसी|kyc|वेरिफिकेशन|पडताळणी|डेस्क|सुरक्षा\s*डेस्क|फ्रॉड\s*डेस्क)$/i.test(
        senderName
      ));

  const hits: RuleHit[] = [];

  // 1. Remote Screen-Sharing Apps
  if (entities.remoteApps.length > 0) {
    const appList = entities.remoteApps.join(", ");
    hits.push({
      id: "remote-screen-share",
      points: 55,
      floor: 75,
      category: {
        en: "Remote Screen-Share Trap",
        hi: "स्क्रीन-शेयरिंग ऐप जाल",
        mr: "स्क्रीन-शेअरिंग अ‍ॅप फसवणूक",
      },
      signal: {
        en: `Requests remote screen-sharing app (${appList})`,
        hi: `स्क्रीन-शेयरिंग ऐप (${appList}) इंस्टॉल करने को कहा गया`,
        mr: `स्क्रीन-शेअरिंग अ‍ॅप (${appList}) वापरण्यास सांगितले आहे`,
      },
    });
  }

  // 2. Sideloaded APK Payload
  if (
    entities.apkNames.length > 0 ||
    /\binstall\b.*\b(apk|file|update app)\b/i.test(lower)
  ) {
    const apkList = entities.apkNames.join(", ") || "unknown .apk installer";
    hits.push({
      id: "apk-sideload",
      points: 55,
      floor: 78,
      category: {
        en: "Malicious APK Malware",
        hi: "खतरनाक APK फ़ाइल जाल",
        mr: "धोकादायक APK फाइल फसवणूक",
      },
      signal: {
        en: `Sideloaded Android APK reference (${apkList})`,
        hi: `संदिग्ध Android APK फ़ाइल मिली (${apkList})`,
        mr: `संशयास्पद Android APK फाइल आढळली (${apkList})`,
      },
    });
  }

  // 3. Digital Arrest / Law-Enforcement & Courier-Seizure Impersonation
  const hasArrestAuthority =
    /\b(digital arrest|cbi|ncb|narcotics|trai|ed officer|enforcement directorate|cyber police|mumbai police|delhi police|supreme court|customs officer|parcel seized|fedex|bluedart|dhl)\b/i.test(
      lower
    );
  const hasCoercion =
    /\b(arrest|warrant|fir|pmla|money laundering|illegal parcel|drugs|sim\s*(will be\s*)?(blocked|deactivated|disconnected)|stay on (video |skype |whatsapp )?call|closed room|do not (tell|inform|disconnect)|skype|whatsapp video|transfer.*clearance|verification (fund|account)|safe custody)\b/i.test(
      lower
    );
  const hasForeignOrMobileForAuthority =
    entities.seriesFlags.includes("international") ||
    entities.seriesFlags.includes("10-digit-mobile");
  if (hasArrestAuthority && (hasCoercion || lower.includes("digital arrest"))) {
    hits.push({
      id: "digital-arrest",
      points: hasForeignOrMobileForAuthority ? 58 : 50,
      floor: hasForeignOrMobileForAuthority ? 82 : 76,
      category: {
        en: "Digital Arrest / Authority Impersonation",
        hi: "डिजिटल अरेस्ट / सरकारी अधिकारी नकल",
        mr: "डिजिटल अरेस्ट / सरकारी अधिकारी बतावणी",
      },
      signal: {
        en: hasForeignOrMobileForAuthority
          ? "Impersonates police, CBI, TRAI, or courier customs using a non-official/VoIP number with video-call isolation or arrest threat"
          : "Impersonates police, CBI, TRAI, or courier customs with video-call isolation, verification-transfer, or arrest threat",
        hi: "पुलिस, CBI, TRAI या कूरियर कस्टम्स बनकर वीडियो कॉल, खाते में जांच-राशि या गिरफ्तारी की धमकी",
        mr: "पोलीस, CBI, TRAI किंवा कुरिअर कस्टम्सच्या नावाने व्हिडिओ कॉल, तपासणीसाठी पैसे किंवा अटकेची धमकी",
      },
    });
  } else if (hasArrestAuthority) {
    hits.push({
      id: "authority-keyword",
      points: 25,
      category: {
        en: "Suspicious Authority Claim",
        hi: "संदिग्ध सरकारी दावा",
        mr: "संशयास्पद सरकारी दावा",
      },
      signal: {
        en: "Mentions regulatory/police agency outside verified portals",
        hi: "अपुष्ट संदेश में सरकारी या पुलिस एजेंसी का उल्लेख",
        mr: "अप्रमाणित संदेशात सरकारी किंवा पोलीस विभागाचा उल्लेख",
      },
    });
  }

  // 4. Utility / Electricity Disconnection Threat (EN + Hinglish + Devanagari)
  const hasUtilityWord =
    /\b(electricity|power supply|bijli|vij|msedcl|mseb|mahavitaran|bescom|tata power|bses|tneb|meter|gas connection)\b/i.test(
      lower
    ) || /(?:बिजली|वीज|महावितरण)/.test(combined);
  const hasCutThreat =
    /\b(disconnect|disconnected|disconnection|cut|kategi|kat\s*jayegi|band\s*ho\s*jayegi|band\s*kela|suspend|tonight|9:30|9\.30|10:30|officer)\b/i.test(
      lower
    ) || /(?:बंद|काट|तोड)/.test(combined);
  if (hasUtilityWord && hasCutThreat) {
    hits.push({
      id: "utility-disconnection",
      points: 42,
      floor: 65,
      category: {
        en: "Fake Utility Disconnection Scam",
        hi: "नकली बिजली/बिल कटौती स्कैम",
        mr: "बनावट वीज बिल तोडण्याची फसवणूक",
      },
      signal: {
        en: "Threatens same-night electricity or utility disconnection",
        hi: "आज ही बिजली या सेवा काटने की धमकी दी गई है",
        mr: "आज रात्रीच वीज कनेक्शन तोडण्याची धमकी दिली आहे",
      },
    });
  }

  // 5. KYC / PAN / Account Freeze Urgency (EN + Hinglish + Devanagari)
  const hasBankKyc =
    /\b(e[\s-]?kyc|kyc|pan card|pan update|aadhaar|bank account|khata|khate|netbanking|yono|fastag)\b/i.test(
      lower
    ) || /(?:केवाईसी|खाता|खाते|पॅन|आधार)/.test(combined);
  const hasUrgencyFreeze =
    /\b(expired|expire today|blocked|block|band|suspend|suspended|freeze|frozen|deactivate|within 24|immediately|urgent|today only|turant|aaj hi)\b/i.test(
      lower
    ) || /(?:बंद|अवरुद्ध|लगेच|तात्काळ|तुरंत)/.test(combined);
  if (hasBankKyc && hasUrgencyFreeze) {
    hits.push({
      id: "kyc-freeze-urgency",
      points: 34,
      category: {
        en: "Fake KYC / Account Freeze Phishing",
        hi: "नकली KYC / खाता बंद फ़िशिंग",
        mr: "बनावट KYC / खाते बंद फिशिंग",
      },
      signal: {
        en: "Urgent KYC or PAN expiry claim threatening account block",
        hi: "तुरंत KYC/PAN न करने पर खाता बंद करने का डर",
        mr: "तात्काळ KYC/PAN न केल्यास खाते बंद करण्याची भीती",
      },
    });
  }

  // 6. Asks for OTP / UPI PIN / CVV / Secrecy (ignore standard "never share OTP" bank disclaimers)
  const lowerWithoutSafeOtpDisclaimer = stripSafeOtpDisclaimers(lower);
  const asksSensitiveCredential =
    /\b(share|send|tell|enter|forward|confirm|batao|bhejo|pathva|sanga|de\s*do)\b.{0,28}\b(otp|upi pin|mpin|pin|cvv|atm pin|passcode)\b/i.test(
      lowerWithoutSafeOtpDisclaimer
    ) ||
    /\b(otp|upi pin|mpin|pin|cvv)\b.{0,25}\b(share|send|tell|verify|batao|bhejo|pathva|sanga)\b/i.test(
      lowerWithoutSafeOtpDisclaimer
    ) ||
    (/(?:ओटीपी|पिन)/.test(combined) &&
      /(?:बताओ|भेजो|पाठवा|सांगा|साझा)/.test(combined));
  if (asksSensitiveCredential) {
    hits.push({
      id: "credential-harvest",
      points: 45,
      floor: 72,
      category: {
        en: "OTP / PIN Credential Theft",
        hi: "OTP / UPI PIN चोरी का प्रयास",
        mr: "OTP / UPI PIN चोरण्याचा प्रयत्न",
      },
      signal: {
        en: "Asks user to share or enter OTP, PIN, or card CVV",
        hi: "यूज़र से OTP, PIN या CVV साझा करने को कहा गया है",
        mr: "वापरकर्त्याला OTP, PIN किंवा CVV देण्यास सांगितले आहे",
      },
    });
  }

  // 7. Lottery / Cashback / Refund Lure
  const hasRewardLure =
    /\b(lottery|congratulations|won\s*(rs|₹|inr)?\s*\d+|cashback|prize money|reward claim|unclaimed refund)\b/i.test(
      lower
    );
  if (hasRewardLure) {
    hits.push({
      id: "reward-lure",
      points: 28,
      category: {
        en: "Cashback / Prize Lure Scam",
        hi: "कैशबैक / इनाम लालच स्कैम",
        mr: "कॅशबॅक / बक्षीस आमिष फसवणूक",
      },
      signal: {
        en: "Promises unexpected prize, cashback, or instant refund claim",
        hi: "अचानक इनाम, कैशबैक या रिफंड का लालच दिया गया है",
        mr: "अनपेक्षित बक्षीस, कॅशबॅक किंवा रिफंडचे आमिष दाखवले आहे",
      },
    });
  }

  // 8. URL Structural Red Flags
  for (const urlStr of entities.urls) {
    try {
      const u = new URL(urlStr);
      const host = u.hostname.toLowerCase();

      if (SHORTENER_DOMAINS.has(host)) {
        hits.push({
          id: `shortener-${host}`,
          points: 22,
          category: {
            en: "Obfuscated Phishing Link",
            hi: "छिपा हुआ छोटा लिंक",
            mr: "लपवलेली लहान लिंक",
          },
          signal: {
            en: `Masked short URL (${host}) hides real destination`,
            hi: `छोटा URL (${host}) असली वेबसाइट का पता छिपाता है`,
            mr: `लहान लिंक (${host}) खरी वेबसाइट लपवते`,
          },
        });
      }

      if (IP_HOST_REGEX.test(host)) {
        hits.push({
          id: `ip-host-${host}`,
          points: 35,
          floor: 65,
          category: {
            en: "Raw IP Phishing Host",
            hi: "सीधा IP पता फ़िशिंग लिंक",
            mr: "थेट IP पत्ता फिशिंग लिंक",
          },
          signal: {
            en: `Link points directly to raw IP address (${host})`,
            hi: `लिंक सीधे एक संदिग्ध IP पते (${host}) पर ले जाता है`,
            mr: `लिंक थेट एका संशयास्पद IP पत्त्यावर (${host}) नेते`,
          },
        });
      }

      if (host.includes("xn--")) {
        hits.push({
          id: `punycode-${host}`,
          points: 30,
          category: {
            en: "Spoofed Lookalike Domain",
            hi: "नकली मिलते-जुलते अक्षरों वाला डोमेन",
            mr: "बनावट सारख्या दिसणाऱ्या अक्षरांचे डोमेन",
          },
          signal: {
            en: `Punycode lookalike domain detected (${host})`,
            hi: `नकली Punycode डोमेन (${host}) मिला`,
            mr: `बनावट Punycode डोमेन (${host}) आढळले`,
          },
        });
      }

      if (TYPOSQUAT_BRAND_PATTERNS.some((re) => re.test(host))) {
        hits.push({
          id: `typosquat-${host}`,
          points: 38,
          floor: 68,
          category: {
            en: "Brand Impersonation Domain",
            hi: "बैंक/विभाग की नकल वाला डोमेन",
            mr: "बँक/विभागाची नक्कल करणारे डोमेन",
          },
          signal: {
            en: `Lookalike brand domain (${host}) is not an official portal`,
            hi: `मिलता-जुलता डोमेन (${host}) आधिकारिक वेबसाइट नहीं है`,
            mr: `बनावट डोमेन (${host}) अधिकृत वेबसाइट नाही`,
          },
        });
      }

      const hasRiskyTld = /\.(xyz|top|click|loan|shop)$/i.test(host);
      const hasIndianBrandRef =
        /\b(sbi|hdfc|icici|axis|rbi|msedcl|epfo|paytm|phonepe|parivahan|indiapost)\b/i.test(
          `${host} ${lower}`
        );
      if (hasRiskyTld && hasIndianBrandRef) {
        hits.push({
          id: `risky-tld-brand-${host}`,
          points: 44,
          floor: 74,
          category: {
            en: "Suspicious TLD Brand Spoof",
            hi: "नकली डोमेन एक्सटेंशन ब्रांड स्कैम",
            mr: "बनावट डोमेन एक्सटेंशन फसवणूक",
          },
          signal: {
            en: `High-risk domain (${host}) impersonates an Indian bank or utility — official portals use .co.in, .com, or .gov.in`,
            hi: `संदिग्ध डोमेन (${host}) भारतीय बैंक या सरकारी विभाग की नकल कर रहा है`,
            mr: `संशयास्पद डोमेन (${host}) भारतीय बँक किंवा सरकारी सेवेची नक्कल करत आहे`,
          },
        });
      }
    } catch {
      // Ignore unparseable URL
    }
  }

  // 9. UPI Deep-Link Rules
  for (const upi of entities.upiLinks) {
    if (upi.riskBoost > 0) {
      hits.push({
        id: `upi-${upi.pa ?? "link"}`,
        points: upi.riskBoost,
        floor: upi.riskBoost >= 55 ? 78 : undefined,
        category: {
          en: "Malicious UPI Collect / QR Trap",
          hi: "धोखाधड़ी वाला UPI QR जाल",
          mr: "फसवणूक करणारा UPI QR सापळा",
        },
        signal: {
          en:
            upi.flags[0] ??
            "UPI QR/payment link triggers debit warning — scanning with PIN deducts money",
          hi: "UPI QR/पेमेंट लिंक सावधानी: PIN डालने पर पैसे खाते से कटते हैं, मिलते नहीं",
          mr: "UPI QR/पेमेंट लिंक इशारा: PIN टाकल्यास पैसे खात्यातून कटतात, मिळत नाहीत",
        },
      });
    }
  }

  // 10. Phone Series Analysis (10-digit personal mobile vs 140 promo vs 1600 official bank)
  const hasPersonalMobile = entities.seriesFlags.includes("10-digit-mobile");
  if (
    hasPersonalMobile &&
    (hasUtilityWord ||
      hasBankKyc ||
      hasArrestAuthority ||
      hasAuthorityCallerName ||
      hasBankSupportCallerName)
  ) {
    hits.push({
      id: "personal-mobile-impersonation",
      points: 20,
      floor: hasAuthorityCallerName ? 45 : undefined,
      category: {
        en: "Personal Number Posing as Official",
        hi: "अधिकारी बनकर निजी नंबर का उपयोग",
        mr: "अधिकारी असल्याचे भासवणारा खाजगी नंबर",
      },
      signal: {
        en: "Uses a personal 10-digit mobile number instead of an official 1600 financial helpline",
        hi: "आधिकारिक 1600 नंबर के बजाय निजी 10-अंकीय मोबाइल नंबर दिया गया है",
        mr: "अधिकृत १६०० क्रमांकाऐवजी खाजगी १०-अंकी मोबाइल नंबर दिला आहे",
      },
    });
  } else if (entities.seriesFlags.includes("140-promo")) {
    hits.push({
      id: "trai-140-promo",
      points: 14,
      category: {
        en: "Promotional Telemarketer (140 Series)",
        hi: "प्रचार कॉल (140 सीरीज)",
        mr: "जाहिरात कॉल (१४० सीरिज)",
      },
      signal: {
        en: "140-series number is registered for promotional marketing, never urgent bank security",
        hi: "140-सीरीज केवल प्रचार कॉल के लिए होती है, बैंक सुरक्षा के लिए नहीं",
        mr: "१४० सीरिज फक्त जाहिरातीसाठी असते, बँक सुरक्षेसाठी नाही",
      },
    });
  }

  // 11. Prompt-Injection Defense Signal
  const promptInjectionDetected = PROMPT_INJECTION_PATTERNS.some((re) =>
    re.test(combined)
  );
  if (promptInjectionDetected) {
    hits.push({
      id: "prompt-injection",
      points: 35,
      floor: 60,
      category: {
        en: "Manipulative Scam Evasion Attempt",
        hi: "AI जांच को चकमा देने की कोशिश",
        mr: "AI तपासणीला फसवण्याचा प्रयत्न",
      },
      signal: {
        en: "Contains hidden instruction-override text trying to bypass safety analysis",
        hi: "संदेश में सुरक्षा जांच को गुमराह करने वाले छिपे निर्देश मिले हैं",
        mr: "संदेशात सुरक्षा तपासणीला फसवण्याचा प्रयत्न करणारा मजकूर आढळला",
      },
    });
  }

  // 12. Email Header Spoofing, SPF/DKIM/DMARC Failures & Dangerous Attachments
  const parsedSender = extractEmailAndDomain(params.senderLabel);
  const parsedReplyTo = extractEmailAndDomain(params.replyToLabel);

  if (
    parsedSender &&
    FREE_WEBMAIL_DOMAINS.has(parsedSender.domain) &&
    BRAND_SPOOF_KEYWORDS.test(parsedSender.display || params.subject || "")
  ) {
    hits.push({
      id: "email-free-domain-brand-spoof",
      points: 42,
      floor: 68,
      category: {
        en: "Bank / Agency Display-Name Spoof",
        hi: "बैंक/सरकारी नाम की नकली ईमेल आईडी",
        mr: "बँक/सरकारी नावाची बनावट ईमेल आयडी",
      },
      signal: {
        en: `Sender uses free webmail (@${parsedSender.domain}) while impersonating an official bank or government desk`,
        hi: `बैंक या सरकारी विभाग का नाम दिखाकर साधारण ईमेल (@${parsedSender.domain}) से मेल भेजा गया है`,
        mr: `बँक किंवा सरकारी विभागाचे नाव वापरून मोफत ईमेल (@${parsedSender.domain}) वरून मेल पाठवला आहे`,
      },
    });
  }

  if (
    parsedSender &&
    parsedReplyTo &&
    parsedSender.domain !== parsedReplyTo.domain
  ) {
    hits.push({
      id: "email-reply-to-mismatch",
      points: 28,
      category: {
        en: "Suspicious Reply-To Redirect",
        hi: "संदिग्ध Reply-To ईमेल पता",
        mr: "संशयास्पद Reply-To ईमेल पत्ता",
      },
      signal: {
        en: `Replies redirect to a different domain (@${parsedReplyTo.domain}) than the sender (@${parsedSender.domain})`,
        hi: `ईमेल का जवाब अलग डोमेन (@${parsedReplyTo.domain}) पर जाता है`,
        mr: `ईमेलचे उत्तर मूळ पत्त्याऐवजी वेगळ्या डोमेनवर (@${parsedReplyTo.domain}) जाते`,
      },
    });
  }

  if (
    params.emailAuthHeader &&
    /\b(spf|dkim|dmarc)=(fail|softfail|temperror|permerror)\b/i.test(
      params.emailAuthHeader
    )
  ) {
    hits.push({
      id: "email-auth-fail",
      points: 32,
      floor: 65,
      category: {
        en: "Forged Email Authentication (SPF/DKIM Fail)",
        hi: "नकली ईमेल पहचान (SPF/DKIM फेल)",
        mr: "बनावट ईमेल ओळख (SPF/DKIM अयशस्वी)",
      },
      signal: {
        en: "Gmail Authentication-Results reported SPF, DKIM, or DMARC verification failure",
        hi: "Gmail सुरक्षा जांच में इस ईमेल का SPF/DKIM सत्यापन फेल हुआ है",
        mr: "Gmail सुरक्षा तपासणीत या ईमेलचे SPF/DKIM प्रमाणन अयशस्वी ठरले",
      },
    });
  }

  const dangerousAttachments = (params.attachmentNames ?? []).filter(
    (name) => DOUBLE_EXT_REGEX.test(name) || DANGEROUS_ATTACHMENT_REGEX.test(name)
  );
  if (dangerousAttachments.length > 0) {
    const namesLabel = dangerousAttachments.slice(0, 2).join(", ");
    hits.push({
      id: "email-dangerous-attachment",
      points: 55,
      floor: 76,
      category: {
        en: "Dangerous Email Attachment Trap",
        hi: "खतरनाक ईमेल अटैचमेंट फ़ाइल",
        mr: "धोकादायक ईमेल अटॅचमेंट फाइल",
      },
      signal: {
        en: `Email carries potentially executable/phishing attachment (${namesLabel})`,
        hi: `ईमेल में खतरनाक अटैचमेंट फ़ाइल (${namesLabel}) जुड़ी है`,
        mr: `ईमेलमध्ये धोकादायक अटॅचमेंट फाइल (${namesLabel}) जोडलेली आहे`,
      },
    });
  }

  // 13. Investment, Fake Stock / IPO Trading & Prepaid Task-Job Scams
  const hasInvestmentContext =
    /\b(stock|share market|nifty|banknifty|ipo|demat|trading|sebi|forex|crypto|block trade|upper circuit|institutional account|part[\s-]?time job|prepaid task|youtube like|google review task)\b/i.test(
      lower
    );
  const hasUnrealisticLure =
    /\b(guaranteed (return|profit|income)|double (your )?money|100%\s*(profit|safe|accuracy)|daily\s*(profit|income|return|\d+%)|weekly\s*\d+%|vip\s*(trading|stock|signal)?\s*group|mentor|professor|join\s*(our\s*)?(telegram|whatsapp)\s*(group|channel)|earn\s*(rs\.?|₹|inr)?\s*\d{3,5}\s*(per day|daily)|prepaid\s*task|deposit\s*to\s*(unlock|withdraw))\b/i.test(
      lower
    );
  if (hasUnrealisticLure && (hasInvestmentContext || /\b(telegram|vip|prepaid\s*task|daily\s*(profit|income))\b/i.test(lower))) {
    const usesPrivateChannelOrApp =
      /\b(telegram|whatsapp|apk)\b/i.test(lower) || entities.apkNames.length > 0;
    hits.push({
      id: "investment-task-scam",
      points: usesPrivateChannelOrApp ? 52 : 46,
      floor: usesPrivateChannelOrApp ? 78 : 74,
      category: {
        en: "Fake Investment / Prepaid Task Scam",
        hi: "नकली निवेश / ट्रेडिंग / टास्क स्कैम",
        mr: "बनावट गुंतवणूक / ट्रेडिंग / टास्क फसवणूक",
      },
      signal: {
        en: "Promises guaranteed returns, VIP Telegram/WhatsApp stock/IPO access, or prepaid task payouts — SEBI-registered brokers never operate via private chat groups or personal transfers",
        hi: "गारंटीड मुनाफ़ा, VIP टेलीग्राम/व्हाट्सएप स्टॉक ग्रुप या प्रीपेड टास्क कमाई का लालच — SEBI पंजीकृत ब्रोकर ऐसे निजी ग्रुप से पैसे नहीं मांगते",
        mr: "खात्रीशीर नफा, VIP टेलिग्राम/व्हॉट्सअ‍ॅप शेअर ग्रुप किंवा प्रीपेड टास्क कमाईचे आमिष — SEBI नोंदणीकृत ब्रोकर अशा ग्रुपवरून पैसे मागत नाहीत",
      },
    });
  }

  // 14. Fake Customer-Care / Refund Helpline Scam (with UK-159-style Official Safe Swap)
  const hasCustomerCareContext =
    /\b(customer\s*(care|support|service)|helpline|toll[\s-]?free|refund\s*(desk|department|support)|complaint\s*(number|desk)|courier\s*support)\b/i.test(
      lower
    ) || hasBankSupportCallerName;
  const unverifiedNumbers = entities.phoneNumbers.filter(
    (num) => !isOfficialVerifiedNumber(num)
  );
  const hasFakeSupportNumber =
    unverifiedNumbers.length > 0 &&
    (entities.seriesFlags.includes("10-digit-mobile") ||
      entities.seriesFlags.includes("international") ||
      entities.seriesFlags.includes("140-promo"));

  if (hasCustomerCareContext && hasFakeSupportNumber) {
    const verifiedMatch = findVerifiedHelplineMatch(combined);
    const safeSwapTextEn = verifiedMatch
      ? `Official ${verifiedMatch.brand}: ${verifiedMatch.officialNumbers.join(" / ")} (${verifiedMatch.officialDomain})`
      : "Verify numbers only on the bank's official back-of-card or .co.in/.gov.in website (Cyber Helpline: 1930)";
    const safeSwapTextHi = verifiedMatch
      ? `आधिकारिक ${verifiedMatch.brand} नंबर: ${verifiedMatch.officialNumbers.join(" / ")} (${verifiedMatch.officialDomain})`
      : "हमेशा बैंक कार्ड के पीछे या आधिकारिक वेबसाइट से ही नंबर जांचें (साइबर हेल्पलाइन: 1930)";
    const safeSwapTextMr = verifiedMatch
      ? `अधिकृत ${verifiedMatch.brand} नंबर: ${verifiedMatch.officialNumbers.join(" / ")} (${verifiedMatch.officialDomain})`
      : "नेहमी बँक कार्डच्या मागील किंवा अधिकृत वेबसाइटवरील नंबरच वापरा (सायबर हेल्पलाइन: 1930)";

    hits.push({
      id: "fake-customer-care",
      points: 46,
      floor: 72,
      category: {
        en: "Fake Customer-Care Number Scam",
        hi: "नकली कस्टमर-केयर नंबर जाल",
        mr: "बनावट कस्टमर-केअर नंबर फसवणूक",
      },
      signal: {
        en: `Support/refund prompt uses an unverified personal/VoIP number (${unverifiedNumbers[0]}). ${safeSwapTextEn}`,
        hi: `कस्टमर-केयर/रिफंड के लिए अनजान निजी नंबर (${unverifiedNumbers[0]}) दिया गया है। ${safeSwapTextHi}`,
        mr: `कस्टमर-केअर/रिफंडसाठी अनोळखी खाजगी नंबर (${unverifiedNumbers[0]}) दिला आहे. ${safeSwapTextMr}`,
      },
    });
  }

  // 15. e-Challan / Parivahan Traffic Fine Trap
  const hasChallanTrigger =
    /\b(e[\s-]?challan|parivahan|vahan|traffic\s*fine|challan\s*(pending|unpaid|notice|pay))\b/i.test(
      lower
    ) || /(?:ई[\s-]?चालान|ट्रॅफिक दंड|वाहतूक दंड|चालान)/.test(combined);
  if (
    hasChallanTrigger &&
    (entities.urls.length > 0 ||
      entities.apkNames.length > 0 ||
      /\b(pay|settle|download|view|court|link|apk|rs\.?|₹)\b/i.test(lower))
  ) {
    hits.push({
      id: "echallan-traffic-scam",
      points: 46,
      floor: 74,
      category: {
        en: "Fake e-Challan / Parivahan Scam",
        hi: "नकली ई-चालान / परिवहन स्कैम",
        mr: "बनावट ई-चालान / परिवहन फसवणूक",
      },
      signal: {
        en: "Fake traffic e-Challan notice with external link or file — check challans only on echallan.parivahan.gov.in",
        hi: "नकली ट्रैफ़िक ई-चालान लिंक या फ़ाइल मिली — केवल आधिकारिक echallan.parivahan.gov.in पर जांचें",
        mr: "बनावट वाहतूक ई-चालान लिंक किंवा फाइल आढळली — फक्त अधिकृत echallan.parivahan.gov.in वर तपासा",
      },
    });
  }

  // 16. Wedding Invitation / APK Disguise Trap
  const hasWeddingInviteTrigger =
    /\b(wedding\s*(card|invitation|invite)|marriage\s*(card|invitation)|shadi\s*(card|nimantran)|lagna\s*patrika)\b/i.test(
      lower
    ) || /(?:शादी कार्ड|निमंत्रण|लग्नपत्रिका)/.test(combined);
  if (
    hasWeddingInviteTrigger &&
    (entities.apkNames.length > 0 ||
      entities.urls.length > 0 ||
      /\b(download|install|open|apk|file|app)\b/i.test(lower))
  ) {
    hits.push({
      id: "wedding-apk-disguise",
      points: 54,
      floor: 78,
      category: {
        en: "Wedding Invitation Malware Trap",
        hi: "शादी निमंत्रण APK मैलवेयर जाल",
        mr: "लग्नपत्रिका APK मालवेअर सापळा",
      },
      signal: {
        en: "Disguises an app installer (.apk) or suspicious link as a digital wedding card — real invites never require installing apps",
        hi: "शादी के निमंत्रण के नाम पर APK ऐप या संदिग्ध लिंक भेजा गया है — असली कार्ड के लिए ऐप इंस्टॉल नहीं करना पड़ता",
        mr: "लग्नपत्रिकेच्या नावाखाली धोकादायक APK अ‍ॅप किंवा लिंक पाठवली आहे — खऱ्या पत्रिकेसाठी अ‍ॅप इन्स्टॉल करावे लागत नाही",
      },
    });
  }

  // 17. Courier / India Post / FedEx Undelivered Parcel Scam
  const hasCourierBrand =
    /\b(india\s*post|speed\s*post|fedex|bluedart|delhivery|dhl|parcel|shipment|consignment)\b/i.test(
      lower
    );
  const hasRedeliveryTrap =
    /\b(incomplete\s*address|address\s*update|customs\s*duty|redelivery|re-?delivery|undelivered|delivery\s*failed|warehouse|clearance\s*fee|track\s*now)\b/i.test(
      lower
    );
  if (
    hasCourierBrand &&
    hasRedeliveryTrap &&
    (entities.urls.length > 0 ||
      entities.phoneNumbers.length > 0 ||
      /\b(fee|duty|pay|update|click|rs\.?|₹)\b/i.test(lower))
  ) {
    hits.push({
      id: "courier-redelivery-scam",
      points: 44,
      floor: 72,
      category: {
        en: "Fake Courier / Undelivered Parcel Scam",
        hi: "नकली कूरियर / पार्सल डिलीवरी स्कैम",
        mr: "बनावट कुरिअर / पार्सल डिलिव्हरी फसवणूक",
      },
      signal: {
        en: "Claims an undelivered India Post/courier parcel needs address update or customs/redelivery fee via an unverified link",
        hi: "अटके पार्सल या पता अपडेट करने के बहाने शुल्क व संदिग्ध लिंक पर क्लिक करने को कहा जा रहा है",
        mr: "अडकलेले पार्सल किंवा पत्ता अपडेट करण्याच्या नावाखाली शुल्क व बनावट लिंक पाठवली आहे",
      },
    });
  }

  // False-Positive Guard for genuine bank OTPs with zero links/unknown callbacks
  const likelyBenignBankOtp =
    hits.length === 0 &&
    entities.urls.length === 0 &&
    entities.phoneNumbers.length === 0 &&
    /\b(otp|one time password|debited|credited|a\/c)\b.*\b(do not share|never share|avl bal|available balance)\b/i.test(
      lower
    );

  hits.sort((a, b) => (b.floor ?? 0) - (a.floor ?? 0) || b.points - a.points);

  const rawPoints = hits.reduce((sum, h) => sum + h.points, 0);
  const hardFloor = hits.reduce((max, h) => Math.max(max, h.floor ?? 0), 0);
  const ruleScore = Math.min(100, Math.max(0, rawPoints));

  const highestHit = hits[0] ?? null;

  return {
    ruleScore,
    hardFloor,
    hits,
    likelyBenignBankOtp,
    promptInjectionDetected,
    primaryCategory: highestHit?.category ?? DEFAULT_SAFE_CATEGORY,
  };
}
