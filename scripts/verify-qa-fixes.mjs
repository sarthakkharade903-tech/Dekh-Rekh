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
      const candidateIndexTs = path.join(targetNoExt, "index.ts");
      const resolvedPath = fs.existsSync(candidateTs)
        ? candidateTs
        : fs.existsSync(candidateIndexTs)
          ? candidateIndexTs
          : targetNoExt;
      return nextResolve(pathToFileURL(resolvedPath).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { extractLocalUpiPreview, parseUpiAmount } = await import("@/lib/upiPreview");
const { parseUpiLinks } = await import("@/lib/threat-engine/upiParser");
const { analyzePhoneFormatAndSeries } = await import("@/lib/phoneSeries");
const { normalizePhoneDigits } = await import("@/lib/threat-engine/extractors");

const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
    failed++;
  }
}

console.log("=== Regression Checks: 13 Momentic Mo QA Findings ===");

// BUG 1: SOS 1930 emergency card pinned outside both chat scroll & tab conditionals
check("BUG 1: HelplineDrawer emergency card sits outside chatScrollRef and tab conditionals", () => {
  const src = read("src/components/HelplineDrawer.tsx");
  const emergencyIdx = src.indexOf("Pinned Golden-Hour 1930 Emergency Card");
  const companionIdx = src.indexOf('{activeTab === "companion" && (');
  const scrollIdx = src.indexOf("ref={chatScrollRef}");
  const timelineIdx = src.indexOf('{activeTab === "timeline" && (');
  assert.ok(emergencyIdx > -1, "emergency card missing");
  assert.ok(companionIdx > emergencyIdx, "emergency card must sit above companion tab block so it stays visible on timeline tab too");
  assert.ok(scrollIdx > companionIdx, "chatScrollRef must be inside companion tab");
  assert.ok(timelineIdx > scrollIdx, "timeline tab must follow companion tab");
  assert.equal((src.match(/Pinned Golden-Hour 1930 Emergency Card/g) || []).length, 1, "should render a single shared emergency bar");
});

// BUG 2: Marathi signup password requirements localized
check("BUG 2: Signup password placeholder & hint localized in Marathi", () => {
  const translations = read("src/data/translations.ts");
  const signup = read("src/app/signup/page.tsx");
  assert.ok(translations.includes('mr: "किमान ६ अक्षरे"'), "missing Marathi min placeholder");
  assert.ok(translations.includes('mr: "पासवर्ड किमान ६ अक्षरांचा असावा."'), "missing Marathi password hint");
  assert.ok(!signup.includes('placeholder="Min 6 characters"'), "signup still has hardcoded English placeholder");
  assert.ok(signup.includes("AUTH_COPY.passwordRequirementHint"), "signup must render localized password hint");
});

// BUG 3: QR preview & flags show consistent currency (no ₹ conflict for USD/EUR)
check("BUG 3: parseUpiAmount & parseUpiLinks preserve non-INR currency consistently", () => {
  const usd = parseUpiAmount("25.50", "usd");
  assert.equal(usd.status, "positive");
  assert.equal(usd.currency, "USD");
  assert.equal(usd.isInr, false);
  assert.equal(usd.formatted, "USD 25.50");

  const parsed = parseUpiLinks("upi://pay?pa=merchant@okaxis&pn=GlobalShop&am=25.50&cu=USD");
  assert.equal(parsed.length, 1);
  const flagsJoined = parsed[0].flags.join(" | ");
  assert.ok(flagsJoined.includes("USD 25.50"), `expected USD 25.50 in flags, got: ${flagsJoined}`);
  assert.ok(!flagsJoined.includes("₹"), `non-INR flags must not contain ₹, got: ${flagsJoined}`);

  const inr = parseUpiAmount("4999.00", "INR");
  assert.equal(inr.formatted, "₹4,999.00");
  assert.equal(inr.isInr, true);

  const card = read("src/components/AnalysisResultCard.tsx");
  const ws = read("src/components/ModuleWorkspaceView.tsx");
  assert.ok(!card.includes("DEDUCTS ₹"), "AnalysisResultCard still hardcodes ₹");
  assert.ok(!ws.includes("DEDUCTS ₹"), "ModuleWorkspaceView still hardcodes ₹");
});

// BUG 4: Offline checklist keeps 1930 instruction together clearly
check("BUG 4: offline.html keeps 1930 call instruction semantic and unwrapped", () => {
  const html = read("public/offline.html");
  assert.ok(html.includes(".nowrap-num") && html.includes("white-space: nowrap"), "missing nowrap styles");
  assert.ok(html.includes('<a class="inline-tel" href="tel:1930">Call 1930</a>'), "missing inline tel:1930 link in EN");
  assert.ok(html.includes('<a class="inline-tel" href="tel:1930">1930 पर कॉल करें</a>'), "missing inline tel:1930 link in HI");
  assert.ok(html.includes('<a class="inline-tel" href="tel:1930">1930 वर कॉल करा</a>'), "missing inline tel:1930 link in MR");
  assert.ok(html.includes('<ul class="list" id="reportBody">'), "checklist should use semantic ul/li");
});

