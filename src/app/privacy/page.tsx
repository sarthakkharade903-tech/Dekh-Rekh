"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Database,
  EyeOff,
  FileCheck2,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import type { Language } from "@/types/unityvault";

interface PrivacyPageCopy {
  badge: string;
  title: string;
  subtitle: string;
  back: string;
  packageLabel: string;
  effectiveMeta: string;
  p1Title: string;
  p1Body: string;
  p2Title: string;
  p2Body: string;
  p3Title: string;
  p3BodyPrefix: string;
  p3BodyMiddle: string;
  p3BodySuffix: string;
  p4Title: string;
  p4BodyPrefix: string;
  p4BodyMiddle: string;
  p4BodySuffix: string;
  p5Title: string;
  p5AccountLabel: string;
  p5AccountBody: string;
  p5EvidenceLabel: string;
  p5EvidenceBodyPrefix: string;
  p5EvidenceBodySuffix: string;
  p5PermissionsLabel: string;
  p5PermissionsBodyBeforeNot: string;
  p5PermissionsNot: string;
  p5PermissionsBodyAfterNot: string;
  p5SubProcessorsLabel: string;
  p5SubProcessorsBody: string;
  p6Title: string;
  p6IntroPrefix: string;
  p6DeleteWord: string;
  p6IntroSuffix: string;
  p6Step1Prefix: string;
  p6Step1Bold: string;
  p6Step1Suffix: string;
  p6Step2Prefix: string;
  p6Step2Bold: string;
  p6Step2Suffix: string;
  p6Step3Prefix: string;
  p6Step3Middle: string;
  p6Step3Bold: string;
  p6Step3Suffix: string;
  p6FooterPrefix: string;
  p6FooterSuffix: string;
  p6Cta: string;
}

