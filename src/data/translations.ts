import type {
  Language,
  LocalizedText,
  RiskLevel,
  ThreatSource,
  ThreatStatus,
} from "@/types/unityvault";

export const LANGUAGE_LABELS: Record<
  Language,
  { short: string; native: string }
> = {
  en: { short: "EN", native: "English" },
  hi: { short: "हिं", native: "हिन्दी" },
  mr: { short: "म", native: "मराठी" },
};

export function pickText(text: LocalizedText, lang: Language): string {
  return text[lang] || text.en;
}

export const RISK_LABELS: Record<RiskLevel, LocalizedText> = {
  low: {
    en: "Low Risk",
    hi: "कम जोखिम",
    mr: "कमी धोका",
  },
  medium: {
    en: "Medium Risk",
    hi: "मध्यम जोखिम",
    mr: "मध्यम धोका",
  },
  high: {
    en: "High Risk",
    hi: "उच्च जोखिम",
    mr: "जास्त धोका",
  },
  critical: {
    en: "Critical Scam Risk",
    hi: "गंभीर धोखाधड़ी खतरा",
    mr: "अतिगंभीर फसवणूक धोका",
  },
};

export const STATUS_LABELS: Record<ThreatStatus, LocalizedText> = {
  open: {
    en: "Needs Attention",
    hi: "ध्यान आवश्यक",
    mr: "लक्ष देणे आवश्यक",
  },
  family_acknowledged: {
    en: "Family Guided",
    hi: "परिवार द्वारा जांचित",
    mr: "कुटुंबाकडून तपासलेले",
  },
  marked_safe: {
    en: "Safe • Whitelisted",
    hi: "सुरक्षित • विश्वसनीय",
    mr: "सुरक्षित • विश्वासू यादीत",
  },
  confirmed_scam: {
    en: "Confirmed Scam",
    hi: "पुष्ट धोखाधड़ी",
    mr: "निश्चित फसवणूक",
  },
};

export const SOURCE_LABELS: Record<ThreatSource | "all", LocalizedText> = {
  all: { en: "All", hi: "सभी", mr: "सर्व" },
  message: { en: "Message", hi: "संदेश", mr: "मेसेज" },
  qr: { en: "QR", hi: "QR", mr: "QR" },
  call: { en: "Call", hi: "कॉल", mr: "कॉल" },
  email: { en: "Email", hi: "ईमेल", mr: "ईमेल" },
};

