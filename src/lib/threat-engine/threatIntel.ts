import { lookup } from "node:dns/promises";
import net from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ExtractedEntities,
  ThreatIntelResult,
  UrlIntelCheck,
} from "@/lib/threat-engine/types";
import type { LocalizedText, ScamNumberRecord } from "@/types/unityvault";

const EXTERNAL_TIMEOUT_MS = 2500;
const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "cutt.ly",
  "t.co",
  "rb.gy",
  "is.gd",
  "shorturl.at",
  "ow.ly",
  "goo.gl",
]);

function isPrivateIpAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80") ||
      lower.startsWith("::ffff:127.") ||
      lower.startsWith("::ffff:10.") ||
      lower.startsWith("::ffff:192.168.") ||
      lower.startsWith("::ffff:169.254.")
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function isSafePublicUrl(rawUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    if (net.isIP(host)) {
      return !isPrivateIpAddress(host);
    }
    const resolved = await lookup(host, { all: true }).catch(() => []);
    if (resolved.length === 0) {
      // Domain may not resolve if brand-new or offline; still block obvious local names
      return true;
    }
    return resolved.every((entry) => !isPrivateIpAddress(entry.address));
  } catch {
    return false;
  }
}

async function unrollShortUrl(url: string): Promise<{
  finalUrl: string;
  unrolled: boolean;
}> {
  try {
    const parsed = new URL(url);
    if (!SHORTENER_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { finalUrl: url, unrolled: false };
    }

    let current = url;
    for (let hop = 0; hop < 3; hop += 1) {
      if (!(await isSafePublicUrl(current))) {
        return { finalUrl: current, unrolled: current !== url };
      }
      const res = await fetch(current, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(1800),
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) break;
        const nextUrl = new URL(location, current).toString();
        if (!(await isSafePublicUrl(nextUrl))) {
          break;
        }
        current = nextUrl;
      } else {
        break;
      }
    }
    return { finalUrl: current, unrolled: current !== url };
  } catch {
    return { finalUrl: url, unrolled: false };
  }
}

async function checkSafeBrowsingBatch(
  urls: string[],
  apiKey: string
): Promise<Map<string, string>> {
  const hits = new Map<string, string>();
  if (!apiKey || urls.length === 0) return hits;

  const res = await fetch(
    `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: { clientId: "dekh-rekh", clientVersion: "1.0.0" },
        threatInfo: {
          threatTypes: [
            "MALWARE",
            "SOCIAL_ENGINEERING",
            "UNWANTED_SOFTWARE",
            "POTENTIALLY_HARMFUL_APPLICATION",
          ],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: urls.map((u) => ({ url: u })),
        },
      }),
      signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    }
  );

  if (!res.ok) {
    throw new Error(`Safe Browsing HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    matches?: Array<{ threatType?: string; threat?: { url?: string } }>;
  };

  for (const m of data.matches ?? []) {
    if (m.threat?.url && m.threatType) {
      hits.set(m.threat.url, m.threatType);
    }
  }
  return hits;
}

