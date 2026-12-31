import { NextResponse } from "next/server";
import {
  authenticateDeviceToken,
  hasRecentMatchingThreat,
} from "@/lib/deviceIngestAuth";
import { runFiveStageThreatAnalysis } from "@/lib/threat-engine";
import { redactSensitiveText } from "@/lib/threat-engine/extractors";

export const maxDuration = 60;

const SYSTEM_SUMMARY_PATTERNS = [
  /^\d+\s+new\s+messages?$/i,
  /^\d+\s+messages?\s+from\s+\d+\s+chats?$/i,
  /^checking\s+for\s+new\s+messages/i,
  /^incoming\s+voice\s+call$/i,
  /^ongoing\s+(voice|video)\s+call$/i,
  /^whatsapp\s+web\s+is\s+currently\s+active/i,
];

function isNotificationNoise(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 4) return true;
  return SYSTEM_SUMMARY_PATTERNS.some((re) => re.test(trimmed));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      pairingCode?: string;
      deviceToken?: string;
      packageName?: string;
      appName?: string;
      sender?: string;
      title?: string;
      text?: string;
      timestamp?: number;
    };

    const auth = await authenticateDeviceToken(request);

    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error },
        {
          status: auth.status,
          headers: auth.retryAfterSeconds
            ? { "Retry-After": String(auth.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const rawText = (body.text ?? "").trim();
    const rawTitle = (body.title ?? "").trim();
    const rawSender = (body.sender ?? rawTitle).trim();
    const appName = (body.appName ?? body.packageName ?? "Android").trim();

    if (!rawText || isNotificationNoise(rawText)) {
      return NextResponse.json({
        ok: true,
        ignored: true,
        reason: "Notification summary or empty payload skipped.",
      });
    }

    const { admin, userId } = auth.context;
    const senderLabel = rawSender
      ? `${rawSender}${appName ? ` (${appName})` : ""}`.slice(0, 140)
      : appName.slice(0, 140);

    const combinedForEngine =
      rawTitle && rawTitle !== rawSender
        ? `${rawTitle}: ${rawText}`
        : rawText;

    const previewSnippet = redactSensitiveText(
      [senderLabel ? `Sender: ${senderLabel}` : "", combinedForEngine]
        .filter(Boolean)
        .join("\n")
    );

    const recentDup = await hasRecentMatchingThreat(admin, {
      userId,
      source: "message",
      snippetNeedle: previewSnippet,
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

    const looksLikePhoneSender = /^[\d+\s()-]{7,18}$/.test(rawSender);

    const analysis = await runFiveStageThreatAnalysis(admin, {
      userId,
      source: "message",
      text: combinedForEngine.slice(0, 4000),
      senderLabel,
      phoneNumber: looksLikePhoneSender ? rawSender : undefined,
      bypassCache: false,
      saveSafeScan: false,
    });

    return NextResponse.json({
      ok: true,
      decision: analysis.decision,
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
            : "Failed to ingest Android notification",
      },
      { status: 500 }
    );
  }
}
