import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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
      linkId?: string;
      shareMyThreats?: boolean;
    };

    if (!body.linkId) {
      return NextResponse.json(
        { error: "linkId is required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: link, error: fetchErr } = await admin
      .from("family_links")
      .select("id, requester_id, member_id, invited_email, status")
      .eq("id", body.linkId)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }

    if (!link) {
      return NextResponse.json(
        { error: "Invitation not found." },
        { status: 404 }
      );
    }

    if (link.status === "active" && link.member_id === user.id) {
      return NextResponse.json({ ok: true });
    }

    if (link.status !== "pending") {
      return NextResponse.json(
        { error: "Invite is no longer pending." },
        { status: 404 }
      );
    }

    if (link.requester_id === user.id) {
      return NextResponse.json(
        { error: "Cannot accept your own invite." },
        { status: 400 }
      );
    }

    if (
      link.invited_email &&
      user.email &&
      link.invited_email.toLowerCase() !== user.email.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Invite email does not match your signed-in account." },
        { status: 403 }
      );
    }

    const { data: existingActive } = await admin
      .from("family_links")
      .select("id")
      .eq("status", "active")
      .or(
        `and(requester_id.eq.${link.requester_id},member_id.eq.${user.id}),and(requester_id.eq.${user.id},member_id.eq.${link.requester_id})`
      )
      .maybeSingle();

    if (existingActive) {
      await admin
        .from("family_links")
        .update({ status: "revoked", updated_at: new Date().toISOString() })
        .eq("id", link.id);
      return NextResponse.json({ ok: true });
    }

    const { error: updateErr } = await admin
      .from("family_links")
      .update({
        member_id: user.id,
        member_shares: body.shareMyThreats ?? true,
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", link.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
