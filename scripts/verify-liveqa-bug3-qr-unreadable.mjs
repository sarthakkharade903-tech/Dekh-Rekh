import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(
  path.join(REPO_ROOT, "src/components/ModuleWorkspaceView.tsx"),
  "utf8"
);

// Extract handleQrFileAnalyze body
const start = src.indexOf("const handleQrFileAnalyze = async (file: File) => {");
assert.ok(start > -1, "handleQrFileAnalyze must exist");
const end = src.indexOf("const handleSingleUpload =", start);
assert.ok(end > start, "could not delimit handleQrFileAnalyze");
const body = src.slice(start, end);

// 1. Clears stale payload, previous verdict, and previous error immediately
assert.ok(body.includes('setQrInput("")'), "must clear previous qrInput on new upload");
assert.ok(body.includes("setAnalysisResult(null)"), "must clear previous analysisResult on new upload");
assert.ok(body.includes("setQrError(null)"), "must clear previous qrError on new upload");
console.log("[PASS] handleQrFileAnalyze clears stale qrInput, analysisResult, and qrError up front");

// 2. Never falls back to stale qrInput.trim() when QR decoding fails
assert.ok(
  !body.includes("decoded || qrInput.trim()"),
  "must NEVER fall back to previous qrInput when QR image cannot be decoded"
);
assert.ok(body.includes("if (!decoded)"), "must guard against unreadable QR decode");
assert.ok(body.includes("Could not read a QR code"), "must show clear English unreadable-QR error");
assert.ok(body.includes("कोई QR कोड नहीं पढ़ा जा सका"), "must show clear Hindi unreadable-QR error");
assert.ok(body.includes("कोणताही QR कोड वाचता आला नाही"), "must show clear Marathi unreadable-QR error");
console.log("[PASS] unreadable QR stops cleanly with EN/HI/MR error instead of reusing old payload");

// 3. Rejects non-image files uploaded to QR Guard
assert.ok(body.includes('if (!file.type.startsWith("image/"))'), "must reject non-image QR uploads");
assert.ok(src.includes("{qrError && (") && src.includes('role="alert"'), "must render qrError banner with role=alert");
console.log("[PASS] non-image QR uploads are rejected with accessible role=alert error banner");

console.log("\nALL 3 LIVE-QA BUG-3 UNREADABLE-QR TESTS PASSED!");
