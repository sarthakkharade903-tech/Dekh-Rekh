import { NextResponse } from "next/server";
import { getAppOrigin } from "@/lib/appUrl";
import { createClient } from "@/lib/supabase/server";
import { runFiveStageThreatAnalysis } from "@/lib/threat-engine";
import type { MediaAttachment } from "@/lib/threat-engine/types";
import type { ThreatSource } from "@/types/unityvault";

export const maxDuration = 60;

const ALLOWED_MEDIA_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/ogg",
  "audio/webm",
]);

function normalizeMediaMime(mime: string, fileName?: string): string {
  const clean = mime.trim().toLowerCase().split(";")[0];
  if (clean === "image/jpg") return "image/jpeg";
  if (clean === "audio/x-wav") return "audio/wav";
  if (clean === "audio/x-m4a" || clean === "audio/m4a") return "audio/mp4";
  if (clean === "audio/mp3") return "audio/mpeg";
  if (!clean || clean === "application/octet-stream") {
    const ext = fileName?.split(".").pop()?.toLowerCase();
    if (ext === "png") return "image/png";
    if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
    if (ext === "webp") return "image/webp";
    if (ext === "pdf") return "application/pdf";
    if (ext === "mp3") return "audio/mpeg";
    if (ext === "wav") return "audio/wav";
    if (ext === "m4a") return "audio/mp4";
    if (ext === "ogg") return "audio/ogg";
    if (ext === "webm") return "audio/webm";
  }
  return clean;
}

/**
 * Cold-boot Server Fallback for Android/Chrome Web Share Target POSTs.
 * Normal warm PWA launches are intercepted client-side by /sw.js into IndexedDB.
 */
export async function POST(request: Request) {
  const origin = getAppOrigin(request.url);

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.redirect(
        `${origin}/login?next=${encodeURIComponent("/share-target")}`,
        303
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.redirect(`${origin}/share-target`, 303);
    }

    const fd = await request.formData();
    const title = String(fd.get("title") ?? "").trim();
    const text = String(fd.get("text") ?? "").trim();
    const sharedUrl = String(fd.get("url") ?? "").trim();
    const MAX_SHARED_FILES = 3;
    const rawFiles = [
      ...fd.getAll("files"),
      ...fd.getAll("file"),
      ...fd.getAll("media"),
    ];
    const validFiles = rawFiles.filter(
      (item): item is File => item instanceof File && item.size > 0
    );
    const acceptedFiles = validFiles.slice(0, MAX_SHARED_FILES);
    const droppedFiles = validFiles.slice(MAX_SHARED_FILES);
    const applyOverflowParams = (target: URL) => {
      if (droppedFiles.length > 0) {
        target.searchParams.set("droppedCount", String(droppedFiles.length));
        target.searchParams.set(
          "droppedNames",
          droppedFiles
            .map((f) => f.name)
            .join(", ")
            .slice(0, 300)
        );
      }
    };

    const textSnippets: string[] = [];
    const attachments: MediaAttachment[] = [];

    for (const item of acceptedFiles) {
      const isTextFile =
        item.type.startsWith("text/") ||
        item.name.toLowerCase().endsWith(".txt");
      if (isTextFile) {
        const rawText = await item.text().catch(() => "");
        if (rawText.trim()) {
          textSnippets.push(rawText.trim().slice(0, 6000));
        }
        continue;
      }

      if (item.size > 8 * 1024 * 1024) continue;
      const normMime = normalizeMediaMime(item.type, item.name);
      if (!ALLOWED_MEDIA_MIMES.has(normMime)) continue;
      const buf = Buffer.from(await item.arrayBuffer());
      attachments.push({
        mimeType: normMime,
        dataBase64: buf.toString("base64"),
        fileName: item.name,
      });
    }

    const combinedText = [title, text, sharedUrl, ...textSnippets]
      .filter(Boolean)
      .join("\n")
      .trim();

    if (attachments.length === 0) {
      const target = new URL("/share-target", origin);
      if (title) target.searchParams.set("title", title.slice(0, 200));
      if (text) target.searchParams.set("text", text.slice(0, 1000));
      if (sharedUrl) target.searchParams.set("url", sharedUrl.slice(0, 400));
      applyOverflowParams(target);
      return NextResponse.redirect(target.toString(), 303);
    }

    const inferredSource: ThreatSource = combinedText
      .toLowerCase()
      .includes("upi://")
      ? "qr"
      : "message";

    const analysis = await runFiveStageThreatAnalysis(supabase, {
      userId: user.id,
      source: inferredSource,
      text: combinedText || "Shared media screenshot / document check",
      attachments,
      saveSafeScan: true,
    });

    const target = new URL("/share-target", origin);
    if (analysis.savedToDatabase && analysis.threatId) {
      target.searchParams.set("threatId", analysis.threatId);
    } else {
      target.searchParams.set("safeRisk", String(analysis.riskScore));
      target.searchParams.set("safeDecision", analysis.decision);
      target.searchParams.set("safeTitle", analysis.title.en.slice(0, 160));
    }
    applyOverflowParams(target);
    return NextResponse.redirect(target.toString(), 303);
  } catch {
    return NextResponse.redirect(
      `${origin}/share-target?error=share_read_failed`,
      303
    );
  }
}
