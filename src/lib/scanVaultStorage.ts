import { createAdminClient } from "@/lib/supabase/admin";
import type { VaultAttachment } from "@/types/unityvault";

export const SCAN_VAULT_BUCKET = "scan-vault";

let bucketEnsured = false;

async function ensureScanVaultBucketExists(): Promise<void> {
  if (bucketEnsured) return;
  try {
    const admin = createAdminClient();
    const { error } = await admin.storage.createBucket(SCAN_VAULT_BUCKET, {
      public: false,
      fileSizeLimit: 8 * 1024 * 1024,
    });
    if (
      !error ||
      error.message.toLowerCase().includes("already exists") ||
      error.message.toLowerCase().includes("duplicate")
    ) {
      bucketEnsured = true;
    }
  } catch {
    // Do not crash scans if bucket creation check fails transiently
  }
}

function sanitizeStorageFileName(rawName?: string, mimeType?: string): string {
  const fallbackExt = mimeType?.split("/")[1]?.split(";")[0] || "bin";
  const cleaned = (rawName || `scan.${fallbackExt}`)
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return cleaned || `scan.${fallbackExt}`;
}

export async function uploadAttachmentsToVault(
  userId: string,
  attachments: Array<{
    mimeType: string;
    dataBase64: string;
    fileName?: string;
  }>
): Promise<VaultAttachment[]> {
  if (!attachments.length) return [];

  await ensureScanVaultBucketExists();
  const admin = createAdminClient();
  const uploaded: VaultAttachment[] = [];
  const batchStamp = Date.now();

  for (let i = 0; i < attachments.slice(0, 3).length; i += 1) {
    const att = attachments[i];
    if (!att.dataBase64) continue;
    try {
      const buf = Buffer.from(att.dataBase64, "base64");
      if (buf.length === 0 || buf.length > 8 * 1024 * 1024) continue;
      const safeName = sanitizeStorageFileName(att.fileName, att.mimeType);
      const storagePath = `${userId}/${batchStamp}-${i}-${safeName}`;

      const { error } = await admin.storage
        .from(SCAN_VAULT_BUCKET)
        .upload(storagePath, buf, {
          contentType: att.mimeType,
          upsert: false,
        });

      if (!error) {
        uploaded.push({
          storagePath,
          fileName: att.fileName?.trim() || safeName,
          mimeType: att.mimeType,
          sizeBytes: buf.length,
        });
      }
    } catch {
      // Continue remaining uploads cleanly
    }
  }

  return uploaded;
}

export async function attachSignedVaultUrls<
  T extends { attachments?: VaultAttachment[] },
>(rows: T[]): Promise<T[]> {
  const paths = new Set<string>();
  for (const r of rows) {
    for (const att of r.attachments ?? []) {
      if (att.storagePath) paths.add(att.storagePath);
    }
  }

  if (paths.size === 0) return rows;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from(SCAN_VAULT_BUCKET)
      .createSignedUrls(Array.from(paths), 3600);

    if (error || !data) return rows;

    const urlMap = new Map<string, string>();
    for (const item of data) {
      if (item.path && item.signedUrl) {
        urlMap.set(item.path, item.signedUrl);
      }
    }

    return rows.map((row) =>
      row.attachments && row.attachments.length > 0
        ? {
            ...row,
            attachments: row.attachments.map((att) => ({
              ...att,
              signedUrl: urlMap.get(att.storagePath) ?? att.signedUrl ?? null,
            })),
          }
        : row
    );
  } catch {
    return rows;
  }
}

export async function deleteVaultPaths(paths: string[]): Promise<void> {
  const cleanPaths = paths.map((p) => p.trim()).filter(Boolean);
  if (cleanPaths.length === 0) return;

  try {
    const admin = createAdminClient();
    await admin.storage.from(SCAN_VAULT_BUCKET).remove(cleanPaths);
  } catch {
    // Non-blocking storage cleanup
  }
}
