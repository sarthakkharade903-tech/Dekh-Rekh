import type { ModuleMeta, ThreatEvent } from "@/types/unityvault";

export const PROTECTION_MODULES: ModuleMeta[] = [
  {
    slug: "message-guard",
    source: "message",
    title: {
      en: "Message Guard",
      hi: "संदेश सुरक्षा",
      mr: "मेसेज सुरक्षा",
    },
    subtitle: {
      en: "Checks WhatsApp, SMS, screenshots & fake bill PDFs",
      hi: "WhatsApp, SMS, स्क्रीनशॉट व नकली बिल PDF की जांच",
      mr: "WhatsApp, SMS, स्क्रीनशॉट व बनावट बिल PDF तपासणी",
    },
    badgeText: {
      en: "Pre-Filter Active",
      hi: "प्री-फ़िल्टर सक्रिय",
      mr: "प्री-फिल्टर सक्रिय",
    },
    techSummary: {
      en: "Pre-filter drops personal chats locally; inspects links, screenshots & PDFs via rules and Gemini Multimodal.",
      hi: "प्री-फ़िल्टर निजी चैट को फोन पर ही रोकता है; केवल संदिग्ध लिंक, स्क्रीनशॉट व PDF की जांच होती है।",
      mr: "प्री-फिल्टर खाजगी चॅट्स फोनवरच ठेवतो; फक्त संशयास्पद लिंक, स्क्रीनशॉट व PDF तपासले जातात.",
    },
  },
  {
    slug: "call-intelligence",
    source: "call",
    title: {
      en: "Call Intelligence",
      hi: "कॉल सुरक्षा",
      mr: "कॉल तपासणी",
    },
    subtitle: {
      en: "Screens unknown callers & analyzes recorded voice clips",
      hi: "अज्ञात कॉल नंबर व रिकॉर्डेड ऑडियो की जांच",
      mr: "अनोळखी नंबर व रेकॉर्ड केलेल्या कॉलची तपासणी",
    },
    badgeText: {
      en: "Caller Check Ready",
      hi: "कॉलर जांच तैयार",
      mr: "कॉलर तपासणी सज्ज",
    },
    techSummary: {
      en: "Validates caller prefixes (140/1600/VoIP), screens scam numbers & analyzes uploaded call recordings.",
      hi: "कॉलर नंबर (140/1600/VoIP) की जांच करता है और अपलोड किए गए कॉल ऑडियो को परखता है।",
      mr: "कॉलर क्रमांक (140/1600/VoIP) तपासतो आणि अपलोड केलेल्या कॉल रेकॉर्डिंगचे विश्लेषण करतो.",
    },
  },
  {
    slug: "email-monitoring",
    source: "email",
    title: {
      en: "Email Monitoring",
      hi: "ईमेल सुरक्षा",
      mr: "ईमेल तपासणी",
    },
    subtitle: {
      en: "Detects fake bank emails, phishing & risky attachments",
      hi: "नकली बैंक ईमेल, फ़िशिंग लिंक व संदिग्ध फ़ाइलों की पहचान",
      mr: "बनावट बँक ईमेल, फिशिंग लिंक व धोकादायक फाइल्स ओळखतो",
    },
    badgeText: {
      en: "OAuth Read-Only",
      hi: "सुरक्षित रीड-ओनली",
      mr: "सुरक्षित रीड-ओन्ली",
    },
    techSummary: {
      en: "Connects via Google OAuth 2.0 (gmail.readonly) + Cloud Pub/Sub for real-time phishing checks.",
      hi: "Google OAuth 2.0 (gmail.readonly) व Pub/Sub द्वारा रीयल-टाइम फ़िशिंग जांच करता है।",
      mr: "Google OAuth 2.0 (gmail.readonly) आणि Pub/Sub द्वारे रिअल-टाइम फिशिंग तपासणी करतो.",
    },
  },
  {
    slug: "qr-guard",
    source: "qr",
    title: {
      en: "QR Guard",
      hi: "QR कोड सुरक्षा",
      mr: "QR कोड सुरक्षा",
    },
    subtitle: {
      en: "Verifies UPI payee details & links before you pay",
      hi: "भुगतान से पहले UPI पाने वाले का नाम व लिंक जांचें",
      mr: "पेमेंट करण्यापूर्वी UPI नाव व लिंक तपासा",
    },
    badgeText: {
      en: "Camera & Image Scan",
      hi: "कैमरा व इमेज स्कैन",
      mr: "कॅमेरा व इमेज स्कॅन",
    },
    techSummary: {
      en: "Parses upi://pay pa/pn/am/cu fields & flags receive-money traps and malicious website URLs.",
      hi: "upi://pay विवरण जांचता है और 'पैसे पाने' के झांसे वाले QR व गलत वेबसाइट लिंक को रोकता है।",
      mr: "upi://pay मधील तपशील तपासतो आणि 'पैसे मिळवण्याच्या' बनावट QR कोडचा धोका दाखवतो.",
    },
  },
];

