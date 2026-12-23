import { NextResponse } from "next/server";
import { synthesizeSarvamSpeech } from "@/lib/sarvamTts";
import { createClient } from "@/lib/supabase/server";
import type { Language } from "@/types/unityvault";

export const maxDuration = 30;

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

    const body = (await request.json().catch(() => ({}))) as {
      text?: string;
      language?: Language;
      pace?: number;
    };

    const lang: Language =
      body.language && ["en", "hi", "mr"].includes(body.language)
        ? body.language
        : "en";

    const result = await synthesizeSarvamSpeech({
      text: body.text || "",
      language: lang,
      pace: body.pace,
    });

    if (!result.ok && result.reason === "empty_text") {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({
      ok: false,
      fallback: "browser_tts",
      reason: "sarvam_network_error",
    });
  }
}
