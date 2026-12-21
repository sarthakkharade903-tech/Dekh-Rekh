import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePhoneDigits } from "@/lib/threat-engine/extractors";
import type { ExtractedEntities } from "@/lib/threat-engine/types";

export interface WhitelistMatch {
  matched: boolean;
  entityType?: "sender" | "phone" | "domain" | "upi_id";
  label?: string;
  value?: string;
  overriddenForHighRiskPayload?: boolean;
}

export async function checkTrustedWhitelist(
  supabase: SupabaseClient,
  userId: string,
  senderLabel: string | undefined,
  entities: ExtractedEntities,
  hasAttachments: boolean
): Promise<WhitelistMatch> {
  // Never blindly whitelist uploaded attachments, remote screen-share apps, or APK droppers
  const highRiskPayloadPresent =
    hasAttachments ||
    entities.apkNames.length > 0 ||
    entities.remoteApps.length > 0;

  const { data: rows, error } = await supabase
    .from("trusted_entities")
    .select("entity_type, entity_value, label")
    .eq("user_id", userId);

  if (error || !rows || rows.length === 0) {
    return { matched: false };
  }

  const normalizedSender = senderLabel?.trim().toLowerCase() ?? "";

  for (const row of rows) {
    const val = (row.entity_value ?? "").trim().toLowerCase();
    if (!val) continue;

    let hit = false;

    if (row.entity_type === "sender" && normalizedSender) {
      hit =
        normalizedSender === val ||
        normalizedSender.endsWith(`-${val}`) ||
        normalizedSender.includes(val);
    } else if (row.entity_type === "domain" && entities.domains.length > 0) {
      const cleanDomain = val
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split("/")[0];
      hit = entities.domains.some(
        (d) => d === cleanDomain || d.endsWith(`.${cleanDomain}`)
      );
    } else if (row.entity_type === "phone") {
      const trustedNorm = normalizePhoneDigits(val);
      const trustedKey = trustedNorm.last10 ?? trustedNorm.digitsOnly;
      if (trustedKey) {
        hit = entities.phoneDigitsLast10.some((p) => p === trustedKey);
      }
    } else if (row.entity_type === "upi_id" && entities.upiLinks.length > 0) {
      hit = entities.upiLinks.some((u) => u.pa?.toLowerCase() === val);
    }

    if (hit) {
      if (highRiskPayloadPresent) {
        return {
          matched: false,
          overriddenForHighRiskPayload: true,
          entityType: row.entity_type,
          label: row.label,
          value: row.entity_value,
        };
      }
      return {
        matched: true,
        entityType: row.entity_type,
        label: row.label,
        value: row.entity_value,
      };
    }
  }

  return { matched: false };
}
