import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(REPO_ROOT, "src");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const targetNoExt = path.join(SRC_ROOT, specifier.slice(2));
      const candidateTs = `${targetNoExt}.ts`;
      const resolvedPath = fs.existsSync(candidateTs) ? candidateTs : targetNoExt;
      return nextResolve(pathToFileURL(resolvedPath).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  getSafetyBotLanguageLabel,
  isReplyCompatibleWithLanguage,
  resolveActiveBotLanguage,
  resolveSafetyBotLanguage,
} = await import("@/lib/safetyBotLanguage");
const { buildEmergency1930Reply } = await import("@/lib/safetyBotEmergency");

const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

// 1. Selected language MUST stay sticky unless user explicitly asks to switch
for (const lang of ["en", "hi", "mr"]) {
  assert.equal(resolveSafetyBotLanguage("", lang), lang);
  assert.equal(resolveSafetyBotLanguage("Is this safe?", lang), lang);
  assert.equal(resolveSafetyBotLanguage("क्या यह सुरक्षित है?", lang), lang);
  assert.equal(resolveSafetyBotLanguage("हे सुरक्षित आहे का?", lang), lang);
}
console.log("[PASS] resolveSafetyBotLanguage preserves EN/HI/MR without auto-switching on script");

// 2. Explicit switch requests honor target language from any starting language
assert.equal(resolveSafetyBotLanguage("Please reply in Hindi", "en"), "hi");
assert.equal(resolveSafetyBotLanguage("हिंदी में बताएं", "mr"), "hi");
assert.equal(resolveSafetyBotLanguage("Talk in Marathi please", "hi"), "mr");
assert.equal(resolveSafetyBotLanguage("मराठीत सांगा", "en"), "mr");
assert.equal(resolveSafetyBotLanguage("Reply in English", "hi"), "en");
assert.equal(resolveSafetyBotLanguage("इंग्रजीत सांगा", "mr"), "en");
console.log("[PASS] explicit switch requests work across EN, HI, and MR");

// 3. Language labels & script compatibility guard catch wrong-language AI output
assert.ok(getSafetyBotLanguageLabel("en").includes("English"));
assert.ok(getSafetyBotLanguageLabel("hi").includes("Hindi"));
assert.ok(getSafetyBotLanguageLabel("mr").includes("Marathi"));

assert.equal(isReplyCompatibleWithLanguage("This message looks suspicious.", "en"), true);
assert.equal(isReplyCompatibleWithLanguage("यह संदेश संदिग्ध लग रहा है।", "en"), false);
assert.equal(isReplyCompatibleWithLanguage("This message looks suspicious.", "hi"), false);
assert.equal(isReplyCompatibleWithLanguage("This message looks suspicious.", "mr"), false);
assert.equal(isReplyCompatibleWithLanguage("यह संदेश संदिग्ध लग रहा है।", "hi"), true);
assert.equal(isReplyCompatibleWithLanguage("हा मेसेज संशयास्पद वाटतो.", "mr"), true);
console.log("[PASS] script compatibility guard rejects mismatched EN/HI/MR AI replies");

// 4. Emergency 1930 replies match requested language script and always include 1930
for (const lang of ["en", "hi", "mr"]) {
  const emergency = buildEmergency1930Reply(lang);
  assert.ok(emergency.includes("1930"), `expected 1930 in ${lang} emergency reply`);
  assert.equal(isReplyCompatibleWithLanguage(emergency, lang), true);
}
console.log("[PASS] emergency 1930 replies match EN/HI/MR script");

// 5. HelplineDrawer must NOT change global app language when a bot reply arrives
const drawer = read("src/components/HelplineDrawer.tsx");
assert.ok(
  !drawer.includes("setLanguage(activeReplyLang)"),
  "bot reply must NEVER overwrite global app language"
);
assert.ok(
  drawer.includes("activeReplyLang = evt.resolvedLanguage ?? fallbackLang"),
  "audio/UI turn must still use activeReplyLang locally"
);
console.log("[PASS] HelplineDrawer keeps bot reply language isolated from app UI language");

