import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runFiveStageThreatAnalysis } from "@/lib/threat-engine";
import type { MediaAttachment } from "@/lib/threat-engine/types";
import type { ThreatSource } from "@/types/unityvault";

export const maxDuration = 60;

const ALLOWED_SOURCES = new Set<ThreatSource>([
  "message",
  "call",
  "email",
  "qr",
]);

const ALLOWED_MIME_TYPES = new Set([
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

const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB per file
const MAX_ATTACHMENTS = 3;

function normalizeMime(mime: string, fileName?: string): string {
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

    const contentType = request.headers.get("content-type") ?? "";
    let source: ThreatSource = "message";
    let text = "";
    let senderLabel = "";
    let phoneNumber = "";
    let qrString = "";
    let subject = "";
    let replyToLabel = "";
    let emailAuthHeader = "";
    let allowExternalEmailIntel = false;
    let bypassCache = false;
    let saveSafeScan = false;
    const attachments: MediaAttachment[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawSource = String(formData.get("source") ?? "message").trim();
      if (ALLOWED_SOURCES.has(rawSource as ThreatSource)) {
        source = rawSource as ThreatSource;
      }
      text = String(formData.get("text") ?? "");
      senderLabel = String(formData.get("senderLabel") ?? "");
      phoneNumber = String(formData.get("phoneNumber") ?? "");
      qrString = String(formData.get("qrString") ?? "");
      subject = String(formData.get("subject") ?? "");
      replyToLabel = String(formData.get("replyToLabel") ?? "");
      emailAuthHeader = String(formData.get("emailAuthHeader") ?? "");
      allowExternalEmailIntel =
        String(formData.get("allowExternalEmailIntel") ?? "") === "true";
      bypassCache = String(formData.get("bypassCache") ?? "") === "true";
      saveSafeScan = String(formData.get("saveSafeScan") ?? "") === "true";

      const candidateFiles = [
        ...formData.getAll("file"),
        ...formData.getAll("files"),
      ];

      for (const entry of candidateFiles) {
        if (!(entry instanceof File) || entry.size === 0) continue;
        if (attachments.length >= MAX_ATTACHMENTS) {
          return NextResponse.json(
            { error: `Maximum ${MAX_ATTACHMENTS} files allowed per scan.` },
            { status: 400 }
          );
        }
        if (entry.size > MAX_ATTACHMENT_BYTES) {
          return NextResponse.json(
            { error: `${entry.name} exceeds the 8 MB upload limit.` },
            { status: 400 }
          );
        }
        const mime = normalizeMime(entry.type, entry.name);
        if (!ALLOWED_MIME_TYPES.has(mime)) {
          return NextResponse.json(
            {
              error: `Unsupported file type (${entry.type || entry.name}). Upload PNG, JPG, WEBP, PDF, MP3, WAV, M4A, OGG, or WEBM.`,
            },
            { status: 400 }
          );
        }
        const buf = Buffer.from(await entry.arrayBuffer());
        attachments.push({
          mimeType: mime,
          dataBase64: buf.toString("base64"),
          fileName: entry.name,
        });
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as Partial<{
        source: ThreatSource;
        text: string;
        senderLabel: string;
        replyToLabel: string;
        emailAuthHeader: string;
        attachmentNames: string[];
        allowExternalEmailIntel: boolean;
        phoneNumber: string;
        qrString: string;
        subject: string;
        bypassCache: boolean;
        saveSafeScan: boolean;
        attachments: MediaAttachment[];
      }>;

      if (body.source && ALLOWED_SOURCES.has(body.source)) {
        source = body.source;
      }
      text = body.text ?? "";
      senderLabel = body.senderLabel ?? "";
      replyToLabel = body.replyToLabel ?? "";
      emailAuthHeader = body.emailAuthHeader ?? "";
      allowExternalEmailIntel = Boolean(body.allowExternalEmailIntel);
      phoneNumber = body.phoneNumber ?? "";
      qrString = body.qrString ?? "";
      subject = body.subject ?? "";
      bypassCache = Boolean(body.bypassCache);
      saveSafeScan = Boolean(body.saveSafeScan);

      const incomingAttachments = body.attachments ?? [];
      if (incomingAttachments.length > MAX_ATTACHMENTS) {
        return NextResponse.json(
          { error: `Maximum ${MAX_ATTACHMENTS} files allowed per scan.` },
          { status: 400 }
        );
      }

      for (const att of incomingAttachments) {
        if (!att?.dataBase64 || !att?.mimeType) continue;
        const mime = normalizeMime(att.mimeType, att.fileName);
        if (!ALLOWED_MIME_TYPES.has(mime)) {
          return NextResponse.json(
            { error: `Unsupported attachment type: ${att.mimeType}` },
            { status: 400 }
          );
        }
        const estimatedBytes = Math.ceil((att.dataBase64.length * 3) / 4);
        if (estimatedBytes > MAX_ATTACHMENT_BYTES) {
          return NextResponse.json(
            { error: "Attachment exceeds the 8 MB upload limit." },
            { status: 400 }
          );
        }
        attachments.push({
          mimeType: mime,
          dataBase64: att.dataBase64,
          fileName: att.fileName,
        });
      }
    }

    if (
      !text.trim() &&
      !phoneNumber.trim() &&
      !qrString.trim() &&
      !subject.trim() &&
      attachments.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Provide a message, phone number, URL/QR link, or screenshot/PDF/audio file to analyze.",
        },
        { status: 400 }
      );
    }

    const result = await runFiveStageThreatAnalysis(supabase, {
      userId: user.id,
      source,
      text,
      senderLabel,
      replyToLabel,
      emailAuthHeader,
      allowExternalEmailIntel,
      phoneNumber,
      qrString,
      subject,
      attachments,
      bypassCache,
      saveSafeScan,
    });

    return NextResponse.json({ analysis: result }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error during threat analysis",
      },
      { status: 500 }
    );
  }
}
