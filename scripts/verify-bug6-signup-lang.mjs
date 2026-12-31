import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(
  path.join(REPO_ROOT, "src/app/signup/page.tsx"),
  "utf8"
);

// 1. Must NOT copy language into stale local state
assert.ok(
  !/\bpreferredLang\b/.test(src),
  "signup page must derive preferred language directly from global language state"
);
assert.ok(
  !src.includes("setPreferredLang"),
  "signup page must not maintain duplicate preferredLang setter"
);
console.log("[PASS] signup page has no stale local preferredLang state");

// 2. Sign-up payload and button highlight both read live `language`
assert.ok(
  src.includes("preferred_lang: language"),
  "signUp metadata preferred_lang must use live context language"
);
assert.ok(
  src.includes("aria-pressed={language === lang}"),
  "preferred language buttons must expose aria-pressed matching live language"
);
assert.ok(
  src.includes("onClick={() => setLanguage(lang)}"),
  "clicking a preferred language button must update global language directly"
);
assert.ok(
  src.includes("language === lang"),
  "active highlight styling must derive from live context language"
);
console.log("[PASS] signup highlight, aria-pressed, and signUp metadata track top language switcher");

console.log("\nALL 2 BUG-6 SIGNUP LANGUAGE TESTS PASSED!");
