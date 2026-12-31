import type { Language } from "@/types/unityvault";

/**
 * Resolves the Safety Bot reply language deterministically.
 * Always keeps `selectedLang` unless the user EXPLICITLY asks to switch languages.
 * Never auto-switches purely based on input script.
 */
export function resolveSafetyBotLanguage(
  userText: string,
  selectedLang: Language
): Language {
  const clean = userText.trim();
  if (!clean) return selectedLang;

  if (
    /\b(in marathi|speak marathi|talk in marathi|reply in marathi|answer in marathi|marathi madhe|marathi me|marathi mein|marathi please|switch to marathi)\b/i.test(
      clean
    ) ||
    /(मराठीत|मराठी मध्ये|मराठीमध्ये|मराठी में)/.test(clean)
  ) {
    return "mr";
  }
  if (
    /\b(in hindi|speak hindi|talk in hindi|reply in hindi|answer in hindi|hindi me|hindi mein|hindi please|switch to hindi)\b/i.test(
      clean
    ) ||
    /(हिंदी में|हिन्दी में|हिंदीत)/.test(clean)
  ) {
    return "hi";
  }
  if (
    /\b(in english|speak english|talk in english|reply in english|answer in english|english me|english mein|english please|switch to english)\b/i.test(
      clean
    ) ||
    /(इंग्रजीत|अंग्रेजी में|इंग्लिश में)/.test(clean)
  ) {
    return "en";
  }

  return selectedLang;
}

export function getSafetyBotLanguageLabel(lang: Language): string {
  if (lang === "hi") return "Hindi (Devanagari script)";
  if (lang === "mr") return "Marathi (Devanagari script)";
  return "English";
}

/**
 * Guards against a model ignoring the requested language and replying in the wrong script.
 */
export function isReplyCompatibleWithLanguage(
  reply: string,
  targetLang: Language
): boolean {
  const clean = reply.trim();
  if (!clean) return false;
  const devanagariMatches = clean.match(/[\u0900-\u097F]/g) ?? [];
  const latinMatches = clean.match(/[A-Za-z]/g) ?? [];

  if (targetLang === "hi" || targetLang === "mr") {
    return devanagariMatches.length > 0;
  }

  const totalLetters = devanagariMatches.length + latinMatches.length;
  if (totalLetters === 0) return true;
  return devanagariMatches.length / totalLetters < 0.35;
}

export interface BotLanguageOverride {
  baseVersion: number;
  lang: Language;
}

/**
 * Returns the Safety Bot's active reply language without mutating app UI language.
 * A chat-level switch stays active across follow-up turns until the user clicks
 * any language button (which increments `languageVersion`).
 */
export function resolveActiveBotLanguage(
  appLanguage: Language,
  languageVersion: number,
  override: BotLanguageOverride | null
): Language {
  if (override && override.baseVersion === languageVersion) {
    return override.lang;
  }
  return appLanguage;
}