const PRIVACY_PAGE_COPY: Record<Language, PrivacyPageCopy> = {
  en: {
    badge: "Privacy & Play Store Data Safety",
    title: "Dekh-Rekh Privacy Policy & Account Deletion",
    subtitle:
      "Your personal messages stay private. Only flagged scam threats are saved or shared with family members you explicitly approve.",
    back: "Back to App",
    packageLabel: "Package ID:",
    effectiveMeta:
      "Effective Date: December 25, 2026 • Application: Dekh-Rekh (UnityVault) • Contact:",
    p1Title: "1. Private Messages Never Leave Untrusted Gates",
    p1Body:
      "Ordinary personal chats and standard bank transaction OTP notifications with zero links, APK references, or scam pressure are dropped locally in Stage 1 without external AI calls and are not written to the threat database. Before any suspicious text snippet is stored, OTPs, PINs, card digits, and Aadhaar numbers are automatically redacted.",
    p2Title: "2. Consent-First Family Circle",
    p2Body:
      "Family linking requires explicit two-sided acceptance. Protectors only view flagged alerts that their linked member agreed to share, and sharing can be paused or revoked with one tap anytime inside Family Circle.",
    p3Title: "3. Private Scan Vault & Row-Level Isolation",
    p3BodyPrefix:
      "Images, PDF bills, QR screenshots, and call recordings uploaded for verification are stored inside an access-controlled private Supabase bucket (",
    p3BodyMiddle:
      ") protected by owner-only Row Level Security (RLS) policies and time-limited signed URLs. Clean safe scans marked ",
    p3BodySuffix: " remain strictly private to your account.",
    p4Title: "4. Optional Gmail Read-Only Monitoring",
    p4BodyPrefix: "Gmail scanning is strictly opt-in using Google OAuth ",
    p4BodyMiddle: " scope. OAuth tokens are encrypted at rest (",
    p4BodySuffix:
      "). Dekh-Rekh only checks headers, links, and attachment filenames to detect phishing—newsletters are skipped locally and Gmail can be disconnected anytime in one tap.",
    p5Title: "5. Information We Process & Security Sub-Processors",
    p5AccountLabel: "Account Details:",
    p5AccountBody:
      "Name, email address, preferred language (English/Hindi/Marathi), and optional callback phone number used strictly for family SOS alerts and login authentication.",
    p5EvidenceLabel: "Submitted Threat Evidence & Safety Bot Audio:",
    p5EvidenceBodyPrefix:
      "Messages, phone numbers, UPI payloads, screenshots, PDFs, or voice questions you manually submit or share via Android Share Sheet (",
    p5EvidenceBodySuffix: ").",
    p5PermissionsLabel: "Permissions Used in Android App:",
    p5PermissionsBodyBeforeNot:
      "Camera (strictly when opening QR Guard scanner), Microphone (strictly while tapping Speak in Safety Bot), and Notifications (strictly if you opt in for OS scam alerts). Dekh-Rekh Play Store TWA does ",
    p5PermissionsNot: "not",
    p5PermissionsBodyAfterNot:
      " access SMS inboxes, call logs, contacts, or background accessibility services.",
    p5SubProcessorsLabel: "Sub-Processors:",
    p5SubProcessorsBody:
      "Supabase (PostgreSQL Auth & encrypted Storage), Google Gemini API (multimodal threat verification & regional translation), Google Safe Browsing & URLhaus (malicious URL checks), and Sarvam AI (optional Hindi/Marathi voice response synthesis).",
    p6Title: "6. How to Delete Your Account & Data Permanently",
    p6IntroPrefix:
      "You can delete individual timeline items & uploaded files anytime using the ",
    p6DeleteWord: "Delete",
    p6IntroSuffix:
      " button on any card, or permanently erase your entire Dekh-Rekh account immediately inside the app:",
    p6Step1Prefix: "Sign in to Dekh-Rekh and open ",
    p6Step1Bold: "Settings",
    p6Step1Suffix: ".",
    p6Step2Prefix: "Scroll to ",
    p6Step2Bold: "Permanent Account Deletion",
    p6Step2Suffix: " at the bottom of Settings.",
    p6Step3Prefix: "Type ",
    p6Step3Middle: " and tap ",
    p6Step3Bold: "Delete My Account Forever",
    p6Step3Suffix: ".",
    p6FooterPrefix:
      "Deleting your account permanently erases your login credentials, profile, family links, Safety Bot chat history, Gmail connection tokens, push subscriptions, threat events, and all private files inside the ",
    p6FooterSuffix: " storage bucket immediately with zero retention period.",
    p6Cta: "Open Settings to Manage or Delete Account",
  },
  hi: {
    badge: "गोपनीयता व डेटा सुरक्षा नीति",
    title: "Dekh-Rekh गोपनीयता नीति और खाता हटाने की जानकारी",
    subtitle:
      "आपके निजी संदेश हमेशा गुप्त रहते हैं। केवल संदिग्ध धोखाधड़ी अलर्ट ही आपके द्वारा चुने गए परिवार के सदस्यों के साथ साझा होते हैं।",
    back: "ऐप पर लौटें",
    packageLabel: "पैकेज आईडी:",
    effectiveMeta:
      "प्रभावी तिथि: 25 दिसंबर 2026 • एप्लिकेशन: Dekh-Rekh (UnityVault) • संपर्क:",
    p1Title: "1. निजी संदेश कभी बाहरी AI तक नहीं जाते",
    p1Body:
      "सामान्य निजी चैट और ऐसे साधारण बैंक OTP संदेश जिनमें कोई लिंक, APK फ़ाइल या धोखाधड़ी का दबाव नहीं होता, उन्हें चरण 1 में स्थानीय स्तर पर ही छोड़ दिया जाता है—कोई बाहरी AI कॉल नहीं होता और न ही उन्हें थ्रेट डेटाबेस में सेव किया जाता है। किसी भी संदिग्ध टेक्स्ट को सेव करने से पहले OTP, PIN, कार्ड अंक और आधार नंबर अपने आप छिपा (redact) दिए जाते हैं।",
    p2Title: "2. सहमति-आधारित फ़ैमिली सर्कल",
    p2Body:
      "परिवार के सदस्यों को जोड़ने के लिए दोनों पक्षों की स्पष्ट सहमति ज़रूरी है। प्रोटेक्टर केवल उन्हीं फ्लैग किए गए अलर्ट्स को देख सकते हैं जिन्हें साझा करने की अनुमति सदस्य ने दी है, और फ़ैमिली सर्कल में एक टैप से कभी भी साझा करना रोका या रद्द किया जा सकता है।",
    p3Title: "3. निजी स्कैन वॉल्ट और रो-लेवल अलगाव (RLS)",
    p3BodyPrefix:
      "जांच के लिए अपलोड की गई छवियां, PDF बिल, QR स्क्रीनशॉट और कॉल रिकॉर्डिंग एक नियंत्रित निजी Supabase बकेट (",
    p3BodyMiddle:
      ") में केवल-मालिक (owner-only) Row Level Security (RLS) नीतियों और सीमित समय वाले साइन किए गए URL के साथ सहेजी जाती हैं। ",
    p3BodySuffix:
      " चिह्नित सुरक्षित स्कैन केवल आपके खाते में पूरी तरह निजी रहते हैं।",
    p4Title: "4. वैकल्पिक Gmail रीड-ओनली मॉनिटरिंग",
    p4BodyPrefix: "Gmail स्कैनिंग पूरी तरह आपकी इच्छा (opt-in) पर Google OAuth ",
    p4BodyMiddle: " स्कोप का उपयोग करती है। OAuth टोकन एन्क्रिप्टेड रूप में (",
    p4BodySuffix:
      ") सुरक्षित रखे जाते हैं। Dekh-Rekh फ़िशिंग पहचानने के लिए केवल हेडर, लिंक और अटैचमेंट नाम जांचता है—न्यूज़लेटर स्थानीय रूप से छोड़ दिए जाते हैं और Gmail को एक टैप में कभी भी डिस्कनेक्ट किया जा सकता है।",
    p5Title: "5. हम कौन सी जानकारी संसाधित करते हैं व सुरक्षा सब-प्रोसेसर",
    p5AccountLabel: "खाता विवरण:",
    p5AccountBody:
      "नाम, ईमेल पता, पसंदीदा भाषा (अंग्रेज़ी/हिंदी/मराठी) और वैकल्पिक कॉलबैक फ़ोन नंबर—जिनका उपयोग केवल पारिवारिक SOS अलर्ट और लॉगिन प्रमाणीकरण के लिए किया जाता है।",
    p5EvidenceLabel: "सबमिट किए गए संदिग्ध साक्ष्य व सुरक्षा बॉट ऑडियो:",
    p5EvidenceBodyPrefix:
      "वे संदेश, फ़ोन नंबर, UPI विवरण, स्क्रीनशॉट, PDF या वॉइस प्रश्न जिन्हें आप स्वयं जांच के लिए सबमिट करते हैं या Android Share Sheet (",
    p5EvidenceBodySuffix: ") से साझा करते हैं।",
    p5PermissionsLabel: "Android ऐप में प्रयुक्त अनुमतियां:",
    p5PermissionsBodyBeforeNot:
      "कैमरा (केवल QR Guard स्कैनर खोलने पर), माइक्रोफ़ोन (केवल Safety Bot में बोलने के बटन पर टैप करने पर), और सूचनाएं (केवल आपके स्कैम अलर्ट चालू करने पर)। Dekh-Rekh Play Store TWA आपके SMS इनबॉक्स, कॉल लॉग, कॉन्टैक्ट्स या बैकग्राउंड एक्सेसिबिलिटी सेवाओं तक ",
    p5PermissionsNot: "नहीं",
    p5PermissionsBodyAfterNot: " पहुंचता है।",
    p5SubProcessorsLabel: "सब-प्रोसेसर:",
    p5SubProcessorsBody:
      "Supabase (PostgreSQL प्रमाणीकरण और एन्क्रिप्टेड स्टोरेज), Google Gemini API (मल्टीमॉडल थ्रेट सत्यापन और क्षेत्रीय अनुवाद), Google Safe Browsing और URLhaus (खतरनाक URL जांच), तथा Sarvam AI (वैकल्पिक हिंदी/मराठी आवाज़ निर्माण)।",
    p6Title: "6. अपना खाता और डेटा स्थायी रूप से कैसे हटाएं",
    p6IntroPrefix:
      "आप किसी भी कार्ड पर मौजूद ",
    p6DeleteWord: "Delete",
    p6IntroSuffix:
      " बटन से किसी भी एक टाइमलाइन आइटम व अपलोड फ़ाइल को कभी भी हटा सकते हैं, या ऐप के अंदर ही अपना पूरा Dekh-Rekh खाता तुरंत और स्थायी रूप से मिटा सकते हैं:",
    p6Step1Prefix: "Dekh-Rekh में लॉगिन करें और ",
    p6Step1Bold: "सेटिंग्स (Settings)",
    p6Step1Suffix: " खोलें।",
    p6Step2Prefix: "सेटिंग्स में नीचे ",
    p6Step2Bold: "Permanent Account Deletion",
    p6Step2Suffix: " अनुभाग तक स्क्रॉल करें।",
    p6Step3Prefix: "बॉक्स में ",
    p6Step3Middle: " टाइप करें और ",
    p6Step3Bold: "Delete My Account Forever",
    p6Step3Suffix: " पर टैप करें।",
    p6FooterPrefix:
      "खाता हटाने पर आपके लॉगिन क्रेडेंशियल, प्रोफ़ाइल, पारिवारिक लिंक, Safety Bot चैट इतिहास, Gmail कनेक्शन टोकन, पुश सब्सक्रिप्शन, थ्रेट इवेंट और ",
    p6FooterSuffix:
      " स्टोरेज बकेट की सभी निजी फ़ाइलें बिना किसी प्रतीक्षा अवधि (zero retention) के तुरंत स्थायी रूप से हट जाती हैं।",
    p6Cta: "खाता प्रबंधित करने या हटाने के लिए सेटिंग्स खोलें",
  },
  mr: {
    badge: "गोपनीयता व डेटा सुरक्षा धोरण",
    title: "Dekh-Rekh गोपनीयता धोरण आणि खाते हटवण्याची माहिती",
    subtitle:
      "तुमचे खाजगी मेसेज नेहमी गुप्त राहतात. फक्त संशयास्पद फसवणुकीचे अलर्टच तुम्ही संमती दिलेल्या कुटुंबीयांसोबत शेअर केले जातात.",
    back: "अ‍ॅपवर परत जा",
    packageLabel: "पॅकेज आयडी:",
    effectiveMeta:
      "लागू दिनांक: २५ डिसेंबर २०२६ • अ‍ॅप्लिकेशन: Dekh-Rekh (UnityVault) • संपर्क:",
    p1Title: "1. खाजगी मेसेज कधीही बाहेरील AI पर्यंत जात नाहीत",
    p1Body:
      "सामान्य खाजगी चॅट्स आणि लिंक, APK किंवा फसवणुकीचा दबाव नसलेले साधे बँक OTP मेसेज टप्पा 1 मध्ये स्थानिक पातळीवरच वगळले जातात—बाहेरील AI कॉल होत नाही आणि डेटाबेसमध्ये जतनही केले जात नाहीत. कोणताही संशयास्पद मजकूर जतन करण्यापूर्वी OTP, PIN, कार्ड क्रमांक आणि आधार क्रमांक आपोआप लपवले (redact) जातात.",
    p2Title: "2. संमती-आधारित फॅमिली सर्कल",
    p2Body:
      "कुटुंबीयांना जोडण्यासाठी दोन्ही बाजूंची स्पष्ट संमती आवश्यक आहे. संरक्षक फक्त त्या फ्लॅग केलेल्या अलर्ट्स पाहू शकतात जे शेअर करण्यास सदस्याने परवानगी दिली आहे, आणि फॅमिली सर्कलमध्ये एका टॅपने शेअरिंग कधीही थांबवता किंवा रद्द करता येते.",
    p3Title: "3. खाजगी स्कॅन वॉल्ट आणि रो-लेव्हल सुरक्षा (RLS)",
    p3BodyPrefix:
      "तपासणीसाठी अपलोड केलेल्या प्रतिमा, PDF बिले, QR स्क्रीनशॉट आणि कॉल रेकॉर्डिंग एका नियंत्रित खाजगी Supabase बकेटमध्ये (",
    p3BodyMiddle:
      ") फक्त-मालकासाठी (owner-only) Row Level Security (RLS) धोरणे आणि मर्यादित वेळेच्या साइन केलेल्या URL सह जतन केले जातात. ",
    p3BodySuffix:
      " चिन्हांकित सुरक्षित स्कॅन्स फक्त तुमच्या खात्यापुरतेच खाजगी राहतात.",
    p4Title: "4. ऐच्छिक Gmail रीड-ओन्ली मॉनिटरिंग",
    p4BodyPrefix: "Gmail तपासणी पूर्णपणे ऐच्छिक (opt-in) असून Google OAuth ",
    p4BodyMiddle: " स्कोप वापरते. OAuth टोकन्स एन्क्रिप्ट करून (",
    p4BodySuffix:
      ") ठेवले जातात. Dekh-Rekh फिशिंग ओळखण्यासाठी फक्त हेडर, लिंक्स आणि अटॅचमेंट नावे तपासते—न्यूजलेटर्स स्थानिकरीत्या वगळले जातात आणि Gmail एका टॅपने कधीही डिस्कनेक्ट करता येते.",
    p5Title: "5. आम्ही प्रक्रिया करत असलेली माहिती आणि सब-प्रोसेसर्स",
    p5AccountLabel: "खात्याचा तपशील:",
    p5AccountBody:
      "नाव, ईमेल पत्ता, पसंतीची भाषा (इंग्रजी/हिंदी/मराठी) आणि ऐच्छिक कॉलबॅक फोन नंबर—फक्त कौटुंबिक SOS अलर्ट आणि लॉगिन प्रमाणीकरणासाठी वापरला जातो.",
    p5EvidenceLabel: "तपासणीसाठी दिलेले पुरावे आणि सुरक्षा बॉट ऑडिओ:",
    p5EvidenceBodyPrefix:
      "तुम्ही स्वतः तपासणीसाठी दिलेले किंवा Android Share Sheet (",
    p5EvidenceBodySuffix:
      ") द्वारे शेअर केलेले मेसेज, फोन नंबर, UPI तपशील, स्क्रीनशॉट, PDF किंवा व्हॉइस प्रश्न.",
    p5PermissionsLabel: "Android अ‍ॅपमधील परवानग्या:",
    p5PermissionsBodyBeforeNot:
      "कॅमेरा (फक्त QR Guard स्कॅनर उघडल्यावर), मायक्रोफोन (फक्त Safety Bot मध्ये बोलताना), आणि नोटिफिकेशन्स (तुम्ही संमती दिल्यास). Dekh-Rekh Play Store TWA तुमचे SMS इनबॉक्स, कॉल लॉग, कॉन्टॅक्ट्स किंवा बॅकग्राउंड अ‍ॅक्सेसिबिलिटी सेवा वापरत ",
    p5PermissionsNot: "नाही",
    p5PermissionsBodyAfterNot: ".",
    p5SubProcessorsLabel: "सब-प्रोसेसर्स:",
    p5SubProcessorsBody:
      "Supabase (PostgreSQL प्रमाणीकरण व एन्क्रिप्टेड स्टोरेज), Google Gemini API (मल्टीमॉडल तपासणी व प्रादेशिक भाषांतर), Google Safe Browsing व URLhaus (धोकादायक URL तपासणी), आणि Sarvam AI (ऐच्छिक हिंदी/मराठी आवाज निर्मिती).",
    p6Title: "6. तुमचे खाते आणि डेटा कायमचा कसा हटवायचा",
    p6IntroPrefix: "तुम्ही कोणत्याही कार्डवरील ",
    p6DeleteWord: "Delete",
    p6IntroSuffix:
      " बटनाने कोणतीही वैयक्तिक नोंद व अपलोड फाइल कधीही हटवू शकता, किंवा अ‍ॅपमध्येच तुमचे संपूर्ण Dekh-Rekh खाते तात्काळ कायमचे मिटवू शकता:",
    p6Step1Prefix: "Dekh-Rekh मध्ये लॉगिन करा आणि ",
    p6Step1Bold: "सेटिंग्ज (Settings)",
    p6Step1Suffix: " उघडा.",
    p6Step2Prefix: "सेटिंग्जमध्ये खाली ",
    p6Step2Bold: "Permanent Account Deletion",
    p6Step2Suffix: " भागाकडे स्क्रोल करा.",
    p6Step3Prefix: "बॉक्समध्ये ",
    p6Step3Middle: " टाइप करा आणि ",
    p6Step3Bold: "Delete My Account Forever",
    p6Step3Suffix: " वर टॅप करा.",
    p6FooterPrefix:
      "खाते हटवल्यावर तुमचे लॉगिन तपशील, प्रोफाइल, कौटुंबिक लिंक्स, Safety Bot चॅट इतिहास, Gmail टोकन्स, पुश सबस्क्रिप्शन्स, थ्रेट नोंदी आणि ",
    p6FooterSuffix:
      " स्टोरेज बकेटमधील सर्व खाजगी फाइल्स कोणताही कालावधी न ठेवता (zero retention) तात्काळ कायमच्या हटवल्या जातात.",
    p6Cta: "खाते व्यवस्थापित किंवा हटवण्यासाठी सेटिंग्ज उघडा",
  },
};