export const UI_COPY = {
  brandSubtitle: {
    en: "FAMILY DIGITAL SHIELD",
    hi: "परिवार डिजिटल सुरक्षा कवच",
    mr: "कुटुंब डिजिटल सुरक्षा कवच",
  },
  navShield: {
    en: "Shield",
    hi: "सुरक्षा कवच",
    mr: "सुरक्षा कवच",
  },
  navFamily: {
    en: "Family Circle",
    hi: "परिवार मंडल",
    mr: "कुटुंब मंडळ",
  },
  safetyBotBtn: {
    en: "Safety Bot",
    hi: "सुरक्षा बॉट",
    mr: "सुरक्षा बॉट",
  },
  dashboardTitleIndividual: {
    en: "Your Personal Digital Shield",
    hi: "आपका व्यक्तिगत डिजिटल सुरक्षा कवच",
    mr: "तुमचे वैयक्तिक डिजिटल सुरक्षा कवच",
  },
  dashboardTitleFamily: {
    en: "Unified Family Safety Shield",
    hi: "एकीकृत परिवार सुरक्षा कवच",
    mr: "एकत्रित कुटुंब सुरक्षा कवच",
  },
  dashboardSubIndividual: {
    en: "All 4 safety tools monitor threats for your account. Add a family member anytime so trusted relatives can review flagged alerts.",
    hi: "सभी 4 सुरक्षा टूल आपके खाते की रक्षा करते हैं। भरोसेमंद रिश्तेदारों के साथ फ्लैग किए गए अलर्ट साझा करने के लिए कभी भी परिवार का सदस्य जोड़ें।",
    mr: "सर्व ४ सुरक्षा साधने तुमच्या खात्याचे रक्षण करतात. विश्वासू नातेवाईकांसोबत संशयास्पद अलर्ट शेअर करण्यासाठी कधीही कुटुंबातील सदस्य जोडा.",
  },
  dashboardSubFamily: {
    en: "All linked family members share one alert timeline. Switch a member pill below to view their flagged threats—private chats remain hidden.",
    hi: "जुड़े हुए सभी परिवार के सदस्यों के अलर्ट एक ही स्थान पर दिखते हैं। किसी सदस्य के फ्लैग किए गए खतरे देखने के लिए नाम चुनें—निजी चैट गुप्त रहती हैं।",
    mr: "जोडलेल्या सर्व कुटुंबीयांचे अलर्ट एकाच ठिकाणी दिसतात. कोणाचेही संशयास्पद धोक्यांचे अलर्ट पाहण्यासाठी नाव निवडा—खाजगी चॅट्स नेहमीच गुप्त राहतात.",
  },
  privacyBadge: {
    en: "Flagged alerts only • Private chats never shared",
    hi: "केवल फ्लैग किए गए अलर्ट • निजी चैट कभी साझा नहीं",
    mr: "फक्त संशयास्पद अलर्ट • खाजगी चॅट्स कधीच शेअर होत नाहीत",
  },
  testAlertBtn: {
    en: "Test Alert",
    hi: "नकली अलर्ट जांचें",
    mr: "नमुना अलर्ट तपासा",
  },
  allFamilyPill: {
    en: "All Family",
    hi: "पूरा परिवार",
    mr: "संपूर्ण कुटुंब",
  },
  youLabel: {
    en: "You",
    hi: "आप",
    mr: "तुम्ही",
  },
  addMemberLink: {
    en: "+ Add Family Member",
    hi: "+ सदस्य जोड़ें",
    mr: "+ सदस्य जोडा",
  },
  toolsHeading: {
    en: "Protection Tools",
    hi: "सुरक्षा उपकरण",
    mr: "सुरक्षा साधने",
  },
  feedHeading: {
    en: "Threat Alerts",
    hi: "खतरा अलर्ट",
    mr: "धोका अलर्ट",
  },
  searchPlaceholder: {
    en: "Search alerts...",
    hi: "अलर्ट खोजें...",
    mr: "अलर्ट शोधा...",
  },
  openOnlyFilter: {
    en: "Open Only",
    hi: "केवल खुले",
    mr: "फक्त खुले",
  },
  inspectAction: {
    en: "Inspect & Act",
    hi: "जांचें और कदम उठाएं",
    mr: "तपासा आणि कृती करा",
  },
  forMemberPrefix: {
    en: "For",
    hi: "सदस्य:",
    mr: "सदस्य:",
  },
  noAlertsFound: {
    en: "No alerts match this filter right now.",
    hi: "इस फ़िल्टर के लिए कोई अलर्ट नहीं मिला।",
    mr: "या फिल्टरसाठी कोणतेही अलर्ट आढळले नाहीत.",
  },
  signalsCountSuffix: {
    en: "signals",
    hi: "संकेत",
    mr: "संकेत",
  },
  drawerRiskScore: {
    en: "Multi-Signal Risk Score",
    hi: "मल्टी-सिग्नल जोखिम स्कोर",
    mr: "बहु-संकेत धोका गुण",
  },
  drawerScoreNote: {
    en: "Combined deterministic rules and contextual AI scoring. High score signals strong risk indicators—not automatic proof.",
    hi: "निश्चित नियम और AI जांच का संयुक्त स्कोर। उच्च स्कोर खतरे का संकेत है—अंतिम प्रमाण नहीं।",
    mr: "निश्चित नियम आणि AI तपासणीचा एकत्रित स्कोअर. जास्त गुण म्हणजे धोक्याची शक्यता—अंतिम पुरावा नाही.",
  },
  drawerPrivacyTitle: {
    en: "Privacy-Scoped Alert:",
    hi: "गोपनीयता-सुरक्षित अलर्ट:",
    mr: "गोपनीयता-सुरक्षित अलर्ट:",
  },
  drawerPrivacyDesc: {
    en: "Only this flagged threat snippet and risk signals are visible to linked family members. Ordinary messages remain private.",
    hi: "केवल यह फ्लैग किया गया संदेश अंश और जोखिम संकेत ही परिवार को दिखते हैं। सामान्य चैट निजी रहती हैं।",
    mr: "फक्त हा संशयास्पद मजकूर आणि धोक्याचे संकेत कुटुंबातील सदस्यांना दिसतात. इतर सर्व खाजगी मेसेज गुप्त राहतात.",
  },
  drawerSummaryHeading: {
    en: "What This Means",
    hi: "इसका क्या अर्थ है",
    mr: "याचा अर्थ काय",
  },
  drawerSnippetHeading: {
    en: "Flagged Content Snippet",
    hi: "फ्लैग किया गया संदेश अंश",
    mr: "संशयास्पद मजकूर अंश",
  },
  drawerReasonsHeading: {
    en: "Why It Was Flagged",
    hi: "इसे क्यों फ्लैग किया गया",
    mr: "हे का फ्लॅग केले गेले",
  },
  drawerIndicatorsHeading: {
    en: "Extracted Indicators",
    hi: "पहचाने गए संकेत",
    mr: "ओळखलेले तांत्रिक संकेत",
  },
  drawerNextStepsHeading: {
    en: "Safe Next Steps",
    hi: "सुरक्षित अगले कदम",
    mr: "सुरक्षित पुढील पावले",
  },
  drawerFamilyNoteHeading: {
    en: "Family Note",
    hi: "परिवार नोट",
    mr: "कुटुंबाची नोंद",
  },
  drawerAskBotBtn: {
    en: "Ask Safety Bot about this",
    hi: "सुरक्षा बॉट से पूछें",
    mr: "सुरक्षा बॉटला विचारा",
  },
  drawerNotePlaceholder: {
    en: "Add a short family note (e.g., 'Spoke on call, do not reply')",
    hi: "परिवार के लिए छोटा नोट लिखें (जैसे 'फोन पर बात हुई, जवाब न दें')",
    mr: "कुटुंबासाठी छोटी नोंद लिहा (उदा. 'फोनवर बोलणे झाले, उत्तर देऊ नका')",
  },
  drawerAcknowledgeBtn: {
    en: "Acknowledge & Guide",
    hi: "पुष्टि करें व मार्गदर्शन भेजें",
    mr: "नोंद घ्या आणि मार्गदर्शन करा",
  },
  drawerMarkSafeBtn: {
    en: "Mark Safe",
    hi: "सुरक्षित मानें",
    mr: "सुरक्षित माना",
  },
  drawerConfirmScamBtn: {
    en: "Confirm Scam",
    hi: "स्कैम पुष्टि करें",
    mr: "फसवणूक निश्चित करा",
  },
  indicatorSender: {
    en: "Sender / Handle",
    hi: "प्रेषक / हैंडल",
    mr: "पाठवणारा / हँडल",
  },
  indicatorPhone: {
    en: "Phone Number",
    hi: "फ़ोन नंबर",
    mr: "फोन नंबर",
  },
  indicatorUpiVpa: {
    en: "UPI VPA (pa)",
    hi: "UPI आईडी (pa)",
    mr: "UPI पत्ता (pa)",
  },
  indicatorUpiAmount: {
    en: "Locked Debit Amount",
    hi: "तय कटौती राशि",
    mr: "निश्चित वजा रक्कम",
  },
  indicatorUrl: {
    en: "Flagged URL (Do Not Open)",
    hi: "संदिग्ध लिंक (न खोलें)",
    mr: "संशयास्पद लिंक (उघडू नका)",
  },
  indicatorAttachment: {
    en: "Attachment / PDF",
    hi: "संलग्न फ़ाइल / PDF",
    mr: "सोबतची फाइल / PDF",
  },
  corner1930Label: {
    en: "1930 Cyber Helpline",
    hi: "1930 साइबर हेल्पलाइन",
    mr: "1930 सायबर हेल्पलाइन",
  },
  emergencyModalTitle: {
    en: "Golden-Hour Cyber Fraud Help (1930)",
    hi: "आपातकालीन साइबर धोखाधड़ी सहायता (1930)",
    mr: "तात्काळ सायबर फसवणूक मदत (1930)",
  },
  emergencyModalDesc: {
    en: "If you already clicked a link, shared an OTP, or transferred money, act immediately:",
    hi: "यदि आपने पहले ही लिंक खोल दिया है, OTP साझा किया है या पैसे भेजे हैं, तो तुरंत ये कदम उठाएं:",
    mr: "जर तुम्ही आधीच लिंक उघडली असेल, OTP शेअर केला असेल किंवा पैसे पाठवले असतील, तर लगेच हे पाऊल उचला:",
  },
  emergencyStep1: {
    en: "Dial 1930 (India National Cyber Crime Helpline) to freeze suspicious transfers.",
    hi: "संदिग्ध लेन-देन रोकने के लिए तुरंत 1930 (राष्ट्रीय साइबर हेल्पलाइन) डायल करें।",
    mr: "संशयास्पद व्यवहार थांबवण्यासाठी लगेच 1930 (राष्ट्रीय सायबर हेल्पलाइन) वर कॉल करा.",
  },
  emergencyStep2: {
    en: "Call your bank's official number to temporarily block UPI or cards.",
    hi: "अपने बैंक के आधिकारिक नंबर पर कॉल करके UPI या कार्ड तुरंत ब्लॉक कराएं।",
    mr: "तुमच्या बँकेच्या अधिकृत नंबरवर कॉल करून UPI किंवा कार्ड तात्पुरते बंद करा.",
  },
  emergencyStep3: {
    en: "Uninstall AnyDesk / screen-sharing apps or switch off mobile internet.",
    hi: "AnyDesk या स्क्रीन-शेयरिंग ऐप तुरंत हटाएं या मोबाइल इंटरनेट बंद करें।",
    mr: "AnyDesk किंवा स्क्रीन-शेअरिंग अ‍ॅप लगेच काढून टाका किंवा इंटरनेट बंद करा.",
  },
  dial1930Btn: {
    en: "Call 1930 Now",
    hi: "अभी 1930 कॉल करें",
    mr: "आता 1930 वर कॉल करा",
  },
  openPortalBtn: {
    en: "Open cybercrime.gov.in",
    hi: "cybercrime.gov.in खोलें",
    mr: "cybercrime.gov.in उघडा",
  },
  backToShield: {
    en: "Back to Shield",
    hi: "सुरक्षा कवच पर लौटें",
    mr: "सुरक्षा कवचाकडे परत जा",
  },
  closeLabel: {
    en: "Close",
    hi: "बंद करें",
    mr: "बंद करा",
  },
  familyPageTitle: {
    en: "Account & Family Circle",
    hi: "खाता और परिवार मंडल",
    mr: "खाते आणि कुटुंब मंडळ",
  },
  familyPageSub: {
    en: "Use UnityVault individually, or link trusted family members so everyone's flagged alerts appear together in one unified shield.",
    hi: "UnityVault को अकेले इस्तेमाल करें, या भरोसेमंद परिवार के सदस्यों को जोड़ें ताकि सभी के संदिग्ध अलर्ट एक ही स्थान पर दिखें।",
    mr: "UnityVault वैयक्तिकरीत्या वापरा किंवा विश्वासू कुटुंबीयांना जोडा, जेणेकरून सर्वांचे संशयास्पद अलर्ट एकाच सुरक्षा कवचात दिसतील.",
  },
  accountCardTitle: {
    en: "Your UnityVault Account",
    hi: "आपका UnityVault खाता",
    mr: "तुमचे UnityVault खाते",
  },
  accountAuthBadge: {
    en: "Phase 2 connects Supabase Sign-In / Sign-Up here",
    hi: "Phase 2 में यहाँ Supabase लॉगिन / साइन-अप जुड़ेगा",
    mr: "Phase 2 मध्ये येथे Supabase लॉगिन / साइन-अप जोडले जाईल",
  },
  inviteCodeLabel: {
    en: "Your Family Invite Code",
    hi: "आपका परिवार आमंत्रण कोड",
    mr: "तुमचा कुटुंब निमंत्रण कोड",
  },
  addMemberHeading: {
    en: "Add a Family Member",
    hi: "परिवार का सदस्य जोड़ें",
    mr: "कुटुंबातील सदस्य जोडा",
  },
  addMemberNamePlaceholder: {
    en: "Member name (e.g., Meera Deshmukh)",
    hi: "सदस्य का नाम (जैसे मीरा देशमुख)",
    mr: "सदस्याचे नाव (उदा. मीरा देशमुख)",
  },
  addMemberRelationPlaceholder: {
    en: "Relation (e.g., Mother, Son)",
    hi: "रिश्ता (जैसे माताजी, बेटा)",
    mr: "नाते (उदा. आई, मुलगा)",
  },
  addMemberEmailPlaceholder: {
    en: "Email or invite code",
    hi: "ईमेल या आमंत्रण कोड",
    mr: "ईमेल किंवा निमंत्रण कोड",
  },
  addMemberBtn: {
    en: "Link to Family Circle",
    hi: "परिवार मंडल में जोड़ें",
    mr: "कुटुंब मंडळात जोडा",
  },
  linkedMembersHeading: {
    en: "Linked Members",
    hi: "जुड़े हुए सदस्य",
    mr: "जोडलेले सदस्य",
  },
  noLinkedMembersNote: {
    en: "Individual Mode Active — No external members linked right now. Add a family member above to merge feeds.",
    hi: "व्यक्तिगत मोड सक्रिय — अभी कोई अन्य सदस्य जुड़ा नहीं है। फ़ीड जोड़ने के लिए ऊपर सदस्य जोड़ें।",
    mr: "वैयक्तिक मोड सक्रिय — सध्या कोणताही बाह्य सदस्य जोडलेला नाही. अलर्ट एकत्र पाहण्यासाठी वरून सदस्य जोडा.",
  },
  consentActiveLabel: {
    en: "Sharing Flagged Alerts",
    hi: "फ्लैग अलर्ट साझा",
    mr: "फक्त धोका अलर्ट शेअर",
  },
  consentPausedLabel: {
    en: "Sharing Paused",
    hi: "साझा करना रुका है",
    mr: "शेअरिंग थांबवलेले",
  },
  removeMemberBtn: {
    en: "Remove",
    hi: "हटाएं",
    mr: "काढा",
  },
  whitelistHeading: {
    en: "Trusted Whitelist",
    hi: "विश्वसनीय सूची (Whitelist)",
    mr: "विश्वासू यादी (Whitelist)",
  },
  whitelistDesc: {
    en: "Known banks, doctors, or local shops never trigger false alarms.",
    hi: "जाने-माने बैंक, डॉक्टर या दुकानों से गलत अलर्ट नहीं आते।",
    mr: "ओळखीच्या बँका, डॉक्टर किंवा दुकानांकडून खोटे अलर्ट येत नाहीत.",
  },
  whitelistValuePlaceholder: {
    en: "UPI ID, phone, or sender (e.g. VM-HDFCBK)",
    hi: "UPI आईडी, फ़ोन या प्रेषक (जैसे VM-HDFCBK)",
    mr: "UPI पत्ता, फोन किंवा पाठवणारा (उदा. VM-HDFCBK)",
  },
  whitelistLabelPlaceholder: {
    en: "Label (e.g. HDFC Official)",
    hi: "नाम (जैसे HDFC आधिकारिक)",
    mr: "नाव (उदा. HDFC अधिकृत)",
  },
  addWhitelistBtn: {
    en: "Add",
    hi: "जोड़ें",
    mr: "जोडा",
  },
  resetDemoBtn: {
    en: "Reset Demo Data",
    hi: "डेमो डेटा रीसेट करें",
    mr: "डेमो डेटा रीसेट करा",
  },
};