export const TEST_ALERT_TEMPLATE: Omit<
  ThreatEvent,
  "id" | "memberId" | "memberName" | "createdAt"
> = {
  source: "message",
  title: {
    en: "Urgent AnyDesk KYC Update Scam",
    hi: "नकली KYC व AnyDesk डाउनलोड स्कैम",
    mr: "बनावट KYC आणि AnyDesk अ‍ॅप फसवणूक",
  },
  flaggedSnippet:
    "Bank Alert: Your PAN KYC expired today. Install AnyDesk & share 9-digit support code with agent 79XX-XX8812 at http://bit.ly/kyc-verify-now to avoid block.",
  riskScore: 96,
  riskLevel: "critical",
  scamCategory: {
    en: "Remote Screen-Share Trap",
    hi: "स्क्रीन-शेयरिंग ऐप जाल",
    mr: "स्क्रीन-शेअरिंग अ‍ॅप फसवणूक",
  },
  ruleSignals: [
    {
      en: "Screen-sharing app detected ('AnyDesk')",
      hi: "स्क्रीन-शेयरिंग ऐप का नाम मिला ('AnyDesk')",
      mr: "स्क्रीन-शेअरिंग अ‍ॅपचा उल्लेख ('AnyDesk')",
    },
    {
      en: "Shortened redirect URL (bit.ly/kyc-verify-now)",
      hi: "छोटा संदिग्ध लिंक (bit.ly/kyc-verify-now)",
      mr: "लहान संशयास्पद लिंक (bit.ly/kyc-verify-now)",
    },
    {
      en: "Immediate account block threat",
      hi: "तुरंत खाता बंद करने की धमकी",
      mr: "तात्काळ खाते बंद करण्याची धमकी",
    },
  ],
  explanation: {
    en: "STOP: Never install AnyDesk or share a 9-digit screen code! Scammers use it to watch your phone screen and steal your bank money.",
    hi: "रुकें: कभी भी AnyDesk ऐप इंस्टॉल न करें और 9-अंकीय कोड न बताएं! ठग इससे आपके फोन की स्क्रीन देखकर पैसे चुरा लेते हैं।",
    mr: "थांबा: कधीही AnyDesk अ‍ॅप इन्स्टॉल करू नका आणि ९ अंकी कोड सांगू नका! फसवणूक करणारे यातून तुमच्या फोनची स्क्रीन पाहून पैसे चोरतात.",
  },
  recommendedActions: [
    {
      en: "Do NOT download AnyDesk, TeamViewer, or RustDesk for any caller.",
      hi: "किसी भी कॉलर के कहने पर AnyDesk या TeamViewer डाउनलोड न करें।",
      mr: "कोणाच्याही सांगण्यावरून AnyDesk किंवा TeamViewer डाउनलोड करू नका.",
    },
    {
      en: "Discuss with a linked family member or Safety Bot before replying.",
      hi: "जवाब देने से पहले परिवार के सदस्य या सुरक्षा बॉट से सलाह लें।",
      mr: "उत्तर देण्यापूर्वी कुटुंबातील सदस्याशी किंवा सुरक्षा बॉटशी बोला.",
    },
  ],
  indicators: {
    senderLabel: "+91 79001 ••812",
    urls: ["http://bit.ly/kyc-verify-now"],
    phoneNumber: "+91 79001 44812",
  },
  status: "open",
};
