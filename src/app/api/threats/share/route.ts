import { NextResponse } from "next/server";
import { dispatchThreatPushNotifications } from "@/lib/pushDispatcher";
import { createClient } from "@/lib/supabase/server";
import { redactSensitiveText } from "@/lib/threat-engine/extractors";
import type {
  LocalizedText,
  RiskLevel,
  ThreatIndicators,
  ThreatSource,
} from "@/types/unityvault";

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

    const body = (await request.json()) as {
      threatId?: string | null;
      source?: ThreatSource;
      title?: LocalizedText;
      flaggedSnippet?: string;
      riskScore?: number;
      riskLevel?: RiskLevel;
      scamCategory?: LocalizedText;
      ruleSignals?: LocalizedText[];
      explanation?: LocalizedText;
      recommendedActions?: LocalizedText[];
      aiContextSummary?: string;
      indicators?: ThreatIndicators;
      userNote?: string;
    };

    const noteText =
      body.userNote?.trim() || "Family member requested your second opinion before acting.";

    if (body.threatId) {
      let existing: {
        id: string;
        user_id: string;
        is_private?: boolean;
        title_i18n: unknown;
        explanation_i18n: unknown;
        risk_level: string;
        risk_score: number;
      } | null = null;
      let findErr: { message: string; code?: string } | null = null;

      const richFind = await supabase
        .from("threat_events")
        .select(
          "id, user_id, is_private, title_i18n, explanation_i18n, risk_level, risk_score"
        )
        .eq("id", body.threatId)
        .maybeSingle();

      if (
        richFind.error &&
        (richFind.error.code === "42703" ||
          richFind.error.message.includes("is_private"))
      ) {
        const legacyFind = await supabase
          .from("threat_events")
          .select(
            "id, user_id, title_i18n, explanation_i18n, risk_level, risk_score"
          )
          .eq("id", body.threatId)
          .maybeSingle();
        existing = legacyFind.data;
        findErr = legacyFind.error;
      } else {
        existing = richFind.data as typeof existing;
        findErr = richFind.error;
      }

      if (findErr || !existing) {
        return NextResponse.json({ error: "Threat event not found" }, { status: 404 });
      }

      // Only the owner can share/un-privatize an item.
      if (existing.is_private && existing.user_id !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const { error: promoteErr } = await supabase
        .from("threat_events")
        .update({ family_note: noteText, status: "open", is_private: false })
        .eq("id", existing.id);

      if (
        promoteErr &&
        (promoteErr.code === "42703" ||
          promoteErr.message.includes("is_private"))
      ) {
        await supabase
          .from("threat_events")
          .update({ family_note: noteText, status: "open" })
          .eq("id", existing.id);
      }

      const pushSummary = await dispatchThreatPushNotifications({
        ownerUserId: existing.user_id,
        threatId: existing.id,
        riskLevel: existing.risk_level as RiskLevel,
        riskScore: existing.risk_score,
        titleI18n: existing.title_i18n as LocalizedText,
        explanationI18n: {
          en: `Verification requested: ${(existing.explanation_i18n as LocalizedText).en}`,
          hi: `सत्यापन अनुरोध: ${(existing.explanation_i18n as LocalizedText).hi}`,
          mr: `पडताळणी विनंती: ${(existing.explanation_i18n as LocalizedText).mr}`,
        },
        forceNotifyFamily: true,
      });

      return NextResponse.json({ ok: true, threatId: existing.id, pushSummary });
    }

    const titleI18n: LocalizedText = body.title ?? {
      en: "Family Review Requested",
      hi: "परिवार सत्यापन अनुरोध",
      mr: "कुटुंब तपासणी विनंती",
    };

    const explanationI18n: LocalizedText = body.explanation ?? {
      en: "User shared this message/QR to double-check safely with linked family members.",
      hi: "उपयोगकर्ता ने सुरक्षित पुष्टि के लिए इसे परिवार के साथ साझा किया है।",
      mr: "खात्री करण्यासाठी वापरकर्त्याने हे कुटुंबासोबत शेअर केले आहे.",
    };

    const score = Math.max(0, Math.min(100, Math.round(body.riskScore ?? 0)));
    const level: RiskLevel = body.riskLevel ?? "low";
    const source: ThreatSource = body.source ?? "qr";

    const { data: inserted, error: insertErr } = await supabase
      .from("threat_events")
      .insert({
        user_id: user.id,
        source,
        title_i18n: titleI18n,
        flagged_snippet: redactSensitiveText(
          body.flaggedSnippet?.trim() || "Shared item for family verification"
        ),
        risk_score: score,
        risk_level: level,
        scam_category_i18n: body.scamCategory ?? {
          en: "Shared For Family Check",
          hi: "परिवार जांच के लिए साझा",
          mr: "कुटुंब तपासणीसाठी शेअर",
        },
        rule_signals_i18n: body.ruleSignals ?? [],
        explanation_i18n: explanationI18n,
        recommended_actions_i18n: body.recommendedActions ?? [],
        indicators: body.indicators ?? {},
        is_private: false,
        ai_context_summary: body.aiContextSummary ?? "",
        status: "open",
        family_note: noteText,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return NextResponse.json(
        { error: insertErr?.message || "Could not share with family." },
        { status: 500 }
      );
    }

    const pushSummary = await dispatchThreatPushNotifications({
      ownerUserId: user.id,
      threatId: inserted.id,
      riskLevel: level,
      riskScore: score,
      titleI18n,
      explanationI18n,
      forceNotifyFamily: true,
    });

    return NextResponse.json(
      { ok: true, threatId: inserted.id, pushSummary },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
