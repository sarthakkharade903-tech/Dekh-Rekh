"use client";

import { ExternalLink, FileAudio, FileText, Image as ImageIcon } from "lucide-react";
import type { VaultAttachment } from "@/types/unityvault";

function formatKb(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VaultMediaList({
  attachments,
  compact = false,
}: {
  attachments?: VaultAttachment[];
  compact?: boolean;
}) {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div
      className="flex flex-wrap gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      {attachments.map((att, idx) => {
        const isImg = att.mimeType.startsWith("image/");
        const isAudio = att.mimeType.startsWith("audio/");
        const isPdf = att.mimeType === "application/pdf";

        if (isAudio && !compact && att.signedUrl) {
          return (
            <div
              key={`${att.storagePath}-${idx}`}
              className="w-full space-y-1.5 rounded-2xl border border-amber-200 bg-subtle p-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 truncate font-bold text-indigo-brand">
                  <FileAudio className="h-3.5 w-3.5 text-saffron-brand" />
                  <span className="truncate">{att.fileName}</span>
                </span>
                <span className="shrink-0 text-[11px] text-ink-muted">
                  {formatKb(att.sizeBytes)}
                </span>
              </div>
              <audio controls src={att.signedUrl} className="w-full" />
            </div>
          );
        }

        const inner = (
          <div className="flex items-center gap-2.5">
            {isImg && att.signedUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={att.signedUrl}
                alt={att.fileName}
                className={`${
                  compact ? "h-10 w-10 rounded-lg" : "h-14 w-14 rounded-xl"
                } shrink-0 border border-border-warm bg-white object-cover`}
              />
            ) : (
              <span
                className={`flex shrink-0 items-center justify-center rounded-xl bg-saffron-tint text-saffron-brand ${
                  compact ? "h-9 w-9" : "h-11 w-11"
                }`}
              >
                {isImg ? (
                  <ImageIcon className="h-4 w-4" />
                ) : isAudio ? (
                  <FileAudio className="h-4 w-4" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
              </span>
            )}
            <div className="min-w-0">
              <div className="max-w-44 truncate text-xs font-bold text-indigo-brand">
                {att.fileName}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-ink-muted">
                <span>{isPdf ? "PDF" : isImg ? "Image" : isAudio ? "Audio" : "File"}</span>
                <span>•</span>
                <span>{formatKb(att.sizeBytes)}</span>
                {att.signedUrl && (
                  <ExternalLink className="h-2.5 w-2.5 text-saffron-brand" />
                )}
              </div>
            </div>
          </div>
        );

        return att.signedUrl ? (
          <a
            key={`${att.storagePath}-${idx}`}
            href={att.signedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-2xl border border-amber-200 bg-subtle/75 p-2 transition-colors hover:border-saffron-brand hover:bg-saffron-tint/60"
          >
            {inner}
          </a>
        ) : (
          <div
            key={`${att.storagePath}-${idx}`}
            className="inline-flex items-center rounded-2xl border border-border-warm bg-canvas p-2"
          >
            {inner}
          </div>
        );
      })}
    </div>
  );
}
