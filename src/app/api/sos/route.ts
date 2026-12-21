import { NextResponse } from "next/server";
import { dispatchThreatPushNotifications } from "@/lib/pushDispatcher";
import { createClient } from "@/lib/supabase/server";

const INCIDENT_LABELS: Record<
  string,
  { en: string; hi: string; mr: string }
> = {
  clicked_link: {
    en: "User clicked a suspicious link",
    hi: "उपयोगकर्ता ने संदिग्ध लिंक पर क्लिक किया",
    mr: "वापरकर्त्याने संशयास्पद लिंकवर क्लिक केले",
  },
  shared_otp: {
    en: "User may have shared an OTP / PIN",
    hi: "उपयोगकर्ता ने संभवतः OTP / PIN साझा किया है",
    mr: "वापरकर्त्याने कदाचित OTP / PIN शेअर केला आहे",
  },
  sent_money: {
    en: "User suspects fraudulent UPI / bank transfer",
    hi: "उपयोगकर्ता को संदिग्ध पैसे ट्रांसफर का अंदेशा है",
    mr: "वापरकर्त्याला संशयास्पद पैसे ट्रान्सफरची शंका आहे",
  },
  remote_app: {
    en: "User may have installed AnyDesk / remote screen app",
    hi: "उपयोगकर्ता ने संभवतः स्क्रीन-शेयरिंग ऐप इंस्टॉल किया है",
    mr: "वापरकर्त्याने कदाचित स्क्रीन-शेअरिंग अ‍ॅप इन्स्टॉल केले आहे",
  },
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      incidentType?: string;
      note?: string;
    };

    const incidentKey = body.incidentType || "sent_money";
    const incidentSignal =
      INCIDENT_LABELS[incidentKey] ?? INCIDENT_LABELS.sent_money;

    const titleI18n = {
      en: "EMERGENCY 1930 SOS — Call Immediately!",
      hi: "आपातकालीन 1930 SOS — तुरंत कॉल करें!",
      mr: "तातडीचा १९३० SOS — ताबडतोब कॉल करा!",
    };

    const explanationI18n = {
      en: `${incidentSignal.en}. Act inside the Golden Hour: call this family member, dial 1930 Cyber Helpline, and freeze bank/UPI apps right away.`,
      hi: `${incidentSignal.hi}। तुरंत गोल्डन ऑवर कदम उठाएं: परिवार के सदस्य को कॉल करें, 1930 डायल करें और बैंक/UPI तुरंत ब्लॉक कराएं।`,
      mr: `${incidentSignal.mr}. गोल्डन अवरमध्ये तात्काळ कृती करा: कुटुंबातील सदस्याला कॉल करा, १९३० डायल करा आणि बँक/UPI अ‍ॅप ताबडतोब बंद करा.`,
    };

    const payload = {
      user_id: user.id,
      source: "call",
      title_i18n: titleI18n,
      flagged_snippet: body.note?.trim()
        ? `EMERGENCY SOS: ${body.note.trim().slice(0, 400)}`
        : `EMERGENCY SOS triggered: ${incidentSignal.en}`,
      risk_score: 100,
      risk_level: "critical",
      scam_category_i18n: {
        en: "Golden-Hour Emergency SOS",
        hi: "आपातकालीन सुरक्षा अलर्ट",
        mr: "तातडीचा सुरक्षा SOS",
      },
      rule_signals_i18n: [
        incidentSignal,
        {
          en: "Manual Emergency SOS triggered for immediate family intervention",
          hi: "तुरंत पारिवारिक सहायता के लिए आपातकालीन SOS दबाया गया",
          mr: "तात्काळ कुटुंबाच्या मदतीसाठी आपत्कालीन SOS बटण दाबले",
        },
      ],
      explanation_i18n: explanationI18n,
      recommended_actions_i18n: [
        {
          en: "Dial 1930 (National Cyber Crime Helpline) immediately to freeze defrauded funds.",
          hi: "धोखाधड़ी की राशि फ्रीज़ कराने के लिए तुरंत 1930 पर कॉल करें।",
          mr: "फसवणुकीची रक्कम रोखण्यासाठी ताबडतोब १९३० वर कॉल करा.",
        },
        {
          en: "Call your bank helpline to block debit card / netbanking / UPI handle.",
          hi: "बैंक हेल्पलाइन पर कॉल करके तुरंत डेबिट कार्ड, नेटबैंकिंग या UPI ब्लॉक करें।",
          mr: "बँक हेल्पलाइनवर कॉल करून ताबडतोब कार्ड, नेटबँकिंग किंवा UPI ब्लॉक करा.",
        },
        {
          en: "Report transaction UTR on cybercrime.gov.in as soon as possible.",
          hi: "cybercrime.gov.in पोर्टल पर तुरंत ट्रांज़ैक्शन UTR दर्ज करें।",
          mr: "cybercrime.gov.in वर तात्काळ व्यवहार UTR क्रमांक नोंदवा.",
        },
      ],
      indicators: {
        senderLabel: "EMERGENCY 1930 SOS",
      },
      status: "open",
    };

    const { data: savedRow, error: insertErr } = await supabase
      .from("threat_events")
      .insert(payload)
      .select("id")
      .single();

    if (insertErr || !savedRow) {
      return NextResponse.json(
        { error: insertErr?.message || "Failed to save SOS alert" },
        { status: 500 }
      );
    }

    const pushSummary = await dispatchThreatPushNotifications({
      ownerUserId: user.id,
      threatId: savedRow.id,
      riskLevel: "critical",
      riskScore: 100,
      titleI18n,
      explanationI18n,
      isSos: true,
    });

    return NextResponse.json(
      {
        ok: true,
        threatId: savedRow.id,
        pushSummary,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
