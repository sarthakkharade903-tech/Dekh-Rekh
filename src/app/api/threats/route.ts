import { NextResponse } from "next/server";
import { TEST_ALERT_TEMPLATE } from "@/data/mockThreats";
import { dispatchThreatPushNotifications } from "@/lib/pushDispatcher";
import { createClient } from "@/lib/supabase/server";
import type { ThreatEvent } from "@/types/unityvault";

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

    const body = (await request.json().catch(() => ({}))) as Partial<{
      source: ThreatEvent["source"];
      title: ThreatEvent["title"];
      flaggedSnippet: string;
      riskScore: number;
      riskLevel: ThreatEvent["riskLevel"];
      scamCategory: ThreatEvent["scamCategory"];
      ruleSignals: ThreatEvent["ruleSignals"];
      explanation: ThreatEvent["explanation"];
      recommendedActions: ThreatEvent["recommendedActions"];
      indicators: ThreatEvent["indicators"];
    }>;

    const payload = {
      user_id: user.id,
      source: body.source ?? TEST_ALERT_TEMPLATE.source,
      title_i18n: body.title ?? TEST_ALERT_TEMPLATE.title,
      flagged_snippet:
        body.flaggedSnippet ?? TEST_ALERT_TEMPLATE.flaggedSnippet,
      risk_score: body.riskScore ?? TEST_ALERT_TEMPLATE.riskScore,
      risk_level: body.riskLevel ?? TEST_ALERT_TEMPLATE.riskLevel,
      scam_category_i18n:
        body.scamCategory ?? TEST_ALERT_TEMPLATE.scamCategory,
      rule_signals_i18n: body.ruleSignals ?? TEST_ALERT_TEMPLATE.ruleSignals,
      explanation_i18n: body.explanation ?? TEST_ALERT_TEMPLATE.explanation,
      recommended_actions_i18n:
        body.recommendedActions ?? TEST_ALERT_TEMPLATE.recommendedActions,
      indicators: body.indicators ?? TEST_ALERT_TEMPLATE.indicators,
      status: "open",
    };

    const { data, error } = await supabase
      .from("threat_events")
      .insert(payload)
      .select("id, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (data?.id) {
      await dispatchThreatPushNotifications({
        ownerUserId: user.id,
        threatId: data.id,
        riskLevel: payload.risk_level,
        riskScore: payload.risk_score,
        titleI18n: payload.title_i18n,
        explanationI18n: payload.explanation_i18n,
      }).catch(() => {});
    }

    return NextResponse.json({ threat: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
