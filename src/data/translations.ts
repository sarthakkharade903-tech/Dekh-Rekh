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

export function formatRelativeTime(isoString: string, lang: Language): string {
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return isoString;
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) {
    return lang === "hi" ? "अभी-अभी" : lang === "mr" ? "आत्ताच" : "Just now";
  }
  if (diffMin < 60) {
    return lang === "hi"
      ? `${diffMin} मिनट पहले`
      : lang === "mr"
        ? `${diffMin} मिनिटांपूर्वी`
        : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === "hi"
      ? `${diffHr} घंटे पहले`
      : lang === "mr"
        ? `${diffHr} तासांपूर्वी`
        : `${diffHr}h ago`;
  }
  const diffDay = Math.floor(diffHr / 24);
  return lang === "hi"
    ? `${diffDay} दिन पहले`
    : lang === "mr"
      ? `${diffDay} दिवसांपूर्वी`
      : `${diffDay}d ago`;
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
  navSettings: {
    en: "Settings",
    hi: "सेटिंग्स",
    mr: "सेटिंग्ज",
  },
  safetyBotBtn: {
    en: "Safety Bot",
    hi: "सुरक्षा बॉट",
    mr: "सुरक्षा बॉट",
  },
  signOutBtn: {
    en: "Sign Out",
    hi: "लॉग आउट",
    mr: "बाहेर पडा",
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
    en: "Your account is running in Individual Shield mode. Add a family member anytime in Family Circle to merge flagged alerts in one place.",
    hi: "आपका खाता व्यक्तिगत सुरक्षा मोड में है। फ्लैग किए गए अलर्ट साझा करने के लिए कभी भी परिवार मंडल से सदस्य जोड़ें।",
    mr: "तुमचे खाते वैयक्तिक सुरक्षा मोडमध्ये आहे. संशयास्पद अलर्ट एकत्र पाहण्यासाठी कुटुंब मंडळातून कधीही सदस्य जोडा.",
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
    en: "Scan Message / File",
    hi: "संदेश / फ़ाइल जांचें",
    mr: "मेसेज / फाइल तपासा",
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
    en: "Timeline & File Vault",
    hi: "सुरक्षा टाइमलाइन व फ़ाइल वॉल्ट",
    mr: "सुरक्षा टाइमलाइन व फाइल वॉल्ट",
  },
  vaultAllFilter: {
    en: "All Items",
    hi: "सभी आइटम",
    mr: "सर्व नोंदी",
  },
  vaultThreatsFilter: {
    en: "Flagged Threats",
    hi: "खतरे व अलर्ट",
    mr: "धोका व अलर्ट्स",
  },
  vaultPrivateFilter: {
    en: "Private Safe Vault",
    hi: "निजी सुरक्षित फ़ाइलें",
    mr: "खाजगी सुरक्षित फाइल्स",
  },
  allDatesLabel: {
    en: "All Dates",
    hi: "सभी तिथियाँ",
    mr: "सर्व तारखा",
  },
  todayLabel: {
    en: "Today",
    hi: "आज",
    mr: "आज",
  },
  activeDaysLabel: {
    en: "Active Days:",
    hi: "सक्रिय दिन:",
    mr: "सक्रिय दिवस:",
  },
  pickDateLabel: {
    en: "Pick Date",
    hi: "तारीख चुनें",
    mr: "तारीख निवडा",
  },
  enablePopupsTitle: {
    en: "OS Scam Alerts:",
    hi: "तुरंत स्क्रीन अलर्ट:",
    mr: "तात्काळ स्क्रीन अलर्ट:",
  },
  enablePopupsBtn: {
    en: "Turn On Pop-Ups",
    hi: "पॉप-अप चालू करें",
    mr: "पॉप-अप सुरू करा",
  },
  privateSafeBadge: {
    en: "Private Safe • Only You",
    hi: "निजी सुरक्षित • केवल आप",
    mr: "खाजगी सुरक्षित • फक्त तुम्ही",
  },
  howItChecksToggle: {
    en: "How Dekh-Rekh checks this",
    hi: "Dekh-Rekh इसकी जांच कैसे करता है",
    mr: "Dekh-Rekh हे कसे तपासते",
  },
  examplesBtnLabel: {
    en: "Examples",
    hi: "उदाहरण",
    mr: "उदाहरणे",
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
  sharingBannerEyebrow: {
    en: "SHARED PROTECTION ACTIVE",
    hi: "साझा सुरक्षा सक्रिय",
    mr: "सामायिक सुरक्षा सक्रिय",
  },
  sharingBannerTitle: {
    en: "Threat alerts shared with",
    hi: "खतरा अलर्ट साझा:",
    mr: "धोका अलर्ट शेअर:",
  },
  sharingBannerSub: {
    en: "Only flagged scams are sent—private chats stay hidden.",
    hi: "केवल संदिग्ध स्कैम भेजे जाते हैं—निजी चैट गुप्त रहती हैं।",
    mr: "फक्त संशयास्पद फसवणूक अलर्ट पाठवले जातात—खाजगी चॅट्स गुप्त राहतात.",
  },
  manageLink: {
    en: "Manage",
    hi: "प्रबंधित करें",
    mr: "व्यवस्थापन",
  },
  allClearTitle: {
    en: "No Flagged Alerts Yet",
    hi: "अभी कोई अलर्ट दर्ज नहीं",
    mr: "अद्याप कोणताही अलर्ट नोंदलेला नाही",
  },
  noAlertsFound: {
    en: "No flagged threats recorded yet. Threats caught by your protection tools or shared by linked family members will appear here.",
    hi: "अभी तक कोई संदिग्ध खतरा दर्ज नहीं हुआ है। सुरक्षा टूल या जुड़े परिवार के सदस्यों द्वारा साझा किए गए खतरे यहाँ दिखेंगे।",
    mr: "अद्याप कोणताही संशयास्पद धोका नोंदवला गेलेला नाही. सुरक्षा साधनांमधील किंवा जोडलेल्या कुटुंबातील सदस्यांनी शेअर केलेले धोके येथे दिसतील.",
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
    en: "Use Dekh-Rekh individually, or invite trusted family members by email with explicit consent.",
    hi: "Dekh-Rekh को अकेले उपयोग करें, या स्पष्ट सहमति के साथ ईमेल द्वारा परिवार के सदस्यों को जोड़ें।",
    mr: "Dekh-Rekh वैयक्तिकरीत्या वापरा किंवा स्पष्ट संमतीसह ईमेलद्वारे कुटुंबातील सदस्यांना आमंत्रित करा.",
  },
  accountCardTitle: {
    en: "Signed-In Account",
    hi: "लॉगिन किया गया खाता",
    mr: "लॉगिन केलेले खाते",
  },
  inviteCodeHeading: {
    en: "Invite a Family Member",
    hi: "परिवार के सदस्य को आमंत्रित करें",
    mr: "कुटुंबातील सदस्याला आमंत्रित करा",
  },
  inviteEmailLabel: {
    en: "Family Member Email (Gmail)",
    hi: "परिवार के सदस्य का ईमेल (Gmail)",
    mr: "कुटुंबातील सदस्याचा ईमेल (Gmail)",
  },
  inviteRelationLabel: {
    en: "Who are you protecting?",
    hi: "आप किसकी सुरक्षा कर रहे हैं?",
    mr: "तुम्ही कोणाचे संरक्षण करत आहात?",
  },
  previewInviteBtn: {
    en: "Review & Accept",
    hi: "समीक्षा करें व स्वीकारें",
    mr: "तपासा आणि स्वीकारा",
  },
  declineInviteBtn: {
    en: "Decline",
    hi: "अस्वीकार करें",
    mr: "नाकारा",
  },
  cancelInviteBtn: {
    en: "Cancel",
    hi: "रद्द करें",
    mr: "रद्द करा",
  },
  addMemberRelationPlaceholder: {
    en: "e.g., Father, Mother, Son, Spouse",
    hi: "जैसे पिताजी, माताजी, बेटा, जीवनसाथी",
    mr: "उदा. वडील, आई, मुलगा, जोडीदार",
  },
  addMemberEmailPlaceholder: {
    en: "familymember@gmail.com",
    hi: "familymember@gmail.com",
    mr: "familymember@gmail.com",
  },
  createInviteBtn: {
    en: "Send Family Invitation",
    hi: "परिवार आमंत्रण भेजें",
    mr: "कुटुंब निमंत्रण पाठवा",
  },
  linkedMembersHeading: {
    en: "Family Links",
    hi: "परिवार लिंक",
    mr: "कुटुंब जोडण्या",
  },
  noLinkedMembersNote: {
    en: "Individual Mode Active — No family members linked yet. Enter a family member's email above to send an invitation.",
    hi: "व्यक्तिगत मोड सक्रिय — अभी कोई सदस्य जुड़ा नहीं है। आमंत्रण भेजने के लिए ऊपर परिवार के सदस्य का ईमेल दर्ज करें।",
    mr: "वैयक्तिक मोड सक्रिय — अद्याप कोणताही सदस्य जोडलेला नाही. निमंत्रण पाठवण्यासाठी वर सदस्याचा ईमेल टाका.",
  },
  pendingOutgoingLabel: {
    en: "Pending Acceptance",
    hi: "स्वीकृति लंबित",
    mr: "स्वीकृती प्रलंबित",
  },
  incomingInvitesHeading: {
    en: "Pending Protection Requests For You",
    hi: "आपके लिए लंबित सुरक्षा अनुरोध",
    mr: "तुमच्यासाठी प्रलंबित संरक्षण विनंत्या",
  },
  consentModalTitle: {
    en: "Legal Consent & Privacy Disclosure",
    hi: "कानूनी सहमति और गोपनीयता सूचना",
    mr: "कायदेशीर संमती आणि गोपनीयता सूचना",
  },
  consentModalBody: {
    en: "By approving, ONLY flagged scam and spam threat alerts from your account will appear on your protector's dashboard. Your private chats, ordinary SMS, and personal emails are NEVER shared. Their personal alerts stay private to them.",
    hi: "स्वीकार करने पर केवल आपके खाते के फ्लैग किए गए स्कैम व खतरे वाले अलर्ट ही आपके रक्षक के डैशबोर्ड पर दिखेंगे। आपकी निजी चैट, सामान्य SMS और निजी ईमेल कभी साझा नहीं होते। उनके निजी अलर्ट आपके पास नहीं आते।",
    mr: "मंजुरी दिल्यास फक्त तुमच्या खात्यातील संशयास्पद फसवणूक व धोका अलर्टच तुमच्या रक्षकाच्या डॅशबोर्डवर दिसतील. तुमच्या खाजगी चॅट्स, नेहमीचे SMS आणि वैयक्तिक ईमेल कधीच शेअर होत नाहीत. त्यांचे वैयक्तिक अलर्ट त्यांच्यापुरतेच राहतात.",
  },
  consentShareToggle: {
    en: "I agree to share ONLY flagged scam & threat alerts from my account",
    hi: "मैं अपने खाते से केवल फ्लैग किए गए स्कैम व खतरा अलर्ट साझा करने की सहमति देता/देती हूँ",
    mr: "मी माझ्या खात्यातून फक्त संशयास्पद फसवणूक व धोका अलर्ट शेअर करण्यास संमती देतो/देते",
  },
  approveConsentBtn: {
    en: "Approve & Share Threat Alerts",
    hi: "सहमति दें व अलर्ट साझा करें",
    mr: "संमती द्या आणि धोका अलर्ट शेअर करा",
  },
  statusMonitoringLabel: {
    en: "Monitoring Their Alerts",
    hi: "आप उनके अलर्ट देख रहे हैं",
    mr: "तुम्ही त्यांचे अलर्ट पाहत आहात",
  },
  statusSharingOnLabel: {
    en: "Threat Alerts Shared: ON",
    hi: "खतरा अलर्ट साझा: चालू",
    mr: "धोका अलर्ट शेअर: सुरू",
  },
  statusSharingPausedLabel: {
    en: "Sharing Paused",
    hi: "साझा करना रुका है",
    mr: "शेअरिंग थांबवले",
  },
  pauseSharingBtn: {
    en: "Pause",
    hi: "रोकें",
    mr: "थांबवा",
  },
  resumeSharingBtn: {
    en: "Resume",
    hi: "फिर चालू करें",
    mr: "पुन्हा सुरू करा",
  },
  removeMemberBtn: {
    en: "Unlink",
    hi: "हटाएं",
    mr: "काढा",
  },
  whitelistHeading: {
    en: "Trusted Whitelist",
    hi: "विश्वसनीय सूची",
    mr: "विश्वासू यादी",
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
  whitelistIdentifierRequired: {
    en: "Please enter a UPI ID, phone number, domain, or sender ID before adding.",
    hi: "जोड़ने से पहले कृपया UPI आईडी, फ़ोन नंबर, डोमेन या प्रेषक आईडी दर्ज करें।",
    mr: "जोडण्यापूर्वी कृपया UPI आयडी, फोन नंबर, डोमेन किंवा पाठवणाऱ्याचा आयडी प्रविष्ट करा.",
  },
  devicePairingHeading: {
    en: "Companion Mobile Pairing (Advanced)",
    hi: "मोबाइल साथी कोड (एडवांस्ड)",
    mr: "मोबाइल सोबती कोड (अ‍ॅडव्हान्स्ड)",
  },
  devicePairingDesc: {
    en: "Generate a one-time 6-digit code to pair the background Android shield app without entering passwords.",
    hi: "बिना पासवर्ड डाले बैकग्राउंड एंड्रॉइड सुरक्षा ऐप जोड़ने के लिए 6-अंकीय कोड बनाएं।",
    mr: "पासवर्ड न टाकता अँड्रॉइड सुरक्षा अ‍ॅप जोडण्यासाठी ६ अंकी कोड तयार करा.",
  },
  generateDeviceBtn: {
    en: "Generate Device Token",
    hi: "डिवाइस टोकन बनाएं",
    mr: "डिव्हाइस टोकन तयार करा",
  },
  settingsTitle: {
    en: "Account Settings",
    hi: "खाता सेटिंग्स",
    mr: "खाते सेटिंग्ज",
  },
  settingsSub: {
    en: "Update your display name, preferred language, or account password.",
    hi: "अपना नाम, पसंदीदा भाषा या खाता पासवर्ड बदलें।",
    mr: "तुमचे नाव, आवडती भाषा किंवा खाते पासवर्ड बदला.",
  },
  profileSectionTitle: {
    en: "Profile & Language",
    hi: "प्रोफ़ाइल और भाषा",
    mr: "प्रोफाइल आणि भाषा",
  },
  displayNameLabel: {
    en: "Display Name",
    hi: "प्रदर्शित नाम",
    mr: "दिसणारे नाव",
  },
  saveProfileBtn: {
    en: "Save Name",
    hi: "नाम सहेजें",
    mr: "नाव जतन करा",
  },
  passwordSectionTitle: {
    en: "Change Password",
    hi: "पासवर्ड बदलें",
    mr: "पासवर्ड बदला",
  },
  newPasswordLabel: {
    en: "New Password",
    hi: "नया पासवर्ड",
    mr: "नवीन पासवर्ड",
  },
  confirmPasswordLabel: {
    en: "Confirm New Password",
    hi: "नए पासवर्ड की पुष्टि करें",
    mr: "नवीन पासवर्डची खात्री करा",
  },
  updatePasswordBtn: {
    en: "Update Password",
    hi: "पासवर्ड अपडेट करें",
    mr: "पासवर्ड अपडेट करा",
  },
  passwordMismatchError: {
    en: "Passwords do not match.",
    hi: "दोनों पासवर्ड मेल नहीं खाते।",
    mr: "दोन्ही पासवर्ड जुळत नाहीत.",
  },
  passwordMinLengthError: {
    en: "Password must be at least 6 characters.",
    hi: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
    mr: "पासवर्ड किमान ६ अक्षरांचा असणे आवश्यक आहे.",
  },
  passwordUpdatedMsg: {
    en: "Password updated successfully.",
    hi: "पासवर्ड सफलतापूर्वक बदल गया।",
    mr: "पासवर्ड यशस्वीरित्या बदलला.",
  },
};

export const AUTH_COPY = {
  loginTitle: {
    en: "Sign in to Dekh-Rekh",
    hi: "Dekh-Rekh में लॉगिन करें",
    mr: "Dekh-Rekh मध्ये लॉगिन करा",
  },
  loginSubtitle: {
    en: "Access your personal shield and linked family alerts.",
    hi: "अपने व्यक्तिगत सुरक्षा कवच और परिवार के अलर्ट देखें।",
    mr: "तुमचे वैयक्तिक सुरक्षा कवच आणि कुटुंबाचे अलर्ट पहा.",
  },
  signupTitle: {
    en: "Create Your Dekh-Rekh Account",
    hi: "अपना Dekh-Rekh खाता बनाएं",
    mr: "तुमचे Dekh-Rekh खाते तयार करा",
  },
  signupSubtitle: {
    en: "Start individually in seconds—link family members whenever you choose.",
    hi: "कुछ सेकंड में अकेले शुरुआत करें—जब चाहें परिवार को जोड़ें।",
    mr: "काही सेकंदांत वैयक्तिक सुरुवात करा—वाटेल तेव्हा कुटुंबातील सदस्यांना जोडा.",
  },
  fullNameLabel: {
    en: "Full Name",
    hi: "पूरा नाम",
    mr: "पूर्ण नाव",
  },
  emailLabel: {
    en: "Email Address",
    hi: "ईमेल पता",
    mr: "ईमेल पत्ता",
  },
  passwordLabel: {
    en: "Password",
    hi: "पासवर्ड",
    mr: "पासवर्ड",
  },
  passwordMinPlaceholder: {
    en: "Min 6 characters",
    hi: "कम से कम 6 अक्षर",
    mr: "किमान ६ अक्षरे",
  },
  passwordRequirementHint: {
    en: "Must be at least 6 characters long.",
    hi: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
    mr: "पासवर्ड किमान ६ अक्षरांचा असावा.",
  },
  fullNamePlaceholder: {
    en: "e.g. Sunita Deshmukh",
    hi: "जैसे सुनीता देशमुख",
    mr: "उदा. सुनीता देशमुख",
  },
  privacyPolicyLink: {
    en: "Privacy Policy",
    hi: "गोपनीयता नीति",
    mr: "गोपनीयता धोरण",
  },
  preferredLangLabel: {
    en: "Preferred Language",
    hi: "पसंदीदा भाषा",
    mr: "आवडती भाषा",
  },
  loginButton: {
    en: "Sign In",
    hi: "लॉगिन करें",
    mr: "लॉगिन करा",
  },
  signupButton: {
    en: "Create Account",
    hi: "खाता बनाएं",
    mr: "खाते तयार करा",
  },
  noAccountPrompt: {
    en: "New to Dekh-Rekh?",
    hi: "Dekh-Rekh पर नए हैं?",
    mr: "Dekh-Rekh वर नवीन आहात?",
  },
  hasAccountPrompt: {
    en: "Already have an account?",
    hi: "पहले से खाता है?",
    mr: "आधीच खाते आहे का?",
  },
  goToSignup: {
    en: "Create an account",
    hi: "नया खाता बनाएं",
    mr: "नवीन खाते तयार करा",
  },
  goToLogin: {
    en: "Sign in instead",
    hi: "लॉगिन करें",
    mr: "लॉगिन करा",
  },
  privacyFooter: {
    en: "Consent-first architecture • Private chats are never uploaded or shared.",
    hi: "सहमति-आधारित सुरक्षा • निजी चैट कभी अपलोड या साझा नहीं होतीं।",
    mr: "संमती-आधारित सुरक्षा • खाजगी चॅट्स कधीच अपलोड किंवा शेअर होत नाहीत.",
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
    en: "Paste any forwarded SMS/WhatsApp message below, drop a screenshot or PDF, or share media directly from your phone.",
    hi: "नीचे कोई भी संदिग्ध WhatsApp/SMS संदेश पेस्ट करें, स्क्रीनशॉट या PDF डालें, या फोन से सीधे शेयर करें।",
    mr: "खाली संशयास्पद WhatsApp/SMS मजकूर पेस्ट करा, स्क्रीनशॉट किंवा PDF टाका, किंवा फोनवरून थेट शेअर करा.",
  },
  messageTextareaPlaceholder: {
    en: "Paste any suspicious WhatsApp message, SMS, or KYC link here...",
    hi: "कोई भी संदिग्ध WhatsApp संदेश, SMS या KYC लिंक यहाँ पेस्ट करें...",
    mr: "कोणताही संशयास्पद WhatsApp मेसेज, SMS किंवा KYC लिंक येथे पेस्ट करा...",
  },
  previewCheckBtn: {
    en: "Analyze Now (Live AI)",
    hi: "अभी लाइव AI से जांचें",
    mr: "आत्ता थेट AI ने तपासा",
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
    en: "Upload a WhatsApp screenshot (.png, .jpg, .webp) or fake electricity / court notice PDF (.pdf). Gemini Multimodal AI inspects visual cues and embedded QR links live.",
    hi: "WhatsApp स्क्रीनशॉट (.png, .jpg, .webp) या नकली बिजली / कोर्ट नोटिस PDF (.pdf) अपलोड करें। Gemini Multimodal AI इसे लाइव पढ़कर खतरा पहचानता है।",
    mr: "WhatsApp स्क्रीनशॉट (.png, .jpg, .webp) किंवा बनावट वीज / कोर्ट नोटीस PDF (.pdf) अपलोड करा. Gemini Multimodal AI थेट मजकूर आणि QR तपासते.",
  },
  pdfBtn: {
    en: "Upload & Analyze File",
    hi: "फ़ाइल अपलोड करें व जांचें",
    mr: "फाइल अपलोड करून तपासा",
  },
  qrScannerTitle: {
    en: "QR & Payment Link Inspector",
    hi: "QR व पेमेंट लिंक जांच",
    mr: "QR आणि पेमेंट लिंक तपासणी",
  },
  qrScannerDesc: {
    en: "Inspect upi://pay links, website URLs, QR screenshots, or physical QR codes before your payment app opens.",
    hi: "पेमेंट ऐप खुलने से पहले ही upi://pay लिंक, वेबसाइट URL, स्क्रीनशॉट या असली QR कोड जांचें।",
    mr: "पेमेंट अ‍ॅप उघडण्यापूर्वीच upi://pay लिंक, वेबसाइट URL, स्क्रीनशॉट किंवा प्रत्यक्ष QR कोड तपासा.",
  },
  qrSimulateBtn: {
    en: "Check QR / Link",
    hi: "QR / लिंक जांचें",
    mr: "QR / लिंक तपासा",
  },
  qrAnatomyTitle: {
    en: "Live QR & Link Anatomy",
    hi: "लाइव QR और लिंक विवरण",
    mr: "थेट QR आणि लिंक तपशील",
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
    en: "Checks official India bank/service prefixes (1600 vs 140 promo), scam reports, and uploaded dialer voice clips without recording live calls.",
    hi: "यह लाइव कॉल रिकॉर्ड किए बिना बैंक नंबर (1600 बनाम 140), स्कैम सूची व अपलोड की गई ऑडियो क्लिप की जांच करता है।",
    mr: "थेट कॉल रेकॉर्ड न करता अधिकृत बँक क्रमांक (१६०० विरुद्ध १४०), तक्रार यादी व अपलोड केलेल्या ऑडिओ क्लिपची तपासणी करते.",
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
    en: "Upload Audio Clip (.mp3 / .wav / .m4a)",
    hi: "ऑडियो क्लिप अपलोड करें (.mp3 / .wav / .m4a)",
    mr: "ऑडिओ क्लिप अपलोड करा (.mp3 / .wav / .m4a)",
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
    en: "Analyze Email Content Live",
    hi: "ईमेल सामग्री लाइव जांचें",
    mr: "ईमेल मजकूर थेट तपासा",
  },
  previewResultHeader: {
    en: "Live 5-Stage Security Verdict",
    hi: "लाइव 5-चरणीय सुरक्षा परिणाम",
    mr: "थेट ५-टप्प्यांचा सुरक्षा अहवाल",
  },
  moduleAlertsHeading: {
    en: "Recorded Alerts From This Tool",
    hi: "इस टूल से दर्ज अलर्ट",
    mr: "या साधनातील नोंदवलेले अलर्ट",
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
    title: "Dekh-Rekh Safety Bot",
    subtitle: "AI Guidance Assistant • English",
    greeting:
      "Namaskar! I am Dekh-Rekh Safety Bot. Share any confusing message, bill PDF, call, or QR code—I will explain clearly in simple words.",
    sampleWarning:
      "Dekh-Rekh detected strong scam indicators in that alert. Never share your OTP, UPI PIN, or install AnyDesk. Real utilities or banks never force payment via personal links.",
    quickPrompts: [
      "Is this electricity bill disconnection message real?",
      "Someone asked me to scan a QR code to receive money",
      "A caller says my SIM or KYC will be blocked today",
    ],
    safetyRule:
      "Safety Rule: Dekh-Rekh AI will NEVER ask for your OTP, UPI PIN, passwords, or money.",
    replyFallback:
      "Safe advice: Do NOT tap unknown links, enter your UPI PIN, or install AnyDesk. Verify directly on the official number printed on your bank card or physical bill.",
    listenLabel: "Listen Aloud",
    speakingLabel: "Speaking...",
    quickHeader: "Common Questions (Tap One)",
    inputPlaceholder: "Ask about any message, call, PDF, or QR...",
  },
  hi: {
    title: "Dekh-Rekh सुरक्षा बॉट",
    subtitle: "AI सुरक्षा सहायक • हिन्दी",
    greeting:
      "नमस्कार! मैं Dekh-Rekh सुरक्षा बॉट हूँ। आपको जो संदेश, बिल PDF, कॉल या QR कोड संदिग्ध लगे, वह पूछें—मैं आसान भाषा में समझाऊँगा।",
    sampleWarning:
      "Dekh-Rekh को इस अलर्ट में धोखाधड़ी के गंभीर संकेत मिले हैं। कभी भी अपना OTP, UPI PIN न बताएं और AnyDesk ऐप डाउनलोड न करें।",
    quickPrompts: [
      "क्या आज रात बिजली कटने वाला यह मैसेज असली है?",
      "कोई पैसे भेजने के लिए QR कोड स्कैन करने को कह रहा है",
      "फोन पर बोल रहे हैं कि आज मेरा KYC और सिम बंद हो जाएगा",
    ],
    safetyRule:
      "सुरक्षा नियम: Dekh-Rekh AI कभी भी आपका OTP, UPI PIN, पासवर्ड या पैसे नहीं मांगेगा।",
    replyFallback:
      "सुरक्षित सलाह: किसी अनजान लिंक पर क्लिक न करें, UPI PIN न डालें और AnyDesk इंस्टॉल न करें। पुष्टि के लिए केवल बैंक कार्ड या बिल पर छपे असली नंबर पर कॉल करें।",
    listenLabel: "सुनें",
    speakingLabel: "बोल रहा है...",
    quickHeader: "आम सवाल (एक चुनें)",
    inputPlaceholder: "किसी भी संदेश, कॉल, PDF या QR के बारे में पूछें...",
  },
  mr: {
    title: "Dekh-Rekh सुरक्षा बॉट",
    subtitle: "AI सुरक्षा सहाय्यक • मराठी",
    greeting:
      "नमस्कार! मी Dekh-Rekh सुरक्षा बॉट आहे. तुम्हाला कोणताही मेसेज, बिल PDF, कॉल किंवा QR कोड संशयास्पद वाटल्यास विचारा—मी सोप्या भाषेत समजावून सांगेन.",
    sampleWarning:
      "Dekh-Rekh ला या अलर्टमध्ये फसवणुकीचे स्पष्ट संकेत दिसले आहेत. कृपया तुमचा OTP, UPI PIN कोणालाही सांगू नका आणि AnyDesk डाउनलोड करू नका.",
    quickPrompts: [
      "आज रात्री वीज बिल कट होईल हा मेसेज खरा आहे का?",
      "पैसे मिळवण्यासाठी कोणीतरी QR कोड स्कॅन करायला सांगत आहे",
      "कॉलवरून सांगत आहेत की माझे KYC आज बंद होणार आहे",
    ],
    safetyRule:
      "सुरक्षा हमी: Dekh-Rekh AI कधीही तुमचा OTP, UPI PIN, पासवर्ड किंवा पैसे मागणार नाही.",
    replyFallback:
      "सुरक्षित सल्ला: अनोळखी लिंक उघडू नका, UPI PIN टाकू नका आणि AnyDesk इन्स्टॉल करू नका. खात्री करण्यासाठी बँक कार्ड किंवा खऱ्या बिलावरील अधिकृत नंबरवरच कॉल करा.",
    listenLabel: "ऐका",
    speakingLabel: "बोलत आहे...",
    quickHeader: "नेहमीचे प्रश्न (एक निवडा)",
    inputPlaceholder: "कोणत्याही मेसेज, कॉल, PDF किंवा QR बद्दल विचारा...",
  },
};

export const VOICE_HELPLINE_COPY: Record<
  Language,
  {
    callTabLabel: string;
    fullScreenLink: string;
    aiIdentityNotice: string;
    stateReady: string;
    stateListening: string;
    stateRecording: string;
    stateThinking: string;
    stateSpeaking: string;
    tapToSpeak: string;
    tapStopSend: string;
    tapStopListening: string;
    stopAudio: string;
    endCall: string;
    slowPaceLabel: string;
    normalPaceLabel: string;
    sarvamVoiceLabel: string;
    deviceVoiceLabel: string;
    autoSpeakLabel: string;
    emergencyBannerBtn: string;
    emergencyTitle: string;
    dial1930Btn: string;
    sendSosFamilyBtn: string;
    sosSentSuccess: string;
    youAskedLabel: string;
    botRepliedLabel: string;
    starterHeading: string;
    generalCallBtn: string;
    recentAlertsHeading: string;
    sendVoiceBtn: string;
    cancelVoiceBtn: string;
    voiceSettingsLabel: string;
    companionTabLabel: string;
    historyTabLabel: string;
    shareBtnLabel: string;
    clearBtnLabel: string;
    sosShortLabel: string;
    hearExplanationBtn: string;
    inspectAlertBtn: string;
    contextLabel: string;
    autoSilenceLabel: string;
    preparingVoiceLabel: string;
    elderlyStarters: string[];
  }
> = {
  en: {
    callTabLabel: "Voice Call",
    fullScreenLink: "Full-Screen Call",
    aiIdentityNotice:
      "AI Safety Companion — Not a bank, TRAI, or police officer. Never asks for OTP, UPI PIN, or passwords.",
    stateReady: "Connected • Tap microphone & ask your doubt",
    stateListening: "Listening to your voice... speak naturally",
    stateRecording: "Recording voice clip... tap again to send",
    stateThinking: "Checking 4-portal history & preparing calm advice...",
    stateSpeaking: "Dekh-Rekh Assistant is speaking...",
    tapToSpeak: "Tap to Speak",
    tapStopSend: "Stop & Send Voice",
    tapStopListening: "Finish Speaking",
    stopAudio: "Mute / Stop Voice",
    endCall: "End Call",
    slowPaceLabel: "Slow 0.88x",
    normalPaceLabel: "Normal 1.0x",
    sarvamVoiceLabel: "Sarvam HD Voice",
    deviceVoiceLabel: "Device Voice (0 Credits)",
    autoSpeakLabel: "Auto-Speak",
    emergencyBannerBtn: "I Already Clicked / Shared OTP / Paid",
    emergencyTitle: "Golden-Hour Emergency Help",
    dial1930Btn: "Call 1930 Cyber Helpline",
    sendSosFamilyBtn: "Send Urgent SOS to Family",
    sosSentSuccess: "Urgent SOS saved & alerted to linked family!",
    youAskedLabel: "You Asked",
    botRepliedLabel: "Dekh-Rekh AI Reply",
    starterHeading: "Tap To Ask Aloud",
    generalCallBtn: "General Safety Call (New Doubt)",
    recentAlertsHeading: "Or Call About an Existing Alert (No Re-Explaining):",
    sendVoiceBtn: "Send Voice Question",
    cancelVoiceBtn: "Cancel",
    voiceSettingsLabel: "Voice Settings",
    companionTabLabel: "Voice Companion",
    historyTabLabel: "Alerts",
    shareBtnLabel: "Share",
    clearBtnLabel: "Clear",
    sosShortLabel: "SOS 1930",
    hearExplanationBtn: "Hear Voice Explanation",
    inspectAlertBtn: "Inspect Full Alert",
    contextLabel: "Context",
    autoSilenceLabel: "Auto-send on pause",
    preparingVoiceLabel: "Speaking voice warming up...",
    elderlyStarters: [
      "Someone on the phone is asking for my OTP or UPI PIN",
      "I received an electricity bill disconnection notice",
      "Explain the latest alert in my 4-portal timeline",
      "I accidentally clicked a link or sent money — what should I do?",
    ],
  },
  hi: {
    callTabLabel: "वॉइस कॉल",
    fullScreenLink: "फुल-स्क्रीन कॉल",
    aiIdentityNotice:
      "AI सुरक्षा सहायक — मैं कोई बैंक या पुलिस अधिकारी नहीं हूँ और कभी OTP, UPI PIN या पासवर्ड नहीं माँगूँगा।",
    stateReady: "कॉल जुड़ा है • माइक दबाएँ और अपना सवाल पूछें",
    stateListening: "आपकी आवाज़ सुन रहा हूँ... आराम से बोलें",
    stateRecording: "आवाज़ रिकॉर्ड हो रही है... भेजने के लिए फिर दबाएँ",
    stateThinking: "4-पोर्टल इतिहास देखकर आसान सलाह तैयार कर रहा हूँ...",
    stateSpeaking: "Dekh-Rekh सहायक बोल रहा है...",
    tapToSpeak: "बोलने के लिए दबाएँ",
    tapStopSend: "रुकें व आवाज़ भेजें",
    tapStopListening: "बोलना पूरा हुआ",
    stopAudio: "आवाज़ बंद करें",
    endCall: "कॉल समाप्त",
    slowPaceLabel: "धीमा 0.88x",
    normalPaceLabel: "सामान्य 1.0x",
    sarvamVoiceLabel: "Sarvam HD आवाज़",
    deviceVoiceLabel: "फ़ोन आवाज़ (0 क्रेडिट)",
    autoSpeakLabel: "ऑटो-बोलें",
    emergencyBannerBtn: "मैंने गलती से लिंक खोला / OTP या पैसे दिए",
    emergencyTitle: "तुरंत गोल्डन-ऑवर सहायता",
    dial1930Btn: "1930 साइबर हेल्पलाइन कॉल",
    sendSosFamilyBtn: "परिवार को तुरंत SOS भेजें",
    sosSentSuccess: "परिवार को आपातकालीन SOS भेज दिया गया है!",
    youAskedLabel: "आपने पूछा",
    botRepliedLabel: "Dekh-Rekh AI सलाह",
    starterHeading: "तुरंत पूछने के लिए चुनें",
    generalCallBtn: "सामान्य सुरक्षा कॉल (नया सवाल)",
    recentAlertsHeading: "या किसी पुराने अलर्ट पर सीधे बात करें:",
    sendVoiceBtn: "आवाज़ भेजें",
    cancelVoiceBtn: "रद्द करें",
    voiceSettingsLabel: "आवाज़ सेटिंग्स",
    companionTabLabel: "वॉइस साथी",
    historyTabLabel: "अलर्ट्स",
    shareBtnLabel: "शेयर",
    clearBtnLabel: "साफ़ करें",
    sosShortLabel: "SOS 1930",
    hearExplanationBtn: "आवाज़ में सुनें",
    inspectAlertBtn: "पूरा अलर्ट देखें",
    contextLabel: "संदर्भ",
    autoSilenceLabel: "रुकने पर ऑटो-भेजें",
    preparingVoiceLabel: "आवाज़ तैयार हो रही है...",
    elderlyStarters: [
      "फोन पर कोई मुझसे OTP या UPI PIN पूछ रहा है",
      "मुझे आज रात बिजली कटने का संदेश या PDF मिला है",
      "मेरे 4-पोर्टल इतिहास का सबसे नया अलर्ट समझाएं",
      "मैंने गलती से लिंक पर क्लिक कर दिया या पैसे भेज दिए — तुरंत क्या करूँ?",
    ],
  },
  mr: {
    callTabLabel: "व्हॉइस कॉल",
    fullScreenLink: "फुल-स्क्रीन कॉल",
    aiIdentityNotice:
      "AI सुरक्षा सहाय्यक — मी बँक किंवा पोलीस अधिकारी नाही व कधीही OTP, UPI PIN किंवा पासवर्ड मागणार नाही.",
    stateReady: "कॉल जोडला आहे • माइक दाबा आणि शंका विचारा",
    stateListening: "तुमचा आवाज ऐकत आहे... शांतपणे बोला",
    stateRecording: "आवाज रेकॉर्ड होत आहे... पाठवण्यासाठी पुन्हा दाबा",
    stateThinking: "४-पोर्टल इतिहास पाहून सोपा सल्ला तयार करत आहे...",
    stateSpeaking: "Dekh-Rekh सहाय्यक बोलत आहे...",
    tapToSpeak: "बोलण्यासाठी दाबा",
    tapStopSend: "थांबवा व आवाज पाठवा",
    tapStopListening: "बोलणे पूर्ण झाले",
    stopAudio: "आवाज थांबवा",
    endCall: "कॉल बंद करा",
    slowPaceLabel: "हळू ०.८८x",
    normalPaceLabel: "सामान्य १.०x",
    sarvamVoiceLabel: "Sarvam HD आवाज",
    deviceVoiceLabel: "डिव्हाइस आवाज (0 क्रेडिट)",
    autoSpeakLabel: "ऑटो-बोलणे",
    emergencyBannerBtn: "मी चुकून लिंक उघडली / OTP किंवा पैसे दिले",
    emergencyTitle: "तातडीची गोल्डन-अवर मदत",
    dial1930Btn: "१९३० सायबर हेल्पलाइन कॉल",
    sendSosFamilyBtn: "कुटुंबाला तातडीचा SOS पाठवा",
    sosSentSuccess: "कुटुंबाला तातडीचा SOS अलर्ट पाठवला आहे!",
    youAskedLabel: "तुम्ही विचारले",
    botRepliedLabel: "Dekh-Rekh AI सल्ला",
    starterHeading: "लगेच विचारण्यासाठी निवडा",
    generalCallBtn: "सामान्य सुरक्षा कॉल (नवीन शंका)",
    recentAlertsHeading: "किंवा मागील अलर्टबद्दल थेट बोला:",
    sendVoiceBtn: "आवाज पाठवा",
    cancelVoiceBtn: "रद्द करा",
    voiceSettingsLabel: "आवाज सेटिंग्ज",
    companionTabLabel: "व्हॉइस सोबती",
    historyTabLabel: "अलर्ट्स",
    shareBtnLabel: "शेअर",
    clearBtnLabel: "साफ करा",
    sosShortLabel: "SOS १९३०",
    hearExplanationBtn: "आवाजात स्पष्टीकरण ऐका",
    inspectAlertBtn: "संपूर्ण अलर्ट पहा",
    contextLabel: "संदर्भ",
    autoSilenceLabel: "थांबल्यावर आपोआप पाठवा",
    preparingVoiceLabel: "आवाज तयार होत आहे...",
    elderlyStarters: [
      "फोनवरून कोणीतरी माझा OTP किंवा UPI PIN मागत आहे",
      "मला वीज बिल कट होण्याचा मेसेज किंवा PDF आला आहे",
      "माझ्या ४-पोर्टल इतिहासातील सर्वात नवीन अलर्ट समजावून सांगा",
      "मी चुकून लिंकवर क्लिक केले किंवा पैसे पाठवले — लगेच काय करावे?",
    ],
  },
};

export const PWA_INSTALL_COPY: Record<
  Language,
  {
    bannerTitle: string;
    bannerDesc: string;
    installBtn: string;
    installingBtn: string;
    installedLabel: string;
    iosTip: string;
    settingsTitle: string;
    settingsDesc: string;
    manualHint: string;
  }
> = {
  en: {
    bannerTitle: "Install Dekh-Rekh App",
    bannerDesc:
      "Add to Home Screen to unlock 1-tap WhatsApp → Share to Dekh-Rekh scam checks and instant push pop-ups.",
    installBtn: "Install App",
    installingBtn: "Installing...",
    installedLabel: "Installed as standalone app — WhatsApp Share Sheet active.",
    iosTip:
      "On iPhone/iPad Safari, tap the Share icon at the bottom and choose 'Add to Home Screen'.",
    settingsTitle: "Install Mobile & Desktop App (PWA)",
    settingsDesc:
      "Installing Dekh-Rekh puts the shield icon on your home screen/desktop and registers it in Android's Share menu so parents can share suspicious WhatsApp forwards straight for inspection.",
    manualHint:
      "If already prompted earlier, use Chrome/Edge menu (⋮) → Install Dekh-Rekh App.",
  },
  hi: {
    bannerTitle: "Dekh-Rekh ऐप इंस्टॉल करें",
    bannerDesc:
      "होम स्क्रीन पर जोड़ें ताकि WhatsApp से सीधे Share → Dekh-Rekh करके संदेश, PDF और QR जांच सकें।",
    installBtn: "ऐप इंस्टॉल करें",
    installingBtn: "इंस्टॉल हो रहा है...",
    installedLabel: "ऐप इंस्टॉल है — WhatsApp Share विकल्प सक्रिय है।",
    iosTip:
      "iPhone Safari में नीचे Share बटन दबाएँ और 'Add to Home Screen' चुनें।",
    settingsTitle: "मोबाइल और डेस्कटॉप ऐप इंस्टॉल (PWA)",
    settingsDesc:
      "Dekh-Rekh इंस्टॉल करने से होम स्क्रीन पर शॉर्टकट आता है और Android Share मेनू में यह ऐप जुड़ जाता है, जिससे माता-पिता संदिग्ध WhatsApp संदेश सीधे जांच के लिए भेज सकते हैं।",
    manualHint:
      "यदि पॉप-अप न दिखे तो Chrome/Edge के मेन्यू (⋮) → Install Dekh-Rekh App चुनें।",
  },
  mr: {
    bannerTitle: "Dekh-Rekh अ‍ॅप इन्स्टॉल करा",
    bannerDesc:
      "होम स्क्रीनवर जोडा आणि WhatsApp मधून थेट Share → Dekh-Rekh करून मेसेज, PDF व QR तपासा.",
    installBtn: "अ‍ॅप इन्स्टॉल करा",
    installingBtn: "इन्स्टॉल होत आहे...",
    installedLabel: "अ‍ॅप इन्स्टॉल आहे — WhatsApp Share पर्याय सुरू आहे.",
    iosTip:
      "iPhone Safari मध्ये तळाशी असलेले Share बटण दाबा आणि 'Add to Home Screen' निवडा.",
    settingsTitle: "मोबाइल आणि डेस्कटॉप अ‍ॅप इन्स्टॉल (PWA)",
    settingsDesc:
      "Dekh-Rekh इन्स्टॉल केल्याने होम स्क्रीनवर अ‍ॅप जोडले जाते आणि Android Share मेनूमध्ये येते, त्यामुळे संशयास्पद WhatsApp मेसेज थेट तपासता येतात.",
    manualHint:
      "पॉप-अप न दिसल्यास Chrome/Edge मेन्यू (⋮) → Install Dekh-Rekh App वापरा.",
  },
};
