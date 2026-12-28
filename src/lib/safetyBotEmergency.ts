import type { Language } from "@/types/unityvault";

/**
 * Detects whether the user reports an active cyber-fraud emergency
 * (shared OTP/PIN, paid/lost money, clicked phishing link, or installed an app/APK).
 * Note: JavaScript `\b` only matches ASCII word boundaries, so Devanagari
 * phrases are matched without `\b`.
 */
export function detectEmergencyIntent(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;

  const enMatch =
    /\b(?:already clicked|clicked (?:the |a )?link|already paid|i paid|paid (?:money|him|her|them|rs\.?|inr|\d)|sent money|transferred(?: money)?|shared (?:my |the )?(?:otp|pin|upi pin|cvv|password)|gave (?:my |the )?(?:otp|pin|upi(?: pin)?|cvv|password)|told (?:them |him |her )?(?:my |the )?(?:otp|pin)|sent (?:my |the )?(?:otp|pin)|entered (?:my |the )?(?:otp|upi )?pin|installed (?:an? |the )?(?:app|apk|anydesk|teamviewer|rustdesk|quicksupport)|downloaded (?:an? |the )?(?:app|apk|anydesk|teamviewer|rustdesk|quicksupport)|money (?:was )?(?:deducted|debited|gone)|debited|lost money)\b/i.test(
      clean
    );
  if (enMatch) return true;

  // Hindi & Marathi Devanagari (no ASCII \b boundaries)
  const devanagariOtpOrPin =
    /(?:otp|ओटीपी|ओ\.टी\.पी|pin|पिन)\s*(?:दे\s*दिया|बता\s*दिया|भेज\s*दिया|सांगितला|दिला|पाठवला|टाकला|सांगितले|दिया|बताया)/i.test(
      clean
    );
  if (devanagariOtpOrPin) return true;

  const devanagariMoney =
    /(?:पैसे|रकम|रक्कम|रुपये)\s*(?:भेज\s*दिए|दे\s*दिए|कट\s*गए|कट|चले\s*गए|गए|पाठवले|दिले|कटले|गेले|ट्रांसफर|ट्रान्सफर)|(?:गए\s*पैसे|भुगतान\s*कर\s*दिया|पेमेंट\s*(?:कर\s*दिया|केले|केला|किया)|ट्रांसफर\s*कर\s*दिया|ट्रान्सफर\s*केले)/.test(
      clean
    );
  if (devanagariMoney) return true;

  const devanagariApp =
    /(?:ऐप|एप्प|एप|अ‍ॅप|अॅप|apk|एपीके|anydesk|एनीडेस्क|teamviewer|rustdesk|quicksupport)[^\n]{0,30}(?:इंस्टॉल|इन्स्टॉल|डाउनलोड|खोल|चालू|install|download)|(?:इंस्टॉल|इन्स्टॉल|डाउनलोड)\s*(?:कर\s*लिया|कर\s*दिया|केले|केला|केलं|किया)/i.test(
      clean
    );
  if (devanagariApp) return true;

  return /(?:लिंक\s*(?:खोल|क्लिक|दबा|उघड)|क्लिक\s*कर\s*दिया|क्लिक\s*केले)/.test(
    clean
  );
}

export function buildEmergency1930Reply(lang: Language): string {
  if (lang === "hi") {
    return "तुरंत 1930 (राष्ट्रीय साइबर क्राइम हेल्पलाइन) पर कॉल करें और cybercrime.gov.in पर शिकायत दर्ज करें। अपनी बैंक या UPI ऐप से खाता/कार्ड तुरंत ब्लॉक कराएं। यदि कोई अनजान या स्क्रीन-शेयरिंग ऐप इंस्टॉल किया है तो तुरंत इंटरनेट बंद करें और ऐप हटाएं, और अपने परिवार को अभी सूचित करें। आगे कोई भी OTP या PIN साझा न करें।";
  }
  if (lang === "mr") {
    return "तातडीने 1930 (राष्ट्रीय सायबर गुन्हे हेल्पलाइन) वर कॉल करा आणि cybercrime.gov.in वर तक्रार नोंदवा. बँकेला संपर्क करून कार्ड किंवा UPI तात्काळ ब्लॉक करा. कोणतेही अनोळखी किंवा रिमोट अ‍ॅप इन्स्टॉल केले असल्यास लगेच इंटरनेट बंद करून ते अ‍ॅप हटवा आणि कुटुंबाला त्वरित कळवा. यापुढे कोणताही OTP किंवा PIN सांगू नका.";
  }
  return "Act immediately (Golden Hour): dial 1930 (National Cyber Crime Helpline) and file a report at cybercrime.gov.in right away. Contact your bank to freeze your account, card, or UPI immediately. If you installed an unknown or remote-access app, turn off mobile data/Wi-Fi, uninstall it, and alert your family now. Do not share any more OTPs or PINs.";
}