async function checkWebRiskUrl(
  url: string,
  apiKey: string
): Promise<string | undefined> {
  if (!apiKey) return undefined;
  const endpoint = new URL("https://webrisk.googleapis.com/v1/uris:search");
  endpoint.searchParams.set("key", apiKey);
  endpoint.searchParams.set("uri", url);
  endpoint.searchParams.append("threatTypes", "MALWARE");
  endpoint.searchParams.append("threatTypes", "SOCIAL_ENGINEERING");
  endpoint.searchParams.append("threatTypes", "UNWANTED_SOFTWARE");

  const res = await fetch(endpoint.toString(), {
    method: "GET",
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Web Risk HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    threat?: { threatTypes?: string[] };
  };
  return data.threat?.threatTypes?.join(", ");
}

async function checkUrlhausUrl(
  url: string,
  authKey: string
): Promise<string | undefined> {
  if (!authKey) return undefined;
  const res = await fetch("https://urlhaus-api.abuse.ch/v1/url/", {
    method: "POST",
    headers: {
      "Auth-Key": authKey,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ url }).toString(),
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`URLhaus HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    query_status?: string;
    threat?: string;
    url_status?: string;
  };
  if (data.query_status === "ok") {
    return `${data.threat || "malware_url"} (${data.url_status || "listed"})`;
  }
  return undefined;
}

async function checkVirusTotalUrl(
  url: string,
  apiKey: string
): Promise<number | undefined> {
  if (!apiKey) return undefined;
  const urlId = Buffer.from(url).toString("base64url");
  const res = await fetch(
    `https://www.virustotal.com/api/v3/urls/${encodeURIComponent(urlId)}`,
    {
      method: "GET",
      headers: { "x-apikey": apiKey },
      signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    }
  );
  if (res.status === 404) {
    return 0;
  }
  if (!res.ok) {
    throw new Error(`VirusTotal HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    data?: {
      attributes?: {
        last_analysis_stats?: { malicious?: number; suspicious?: number };
      };
    };
  };
  const malicious = data.data?.attributes?.last_analysis_stats?.malicious ?? 0;
  const suspicious =
    data.data?.attributes?.last_analysis_stats?.suspicious ?? 0;
  return malicious > 0 ? malicious : suspicious >= 2 ? 1 : 0;
}

async function lookupScamNumbers(
  supabase: SupabaseClient,
  entities: ExtractedEntities
): Promise<ScamNumberRecord | null> {
  if (
    entities.phoneNumbers.length === 0 &&
    entities.phoneDigitsLast10.length === 0
  ) {
    return null;
  }

  const candidateSet = new Set<string>();
  for (const p of entities.phoneNumbers) {
    candidateSet.add(p);
  }
  for (const d of entities.phoneDigitsLast10) {
    candidateSet.add(d);
    candidateSet.add(`+91${d}`);
    candidateSet.add(`+91 ${d.slice(0, 5)} ${d.slice(5)}`);
  }

  const { data, error } = await supabase
    .from("scam_numbers")
    .select(
      "id, phone_number, category, series_type, risk_level, report_count, notes, is_verified_scam"
    )
    .in("phone_number", Array.from(candidateSet))
    .order("report_count", { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return null;
  }

  const row = data[0];
  return {
    id: row.id,
    phoneNumber: row.phone_number,
    category: row.category,
    seriesType: row.series_type,
    riskLevel: row.risk_level,
    reportCount: row.report_count,
    notes: row.notes,
    isVerifiedScam: row.is_verified_scam,
  };
}

async function lookupConfirmedFamilyScams(
  supabase: SupabaseClient,
  entities: ExtractedEntities,
  extraUrls: string[]
): Promise<string[]> {
  const checkDomains = new Set<string>(
    entities.domains.map((d) => d.toLowerCase())
  );
  for (const u of extraUrls) {
    try {
      checkDomains.add(new URL(u).hostname.toLowerCase());
    } catch {
      // ignore malformed URL
    }
  }
  const checkUpis = new Set<string>(
    entities.upiLinks
      .map((u) => u.pa?.toLowerCase())
      .filter((v): v is string => Boolean(v))
  );

  if (checkDomains.size === 0 && checkUpis.size === 0) {
    return [];
  }

  try {
    const query = supabase
      .from("threat_events")
      .select("indicators")
      .eq("status", "confirmed_scam")
      .limit(100);

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return [];
    }

    const matched = new Set<string>();
    for (const row of data) {
      const ind = (row.indicators || {}) as {
        upiAddress?: string;
        urls?: string[];
      };
      if (ind.upiAddress && checkUpis.has(ind.upiAddress.toLowerCase())) {
        matched.add(ind.upiAddress);
      }
      for (const u of ind.urls ?? []) {
        try {
          const host = new URL(u).hostname.toLowerCase();
          if (checkDomains.has(host)) {
            matched.add(host);
          }
        } catch {
          // ignore
        }
      }
    }
    return Array.from(matched);
  } catch {
    return [];
  }
}

export async function runThreatIntelStage(
  supabase: SupabaseClient,
  entities: ExtractedEntities
): Promise<ThreatIntelResult> {
  const safeBrowsingKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim() || "";
  const webRiskKey = process.env.GOOGLE_WEB_RISK_API_KEY?.trim() || "";
  const urlhausKey = process.env.URLHAUS_AUTH_KEY?.trim() || "";
  const virusTotalKey = process.env.VIRUSTOTAL_API_KEY?.trim() || "";

  const providersChecked: string[] = ["supabase:scam_numbers"];

  // Unroll shorteners first in parallel
  const unrolledPairs = await Promise.all(
    entities.urls.slice(0, 4).map(async (u) => ({
      originalUrl: u,
      ...(await unrollShortUrl(u)),
    }))
  );

  const uniqueCheckUrls = Array.from(
    new Set(
      unrolledPairs.flatMap((p) =>
        p.unrolled ? [p.originalUrl, p.finalUrl] : [p.originalUrl]
      )
    )
  ).slice(0, 6);

  const [scamNumberMatch, safeBrowsingHits, confirmedMatches] = await Promise.all([
    lookupScamNumbers(supabase, entities),
    (async () => {
      if (!safeBrowsingKey || uniqueCheckUrls.length === 0) {
        return new Map<string, string>();
      }
      providersChecked.push("google-safe-browsing-v4");
      try {
        return await checkSafeBrowsingBatch(uniqueCheckUrls, safeBrowsingKey);
      } catch {
        return new Map<string, string>();
      }
    })(),
    lookupConfirmedFamilyScams(supabase, entities, uniqueCheckUrls),
  ]);

  if (webRiskKey && uniqueCheckUrls.length > 0) {
    providersChecked.push("google-web-risk");
  }
  if (urlhausKey && uniqueCheckUrls.length > 0) {
    providersChecked.push("abusech-urlhaus");
  }
  if (virusTotalKey && uniqueCheckUrls.length > 0) {
    providersChecked.push("virustotal-v3");
  }

  const urlChecks: UrlIntelCheck[] = await Promise.all(
    unrolledPairs.map(async (pair, idx) => {
      const targetUrl = pair.finalUrl;
      const [webRiskRes, urlhausRes, vtRes] = await Promise.allSettled([
        webRiskKey ? checkWebRiskUrl(targetUrl, webRiskKey) : Promise.resolve(undefined),
        urlhausKey ? checkUrlhausUrl(targetUrl, urlhausKey) : Promise.resolve(undefined),
        // Conserve VirusTotal free RPM (4/min) by checking top 2 URLs
        virusTotalKey && idx < 2
          ? checkVirusTotalUrl(targetUrl, virusTotalKey)
          : Promise.resolve(undefined),
      ]);

      const safeBrowsingHit =
        safeBrowsingHits.get(pair.finalUrl) ??
        safeBrowsingHits.get(pair.originalUrl);
      const webRiskHit =
        webRiskRes.status === "fulfilled" ? webRiskRes.value : undefined;
      const urlhausHit =
        urlhausRes.status === "fulfilled" ? urlhausRes.value : undefined;
      const virusTotalMalicious =
        vtRes.status === "fulfilled" ? vtRes.value : undefined;

      const isMalicious = Boolean(
        safeBrowsingHit ||
          webRiskHit ||
          urlhausHit ||
          (virusTotalMalicious !== undefined && virusTotalMalicious > 0)
      );

      return {
        originalUrl: pair.originalUrl,
        finalUrl: pair.finalUrl,
        unrolled: pair.unrolled,
        safeBrowsingHit,
        webRiskHit,
        urlhausHit,
        virusTotalMalicious,
        isMalicious,
      };
    })
  );

  const signals: LocalizedText[] = [];
  let intelScore = 0;
  let hardFloor = 0;

  for (const check of urlChecks) {
    if (check.unrolled) {
      signals.push({
        en: `Redirect revealed final URL: ${check.finalUrl}`,
        hi: `छोटा लिंक खुलकर असली पता दिखा: ${check.finalUrl}`,
        mr: `लहान लिंक उघडल्यावर मूळ पत्ता दिसला: ${check.finalUrl}`,
      });
    }
    if (check.safeBrowsingHit || check.webRiskHit) {
      const hitName = check.webRiskHit || check.safeBrowsingHit;
      intelScore += 60;
      hardFloor = Math.max(hardFloor, 90);
      signals.push({
        en: `Google threat feed flagged URL (${hitName})`,
        hi: `Google सुरक्षा जांच ने इस लिंक को खतरनाक बताया (${hitName})`,
        mr: `Google सुरक्षा तपासणीने ही लिंक धोकादायक घोषित केली (${hitName})`,
      });
    }
    if (check.urlhausHit) {
      intelScore += 65;
      hardFloor = Math.max(hardFloor, 92);
      signals.push({
        en: `URLhaus database matched active malware link (${check.urlhausHit})`,
        hi: `URLhaus डेटाबेस में यह लिंक मैलवेयर के रूप में दर्ज है`,
        mr: `URLhaus डेटाबेसमध्ये ही लिंक मालवेअर म्हणून नोंदलेली आहे`,
      });
    }
    if (check.virusTotalMalicious && check.virusTotalMalicious > 0) {
      intelScore += check.virusTotalMalicious >= 2 ? 50 : 28;
      hardFloor = Math.max(
        hardFloor,
        check.virusTotalMalicious >= 2 ? 84 : 65
      );
      signals.push({
        en: `VirusTotal security engines flagged URL (${check.virusTotalMalicious} detections)`,
        hi: `VirusTotal के ${check.virusTotalMalicious} सुरक्षा इंजन ने इस लिंक को संदिग्ध बताया`,
        mr: `VirusTotal च्या ${check.virusTotalMalicious} सुरक्षा इंजिनांनी ही लिंक संशयास्पद ठरवली`,
      });
    }
  }

  if (scamNumberMatch) {
    const boost = scamNumberMatch.isVerifiedScam ? 60 : 35;
    intelScore += boost;
    hardFloor = Math.max(
      hardFloor,
      scamNumberMatch.isVerifiedScam ? 86 : 62
    );
    signals.push({
      en: `Caller ${scamNumberMatch.phoneNumber} matched fraud directory (${scamNumberMatch.category}, ${scamNumberMatch.reportCount} reports)`,
      hi: `कॉलर ${scamNumberMatch.phoneNumber} धोखाधड़ी सूची में दर्ज है (${scamNumberMatch.reportCount} रिपोर्ट)`,
      mr: `कॉलर ${scamNumberMatch.phoneNumber} फसवणूक यादीत आढळला (${scamNumberMatch.reportCount} तक्रारी)`,
    });
  }

  if (confirmedMatches.length > 0) {
    intelScore += 60;
    hardFloor = Math.max(hardFloor, 88);
    signals.push({
      en: `Previously marked Confirmed Scam by your family (${confirmedMatches.join(", ")})`,
      hi: `आपके परिवार द्वारा पहले ही पुष्ट धोखाधड़ी के रूप में चिह्नित (${confirmedMatches.join(", ")})`,
      mr: `तुमच्या कुटुंबाने आधीच निश्चित फसवणूक म्हणून नोंदवलेले (${confirmedMatches.join(", ")})`,
    });
  }

  return {
    urlChecks,
    scamNumberMatch,
    intelScore: Math.min(100, intelScore),
    hardFloor,
    signals,
    providersChecked,
  };
}
