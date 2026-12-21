import { NextResponse } from "next/server";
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
      entityType?: "sender" | "phone" | "domain" | "upi_id";
      value?: string;
      label?: string;
      targetUserId?: string;
    };

    const value = body.value?.trim();
    if (!value) {
      return NextResponse.json(
        { error: "Entity value is required." },
        { status: 400 }
      );
    }

    const entityType =
      body.entityType &&
      ["sender", "phone", "domain", "upi_id"].includes(body.entityType)
        ? body.entityType
        : value.includes("@")
          ? "upi_id"
          : value.startsWith("+")
            ? "phone"
            : "sender";

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    const { data, error } = await supabase
      .from("trusted_entities")
      .insert({
        user_id: body.targetUserId || user.id,
        entity_type: entityType,
        entity_value: value,
        label: body.label?.trim() || "Verified Contact",
        added_by_id: user.id,
        added_by_name: profile?.full_name || user.email || "User",
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