export const MODULE_WORKSPACE_COPY = {
  architecturePrefix: {
    en: "How it protects:",
    hi: "यह कैसे सुरक्षा करता है:",
    mr: "हे कसे संरक्षण करते:",
  },
  messageCardTitle: {
    en: "Check WhatsApp, SMS, Screenshot, or PDF",
    hi: "WhatsApp, SMS, स्क्रीनशॉट या PDF जांचें",
    mr: "WhatsApp, SMS, स्क्रीनशॉट किंवा PDF तपासा",
  },
  messageCardDesc: {
    en: "Paste suspicious text below or test a sample. In Phase 5 & 8, Android Share → UnityVault also drops messages and bill PDFs directly here.",
    hi: "नीचे संदिग्ध संदेश पेस्ट करें या नमुना जांचें। Phase 5 व 8 में Android Share → UnityVault सीधे संदेश और PDF यहाँ भेजेगा।",
    mr: "खाली संशयास्पद मजकूर पेस्ट करा किंवा नमुना पहा. Phase 5 व 8 मध्ये Android Share → UnityVault थेट मेसेज व PDF येथे पाठवेल.",
  },
  messageTextareaPlaceholder: {
    en: "Paste any suspicious WhatsApp message, SMS, or KYC link here...",
    hi: "कोई भी संदिग्ध WhatsApp संदेश, SMS या KYC लिंक यहाँ पेस्ट करें...",
    mr: "कोणताही संशयास्पद WhatsApp मेसेज, SMS किंवा KYC लिंक येथे पेस्ट करा...",
  },
  previewCheckBtn: {
    en: "Run Preview Check",
    hi: "सुरक्षा जांच चलाएं",
    mr: "सुरक्षा तपासणी करा",
  },
  loadPresetBtn: {
    en: "Load Electricity Scam Sample",
    hi: "बिजली स्कैम नमूना भरें",
    mr: "वीज बिल फसवणूक नमुना भरा",
  },
  pdfTitle: {
    en: "Screenshot & Fake PDF Check",
    hi: "स्क्रीनशॉट और नकली PDF जांच",
    mr: "स्क्रीनशॉट आणि बनावट PDF तपासणी",
  },
  pdfDesc: {
    en: "Drop WhatsApp screenshots (.png, .jpg) or fake electricity / court notice PDFs (.pdf). Gemini Multimodal inspects visual layout and embedded QR links in Phase 3 & 5.",
    hi: "WhatsApp स्क्रीनशॉट (.png, .jpg) या नकली बिजली / कोर्ट नोटिस PDF (.pdf) जांचें। Phase 3 व 5 में Gemini इन्हें पढ़कर खतरा बताता है।",
    mr: "WhatsApp स्क्रीनशॉट (.png, .jpg) किंवा बनावट वीज / कोर्ट नोटीस PDF (.pdf) तपासा. Phase 3 व 5 मध्ये Gemini थेट मजकूर आणि QR तपासते.",
  },
  pdfBtn: {
    en: "Preview PDF / Screenshot Check",
    hi: "PDF / स्क्रीनशॉट जांच देखें",
    mr: "PDF / स्क्रीनशॉट तपासणी पहा",
  },
  qrScannerTitle: {
    en: "Camera & Screenshot QR Inspector",
    hi: "कैमरा और स्क्रीनशॉट QR जांच",
    mr: "कॅमेरा व स्क्रीनशॉट QR तपासणी",
  },
  qrScannerDesc: {
    en: "Decodes upi://pay links and website URLs before your payment app opens.",
    hi: "पेमेंट ऐप खुलने से पहले ही upi://pay लिंक और वेबसाइट URL की जांच करता है।",
    mr: "पेमेंट अ‍ॅप उघडण्यापूर्वीच upi://pay लिंक आणि वेबसाइट URL तपासते.",
  },
  qrSimulateBtn: {
    en: "Simulate Malicious UPI QR Scan",
    hi: "नकली UPI QR स्कैन जांचें",
    mr: "बनावट UPI QR स्कॅन तपासा",
  },
  qrAnatomyTitle: {
    en: "Sample upi://pay Anatomy Check",
    hi: "नमूना upi://pay विवरण जांच",
    mr: "नमुना upi://pay तपशील तपासणी",
  },
  qrPaLabel: {
    en: "Payee Address (pa)",
    hi: "पाने वाले की UPI आईडी (pa)",
    mr: "पैसे घेणाऱ्याचा पत्ता (pa)",
  },
  qrPnLabel: {
    en: "Payee Name (pn)",
    hi: "पाने वाले का नाम (pn)",
    mr: "पैसे घेणाऱ्याचे नाव (pn)",
  },
  qrAmLabel: {
    en: "Locked Amount (am)",
    hi: "तय राशि (am)",
    mr: "निश्चित रक्कम (am)",
  },
  qrDebitTag: {
    en: "₹4,999.00 (DEBIT)",
    hi: "₹4,999.00 (कटेंगे)",
    mr: "₹4,999.00 (कपात)",
  },
  qrGoldenRule: {
    en: "Golden UPI Rule: You NEVER scan a QR code or enter your UPI PIN to receive money or cashback.",
    hi: "सुनहरा UPI नियम: पैसे या कैशबैक पाने के लिए कभी भी QR कोड स्कैन या UPI PIN दर्ज नहीं करना होता।",
    mr: "महत्त्वाचा UPI नियम: पैसे किंवा कॅशबॅक मिळवण्यासाठी कधीही QR कोड स्कॅन करावा किंवा UPI PIN टाकावा लागत नाही.",
  },
  callTitle: {
    en: "Check Caller Number Reputation",
    hi: "कॉलर नंबर प्रतिष्ठा जांचें",
    mr: "कॉलर नंबरची खात्री तपासा",
  },
  callCheckBtn: {
    en: "Check Number",
    hi: "नंबर जांचें",
    mr: "नंबर तपासा",
  },
  callNote: {
    en: "CallScreeningService in our APK checks incoming caller numbers within Android's 5-second limit. It does not record live calls; upload dialer recordings or voice notes on the right.",
    hi: "ऐप में CallScreeningService कॉल आने के 5 सेकंड के भीतर नंबर की जांच करता है। यह लाइव कॉल रिकॉर्ड नहीं करता; आप रिकॉर्ड की गई ऑडियो फाइल दाईं ओर जांच सकते हैं।",
    mr: "अ‍ॅपमधील CallScreeningService कॉल येताच ५ सेकंदात नंबर तपासते. ते थेट कॉल रेकॉर्ड करत नाही; तुम्ही रेकॉर्ड केलेली ऑडिओ क्लिप उजवीकडे तपासू शकता.",
  },
  audioTitle: {
    en: "Recorded Call & Voice-Note Analyzer",
    hi: "रिकॉर्डेड कॉल व वॉइस-नोट जांच",
    mr: "रेकॉर्ड केलेला कॉल व व्हॉइस-नोट तपासणी",
  },
  audioDesc: {
    en: "Upload a phone recording (.mp3, .m4a, .wav) or WhatsApp voice note. Gemini listens directly for Digital Arrest threats or OTP coercion.",
    hi: "कॉल रिकॉर्डिंग (.mp3, .m4a, .wav) या WhatsApp वॉइस नोट अपलोड करें। Gemini सीधे सुनकर डिजिटल अरेस्ट या OTP दबाव पकड़ता है।",
    mr: "कॉल रेकॉर्डिंग (.mp3, .m4a, .wav) किंवा WhatsApp व्हॉइस नोट अपलोड करा. Gemini थेट ऐकून डिजिटल अरेस्ट किंवा OTP दबाव ओळखते.",
  },
  audioBtn: {
    en: "Preview Audio Scam Check",
    hi: "ऑडियो स्कैम जांच देखें",
    mr: "ऑडिओ फसवणूक तपासणी पहा",
  },
  emailTitle: {
    en: "Authorized Gmail Phishing Protection",
    hi: "सुरक्षित Gmail फ़िशिंग सुरक्षा",
    mr: "अधिकृत Gmail फिशिंग सुरक्षा",
  },
  emailDesc: {
    en: "Connects with explicit consent (gmail.readonly). Normal newsletters stay ignored; fake bank warnings and dangerous attachments trigger alerts.",
    hi: "स्पष्ट अनुमति (gmail.readonly) से जुड़ता है। सामान्य न्यूज़लेटर अनदेखे रहते हैं; केवल नकली बैंक ईमेल और खतरनाक फाइलों पर अलर्ट आता है।",
    mr: "स्पष्ट संमतीने (gmail.readonly) जोडले जाते. नेहमीचे ईमेल दुर्लक्षित केले जातात; फक्त बनावट बँक ईमेल आणि धोकादायक फाइल्सवर अलर्ट येतो.",
  },
  emailBtn: {
    en: "Preview Gmail Phishing Scan",
    hi: "Gmail फ़िशिंग स्कैन देखें",
    mr: "Gmail फिशिंग स्कॅन पहा",
  },
  previewResultHeader: {
    en: "High-Risk Scam Indicators Detected (Phase 1 Preview)",
    hi: "उच्च जोखिम वाले स्कैम संकेत मिले (Phase 1 पूर्वावलोकन)",
    mr: "अतिधोकादायक फसवणूक संकेत आढळले (Phase 1 पूर्वावलोकन)",
  },
  moduleAlertsHeading: {
    en: "Recent Alerts From This Tool",
    hi: "इस टूल से हाल के अलर्ट",
    mr: "या साधनातील अलीकडील अलर्ट",
  },
};

