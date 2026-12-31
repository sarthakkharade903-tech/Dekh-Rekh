import { sendNotification, setVapidDetails } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Language, LocalizedText, RiskLevel } from "@/types/unityvault";

let vapidConfigured = false;

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

function ensureVapidConfigured(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:support@dekhrekh.local";

  if (!pub || !priv) return false;
  if (!vapidConfigured) {
    setVapidDetails(subject, pub, priv);
    vapidConfigured = true;
  }
  return true;
}

function pickLocalized(text: LocalizedText, lang: Language): string {
  return text[lang] || text.en;
}

export interface FamilyLinkRoutingRow {
  requester_id: string | null;
  member_id: string | null;
  status: string;
  requester_shares: boolean;
  member_shares: boolean;
}

/**
 * Computes exact push recipients in both link directions.
 * Always includes the threat owner's own account; adds a peer ONLY when the link
 * is `active` AND the owner's own sharing flag for that direction is `true`.
 */
export function resolvePushRecipientIds(params: {
  ownerUserId: string;
  shouldNotifyFamily: boolean;
  links: FamilyLinkRoutingRow[];
}): { recipientIds: string[]; familyRecipientIds: string[] } {
  const recipientSet = new Set<string>([params.ownerUserId]);
  const familySet = new Set<string>();

  if (params.shouldNotifyFamily) {
    for (const link of params.links) {
      if (link.status !== "active") continue;
      if (
        link.requester_id === params.ownerUserId &&
        link.requester_shares === true &&
        link.member_id &&
        link.member_id !== params.ownerUserId
      ) {
        recipientSet.add(link.member_id);
        familySet.add(link.member_id);
      } else if (
        link.member_id === params.ownerUserId &&
        link.member_shares === true &&
        link.requester_id &&
        link.requester_id !== params.ownerUserId
      ) {
        recipientSet.add(link.requester_id);
        familySet.add(link.requester_id);
      }
    }
  }

  return {
    recipientIds: Array.from(recipientSet),
    familyRecipientIds: Array.from(familySet),
  };
}

export interface PushDispatchSummary {
  configured: boolean;
  schemaMissing?: boolean;
  recipientsCount: number;
  familyRecipientsCount: number;
  subscriptionsCount: number;
  sent: number;
  ownerSent: number;
  familySent: number;
  failed: number;
  pruned: number;
}