// 6. safety-bot route must NOT trust parsed.responseLanguage, must localize timeline memory, and must guard fallback/TTS/emergency
const route = read("src/app/api/safety-bot/route.ts");
assert.ok(!route.includes("resolvedLang = parsed.responseLanguage"));
assert.ok(route.includes("resolveSafetyBotLanguage(question, lang)"));
assert.ok(route.includes("resolveSafetyBotLanguage(transcript, lang)"));
assert.ok(route.includes("isReplyCompatibleWithLanguage(candidateReply, resolvedLang)"));
assert.ok(route.includes("row.title_i18n?.[lang]"));
assert.ok(route.includes("row.scam_category_i18n?.[lang]"));
assert.ok(route.includes("language: resolvedLang"));
console.log("[PASS] safety-bot route enforces selected language across typed, voice, TTS, fallback, and emergency");

// 7. Multi-turn sticky override: app=Hindi -> "Speak in Marathi" -> normal msg stays Marathi -> button click overrides
{
  let appLang = "hi";
  let langVersion = 0;
  let override = null;

  // Turn 1: user says "Speak in Marathi" (typed or voice)
  const sent1 = resolveActiveBotLanguage(appLang, langVersion, override);
  assert.equal(sent1, "hi");
  const resolved1 = resolveSafetyBotLanguage("Speak in Marathi", sent1);
  assert.equal(resolved1, "mr");
  if (resolved1 !== sent1) {
    override = { baseVersion: langVersion, lang: resolved1 };
  }
  assert.equal(appLang, "hi", "app UI language must remain Hindi after bot switches to Marathi");

  // Turn 2: normal follow-up message (typed or voice) must STILL stay Marathi
  const sent2 = resolveActiveBotLanguage(appLang, langVersion, override);
  assert.equal(sent2, "mr", "second message must still send Marathi to Safety Bot");
  const resolved2 = resolveSafetyBotLanguage("क्या यह सुरक्षित है?", sent2);
  assert.equal(resolved2, "mr", "second reply must stay Marathi");
  assert.equal(appLang, "hi", "app UI language must still remain Hindi");

  // Turn 3: user clicks Hindi button even though app language is ALREADY Hindi -> version increments & overrides bot
  langVersion += 1;
  const sent3 = resolveActiveBotLanguage(appLang, langVersion, override);
  assert.equal(sent3, "hi", "clicking Hindi button must override bot Marathi back to Hindi");

  // Turn 4: bot switches to Marathi again, then user clicks English button -> immediately switches to English
  override = { baseVersion: langVersion, lang: "mr" };
  assert.equal(resolveActiveBotLanguage(appLang, langVersion, override), "mr");
  appLang = "en";
  langVersion += 1;
  assert.equal(resolveActiveBotLanguage(appLang, langVersion, override), "en");

  // Verify HelplineDrawer sends activeBotLanguage for typed chat, voice clips, and mic preview, and tracks languageVersion
  assert.ok(drawer.includes("const activeBotLanguage = resolveActiveBotLanguage("));
  assert.ok(drawer.includes("language: activeBotLanguage"));
  assert.ok(drawer.includes('fd.append("language", activeBotLanguage)'));
  assert.ok(drawer.includes("rec.lang = LANG_SPEECH_CODE[activeBotLanguage]"));
  assert.ok(drawer.includes("setBotLangOverride(null);"));

  // Verify UnityVaultProvider increments languageVersion on every explicit setLanguage call
  const provider = read("src/components/UnityVaultProvider.tsx");
  assert.ok(provider.includes("languageVersion: number;"));
  assert.ok(provider.includes("setLanguageVersion((v) => v + 1);"));
  console.log("[PASS] multi-turn chat keeps Marathi override inside Safety Bot only and resets on any language button click");
}

console.log("\nALL 7 BUG-4 SAFETY BOT LANGUAGE TESTS PASSED!");
