import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ linkId: string }> }
) {
  try {
    const { linkId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      shareMyThreats?: boolean;
      status?: "revoked";
    };

    const { data: link, error: fetchErr } = await supabase
      .from("family_links")
      .select("id, requester_id, member_id, invited_email, status")
      .eq("id", linkId)
      .maybeSingle();

    if (fetchErr || !link) {
      return NextResponse.json(
        { error: fetchErr?.message || "Link not found" },
        { status: 404 }
      );
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.status === "revoked") {
      updates.status = "revoked";
    } else if (typeof body.shareMyThreats === "boolean") {
      if (link.requester_id === user.id) {
        updates.requester_shares = body.shareMyThreats;
      } else if (link.member_id === user.id) {
        updates.member_shares = body.shareMyThreats;
      } else {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const { error: updateErr } = await supabase
      .from("family_links")
      .update(updates)
      .eq("id", linkId);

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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ linkId: string }> }
) {
  try {
    const { linkId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await supabase
      .from("family_links")
      .delete()
      .eq("id", linkId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
