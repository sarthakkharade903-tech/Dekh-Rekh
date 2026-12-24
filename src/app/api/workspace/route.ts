import { NextResponse } from "next/server";
import { attachSignedVaultUrls } from "@/lib/scanVaultStorage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  DeviceToken,
  FamilyMember,
  Language,
  PendingIncomingInvite,
  RiskLevel,
  ThreatEvent,
  ThreatSource,
  ThreatStatus,
  TrustedEntity,
  VaultAttachment,
} from "@/types/unityvault";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();

    type ProfileRow = {
      id: string;
      full_name: string;
      email: string;
      preferred_lang: string;
      phone?: string;
    };

    const [
      initialProfileRes,
      linkRes,
      threatRes,
      whitelistRes,
      deviceRes,
      pushSubRes,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, preferred_lang, phone")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("family_links")
        .select(
          "id, requester_id, member_id, invited_email, relation_label, requester_relation, invite_code, requester_shares, member_shares, status, created_at"
        )
        .neq("status", "revoked")
        .order("created_at", { ascending: false }),
      supabase
        .from("threat_events")
        .select(
          "id, user_id, source, title_i18n, flagged_snippet, risk_score, risk_level, scam_category_i18n, rule_signals_i18n, explanation_i18n, recommended_actions_i18n, indicators, is_private, attachments, ai_context_summary, status, family_note, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(150),
      supabase
        .from("trusted_entities")
        .select(
          "id, user_id, entity_type, entity_value, label, added_by_name, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("device_tokens")
        .select(
          "id, pairing_code, device_label, platform, is_active, last_seen_at, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("push_subscriptions")
        .select("endpoint")
        .eq("user_id", user.id),
    ]);

    let profileData: ProfileRow | null =
      initialProfileRes.data as ProfileRow | null;
    let profileError = initialProfileRes.error;

    if (
      profileError &&
      (profileError.code === "42703" || profileError.message.includes("phone"))
    ) {
      const fallback = await supabase
        .from("profiles")
        .select("id, full_name, email, preferred_lang")
        .eq("id", user.id)
        .maybeSingle();
      profileData = fallback.data ? { ...fallback.data, phone: "" } : null;
      profileError = fallback.error;
    }

    if (profileError) {
      const missingTable =
        profileError.code === "42P01" ||
        profileError.message.includes("does not exist");
      return NextResponse.json(
        {
          error: profileError.message,
          schemaPending: missingTable,
        },
        { status: missingTable ? 503 : 500 }
      );
    }

    let profile = profileData;
    if (!profile) {
      const metaName =
        (user.user_metadata?.full_name as string | undefined)?.trim() ||
        user.email?.split("@")[0] ||
        "User";
      const metaLang = (user.user_metadata?.preferred_lang as Language) || "en";
      const { data: createdProfile, error: upsertErr } = await admin
        .from("profiles")
        .upsert({
          id: user.id,
          full_name: metaName,
          email: user.email ?? "",
          preferred_lang: ["en", "hi", "mr"].includes(metaLang)
            ? metaLang
            : "en",
        })
        .select("id, full_name, email, preferred_lang")
        .single();

      if (upsertErr) {
        return NextResponse.json({ error: upsertErr.message }, { status: 500 });
      }
      profile = { ...createdProfile, phone: "" };
    }

    if (linkRes.error) {
      const missingCol =
        linkRes.error.code === "42703" ||
        linkRes.error.message.includes("requester_relation");
      return NextResponse.json(
        { error: linkRes.error.message, schemaPending: missingCol },
        { status: missingCol ? 503 : 500 }
      );
    }
    let vaultSchemaPending = false;
    type RawThreatRow = {
      id: string;
      user_id: string;
      source: string;
      title_i18n: ThreatEvent["title"];
      flagged_snippet: string;
      risk_score: number;
      risk_level: string;
      scam_category_i18n: ThreatEvent["scamCategory"];
      rule_signals_i18n: ThreatEvent["ruleSignals"];
      explanation_i18n: ThreatEvent["explanation"];
      recommended_actions_i18n: ThreatEvent["recommendedActions"];
      indicators: ThreatEvent["indicators"];
      is_private?: boolean;
      attachments?: VaultAttachment[];
      ai_context_summary?: string;
      status: string;
      family_note?: string | null;
      created_at: string;
    };
    let rawThreatRows: RawThreatRow[] = [];

    if (threatRes.error) {
      const missingVaultCol =
        threatRes.error.code === "42703" ||
        threatRes.error.message.includes("attachments") ||
        threatRes.error.message.includes("is_private");
      if (!missingVaultCol) {
        return NextResponse.json(
          { error: threatRes.error.message },
          { status: 500 }
        );
      }
      vaultSchemaPending = true;
      const legacyThreats = await supabase
        .from("threat_events")
        .select(
          "id, user_id, source, title_i18n, flagged_snippet, risk_score, risk_level, scam_category_i18n, rule_signals_i18n, explanation_i18n, recommended_actions_i18n, indicators, status, family_note, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(150);
      if (legacyThreats.error) {
        return NextResponse.json(
          { error: legacyThreats.error.message },
          { status: 500 }
        );
      }
      rawThreatRows = (legacyThreats.data ?? []) as unknown as RawThreatRow[];
    } else {
      rawThreatRows = (threatRes.data ?? []) as unknown as RawThreatRow[];
    }
    if (whitelistRes.error) {
      return NextResponse.json(
        { error: whitelistRes.error.message },
        { status: 500 }
      );
    }
    if (deviceRes.error) {
      return NextResponse.json(
        { error: deviceRes.error.message },
        { status: 500 }
      );
    }

    const linkRows = linkRes.data ?? [];
    const otherProfileIds = new Set<string>();
    for (const row of linkRows) {
      if (row.requester_id && row.requester_id !== user.id) {
        otherProfileIds.add(row.requester_id);
      }
      if (row.member_id && row.member_id !== user.id) {
        otherProfileIds.add(row.member_id);
      }
    }

    const profileMap = new Map<
      string,
      { id: string; full_name: string; email: string; phone?: string }
    >();
    profileMap.set(profile.id, {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone || "",
    });

    if (otherProfileIds.size > 0) {
      const withPhone = await admin
        .from("profiles")
        .select("id, full_name, email, phone")
        .in("id", Array.from(otherProfileIds));
      let list: Array<{
        id: string;
        full_name: string;
        email: string;
        phone?: string;
      }> = (withPhone.data ?? []) as Array<{
        id: string;
        full_name: string;
        email: string;
        phone?: string;
      }>;
      if (withPhone.error) {
        const fallback = await admin
          .from("profiles")
          .select("id, full_name, email")
          .in("id", Array.from(otherProfileIds));
        list = (fallback.data ?? []).map((p) => ({ ...p, phone: "" }));
      }
      for (const p of list) {
        profileMap.set(p.id, p);
      }
    }

    const members: FamilyMember[] = [
      {
        id: profile.id,
        name: profile.full_name || profile.email,
        relation: "Self",
        email: profile.email,
        phone: profile.phone || "",
        isSelf: true,
        consentActive: true,
        iShareWithThem: true,
        status: "active",
      },
    ];

    const pendingIncoming: PendingIncomingInvite[] = [];

    for (const row of linkRows) {
      const isRequester = row.requester_id === user.id;

      if (row.status === "pending") {
        if (isRequester) {
          members.push({
            id: row.id,
            linkId: row.id,
            name: row.invited_email || "Pending Member",
            relation: row.relation_label,
            protectorRelation: row.requester_relation || "Family",
            email: row.invited_email ?? "",
            isSelf: false,
            isRequester: true,
            consentActive: false,
            iShareWithThem: row.requester_shares,
            status: "pending",
            inviteCode: row.invite_code,
          });
        } else {
          const reqProfile = profileMap.get(row.requester_id);
          pendingIncoming.push({
            linkId: row.id,
            requesterId: row.requester_id,
            requesterName:
              reqProfile?.full_name || reqProfile?.email || "Family Member",
            requesterEmail: reqProfile?.email || "",
            relationLabel: row.relation_label,
            requesterRelation: row.requester_relation || "Family",
            inviteCode: row.invite_code,
            createdAt: row.created_at,
          });
        }
        continue;
      }

      if (row.status === "active") {
        const peerId = isRequester ? row.member_id : row.requester_id;
        if (!peerId) continue;
        const peer = profileMap.get(peerId);
        // Requester sees relation_label (e.g. Father); Protected Member sees clean 'Protector'
        const visibleRelation = isRequester ? row.relation_label : "Protector";

        members.push({
          id: peerId,
          linkId: row.id,
          name: peer?.full_name || peer?.email || "Linked Member",
          relation: visibleRelation,
          protectorRelation: row.requester_relation || "Family",
          email: peer?.email || "",
          phone: peer?.phone || "",
          isSelf: false,
          isRequester,
          consentActive: isRequester ? row.member_shares : row.requester_shares,
          iShareWithThem: isRequester
            ? row.requester_shares
            : row.member_shares,
          status: "active",
        });
      }
    }

    const baseThreats: ThreatEvent[] = rawThreatRows
      .filter((row) => !(row.is_private && row.user_id !== user.id))
      .map((row) => {
        const owner = profileMap.get(row.user_id);
        return {
          id: row.id,
          memberId: row.user_id,
          memberName: owner?.full_name || owner?.email || "Family Member",
          source: row.source as ThreatSource,
          title: row.title_i18n,
          flaggedSnippet: row.flagged_snippet,
          riskScore: row.risk_score,
          riskLevel: row.risk_level as RiskLevel,
          scamCategory: row.scam_category_i18n,
          ruleSignals: row.rule_signals_i18n ?? [],
          explanation: row.explanation_i18n,
          recommendedActions: row.recommended_actions_i18n ?? [],
          indicators: row.indicators ?? {},
          attachments: Array.isArray(row.attachments) ? row.attachments : [],
          aiContextSummary: row.ai_context_summary || undefined,
          isPrivate: Boolean(row.is_private),
          status: row.status as ThreatStatus,
          familyNote: row.family_note,
          createdAt: row.created_at,
        };
      });

    const threats = await attachSignedVaultUrls(baseThreats);

    const trustedEntities: TrustedEntity[] = (whitelistRes.data ?? []).map(
      (w) => ({
        id: w.id,
        userId: w.user_id,
        entityType: w.entity_type as TrustedEntity["entityType"],
        value: w.entity_value,
        label: w.label,
        addedBy: w.added_by_name || "Family",
      })
    );

    const deviceTokens: DeviceToken[] = (deviceRes.data ?? []).map((d) => ({
      id: d.id,
      pairingCode: d.pairing_code,
      deviceLabel: d.device_label,
      platform: d.platform as "android" | "web",
      isActive: d.is_active,
      lastSeenAt: d.last_seen_at,
      createdAt: d.created_at,
    }));

    const pushSchemaPending = Boolean(
      pushSubRes.error &&
        (pushSubRes.error.code === "42P01" ||
          pushSubRes.error.message.includes("does not exist"))
    );
    const pushEndpoints = pushSubRes.error
      ? []
      : (pushSubRes.data ?? []).map((r) => r.endpoint);

    return NextResponse.json({
      profile: {
        id: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        phone: profile.phone || "",
        preferredLang: (profile.preferred_lang || "en") as Language,
      },
      members,
      pendingIncoming,
      threats,
      trustedEntities,
      deviceTokens,
      vaultSchemaPending,
      pushInfo: {
        vapidPublicKey:
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
        endpoints: pushEndpoints,
        schemaPending: pushSchemaPending,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
