import { NextResponse } from "next/server";
import {
  authenticateDeviceToken,
  hasRecentMatchingThreat,
} from "@/lib/deviceIngestAuth";
import { analyzePhoneFormatAndSeries } from "@/lib/phoneSeries";
import { runFiveStageThreatAnalysis } from "@/lib/threat-engine";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      pairingCode?: string;
      deviceToken?: string;
      phoneNumber?: string;
      callerName?: string;
      screeningAction?: string;
      matchedCategory?: string;
      matchedRiskLevel?: string;
      timestamp?: number;
    };

    const auth = await authenticateDeviceToken(
      request,
      body.pairingCode ?? body.deviceToken
    );

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const phoneNumber = (body.phoneNumber ?? "").trim();
    if (!phoneNumber || phoneNumber.replace(/\D/g, "").length < 3) {
      return NextResponse.json(
        { error: "Valid phoneNumber is required." },
        { status: 400 }
      );
    }

    const { admin, userId } = auth.context;
    const recentDup = await hasRecentMatchingThreat(admin, {
      userId,
      source: "call",
      phoneNeedle: phoneNumber,
      windowSeconds: 90,
    });

    if (recentDup) {
      return NextResponse.json({
        ok: true,
        deduplicated: true,
        threatId: recentDup.id,
        riskScore: recentDup.riskScore,
        riskLevel: recentDup.riskLevel,
      });
    }

    const series = analyzePhoneFormatAndSeries(phoneNumber);
    const contextLines = [
      `Incoming call screened on Android device: ${phoneNumber}`,
      body.callerName?.trim() ? `Caller display: ${body.callerName.trim()}` : "",
      series.headline ? `Number series: ${series.headline}` : "",
      body.matchedCategory?.trim()
        ? `Cached scam directory hit: ${body.matchedCategory.trim()}`
        : "",
      body.screeningAction?.trim()
        ? `Screening action: ${body.screeningAction.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const trimmedCallerName = body.callerName?.trim() ?? "";
    const hasDistinctCallerName =
      Boolean(trimmedCallerName) &&
      trimmedCallerName.replace(/\D/g, "") !== phoneNumber.replace(/\D/g, "");
    const barePhoneCheck =
      !body.matchedCategory?.trim() && !hasDistinctCallerName;

    const analysis = await runFiveStageThreatAnalysis(admin, {
      userId,
      source: "call",
      phoneNumber,
      senderLabel: trimmedCallerName || phoneNumber,
      text: contextLines,
      bypassCache: false,
      saveSafeScan: false,
      barePhoneCheck,
    });

    return NextResponse.json({
      ok: true,
      decision: analysis.decision,
      isUnknownCaller: Boolean(analysis.isUnknownCaller),
      savedToDatabase: analysis.savedToDatabase,
      threatId: analysis.threatId,
      riskScore: analysis.riskScore,
      riskLevel: analysis.riskLevel,
      title: analysis.title.en,
      explanation: analysis.explanation.en,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to ingest screened call event",
      },
      { status: 500 }
    );
  }
}
