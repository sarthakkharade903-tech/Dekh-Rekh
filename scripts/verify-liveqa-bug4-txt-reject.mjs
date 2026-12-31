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

const { isAllowedMessageGuardAttachment } = await import(
  "@/lib/attachmentValidation"
);
const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

// 1. Valid screenshot/PDF attachments are allowed
for (const okFile of [
  { name: "screen.png", type: "image/png" },
  { name: "photo.jpg", type: "image/jpeg" },
  { name: "photo.jpeg", type: "image/jpg" },
  { name: "shot.webp", type: "image/webp" },
  { name: "notice.pdf", type: "application/pdf" },
  { name: "notice.pdf", type: "" },
  { name: "screen.png", type: "application/octet-stream" },
]) {
  assert.equal(
    isAllowedMessageGuardAttachment(okFile),
    true,
    `expected allowed: ${JSON.stringify(okFile)}`
  );
}
console.log("[PASS] PNG, JPG, JPEG, WEBP, and PDF attachments are allowed");

// 2. .txt and unsupported files are strictly rejected (even with spoofed/blank MIME)
for (const badFile of [
  { name: "notes.txt", type: "text/plain" },
  { name: "notes.txt", type: "" },
  { name: "notes.txt", type: "application/octet-stream" },
  { name: "notes.txt", type: "image/png" },
  { name: "script.js", type: "application/javascript" },
  { name: "app.exe", type: "application/octet-stream" },
  { name: "clip.mp3", type: "audio/mpeg" },
]) {
  assert.equal(
    isAllowedMessageGuardAttachment(badFile),
    false,
    `expected rejected: ${JSON.stringify(badFile)}`
  );
}
console.log("[PASS] .txt and unsupported files are rejected regardless of MIME");

// 3. ModuleWorkspaceView validates inside appendFiles while share-receiver still supports .txt snippets
const workspaceSrc = read("src/components/ModuleWorkspaceView.tsx");
assert.ok(workspaceSrc.includes("isAllowedMessageGuardAttachment(f)"));
assert.ok(workspaceSrc.includes("Unsupported file type rejected:"));
assert.ok(workspaceSrc.includes("असमर्थित फ़ाइल हटाई गई:"));
assert.ok(workspaceSrc.includes("असमर्थित फाइल नाकारली:"));

const shareSrc = read("src/app/api/share-receiver/route.ts");
assert.ok(
  shareSrc.includes('item.name.toLowerCase().endsWith(".txt")') &&
    shareSrc.includes("textSnippets.push("),
  ".txt share-target flow must remain intact"
);
console.log("[PASS] Message Guard rejects .txt while share-receiver .txt snippet flow stays intact");

console.log("\nALL 3 LIVE-QA BUG-4 TXT-REJECTION TESTS PASSED!");
