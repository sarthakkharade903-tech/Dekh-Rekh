import { createHash } from "node:crypto";
import { sanitizeForSpeech } from "@/lib/ttsSanitizer";
import type { Language } from "@/types/unityvault";

const SARVAM_TTS_ENDPOINT = "https://api.sarvam.ai/text-to-speech";

const LANG_CONFIG: Record<Language, { code: string; speaker: string }> = {
  en: { code: "en-IN", speaker: "anand" },
  hi: { code: "hi-IN", speaker: "ritu" },
  mr: { code: "mr-IN", speaker: "ritu" },
};

interface CachedAudio {
  audioBase64: string;
  mimeType: string;
  createdAt: number;
}

const MAX_CACHE_ENTRIES = 80;
const ttsMemoryCache = new Map<string, CachedAudio>();

function makeCacheKey(text: string, lang: Language, pace: number): string {
  return createHash("sha256")
    .update(`${lang}|${pace.toFixed(2)}|${text}`)
    .digest("hex");
}

function setCachedAudio(key: string, value: CachedAudio) {
  if (ttsMemoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = ttsMemoryCache.keys().next().value;
    if (oldest) ttsMemoryCache.delete(oldest);
  }
  ttsMemoryCache.set(key, value);
}

export type SarvamSpeechResult =
  | {
      ok: true;
      audioBase64: string;
      mimeType: string;
      provider: "sarvam-bulbul-v3";
      cached: boolean;
    }
  | {
      ok: false;
      fallback: "browser_tts";
      reason: string;
    };

export async function synthesizeSarvamSpeech(params: {
  text: string;
  language: Language;
  pace?: number;
  signal?: AbortSignal;
}): Promise<SarvamSpeechResult> {
  const pace = Math.min(
    1.15,
    Math.max(0.85, Number.isFinite(params.pace) ? Number(params.pace) : 0.94)
  );
  const speechText = sanitizeForSpeech(params.text || "", params.language, 220);
  if (!speechText) {
    return { ok: false, fallback: "browser_tts", reason: "empty_text" };
  }

  const cacheKey = makeCacheKey(speechText, params.language, pace);
  const cached = ttsMemoryCache.get(cacheKey);
  if (cached) {
    return {
      ok: true,
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      provider: "sarvam-bulbul-v3",
      cached: true,
    };
  }

  if (params.signal?.aborted) {
    return { ok: false, fallback: "browser_tts", reason: "aborted" };
  }

  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, fallback: "browser_tts", reason: "sarvam_key_missing" };
  }

  const cfg = LANG_CONFIG[params.language];
  const combinedSignal = params.signal
    ? AbortSignal.any([params.signal, AbortSignal.timeout(12000)])
    : AbortSignal.timeout(12000);

  try {
    const res = await fetch(SARVAM_TTS_ENDPOINT, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: speechText,
        language_code: cfg.code,
        model: "bulbul:v3",
        speaker: cfg.speaker,
        pace,
        temperature: 0.55,
        speech_sample_rate: 22050,
        output_audio_codec: "wav",
      }),
      signal: combinedSignal,
    });

    if (!res.ok) {
      return {
        ok: false,
        fallback: "browser_tts",
        reason: `sarvam_http_${res.status}`,
      };
    }

    const data = (await res.json()) as { audios?: string[] };
    const audioBase64 = data.audios?.[0];
    if (!audioBase64) {
      return {
        ok: false,
        fallback: "browser_tts",
        reason: "sarvam_empty_audio",
      };
    }

    const entry: CachedAudio = {
      audioBase64,
      mimeType: "audio/wav",
      createdAt: Date.now(),
    };
    setCachedAudio(cacheKey, entry);

    return {
      ok: true,
      audioBase64,
      mimeType: entry.mimeType,
      provider: "sarvam-bulbul-v3",
      cached: false,
    };
  } catch {
    return {
      ok: false,
      fallback: "browser_tts",
      reason: "sarvam_network_error",
    };
  }
}