export const HELPLINE_SAMPLE_SCRIPT: Record<
  Language,
  {
    title: string;
    subtitle: string;
    greeting: string;
    sampleWarning: string;
    quickPrompts: string[];
    safetyRule: string;
    replyFallback: string;
    listenLabel: string;
    speakingLabel: string;
    quickHeader: string;
    inputPlaceholder: string;
  }
> = {
  en: {
    title: "UnityVault Safety Bot",
    subtitle: "AI Guidance Assistant • English",
    greeting:
      "Namaskar! I am UnityVault Safety Bot. Share any confusing message, bill PDF, call, or QR code—I will explain clearly in simple words.",
    sampleWarning:
      "UnityVault detected strong scam indicators in that alert. Never share your OTP, UPI PIN, or install AnyDesk. Real utilities or banks never force payment via personal links.",
    quickPrompts: [
      "Is this electricity bill disconnection message real?",
      "Someone asked me to scan a QR code to receive money",
      "A caller says my SIM or KYC will be blocked today",
    ],
    safetyRule:
      "Safety Rule: UnityVault AI will NEVER ask for your OTP, UPI PIN, passwords, or money.",
    replyFallback:
      "Safe advice: Do NOT tap unknown links, enter your UPI PIN, or install AnyDesk. Verify directly on the official number printed on your bank card or physical bill.",
    listenLabel: "Listen Aloud",
    speakingLabel: "Speaking...",
    quickHeader: "Common Questions (Tap One)",
    inputPlaceholder: "Ask about any message, call, PDF, or QR...",
  },
  hi: {
    title: "UnityVault सुरक्षा बॉट",
    subtitle: "AI सुरक्षा सहायक • हिन्दी",
    greeting:
      "नमस्कार! मैं UnityVault सुरक्षा बॉट हूँ। आपको जो संदेश, बिल PDF, कॉल या QR कोड संदिग्ध लगे, वह पूछें—मैं आसान भाषा में समझाऊँगा।",
    sampleWarning:
      "UnityVault को इस अलर्ट में धोखाधड़ी के गंभीर संकेत मिले हैं। कभी भी अपना OTP, UPI PIN न बताएं और AnyDesk ऐप डाउनलोड न करें।",
    quickPrompts: [
      "क्या आज रात बिजली कटने वाला यह मैसेज असली है?",
      "कोई पैसे भेजने के लिए QR कोड स्कैन करने को कह रहा है",
      "फोन पर बोल रहे हैं कि आज मेरा KYC और सिम बंद हो जाएगा",
    ],
    safetyRule:
      "सुरक्षा नियम: UnityVault AI कभी भी आपका OTP, UPI PIN, पासवर्ड या पैसे नहीं मांगेगा।",
    replyFallback:
      "सुरक्षित सलाह: किसी अनजान लिंक पर क्लिक न करें, UPI PIN न डालें और AnyDesk इंस्टॉल न करें। पुष्टि के लिए केवल बैंक कार्ड या बिल पर छपे असली नंबर पर कॉल करें।",
    listenLabel: "सुनें",
    speakingLabel: "बोल रहा है...",
    quickHeader: "आम सवाल (एक चुनें)",
    inputPlaceholder: "किसी भी संदेश, कॉल, PDF या QR के बारे में पूछें...",
  },
  mr: {
    title: "UnityVault सुरक्षा बॉट",
    subtitle: "AI सुरक्षा सहाय्यक • मराठी",
    greeting:
      "नमस्कार! मी UnityVault सुरक्षा बॉट आहे. तुम्हाला कोणताही मेसेज, बिल PDF, कॉल किंवा QR कोड संशयास्पद वाटल्यास विचारा—मी सोप्या भाषेत समजावून सांगेन.",
    sampleWarning:
      "UnityVault ला या अलर्टमध्ये फसवणुकीचे स्पष्ट संकेत दिसले आहेत. कृपया तुमचा OTP, UPI PIN कोणालाही सांगू नका आणि AnyDesk डाउनलोड करू नका.",
    quickPrompts: [
      "आज रात्री वीज बिल कट होईल हा मेसेज खरा आहे का?",
      "पैसे मिळवण्यासाठी कोणीतरी QR कोड स्कॅन करायला सांगत आहे",
      "कॉलवरून सांगत आहेत की माझे KYC आज बंद होणार आहे",
    ],
    safetyRule:
      "सुरक्षा हमी: UnityVault AI कधीही तुमचा OTP, UPI PIN, पासवर्ड किंवा पैसे मागणार नाही.",
    replyFallback:
      "सुरक्षित सल्ला: अनोळखी लिंक उघडू नका, UPI PIN टाकू नका आणि AnyDesk इन्स्टॉल करू नका. खात्री करण्यासाठी बँक कार्ड किंवा खऱ्या बिलावरील अधिकृत नंबरवरच कॉल करा.",
    listenLabel: "ऐका",
    speakingLabel: "बोलत आहे...",
    quickHeader: "नेहमीचे प्रश्न (एक निवडा)",
    inputPlaceholder: "कोणत्याही मेसेज, कॉल, PDF किंवा QR बद्दल विचारा...",
  },
};
