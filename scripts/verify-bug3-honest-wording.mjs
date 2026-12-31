import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

// 1. Message Guard badge must NOT claim "Auto-Protected" in EN/HI/MR
const mockThreats = read("src/data/mockThreats.ts");
for (const forbidden of [
  "Auto-Protected",
  "स्वचालित सुरक्षा",
  "स्वयंचलित सुरक्षा",
]) {
  assert.ok(!mockThreats.includes(forbidden), `forbidden claim still in mockThreats.ts: ${forbidden}`);
}
for (const expected of [
  "Manual / Share Check",
  "मैनुअल / शेयर जांच",
  "मॅन्युअल / शेअर तपासणी",
]) {
  assert.ok(mockThreats.includes(expected), `expected honest label in mockThreats.ts: ${expected}`);
}
console.log("[PASS] Message Guard badge uses honest EN/HI/MR manual/share wording");

// 2. Empty timeline heading must NOT claim "All Clear — Monitoring Active" in EN/HI/MR
const translations = read("src/data/translations.ts");
for (const forbidden of [
  "All Clear",
  "Monitoring Active",
  "सब सुरक्षित",
  "सर्व सुरक्षित",
  "निगरानी सक्रिय",
  "देखरेख सक्रिय",
]) {
  assert.ok(!translations.includes(forbidden), `forbidden claim still in translations.ts: ${forbidden}`);
}
for (const expected of [
  "No Flagged Alerts Yet",
  "अभी कोई अलर्ट दर्ज नहीं",
  "अद्याप कोणताही अलर्ट नोंदलेला नाही",
]) {
  assert.ok(translations.includes(expected), `expected honest label in translations.ts: ${expected}`);
}
assert.ok(
  !translations.includes("monitored family members"),
  "noAlertsFound must not say 'monitored family members'"
);
for (const expected of [
  "linked family members",
  "जुड़े परिवार के सदस्यों",
  "जोडलेल्या कुटुंबातील सदस्यांनी",
]) {
  assert.ok(translations.includes(expected), `expected linked-family wording in translations.ts: ${expected}`);
}
console.log("[PASS] Empty timeline heading and noAlertsFound use honest EN/HI/MR wording");

// 3. Dashboard module summary must NOT imply "all safe" when 0 alerts are open
const dashboard = read("src/components/UnifiedDashboardView.tsx");
assert.ok(!dashboard.includes("सब सुरक्षित"), "dashboard must not say सब सुरक्षित when open=0");
assert.ok(!dashboard.includes("Checked • Clear"), "dashboard must not say Checked • Clear when open=0");
assert.ok(dashboard.includes("Checked • None Open"));
assert.ok(dashboard.includes("कोई खुला नहीं"));
assert.ok(dashboard.includes("प्रलंबित नाही"));
console.log("[PASS] Dashboard module status uses honest EN/HI/MR none-open wording");

console.log("\nALL 3 BUG-3 HONEST-WORDING TESTS PASSED!");