export async function dispatchThreatPushNotifications(params: {
  ownerUserId: string;
  threatId: string;
  riskLevel: RiskLevel;
  riskScore: number;
  titleI18n: LocalizedText;
  explanationI18n: LocalizedText;
  isSos?: boolean;
  forceNotifyFamily?: boolean;
}): Promise<PushDispatchSummary> {
  if (!ensureVapidConfigured()) {
    return {
      configured: false,
      recipientsCount: 0,
      familyRecipientsCount: 0,
      subscriptionsCount: 0,
      sent: 0,
      ownerSent: 0,
      familySent: 0,
      failed: 0,
      pruned: 0,
    };
  }

  const admin = createAdminClient();

  // Risk-Level Routing:
  // Low (0-34) warns ONLY the protected member;
  // Medium / High / Critical (or SOS) simultaneously alerts linked family protectors.
  const shouldNotifyFamily =
    Boolean(params.isSos) ||
    Boolean(params.forceNotifyFamily) ||
    params.riskLevel !== "low";

  let links: FamilyLinkRoutingRow[] = [];
  if (shouldNotifyFamily) {
    const { data: linkRows } = await admin
      .from("family_links")
      .select("requester_id, member_id, status, requester_shares, member_shares")
      .eq("status", "active")
      .or(
        `requester_id.eq.${params.ownerUserId},member_id.eq.${params.ownerUserId}`
      );
    links = (linkRows ?? []) as FamilyLinkRoutingRow[];
  }

  const { recipientIds: recipientArray, familyRecipientIds } =
    resolvePushRecipientIds({
      ownerUserId: params.ownerUserId,
      shouldNotifyFamily,
      links,
    });
  const familyRecipientsCount = familyRecipientIds.length;

  // Fetch subscriptions safely (gracefully handles pre-migration state)
  const { data: subRows, error: subErr } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", recipientArray);

  if (subErr) {
    const missing =
      subErr.code === "42P01" || subErr.message.includes("does not exist");
    return {
      configured: true,
      schemaMissing: missing,
      recipientsCount: recipientArray.length,
      familyRecipientsCount,
      subscriptionsCount: 0,
      sent: 0,
      ownerSent: 0,
      familySent: 0,
      failed: 0,
      pruned: 0,
    };
  }

  if (!subRows || subRows.length === 0) {
    return {
      configured: true,
      recipientsCount: recipientArray.length,
      familyRecipientsCount,
      subscriptionsCount: 0,
      sent: 0,
      ownerSent: 0,
      familySent: 0,
      failed: 0,
      pruned: 0,
    };
  }

  // Try selecting preferred_lang + phone; fallback to without phone if migration 004 phone col pending
  let profileRows: Array<{
    id: string;
    full_name: string;
    preferred_lang: Language;
    phone?: string;
  }> = [];

  const withPhone = await admin
    .from("profiles")
    .select("id, full_name, preferred_lang, phone")
    .in("id", recipientArray);

  if (withPhone.error) {
    const basic = await admin
      .from("profiles")
      .select("id, full_name, preferred_lang")
      .in("id", recipientArray);
    profileRows = (basic.data ?? []) as typeof profileRows;
  } else {
    profileRows = (withPhone.data ?? []) as typeof profileRows;
  }

  const profileMap = new Map(profileRows.map((p) => [p.id, p]));
  const ownerProfile = profileMap.get(params.ownerUserId);
  const ownerName = ownerProfile?.full_name || "Family Member";
  const ownerTel = ownerProfile?.phone?.trim()
    ? `tel:${ownerProfile.phone.replace(/\s+/g, "")}`
    : null;

  const staleIds: string[] = [];
  let sent = 0;
  let ownerSent = 0;
  let familySent = 0;
  let failed = 0;

  await Promise.allSettled(
    subRows.map(async (sub) => {
      const recipientProfile = profileMap.get(sub.user_id);
      const lang: Language = recipientProfile?.preferred_lang || "en";
      const isFamilyMember = sub.user_id !== params.ownerUserId;

      const prefix = params.isSos
        ? `🆘 SOS (${ownerName})`
        : isFamilyMember
          ? `🛡️ ${ownerName} (${params.riskScore}/100)`
          : `🛡️ Dekh-Rekh (${params.riskScore}/100)`;

      const title = `${prefix}: ${pickLocalized(params.titleI18n, lang)}`;
      const body = pickLocalized(params.explanationI18n, lang).slice(0, 180);

      const payload = JSON.stringify({
        title,
        body,
        url: `/?threat=${params.threatId}`,
        threatId: params.threatId,
        riskLevel: params.riskLevel,
        requireInteraction:
          params.isSos ||
          params.riskLevel === "critical" ||
          params.riskLevel === "high",
        tag: params.isSos ? `sos-${params.threatId}` : `threat-${params.threatId}`,
        callUrl: isFamilyMember ? ownerTel : "tel:1930",
      });

      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
          { TTL: params.isSos ? 3600 : 1800, urgency: "high" }
        );
        sent += 1;
        if (isFamilyMember) {
          familySent += 1;
        } else {
          ownerSent += 1;
        }
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await admin.from("push_subscriptions").delete().in("id", staleIds);
  }

  return {
    configured: true,
    recipientsCount: recipientArray.length,
    familyRecipientsCount,
    subscriptionsCount: subRows.length,
    sent,
    ownerSent,
    familySent,
    failed,
    pruned: staleIds.length,
  };
}

export async function sendUserTestPush(
  userId: string
): Promise<PushDispatchSummary> {
  return dispatchThreatPushNotifications({
    ownerUserId: userId,
    threatId: "test-popup",
    riskLevel: "low",
    riskScore: 10,
    titleI18n: {
      en: "Alerts Connected on This Device",
      hi: "इस डिवाइस पर अलर्ट चालू हैं",
      mr: "या डिव्हाइसवर अलर्ट सुरू आहेत",
    },
    explanationI18n: {
      en: "You will now get instant pop-up alerts on this browser whenever a high-risk scam is detected.",
      hi: "जब भी कोई गंभीर धोखाधड़ी पकड़ी जाएगी, आपको यहाँ तुरंत पॉप-अप अलर्ट मिलेगा।",
      mr: "जेव्हा कोणतीही गंभीर फसवणूक पकडली जाईल, तेव्हा तुम्हाला येथे त्वरित पॉप-अप अलर्ट दिसेल.",
    },
  });
}