export default function PrivacyPolicyPage() {
  const { language } = useUnityVault();
  const copy = PRIVACY_PAGE_COPY[language];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 pb-20 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-white px-3.5 py-2 text-sm font-bold text-ink-secondary shadow-2xs hover:bg-subtle hover:text-indigo-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{copy.back}</span>
        </Link>

        <span className="rounded-full border border-amber-200 bg-saffron-tint px-3 py-1 text-xs font-bold text-indigo-brand">
          {copy.packageLabel} <span className="font-mono">app.dekhrekh.shield</span>
        </span>
      </div>

      {/* Sunlit Policy Header */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-white via-[#FFFDF6] to-saffron-tint/75 p-6 shadow-sm sm:p-8">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-saffron-brand via-saffron-bright to-indigo-brand"
        />
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-brand px-3 py-1 text-xs font-bold text-white">
            <ShieldCheck className="h-3.5 w-3.5 text-saffron-bright" />
            <span>{copy.badge}</span>
          </span>
          <h1 className="text-2xl font-extrabold text-indigo-brand sm:text-3xl">
            {copy.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {copy.subtitle}
          </p>
          <p className="text-xs font-semibold text-ink-muted">
            {copy.effectiveMeta}{" "}
            <a
              href="mailto:lawyerassist.team@gmail.com"
              className="underline decoration-indigo-brand/30 underline-offset-2 hover:text-indigo-brand"
            >
              lawyerassist.team@gmail.com
            </a>
          </p>
        </div>
      </section>

      {/* Key Privacy Pillars */}
      <div className="grid gap-4 sm:grid-cols-2">
        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <EyeOff className="h-5 w-5 text-saffron-brand" />
            <span>{copy.p1Title}</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {copy.p1Body}
          </p>
        </article>

        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <Users className="h-5 w-5 text-saffron-brand" />
            <span>{copy.p2Title}</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {copy.p2Body}
          </p>
        </article>

        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <Lock className="h-5 w-5 text-saffron-brand" />
            <span>{copy.p3Title}</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {copy.p3BodyPrefix}
            <code className="font-mono">scan-vault</code>
            {copy.p3BodyMiddle}
            <code className="font-mono">is_private</code>
            {copy.p3BodySuffix}
          </p>
        </article>

        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <Mail className="h-5 w-5 text-saffron-brand" />
            <span>{copy.p4Title}</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {copy.p4BodyPrefix}
            <code className="font-mono">gmail.readonly</code>
            {copy.p4BodyMiddle}
            <code className="font-mono">AES-256-GCM</code>
            {copy.p4BodySuffix}
          </p>
        </article>
      </div>

      {/* Data Collected & Processors */}
      <section className="space-y-3 rounded-3xl border border-border-warm bg-white p-6 shadow-2xs">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
          <Database className="h-5 w-5 text-saffron-brand" />
          <span>{copy.p5Title}</span>
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
          <li>
            <strong>{copy.p5AccountLabel}</strong> {copy.p5AccountBody}
          </li>
          <li>
            <strong>{copy.p5EvidenceLabel}</strong> {copy.p5EvidenceBodyPrefix}
            <code className="font-mono">Share → Dekh-Rekh</code>
            {copy.p5EvidenceBodySuffix}
          </li>
          <li>
            <strong>{copy.p5PermissionsLabel}</strong>{" "}
            {copy.p5PermissionsBodyBeforeNot}
            <strong>{copy.p5PermissionsNot}</strong>
            {copy.p5PermissionsBodyAfterNot}
          </li>
          <li>
            <strong>{copy.p5SubProcessorsLabel}</strong>{" "}
            {copy.p5SubProcessorsBody}
          </li>
        </ul>
      </section>

      {/* Account & Data Deletion Guide (Play Store Requirement) */}
      <section
        id="account-deletion"
        className="space-y-3 rounded-3xl border-2 border-red-200 bg-red-50/45 p-6 shadow-2xs"
      >
        <h2 className="flex items-center gap-2 text-base font-extrabold text-red-900">
          <Trash2 className="h-5 w-5 text-red-600" />
          <span>{copy.p6Title}</span>
        </h2>
        <p className="text-xs leading-relaxed text-red-950/90 sm:text-sm">
          {copy.p6IntroPrefix}
          <strong>{copy.p6DeleteWord}</strong>
          {copy.p6IntroSuffix}
        </p>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs font-medium text-red-950 sm:text-sm">
          <li>
            {copy.p6Step1Prefix}
            <strong>{copy.p6Step1Bold}</strong>
            {copy.p6Step1Suffix}
          </li>
          <li>
            {copy.p6Step2Prefix}
            <strong>{copy.p6Step2Bold}</strong>
            {copy.p6Step2Suffix}
          </li>
          <li>
            {copy.p6Step3Prefix}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">
              DELETE
            </code>
            {copy.p6Step3Middle}
            <strong>{copy.p6Step3Bold}</strong>
            {copy.p6Step3Suffix}
          </li>
        </ol>
        <p className="text-xs leading-relaxed text-red-900/90">
          {copy.p6FooterPrefix}
          <code className="font-mono">scan-vault</code>
          {copy.p6FooterSuffix}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{copy.p6Cta}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
