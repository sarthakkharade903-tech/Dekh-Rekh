import type {
  FamilyMember,
  ModuleMeta,
  ThreatEvent,
  TrustedEntity,
} from "@/types/unityvault";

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

export const INITIAL_FAMILY_MEMBERS: FamilyMember[] = [
  {
    id: "mem-sunita",
    name: "Sunita Deshmukh",
    relation: { en: "Self", hi: "स्वयं", mr: "स्वतः" },
    email: "sunita.deshmukh@example.com",
    isSelf: true,
    consentActive: true,
  },
  {
    id: "mem-ramesh",
    name: "Ramesh Deshmukh",
    relation: { en: "Father", hi: "पिताजी", mr: "वडील" },
    email: "ramesh.deshmukh@example.com",
    isSelf: false,
    consentActive: true,
  },
];

export const INITIAL_THREATS: ThreatEvent[] = [
  {
    id: "thr-101",
    memberId: "mem-sunita",
    memberName: "Sunita Deshmukh",
    source: "message",
    title: {
      en: "Fake Electricity Disconnection Notice",
      hi: "बिजली कनेक्शन कटने का नकली संदेश",
      mr: "वीज कनेक्शन बंद होण्याचा बनावट मेसेज",
    },
    flaggedSnippet:
      "Dear Consumer, your electricity power will be disconnected tonight 9:30 PM because last month bill not updated. Immediately contact officer 98XX-XX4120 or install UpdateBill.apk at http://msedcl-pay-verify.in",
    riskScore: 94,
    riskLevel: "critical",
    scamCategory: {
      en: "Utility Disconnection & APK Trap",
      hi: "बिजली कटौती व APK जाल",
      mr: "वीज कनेक्शन व APK फसवणूक",
    },
    ruleSignals: [
      {
        en: "Urgency fear trigger ('tonight 9:30 PM')",
        hi: "जल्दबाजी व डर दिखाना ('आज रात 9:30 बजे')",
        mr: "घाबरवणारी तातडी ('आज रात्री ९:३० वाजता')",
      },
      {
        en: "Personal 10-digit mobile posing as utility officer",
        hi: "सरकारी अधिकारी बनकर निजी 10-अंकीय मोबाइल नंबर",
        mr: "वीज अधिकारी असल्याचे भासवणारा खाजगी १० अंकी नंबर",
      },
      {
        en: "Unverified lookalike domain (msedcl-pay-verify.in)",
        hi: "नकली मिलता-जुलता डोमेन (msedcl-pay-verify.in)",
        mr: "बनावट दिसणारी वेबसाइट (msedcl-pay-verify.in)",
      },
      {
        en: "Suspicious .apk download link",
        hi: "संदिग्ध .apk ऐप डाउनलोड लिंक",
        mr: "संशयास्पद .apk अ‍ॅप डाउनलोड लिंक",
      },
    ],
    explanation: {
      en: "This message tries to scare you into calling a stranger or installing a dangerous app. Real electricity boards never disconnect power at night over a WhatsApp or SMS link.",
      hi: "यह संदेश आपको डराकर अनजान नंबर पर कॉल करने या खतरनाक ऐप डाउनलोड करने के लिए उकसा रहा है। असली बिजली विभाग ऐसे लिंक नहीं भेजता।",
      mr: "हा मेसेज तुम्हाला घाबरवून अनोळखी नंबरवर कॉल करायला किंवा धोकादायक अ‍ॅप डाउनलोड करायला सांगत आहे. खरा वीज विभाग कधीही रात्री वीज कट करण्याची अशी लिंक पाठवत नाही.",
    },
    recommendedActions: [
      {
        en: "Do NOT tap the link or install any APK file.",
        hi: "लिंक न खोलें और कोई भी APK फाइल इंस्टॉल न करें।",
        mr: "लिंकवर क्लिक करू नका आणि कोणतीही APK फाइल इन्स्टॉल करू नका.",
      },
      {
        en: "Check your official electricity bill only inside your verified UPI app or official portal.",
        hi: "अपना बिजली बिल केवल आधिकारिक ऐप या पोर्टल पर जांचें।",
        mr: "तुमचे खरे वीज बिल फक्त अधिकृत अ‍ॅप किंवा पोर्टलवर तपासा.",
      },
    ],
    indicators: {
      senderLabel: "+91 98204 ••120",
      urls: ["http://msedcl-pay-verify.in/UpdateBill.apk"],
      phoneNumber: "+91 98204 00120",
      attachmentName: "Disconnection_Notice_Urgent.pdf",
    },
    status: "open",
    detectedAtLabel: {
      en: "2 mins ago",
      hi: "2 मिनट पहले",
      mr: "२ मिनिटांपूर्वी",
    },
  },
  {
    id: "thr-102",
    memberId: "mem-ramesh",
    memberName: "Ramesh Deshmukh",
    source: "qr",
    title: {
      en: "Suspicious 'Receive Reward' UPI QR Code",
      hi: "इनाम पाने का संदिग्ध UPI QR कोड",
      mr: "बक्षीस मिळवण्याचा संशयास्पद UPI QR कोड",
    },
    flaggedSnippet:
      "upi://pay?pa=cashback-claim77@okaxis&pn=Reward%20Claim%20Desk&am=4999.00&cu=INR&tn=Verify%20Account%20To%20Receive%20Cashback",
    riskScore: 86,
    riskLevel: "high",
    scamCategory: {
      en: "UPI Receive-Money QR Trap",
      hi: "UPI कैशबैक QR धोखाधड़ी",
      mr: "UPI पैसे मिळवण्याचा बनावट QR सापळा",
    },
    ruleSignals: [
      {
        en: "Pre-filled debit amount (₹4,999.00) disguised as cashback",
        hi: "कैशबैक के नाम पर ₹4,999.00 की पहले से भरी कटौती राशि",
        mr: "कॅशबॅकच्या नावाखाली ₹४,९९९.०० ची आधीच भरलेली कपात रक्कम",
      },
      {
        en: "Personal VPA handle using deceptive brand-like name",
        hi: "भ्रामक नाम वाली निजी UPI आईडी",
        mr: "फसवे नाव वापरलेला खाजगी UPI पत्ता",
      },
      {
        en: "Scanning a QR + entering PIN ALWAYS sends money",
        hi: "QR स्कैन करके PIN डालने से पैसे हमेशा खाते से जाते हैं",
        mr: "QR स्कॅन करून PIN टाकल्यास पैसे नेहमी खात्यातून जातात",
      },
    ],
    explanation: {
      en: "Warning: Entering your UPI PIN after scanning this QR code will SEND ₹4,999 out of your bank account—it will NOT add cashback.",
      hi: "सावधान: इस QR कोड को स्कैन करके UPI PIN डालने से खाते से ₹4,999 कट जाएंगे—पैसे आएंगे नहीं।",
      mr: "सावधान: हा QR कोड स्कॅन करून UPI PIN टाकल्यास खात्यातून ₹४,९९९ पाठवले जातील—पैसे खात्यात येणार नाहीत.",
    },
    recommendedActions: [
      {
        en: "Never enter your UPI PIN to 'receive' money or cashback.",
        hi: "पैसे या कैशबैक पाने के लिए कभी भी UPI PIN न डालें।",
        mr: "पैसे किंवा कॅशबॅक मिळवण्यासाठी कधीही UPI PIN टाकू नका.",
      },
      {
        en: "Cancel the payment screen immediately and block the sender.",
        hi: "भुगतान स्क्रीन तुरंत बंद करें और भेजने वाले को ब्लॉक करें।",
        mr: "पेमेंट स्क्रीन लगेच बंद करा आणि पाठवणाऱ्याला ब्लॉक करा.",
      },
    ],
    indicators: {
      upiAddress: "cashback-claim77@okaxis",
      upiPayeeName: "Reward Claim Desk",
      upiAmount: "₹4,999.00",
    },
    status: "open",
    detectedAtLabel: {
      en: "18 mins ago",
      hi: "18 मिनट पहले",
      mr: "१८ मिनिटांपूर्वी",
    },
  },
  {
    id: "thr-103",
    memberId: "mem-ramesh",
    memberName: "Ramesh Deshmukh",
    source: "call",
    title: {
      en: "Suspected 'Digital Arrest / TRAI' Impersonation Call",
      hi: "नकली 'डिजिटल अरेस्ट / TRAI' धमकी कॉल",
      mr: "बनावट 'डिजिटल अरेस्ट / TRAI' धमकीचा कॉल",
    },
    flaggedSnippet:
      "Incoming caller +91 81092 ••904 flagged in fraud database. Caller claimed SIM deactivation within 2 hours and requested video call verification.",
    riskScore: 72,
    riskLevel: "medium",
    scamCategory: {
      en: "Authority Impersonation Call",
      hi: "अधिकारी बनकर धमकी कॉल",
      mr: "अधिकारी बनून धमकीचा कॉल",
    },
    ruleSignals: [
      {
        en: "Number reported for TRAI / police spoofing",
        hi: "TRAI / पुलिस बनकर डराने के लिए रिपोर्ट किया गया नंबर",
        mr: "TRAI / पोलिस असल्याचे भासवून घाबरवणारा नंबर",
      },
      {
        en: "10-digit personal mobile instead of official 1600 service series",
        hi: "आधिकारिक 1600 सीरीज के बजाय निजी 10-अंकीय नंबर",
        mr: "अधिकृत १६०० सीरिजऐवजी खाजगी १० अंकी नंबर",
      },
    ],
    explanation: {
      en: "This number has been flagged for impersonating telecom or police officers. Government agencies never conduct 'digital arrests' over phone or video calls.",
      hi: "यह नंबर पुलिस या TRAI अधिकारी बनकर डराने के लिए रिपोर्ट किया गया है। कोई सरकारी संस्था फोन पर 'डिजिटल अरेस्ट' नहीं करती।",
      mr: "हा नंबर पोलिस किंवा TRAI अधिकारी असल्याचे भासवून घाबरवण्यासाठी रिपोर्ट केला गेला आहे. कोणतीही सरकारी यंत्रणा फोनवर 'डिजिटल अरेस्ट' करत नाही.",
    },
    recommendedActions: [
      {
        en: "Hang up immediately; do not join any video call or share Aadhaar details.",
        hi: "तुरंत कॉल काट दें; किसी वीडियो कॉल में न जुड़ें और आधार साझा न करें।",
        mr: "लगेच कॉल कट करा; व्हिडिओ कॉलवर जाऊ नका किंवा आधार माहिती देऊ नका.",
      },
    ],
    indicators: {
      phoneNumber: "+91 81092 34904",
      senderLabel: "Unverified 10-digit caller",
    },
    status: "family_acknowledged",
    familyNote: "Spoke with Dad — advised not to answer repeat calls.",
    detectedAtLabel: {
      en: "2 hours ago",
      hi: "2 घंटे पहले",
      mr: "२ तासांपूर्वी",
    },
  },
  {
    id: "thr-104",
    memberId: "mem-sunita",
    memberName: "Sunita Deshmukh",
    source: "email",
    title: {
      en: "Lookalike Bank KYC Suspension Email",
      hi: "बैंक KYC बंद होने का नकली ईमेल",
      mr: "बँक KYC बंद होण्याचा बनावट ईमेल",
    },
    flaggedSnippet:
      "From: alert-support@sbi-kyc-portal-help.com | Subject: Account Freeze Warning - Complete Re-KYC in 24 Hours",
    riskScore: 41,
    riskLevel: "low",
    scamCategory: {
      en: "Bank Phishing Domain",
      hi: "नकली बैंक ईमेल डोमेन",
      mr: "बनावट बँक फिशिंग डोमेन",
    },
    ruleSignals: [
      {
        en: "Sender domain mismatch (not an official @sbi.co.in domain)",
        hi: "प्रेषक ईमेल असली @sbi.co.in डोमेन से मेल नहीं खाता",
        mr: "पाठवणारा पत्ता अधिकृत @sbi.co.in डोमेनचा नाही",
      },
      {
        en: "24-hour account freeze urgency wording",
        hi: "24 घंटे में खाता बंद करने की चेतावनी",
        mr: "२४ तासांत खाते बंद करण्याची धमकी",
      },
    ],
    explanation: {
      en: "The sender email address is not your bank's official domain. Do not click links inside this email; visit your bank branch if needed.",
      hi: "यह ईमेल आपके बैंक के असली पते से नहीं आया है। इसके किसी भी लिंक पर क्लिक न करें।",
      mr: "हा ईमेल तुमच्या बँकेच्या खऱ्या पत्त्यावरून आलेला नाही. यातील लिंकवर क्लिक करू नका.",
    },
    recommendedActions: [
      {
        en: "Delete this email and never enter net-banking passwords from email links.",
        hi: "यह ईमेल डिलीट करें और ईमेल लिंक से कभी बैंकिंग पासवर्ड न डालें।",
        mr: "हा ईमेल डिलीट करा आणि ईमेलमधील लिंकवरून बँकिंग पासवर्ड टाकू नका.",
      },
    ],
    indicators: {
      senderLabel: "alert-support@sbi-kyc-portal-help.com",
      urls: ["https://sbi-kyc-portal-help.com/verify"],
    },
    status: "open",
    detectedAtLabel: {
      en: "Yesterday",
      hi: "कल",
      mr: "काल",
    },
  },
];