// BUG 5: Offline QR safety tip clarifies scanning alone doesn't send money
check("BUG 5: offline.html QR safety tip is accurate in EN/HI/MR", () => {
  const html = read("public/offline.html");
  assert.ok(!html.includes("ALWAYS sends money OUT"), "misleading EN QR claim still present");
  assert.ok(!html.includes("पैसे हमेशा कटते हैं"), "misleading HI QR claim still present");
  assert.ok(!html.includes("पैसे नेहमी खात्यातून जातात"), "misleading MR QR claim still present");
  assert.ok(html.includes("Scanning a QR code alone does <strong>NOT</strong> send money"), "missing accurate EN QR tip");
  assert.ok(html.includes("केवल QR कोड स्कैन करने से पैसे <strong>नहीं</strong> कटते"), "missing accurate HI QR tip");
  assert.ok(html.includes("फक्त QR कोड स्कॅन केल्याने पैसे कटत <strong>नाहीत</strong>"), "missing accurate MR QR tip");
});

// BUG 6: Hindi privacy page translates all 6 sections
check("BUG 6: privacy page translates all sections in EN/HI/MR", () => {
  const privacy = read("src/app/privacy/page.tsx");
  assert.ok(privacy.includes("PRIVACY_PAGE_COPY"), "missing full PRIVACY_PAGE_COPY map");
  assert.ok(privacy.includes('p1Title: "1. निजी संदेश कभी बाहरी AI तक नहीं जाते"'), "missing HI section 1");
  assert.ok(privacy.includes('p6Title: "6. अपना खाता और डेटा स्थायी रूप से कैसे हटाएं"'), "missing HI section 6");
  assert.ok(privacy.includes('p6Cta: "खाता प्रबंधित करने या हटाने के लिए सेटिंग्स खोलें"'), "missing HI CTA");
  assert.ok(privacy.includes('p6Title: "6. तुमचे खाते आणि डेटा कायमचा कसा हटवायचा"'), "missing MR section 6");
  assert.ok(privacy.includes("<span>{copy.p1Title}</span>"), "JSX must render translated section titles");
  assert.ok(privacy.includes("<span>{copy.p6Cta}</span>"), "JSX must render translated CTA");
});

// BUG 7: Privacy Policy link localized on login & signup
check("BUG 7: login & signup localize Privacy Policy link", () => {
  const translations = read("src/data/translations.ts");
  const login = read("src/app/login/page.tsx");
  const signup = read("src/app/signup/page.tsx");
  assert.ok(translations.includes('privacyPolicyLink:'), "missing privacyPolicyLink key");
  assert.ok(translations.includes('hi: "गोपनीयता नीति"'), "missing HI privacyPolicyLink");
  assert.ok(login.includes("AUTH_COPY.privacyPolicyLink"), "login missing localized Privacy Policy link");
  assert.ok(signup.includes("AUTH_COPY.privacyPolicyLink"), "signup missing localized Privacy Policy link");
  assert.ok(!login.match(/>\s*Privacy Policy\s*</), "login still hardcodes Privacy Policy");
  assert.ok(!signup.match(/>\s*Privacy Policy\s*</), "signup still hardcodes Privacy Policy");
});

