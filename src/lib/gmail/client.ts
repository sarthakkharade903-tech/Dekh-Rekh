import { decryptServerSecret, encryptServerSecret } from "@/lib/gmail/tokenCrypto";
import { dispatchThreatPushNotifications } from "@/lib/pushDispatcher";
import { createAdminClient } from "@/lib/supabase/admin";
import { runFiveStageThreatAnalysis } from "@/lib/threat-engine";
import { extractEntities } from "@/lib/threat-engine/extractors";
import { evaluateLocalPreFilter } from "@/lib/threat-engine/preFilter";
import { runDeterministicRules } from "@/lib/threat-engine/rulesEngine";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";

const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
}

export interface ParsedGmailMessage {
  id: string;
  threadId?: string;
  subject: string;
  from: string;
  replyTo: string;
  authResults: string;
  listUnsubscribe: string;
  snippet: string;
  bodyText: string;
  attachmentNames: string[];
  labelIds: string[];
  internalDate?: string;
}

export interface ScanItemSummary {
  gmailMessageId: string;
  subject: string;
  from: string;
  outcome:
    | "skipped_newsletter"
    | "analyzed_safe"
    | "flagged_threat"
    | "whitelist_safe";
  riskScore: number;
  threatId: string | null;
  title?: string;
}

export function getGoogleOAuthConfig(requestUrl?: string): GoogleOAuthConfig | null {
  const clientId =
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ||
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    "";
  const clientSecret =
    process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    "";

  if (!clientId || !clientSecret) return null;

  let origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (parsed.origin && parsed.origin !== "null") {
        origin = parsed.origin;
      }
    } catch {
      // keep fallback origin
    }
  }

  return {
    clientId,
    clientSecret,
    redirectUri: `${origin.replace(/\/$/, "")}/api/gmail/callback`,
    scopes: [
      "https://www.googleapis.com/auth/gmail.readonly",
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
    ],
  };
}

export function isSchemaMissingError(err: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    Boolean(err.message && err.message.includes("does not exist"))
  );
}

export async function exchangeCodeForTokens(
  code: string,
  config: GoogleOAuthConfig
): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
}> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }).toString(),
    signal: AbortSignal.timeout(12000),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || "Google token exchange failed"
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
  };
}

export async function refreshGoogleAccessToken(
  refreshToken: string,
  config: Pick<GoogleOAuthConfig, "clientId" | "clientSecret">
): Promise<string> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "refresh_token",
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });

  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        "Failed to refresh Gmail access token — please reconnect Gmail."
    );
  }
  return data.access_token;
}

export async function revokeGoogleToken(token: string): Promise<void> {
  await fetch(
    `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(6000),
    }
  ).catch(() => {});
}

export async function fetchGmailProfile(accessToken: string): Promise<{
  emailAddress: string;
  historyId?: string;
}> {
  const res = await fetch(`${GMAIL_API_BASE}/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  const data = (await res.json()) as {
    emailAddress?: string;
    historyId?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.emailAddress) {
    throw new Error(data.error?.message || "Failed to load Gmail profile");
  }
  return {
    emailAddress: data.emailAddress,
    historyId: data.historyId,
  };
}

export async function startGmailWatch(
  accessToken: string,
  topicName: string
): Promise<{ historyId: string; expirationIso: string | null }> {
  const res = await fetch(`${GMAIL_API_BASE}/watch`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      topicName,
      labelIds: ["INBOX"],
      labelFilterBehavior: "INCLUDE",
    }),
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json()) as {
    historyId?: string;
    expiration?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.historyId) {
    throw new Error(data.error?.message || "Failed to register Gmail watch()");
  }
  const expMs = data.expiration ? Number.parseInt(data.expiration, 10) : NaN;
  const expirationIso = Number.isFinite(expMs)
    ? new Date(expMs).toISOString()
    : null;
  return { historyId: data.historyId, expirationIso };
}

interface GmailPart {
  mimeType?: string;
  filename?: string;
  body?: { data?: string; size?: number };
  parts?: GmailPart[];
  headers?: Array<{ name?: string; value?: string }>;
}

