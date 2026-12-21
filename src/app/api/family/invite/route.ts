import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function generateInternalRef(): string {
  return String(crypto.randomInt(100000, 1000000));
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

    const body = (await request.json()) as {
      relationLabel?: string;
      requesterRelation?: string;
      invitedEmail?: string;
    };

    const relationLabel = body.relationLabel?.trim() || "Family";
    const requesterRelation = body.requesterRelation?.trim() || "Family";
    const invitedEmail = body.invitedEmail?.trim().toLowerCase() || "";

    if (!invitedEmail || !invitedEmail.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid family member email address." },
        { status: 400 }
      );
    }

    if (user.email && invitedEmail === user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "You cannot invite your own email address." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingLinks } = await admin
      .from("family_links")
      .select("id, status, requester_id, member_id, invited_email")
      .in("status", ["pending", "active"])
      .or(`requester_id.eq.${user.id},member_id.eq.${user.id}`);

    const duplicatePending = (existingLinks ?? []).some(
      (l) =>
        l.status === "pending" &&
        l.invited_email?.toLowerCase() === invitedEmail
    );
    if (duplicatePending) {
      return NextResponse.json(
        { error: `An invitation is already pending for ${invitedEmail}.` },
        { status: 409 }
      );
    }

    const { data: targetProfile } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", invitedEmail)
      .maybeSingle();

    if (
      targetProfile &&
      (existingLinks ?? []).some(
        (l) =>
          l.status === "active" &&
          (l.requester_id === targetProfile.id ||
            l.member_id === targetProfile.id)
      )
    ) {
      return NextResponse.json(
        { error: `${invitedEmail} is already linked in your Family Circle.` },
        { status: 409 }
      );
    }

    let lastError = "Failed to send invitation";

    for (let attempt = 0; attempt < 4; attempt++) {
      const inviteCode = generateInternalRef();
      const { data, error } = await supabase
        .from("family_links")
        .insert({
          requester_id: user.id,
          invited_email: invitedEmail,
          relation_label: relationLabel,
          requester_relation: requesterRelation,
          invite_code: inviteCode,
          // Directional protection: ONLY protected invitee shares flagged alerts to inviter by default
          requester_shares: false,
          member_shares: true,
          status: "pending",
        })
        .select(
          "id, invite_code, relation_label, requester_relation, invited_email, status"
        )
        .single();

      if (!error && data) {
        return NextResponse.json({ invite: data }, { status: 201 });
      }
      lastError = error?.message ?? lastError;
    }

    return NextResponse.json({ error: lastError }, { status: 500 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
