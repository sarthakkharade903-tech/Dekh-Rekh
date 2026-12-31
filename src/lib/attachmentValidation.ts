const ALLOWED_MESSAGE_GUARD_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_MESSAGE_GUARD_EXTS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "pdf",
]);

/**
 * Validates attachments for Message Guard's screenshot/PDF uploader.
 * Strictly rejects `.txt` and other non-image/non-PDF files (`.txt` files
 * remain supported separately as text snippets inside Share Target).
 */
export function isAllowedMessageGuardAttachment(file: {
  name?: string;
  type?: string;
}): boolean {
  const mime = (file.type ?? "").trim().toLowerCase().split(";")[0];
  const ext = (file.name ?? "").trim().toLowerCase().split(".").pop() ?? "";

  // Explicit extension blocklist for non-media files even if MIME is spoofed/blank
  if (ext && ext === "txt") {
    return false;
  }
  if (mime && mime !== "application/octet-stream") {
    return ALLOWED_MESSAGE_GUARD_MIMES.has(mime);
  }
  return ALLOWED_MESSAGE_GUARD_EXTS.has(ext);
}