function decodeBase64Url(input: string): string {
  try {
    return Buffer.from(
      input.replace(/-/g, "+").replace(/_/g, "/"),
      "base64"
    ).toString("utf8");
  } catch {
    return "";
  }
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function collectParts(
  part: GmailPart | undefined,
  textChunks: string[],
  htmlChunks: string[],
  attachmentNames: string[]
) {
  if (!part) return;
  if (part.filename && part.filename.trim()) {
    attachmentNames.push(part.filename.trim());
  }
  const mime = (part.mimeType || "").toLowerCase();
  if (part.body?.data) {
    const decoded = decodeBase64Url(part.body.data);
    if (decoded) {
      if (mime === "text/plain") {
        textChunks.push(decoded);
      } else if (mime === "text/html") {
        htmlChunks.push(decoded);
      }
    }
  }
  for (const child of part.parts ?? []) {
    collectParts(child, textChunks, htmlChunks, attachmentNames);
  }
}

function headerLookup(
  headers: Array<{ name?: string; value?: string }> | undefined,
  targetName: string
): string {
  const targetLower = targetName.toLowerCase();
  const found = (headers ?? []).find(
    (h) => (h.name || "").toLowerCase() === targetLower
  );
  return found?.value?.trim() || "";
}

export async function fetchGmailMessageDetail(
  accessToken: string,
  messageId: string
): Promise<ParsedGmailMessage | null> {
  const res = await fetch(
    `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}?format=full`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!res.ok) return null;

  const msg = (await res.json()) as {
    id?: string;
    threadId?: string;
    labelIds?: string[];
    snippet?: string;
    internalDate?: string;
    payload?: GmailPart;
  };
  if (!msg.id) return null;

  const headers = msg.payload?.headers;
  const textChunks: string[] = [];
  const htmlChunks: string[] = [];
  const attachmentNames: string[] = [];

  collectParts(msg.payload, textChunks, htmlChunks, attachmentNames);

  const plainBody = textChunks.join("\n").trim();
  const htmlFallback =
    plainBody.length > 20 ? "" : stripHtmlTags(htmlChunks.join("\n"));
  const bodyText = (plainBody || htmlFallback || msg.snippet || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4500);

  return {
    id: msg.id,
    threadId: msg.threadId,
    subject: headerLookup(headers, "Subject") || "(No Subject)",
    from: headerLookup(headers, "From"),
    replyTo: headerLookup(headers, "Reply-To"),
    authResults: headerLookup(headers, "Authentication-Results"),
    listUnsubscribe: headerLookup(headers, "List-Unsubscribe"),
    snippet: msg.snippet || bodyText.slice(0, 220),
    bodyText,
    attachmentNames: Array.from(new Set(attachmentNames)),
    labelIds: msg.labelIds ?? [],
    internalDate: msg.internalDate,
  };
}

const VERIFIED_PLATFORM_SUFFIXES = [
  "google.com",
  "youtube.com",
  "microsoft.com",
  "apple.com",
  "github.com",
  "vercel.com",
  "supabase.io",
  "amazon.in",
  "amazon.com",
  "flipkart.com",
  "sbi.co.in",
  "hdfcbank.com",
  "icicibank.com",
  "axisbank.com",
  "npci.org.in",
  "razorpay.com",
];

function extractFromDomain(fromHeader: string): string | null {
  const m = fromHeader.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  return m ? m[1].toLowerCase() : null;
}

function shouldSkipNewsletterOrMarketingLocally(msg: ParsedGmailMessage): {
  skip: boolean;
  reason?: string;
} {
  const combined = `${msg.subject}\n${msg.from}\n${msg.bodyText}`;
  const entities = extractEntities(combined);
  const rules = runDeterministicRules({
    text: msg.bodyText,
    subject: msg.subject,
    senderLabel: msg.from,
    replyToLabel: msg.replyTo,
    emailAuthHeader: msg.authResults,
    attachmentNames: msg.attachmentNames,
    entities,
  });

  // Never skip if any scam/spoof/attachment rule fired or UPI/APK/remote app appears
  if (
    rules.hits.length > 0 ||
    entities.upiLinks.length > 0 ||
    entities.remoteApps.length > 0 ||
    entities.apkNames.length > 0
  ) {
    return { skip: false };
  }

  const fromDomain = extractFromDomain(msg.from);
  const authPass =
    /\bdkim=pass\b/i.test(msg.authResults) &&
    /\b(spf|dmarc)=pass\b/i.test(msg.authResults);

  if (
    authPass &&
    fromDomain &&
    VERIFIED_PLATFORM_SUFFIXES.some(
      (s) => fromDomain === s || fromDomain.endsWith(`.${s}`)
    )
  ) {
    return {
      skip: true,
      reason: `Verified authentic domain (@${fromDomain}, DKIM+SPF pass) with zero scam signals`,
    };
  }

  const isBulkOrPromo =
    Boolean(msg.listUnsubscribe) ||
    msg.labelIds.includes("CATEGORY_PROMOTIONS") ||
    msg.labelIds.includes("CATEGORY_SOCIAL") ||
    msg.labelIds.includes("CATEGORY_FORUMS");

  if (isBulkOrPromo) {
    return {
      skip: true,
      reason: "Routine newsletter or promotional digest skipped cleanly before AI",
    };
  }

  const pre = evaluateLocalPreFilter({
    source: "email",
    text: `${msg.subject}\n${msg.bodyText}`,
    entities,
    hasAttachments: msg.attachmentNames.length > 0,
    hasQrString: false,
  });

  if (pre.skipAi) {
    return { skip: true, reason: pre.reason };
  }

  return { skip: false };
}

export async function syncGmailMessagesForUser(
  userId: string,
  options?: {
    maxMessages?: number;
    rescan?: boolean;
    fromHistoryId?: string | null;
    requestUrl?: string;
    abortSignal?: AbortSignal;
  }
): Promise<{
  gmailAddress: string;
  scannedCount: number;
  skippedSafeCount: number;
  alreadyCheckedCount: number;
  flaggedCount: number;
  stoppedEarly: boolean;
  items: ScanItemSummary[];
  latestHistoryId?: string;
}> {
  const config = getGoogleOAuthConfig(options?.requestUrl);
  if (!config) {
    throw new Error(
      "Missing GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET in environment."
    );
  }

  const admin = createAdminClient();
  const { data: conn, error: connErr } = await admin
    .from("gmail_connections")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (connErr) {
    if (isSchemaMissingError(connErr)) {
      throw new Error(
        "Database migration 006_phase6_calls_and_gmail.sql needs to be executed in Supabase first."
      );
    }
    throw new Error(connErr.message);
  }

  if (!conn) {
    throw new Error("No Gmail account connected for this profile.");
  }

  const refreshToken = decryptServerSecret(conn.encrypted_refresh_token);
  const accessToken = await refreshGoogleAccessToken(refreshToken, config);

  let targetMessageIds: string[] = [];
  let latestHistoryId: string | undefined = conn.last_history_id ?? undefined;

  if (options?.fromHistoryId) {
    const histRes = await fetch(
      `${GMAIL_API_BASE}/history?startHistoryId=${encodeURIComponent(
        options.fromHistoryId
      )}&historyTypes=messageAdded&maxResults=25`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (histRes.ok) {
      const histData = (await histRes.json()) as {
        history?: Array<{
          messagesAdded?: Array<{ message?: { id?: string } }>;
        }>;
        historyId?: string;
      };
      if (histData.historyId) latestHistoryId = histData.historyId;
      const addedIds = new Set<string>();
      for (const h of histData.history ?? []) {
        for (const item of h.messagesAdded ?? []) {
          if (item.message?.id) addedIds.add(item.message.id);
        }
      }
      targetMessageIds = Array.from(addedIds);
    }
  }

  if (targetMessageIds.length === 0 && !options?.fromHistoryId) {
    const maxResults = Math.min(5, Math.max(1, options?.maxMessages ?? 5));
    const listRes = await fetch(
      `${GMAIL_API_BASE}/messages?maxResults=${maxResults}&q=${encodeURIComponent(
        "in:inbox -in:spam -in:trash"
      )}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    const listData = (await listRes.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!listRes.ok) {
      throw new Error(
        listData.error?.message || "Failed to list messages from Gmail inbox"
      );
    }
    targetMessageIds = (listData.messages ?? [])
      .map((m) => m.id)
      .filter((id): id is string => Boolean(id));

    const prof = await fetchGmailProfile(accessToken).catch(() => null);
    if (prof?.historyId) latestHistoryId = prof.historyId;
  }

  // Deduplicate already-scanned Gmail messages unless rescan=true
  let alreadyCheckedSet = new Set<string>();
  if (!options?.rescan && targetMessageIds.length > 0) {
    const { data: logs } = await admin
      .from("scanned_email_logs")
      .select("gmail_message_id")
      .eq("user_id", userId)
      .in("gmail_message_id", targetMessageIds);
    alreadyCheckedSet = new Set(
      (logs ?? []).map((r) => r.gmail_message_id as string)
    );
  }

  const pendingIds = targetMessageIds.filter((id) => !alreadyCheckedSet.has(id));
  const alreadyCheckedCount = targetMessageIds.length - pendingIds.length;

  let skippedSafeCount = 0;
  let flaggedCount = 0;
  let stoppedEarly = false;
  let topFlaggedAnalysis: AnalysisPipelineResult | null = null;
  const items: ScanItemSummary[] = [];
  const logRows: Array<{
    user_id: string;
    gmail_message_id: string;
    verdict: "skipped_newsletter" | "analyzed_safe" | "flagged_threat" | "whitelist_safe";
  }> = [];

  for (const msgId of pendingIds.slice(0, 5)) {
    if (options?.abortSignal?.aborted) {
      stoppedEarly = true;
      break;
    }

    const msg = await fetchGmailMessageDetail(accessToken, msgId);
    if (!msg) continue;

    if (options?.abortSignal?.aborted) {
      stoppedEarly = true;
      break;
    }

    const newsletterGate = shouldSkipNewsletterOrMarketingLocally(msg);
    if (newsletterGate.skip) {
      skippedSafeCount += 1;
      items.push({
        gmailMessageId: msg.id,
        subject: msg.subject,
        from: msg.from,
        outcome: "skipped_newsletter",
        riskScore: 0,
        threatId: null,
      });
      logRows.push({
        user_id: userId,
        gmail_message_id: msg.id,
        verdict: "skipped_newsletter",
      });
      continue;
    }

    const analysis: AnalysisPipelineResult = await runFiveStageThreatAnalysis(
      admin,
      {
        userId,
        source: "email",
        subject: msg.subject,
        senderLabel: msg.from,
        replyToLabel: msg.replyTo,
        emailAuthHeader: msg.authResults,
        attachmentNames: msg.attachmentNames,
        text: msg.bodyText,
        allowExternalEmailIntel: false, // keep 100-req Abstract Email untouched on bulk scans
        suppressPush: true, // rate-limit push: emit max 1 summary push at end of batch
      }
    );

    const outcome: ScanItemSummary["outcome"] =
      analysis.decision === "flagged_threat"
        ? "flagged_threat"
        : analysis.decision === "whitelist_safe"
          ? "whitelist_safe"
          : "analyzed_safe";

    if (outcome === "flagged_threat") {
      flaggedCount += 1;
      if (
        !topFlaggedAnalysis ||
        analysis.riskScore > topFlaggedAnalysis.riskScore
      ) {
        topFlaggedAnalysis = analysis;
      }
    } else {
      skippedSafeCount += 1;
    }

    items.push({
      gmailMessageId: msg.id,
      subject: msg.subject,
      from: msg.from,
      outcome,
      riskScore: analysis.riskScore,
      threatId: analysis.threatId,
      title: analysis.title.en,
    });

    logRows.push({
      user_id: userId,
      gmail_message_id: msg.id,
      verdict: outcome,
    });
  }

  if (logRows.length > 0) {
    await admin
      .from("scanned_email_logs")
      .upsert(logRows, { onConflict: "user_id,gmail_message_id" });
  }

  const summary = {
    scannedCount: items.length,
    skippedSafeCount,
    alreadyCheckedCount,
    flaggedCount,
    scannedAt: new Date().toISOString(),
  };

  await admin
    .from("gmail_connections")
    .update({
      last_history_id: latestHistoryId ?? conn.last_history_id,
      last_scanned_at: summary.scannedAt,
      last_scan_summary: summary,
    })
    .eq("user_id", userId);

  if (
    !stoppedEarly &&
    topFlaggedAnalysis &&
    topFlaggedAnalysis.threatId &&
    flaggedCount > 0
  ) {
    await dispatchThreatPushNotifications({
      ownerUserId: userId,
      threatId: topFlaggedAnalysis.threatId,
      riskLevel: topFlaggedAnalysis.riskLevel,
      riskScore: topFlaggedAnalysis.riskScore,
      titleI18n:
        flaggedCount > 1
          ? {
              en: `${flaggedCount} Suspicious Emails Flagged (${topFlaggedAnalysis.title.en})`,
              hi: `${flaggedCount} संदिग्ध ईमेल चिह्नित हुए`,
              mr: `${flaggedCount} संशयास्पद ईमेल आढळले`,
            }
          : topFlaggedAnalysis.title,
      explanationI18n: topFlaggedAnalysis.explanation,
    }).catch(() => {});
  }

  return {
    gmailAddress: conn.gmail_address,
    ...summary,
    stoppedEarly,
    items,
    latestHistoryId,
  };
}

export async function loadAndDecryptGmailRefreshToken(userId: string): Promise<{
  gmailAddress: string;
  refreshToken: string;
} | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("gmail_connections")
    .select("gmail_address, encrypted_refresh_token")
    .eq("user_id", userId)
    .maybeSingle();

  if (!data?.encrypted_refresh_token) return null;
  return {
    gmailAddress: data.gmail_address,
    refreshToken: decryptServerSecret(data.encrypted_refresh_token),
  };
}

export async function saveEncryptedGmailConnection(params: {
  userId: string;
  gmailAddress: string;
  refreshToken: string;
  historyId?: string;
  watchExpiration?: string | null;
}) {
  const admin = createAdminClient();
  const encrypted = encryptServerSecret(params.refreshToken);
  const { error } = await admin.from("gmail_connections").upsert(
    {
      user_id: params.userId,
      gmail_address: params.gmailAddress,
      encrypted_refresh_token: encrypted,
      last_history_id: params.historyId ?? null,
      watch_expiration: params.watchExpiration ?? null,
    },
    { onConflict: "user_id" }
  );
  if (error) {
    throw new Error(error.message);
  }
}
