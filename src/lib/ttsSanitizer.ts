import type { Language } from "@/types/unityvault";

const LINK_REPLACEMENT: Record<Language, string> = {
  en: "that website link",
  hi: "वह वेबसाइट लिंक",
  mr: "ती वेबसाइट लिंक",
};

const RUPEE_WORD: Record<Language, string> = {
  en: "rupees ",
  hi: "रुपये ",
  mr: "रुपये ",
};

/**
 * Strips markdown, long raw URLs, and noisy punctuation so TTS reads naturally
 * and consumes minimal Sarvam AI credits.
 */
export function sanitizeForSpeech(
  rawText: string,
  language: Language,
  maxChars = 320
): string {
  let clean = rawText
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/https?:\/\/[^\s)]+/gi, LINK_REPLACEMENT[language])
    .replace(/upi:\/\/pay\?[^\s)]+/gi, "UPI payment link")
    .replace(/₹\s*(\d[\d,]*\.?\d*)/g, (_, num: string) => {
      const bare = num.replace(/,/g, "");
      return `${bare} ${RUPEE_WORD[language]}`.trim();
    })
    .replace(/\s+/g, " ")
    .trim();

  if (clean.length > maxChars) {
    const sliced = clean.slice(0, maxChars);
    const lastPunct = Math.max(
      sliced.lastIndexOf("."),
      sliced.lastIndexOf("।"),
      sliced.lastIndexOf("?"),
      sliced.lastIndexOf("!")
    );
    clean =
      lastPunct > 60
        ? sliced.slice(0, lastPunct + 1).trim()
        : `${sliced.trim()}...`;
  }

  return clean;
}