export const SIMULATED_SCAM_PRESET: Omit<
  ThreatEvent,
  "id" | "detectedAtLabel" | "memberId" | "memberName"
> = {
  source: "message",
  title: {
    en: "Urgent AnyDesk KYC Update Scam",
    hi: "नकली KYC व AnyDesk डाउनलोड स्कैम",
    mr: "बनावट KYC आणि AnyDesk अ‍ॅप फसवणूक",
  },
  flaggedSnippet:
    "HDFC Bank Alert: Your PAN KYC expired today. Download AnyDesk & share 9-digit support code with agent 79XX-XX8812 at http://bit.ly/hdfc-kyc-fix to avoid block.",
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
      en: "Shortened redirect URL (bit.ly/hdfc-kyc-fix)",
      hi: "छोटा संदिग्ध लिंक (bit.ly/hdfc-kyc-fix)",
      mr: "लहान संशयास्पद लिंक (bit.ly/hdfc-kyc-fix)",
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
    urls: ["http://bit.ly/hdfc-kyc-fix"],
    phoneNumber: "+91 79001 44812",
  },
  status: "open",
};

export const INITIAL_TRUSTED_ENTITIES: TrustedEntity[] = [
  {
    id: "tr-1",
    entityType: "sender",
    value: "VM-SBIINB",
    label: "Official State Bank Alerts",
    addedBy: "Sunita Deshmukh",
  },
  {
    id: "tr-2",
    entityType: "upi_id",
    value: "apollo.pharmacy@okicici",
    label: "Local Apollo Medical Store",
    addedBy: "Ramesh Deshmukh",
  },
  {
    id: "tr-3",
    entityType: "phone",
    value: "+91 98230 11220",
    label: "Dr. Kulkarni Clinic",
    addedBy: "Sunita Deshmukh",
  },
];