// BUG 8: Password mismatch error clears immediately when passwords match
check("BUG 8: SettingsView clears mismatch error immediately on matching edit", () => {
  const settings = read("src/components/SettingsView.tsx");
  assert.ok(settings.includes("syncPasswordFeedback"), "missing syncPasswordFeedback helper");
  assert.ok(
    settings.includes('prev.kind === "mismatch" && nextNew === nextConfirm'),
    "mismatch must clear when nextNew === nextConfirm"
  );
  assert.ok(settings.includes("if (newPassword.length < 6)"), "min-length check must remain enforced");
  assert.ok(settings.includes("if (newPassword !== confirmPassword)"), "mismatch submit check must remain enforced");
  const calls = (settings.match(/syncPasswordFeedback\(/g) || []).length;
  assert.ok(calls >= 2, "expected calls in both password field onChange handlers");
});

// BUG 9: Private Safe Vault notice & defense-in-depth backend ownership checks
check("BUG 9: Private Safe Vault UI & API routes enforce owner-only privacy", () => {
  const drawer = read("src/components/ThreatInspectionDrawer.tsx");
  const threatIdApi = read("src/app/api/threats/[id]/route.ts");
  const shareApi = read("src/app/api/threats/share/route.ts");
  const migration007 = read("supabase/migrations/007_scan_vault_timeline.sql");
  assert.ok(drawer.includes("{threat.isPrivate ? ("), "drawer must branch privacy banner on isPrivate");
  assert.ok(drawer.includes("Visible only to you."), "drawer must explain owner-only visibility for private items");
  assert.equal(
    (threatIdApi.match(/existing(?:Row)?\.is_private && existing(?:Row)?\.user_id !== user\.id/g) || []).length,
    2,
    "PATCH and DELETE must both explicitly guard is_private ownership"
  );
  assert.ok(
    shareApi.includes("existing.is_private && existing.user_id !== user.id"),
    "share endpoint must prevent non-owners from un-privatizing items"
  );
  assert.ok(
    migration007.includes("coalesce(is_private, false) = false"),
    "RLS migration 007 must isolate is_private rows"
  );
  assert.ok(
    migration007.includes("allowed_mime_types = excluded.allowed_mime_types"),
    "migration 007 must enforce allowed_mime_types on bucket conflict update"
  );
  assert.ok(
    drawer.includes("privateNotePlaceholder") &&
      drawer.includes("privateSaveNoteBtn") &&
      drawer.includes("privateNoteHeading"),
    "drawer footer must use private personal wording instead of family-sharing wording for isPrivate items"
  );
});

// BUG 10: Strict UPI amount validation (no parseFloat garbage coercion)
check("BUG 10: parseUpiAmount & parseUpiLinks handle invalid/zero/negative/decimal amounts safely", () => {
  const invalidCases = ["100abc", "-50", "abc", "NaN", "Infinity", "12.34.56", "1e5", "100.123", ".50", "50.", "1,000"];
  for (const raw of invalidCases) {
    const res = parseUpiAmount(raw, "INR");
    assert.equal(res.status, "invalid", `expected "${raw}" to be invalid, got ${res.status}`);
    assert.equal(res.value, null);
    assert.equal(res.formatted, null);

    const links = parseUpiLinks(`upi://pay?pa=test@okaxis&pn=Shop&am=${encodeURIComponent(raw)}&cu=INR`);
    assert.equal(links.length, 1);
    const flagsJoined = links[0].flags.join(" | ");
    assert.ok(!flagsJoined.includes("Pre-filled debit amount"), `malformed "${raw}" must NOT claim definite debit: ${flagsJoined}`);
    assert.ok(flagsJoined.includes("Invalid or malformed UPI amount"), `malformed "${raw}" should warn explicitly: ${flagsJoined}`);
  }

  assert.equal(parseUpiAmount("", "INR").status, "missing");
  assert.equal(parseUpiAmount(undefined, "INR").status, "missing");
  assert.equal(parseUpiAmount("0", "INR").status, "zero");
  assert.equal(parseUpiAmount("0.00", "INR").status, "zero");
  assert.equal(parseUpiAmount("99.5", "INR").status, "positive");
  assert.equal(parseUpiAmount("99.50", "INR").value, 99.5);

  // Full URI extraction tests (including unencoded +50 and encoded %2B50)
  const uriCases = [
    { raw: "am=+50", expectStatus: "invalid", expectAm: "+50" },
    { raw: "am=%2B50", expectStatus: "invalid", expectAm: "+50" },
    { raw: "am=50", expectStatus: "positive", expectAm: "50", expectVal: 50 },
    { raw: "am=50.25", expectStatus: "positive", expectAm: "50.25", expectVal: 50.25 },
    { raw: "am=-50", expectStatus: "invalid", expectAm: "-50" },
    { raw: "am=100abc", expectStatus: "invalid", expectAm: "100abc" },
  ];
  for (const tc of uriCases) {
    const uri = `upi://pay?pa=shop@okaxis&pn=Reward+Desk&${tc.raw}&cu=INR`;
    const preview = extractLocalUpiPreview(uri);
    assert.ok(preview, `preview missing for ${tc.raw}`);
    assert.equal(preview.pn, "Reward Desk", `normal URLSearchParams decoding must remain intact for ${tc.raw}`);
    assert.equal(preview.am, tc.expectAm, `preview.am mismatch for ${tc.raw}`);
    const parsedPreview = parseUpiAmount(preview.am, preview.cu);
    assert.equal(parsedPreview.status, tc.expectStatus, `preview status mismatch for ${tc.raw}`);
    if (tc.expectVal !== undefined) {
      assert.equal(parsedPreview.value, tc.expectVal, `preview value mismatch for ${tc.raw}`);
    }

    const links = parseUpiLinks(uri);
    assert.equal(links.length, 1);
    assert.equal(links[0].am, tc.expectAm, `parseUpiLinks am mismatch for ${tc.raw}`);
    const flagsJoined = links[0].flags.join(" | ");
    if (tc.expectStatus === "invalid") {
      assert.ok(!flagsJoined.includes("Pre-filled debit amount"), `${tc.raw} must NOT emit definite debit flag`);
      assert.ok(flagsJoined.includes("Invalid or malformed UPI amount"), `${tc.raw} must emit malformed amount warning`);
    } else {
      assert.ok(flagsJoined.includes("Pre-filled debit amount"), `${tc.raw} must emit debit amount flag`);
    }
  }
});

// BUG 11: +1 caller number recognized as North America, never Indian banking/toll-free
check("BUG 11: +1 & 001 numbers classify as North American international, not Indian series", () => {
  const plus1Numbers = [
    "+18005551234",
    "+1 800 555 1234",
    "+1-800-555-1234",
    "+16005551234",
    "+1 600 555 1234",
    "+1 860 555 1234",
    "+14085551234",
    "001 800 555 1234",
  ];
  for (const num of plus1Numbers) {
    const assessed = analyzePhoneFormatAndSeries(num);
    assert.equal(assessed.kind, "international", `${num} should be international, got ${assessed.kind}`);
    assert.equal(assessed.badgeTone, "danger", `${num} should be danger tone, got ${assessed.badgeTone}`);
    assert.ok(assessed.headline.includes("+1"), `${num} headline should mention +1`);
    assert.ok(assessed.guidance.includes("NOT an Indian"), `${num} guidance should warn it is NOT Indian`);

    const norm = normalizePhoneDigits(num);
    assert.equal(norm.series, "international", `normalizePhoneDigits(${num}) should be international, got ${norm.series}`);
  }

  const india1600 = analyzePhoneFormatAndSeries("16004191234");
  assert.equal(india1600.kind, "1600-financial");
  assert.ok(india1600.guidance.includes("does NOT prove a call is legitimate"));

  const india1800 = analyzePhoneFormatAndSeries("1800 202 6161");
  assert.equal(india1800.kind, "1800-tollfree");
  assert.ok(india1800.guidance.includes("does NOT verify legitimacy"));
});

// BUG 12: Trusted Whitelist validates required identifier instead of silently ignoring
check("BUG 12: FamilyCircleView shows validation error when whitelist identifier is missing", () => {
  const family = read("src/components/FamilyCircleView.tsx");
  assert.ok(family.includes("whitelistError"), "missing whitelistError state");
  assert.ok(family.includes("whitelistInputRef.current?.focus()"), "should focus missing identifier input");
  assert.ok(family.includes("UI_COPY.whitelistIdentifierRequired"), "should use localized validation error");
  assert.ok(!family.includes("if (!whitelistValue.trim()) return;"), "must not silently return without feedback");
});

// BUG 13: Quick Drop, Message Guard, share-receiver & API reject 4th attachment explicitly
check("BUG 13: Upload handlers preserve existing files and explicitly warn on 4th attachment", () => {
  const share = read("src/app/share-target/page.tsx");
  const shareReceiver = read("src/app/api/share-receiver/route.ts");
  const ws = read("src/components/ModuleWorkspaceView.tsx");
  const analyze = read("src/app/api/analyze/route.ts");
  assert.ok(!share.includes(".slice(0, 3))"), "share-target must not silently truncate to 3");
  assert.ok(share.includes("Maximum ${MAX_QUICK_DROP_FILES} attachments allowed"), "share-target must display 3-file error");
  assert.ok(share.includes('searchParams.get("droppedCount")'), "share-target must display server overflow warning");
  assert.ok(!shareReceiver.includes("rawFiles.slice(0, 3)"), "share-receiver must not silently slice rawFiles");
  assert.ok(shareReceiver.includes("droppedFiles.length > 0") && shareReceiver.includes("droppedCount"), "share-receiver must report dropped overflow files");
  assert.ok(!ws.includes(".slice(0, 3))"), "ModuleWorkspaceView must not silently truncate to 3");
  assert.ok(ws.includes("Maximum ${MAX_MESSAGE_FILES} attachments allowed"), "ModuleWorkspaceView must display 3-file error");
  assert.ok(analyze.includes("if (incomingAttachments.length > MAX_ATTACHMENTS)"), "analyze JSON route must reject >3 files");
  assert.ok(!analyze.includes("(body.attachments ?? []).slice(0, MAX_ATTACHMENTS)"), "analyze JSON route must not silently slice");
});

console.log(`\nPassed: ${passed}/${passed + failed}`);
if (failed > 0) {
  process.exit(1);
}
console.log("ALL 13 QA REGRESSION CHECKS PASSED!");
