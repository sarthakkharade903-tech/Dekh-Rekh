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
      en: "Manual / Share Check",
      hi: "मैनुअल / शेयर जांच",
      mr: "मॅन्युअल / शेअर तपासणी",
    },
    techSummary: {
      en: "Private personal chats stay on your phone; only suspicious messages, PDFs, or screenshots are checked.",
      hi: "निजी चैट आपके फोन पर ही रहती हैं; केवल संदिग्ध संदेश, PDF या स्क्रीनशॉट की जांच होती है।",
      mr: "खाजगी चॅट्स तुमच्या फोनवरच राहतात; फक्त संशयास्पद मेसेज, PDF किंवा स्क्रीनशॉट तपासले जातात.",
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
      en: "Caller Ready",
      hi: "कॉल जांच तैयार",
      mr: "कॉल तपासणी सज्ज",
    },
    techSummary: {
      en: "Checks unknown caller prefixes (140 promo vs 1600 bank), fraud directories, and uploaded call audio clips.",
      hi: "अज्ञात नंबर (140 प्रचार बनाम 1600 बैंक) और अपलोड किए गए कॉल ऑडियो की जांच करता है।",
      mr: "अनोळखी नंबर (१४० जाहिरात विरुद्ध १६०० बँक) आणि कॉल ऑडिओ क्लिपची तपासणी करते.",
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
      en: "Inbox Guard",
      hi: "इनबॉक्स सुरक्षा",
      mr: "इनबॉक्स सुरक्षा",
    },
    techSummary: {
      en: "Reads verified Gmail headers securely in read-only mode so fake bank warnings and bad attachments are caught early.",
      hi: "रीड-ओनली सुरक्षित मोड में Gmail जांचता है ताकि नकली बैंक ईमेल व खतरनाक फ़ाइलें समय पर पकड़ी जाएं।",
      mr: "रीड-ओन्ली सुरक्षित मोडमध्ये Gmail तपासते जेणेकरून बनावट बँक ईमेल व धोकादायक फाइल्स वेळीच पकडल्या जातील.",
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
      en: "UPI Safe Check",
      hi: "UPI सुरक्षित जांच",
      mr: "UPI सुरक्षित तपासणी",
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
