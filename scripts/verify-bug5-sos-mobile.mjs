import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(
  path.join(REPO_ROOT, "src/components/Emergency1930Corner.tsx"),
  "utf8"
);

// 1. Auth/privacy pages (no fixed mobile bottom nav) must anchor SOS pill low (bottom-3)
assert.ok(src.includes("hideAppChrome"));
assert.ok(src.includes('pathname.startsWith("/login")'));
assert.ok(src.includes('pathname.startsWith("/signup")'));
assert.ok(src.includes('pathname.startsWith("/privacy")'));
assert.ok(
  src.includes('hideAppChrome ? "bottom-3" : "bottom-[4.25rem]"'),
  "floating SOS pill must sit at bottom-3 on auth/privacy and clear mobile nav on app pages"
);
console.log("[PASS] SOS pill adapts bottom offset based on whether mobile bottom nav is visible");

// 2. Compact mobile label + accessible full aria-label
assert.ok(src.includes('aria-label={fullSosLabel}'));
assert.ok(src.includes('<span className="sm:hidden">SOS 1930</span>'));
assert.ok(src.includes('<span className="hidden sm:inline">{fullSosLabel}</span>'));
assert.ok(src.includes("min-h-9"));
console.log("[PASS] SOS pill stays compact on small mobile screens with accessible aria-label");

// 3. Flow-level scroll spacer prevents SOS pill from covering bottom content/buttons
assert.ok(src.includes('data-sos-spacer="true"'));
assert.ok(src.includes('hideAppChrome ? "h-16 shrink-0 sm:h-12" : "h-8 shrink-0 sm:h-10"'));
console.log("[PASS] Emergency1930Corner reserves bottom scroll clearance spacer");

console.log("\nALL 3 BUG-5 MOBILE SOS TESTS PASSED!");
