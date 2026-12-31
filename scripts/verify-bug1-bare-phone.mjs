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

const { extractEntities } = await import("@/lib/threat-engine/extractors");
const { runDeterministicRules } = await import("@/lib/threat-engine/rulesEngine");
const { fuseRiskSignals } = await import("@/lib/threat-engine/scoreFusion");
const { buildDeterministicFallbackVerdict } = await import(
  "@/lib/threat-engine/geminiAnalyzer"
);
const {
  buildAskSafetyBotPrompt,
  buildUnknownCallerContent,
  isBareUnknownMobileCheck,
  isSafetyBotUnknownCaller,
  isUnknownCallerRecord,
  resolveMatchedTimelineItem,
} = await import("@/lib/unknownCaller");
const { buildEmergency1930Reply, detectEmergencyIntent } = await import(
  "@/lib/safetyBotEmergency"
);

const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

const emptyIntel = {
  urlChecks: [],
  scamNumberMatch: null,
  intelScore: 0,
  hardFloor: 0,
  signals: [],
  providersChecked: ["offline-verify"],
};

// 1. Plain unknown 10-digit mobile with hallucinated AI=95 must stay Unknown/low (<=15)
{
  const entities = extractEntities("Incoming call check for number 9876543210", "9876543210");
  const rules = runDeterministicRules({
    text: "Incoming call check for number 9876543210",
    entities,
  });
  const isBare = isBareUnknownMobileCheck({
    source: "call",
    text: "Incoming call check for number 9876543210",
    hasAttachments: false,
    entities,
    rules,
    intel: emptyIntel,
  });
  assert.equal(isBare, true, "expected bare unknown 10-digit mobile to be detected");

  const hallucinatedAi = {
    aiScore: 95,
    verdict: "scam",
    title: { en: "Critical Scam Caller", hi: "गंभीर", mr: "गंभीर" },
    scamCategory: { en: "Scam", hi: "स्कैम", mr: "फसवणूक" },
    ruleSignals: [{ en: "Fake AI scam claim", hi: "नकली", mr: "बनावट" }],
    explanation: { en: "Fake AI panic claim", hi: "नकली", mr: "बनावट" },
    recommendedActions: [],
    followUpQuestions: { en: [], hi: [], mr: [] },
    usedFallback: false,
    provider: "gemini-mock",
  };
  const fused = fuseRiskSignals({
    rules,
    intel: emptyIntel,
    ai: hallucinatedAi,
    bareUnknownPhone: isBare,
  });
  assert.ok(fused.finalScore <= 15, `expected <= 15, got ${fused.finalScore}`);
  assert.equal(fused.riskLevel, "low", `expected low, got ${fused.riskLevel}`);
  console.log(`[PASS] bare unknown 9876543210 with hallucinated AI=95 -> score=${fused.finalScore} (${fused.riskLevel})`);
}

// 2. Canonical Unknown verdict, summary, signals, actions, follow-ups & voice text agree in EN/HI/MR (never "Safe" or "Critical")
{
  const entities = extractEntities("Caller: +91 98765 43210", "+91 98765 43210");
  const rules = runDeterministicRules({ text: "Caller: +91 98765 43210", entities });
  const verdict = buildDeterministicFallbackVerdict({
    source: "call",
    rules,
    intel: emptyIntel,
    entities,
    bareUnknownPhone: true,
  });
  assert.equal(verdict.verdict, "unknown", `expected verdict=unknown, got ${verdict.verdict}`);
  assert.ok(verdict.aiScore <= 15);
  assert.equal(isUnknownCallerRecord(verdict), true);
  assert.equal(verdict.title.en, "Unknown Caller — No Evidence Yet");
  assert.equal(verdict.title.hi, "अज्ञात कॉलर — कोई ठोस सबूत नहीं");
  assert.equal(verdict.title.mr, "अनोळखी कॉलर — कोणताही पुरावा नाही");

  const content = buildUnknownCallerContent("+91 98765 43210");
  for (const lang of ["en", "hi", "mr"]) {
    const joined = [
      content.title[lang],
      content.scamCategory[lang],
      content.explanation[lang],
      ...content.ruleSignals.map((s) => s[lang]),
      ...content.recommendedActions.map((a) => a[lang]),
      content.voiceSummary[lang],
    ].join(" ");
    assert.ok(!/\b(verified safe|critical|digital arrest)\b/i.test(joined), `unexpected label in ${lang}: ${joined}`);
    assert.ok(!/सुरक्षित|सत्यापित पाया/.test(joined), `must not claim Safe/Verified in ${lang}: ${joined}`);
  }
  assert.ok(content.voiceSummary.en.includes("Unknown"));
  assert.ok(content.voiceSummary.hi.includes("अज्ञात"));
  assert.ok(content.voiceSummary.mr.includes("अनोळखी"));
  console.log("[PASS] canonical Unknown content & voice text agree in EN/HI/MR with no Safe/Critical claims");
}

// 3. Reported number (scam directory hit) MUST remain critical & NOT unknown
{
  const entities = extractEntities("Incoming call check for number 9876543210", "9876543210");
  const rules = runDeterministicRules({ text: "Incoming call check for number 9876543210", entities });
  const intelHit = {
    ...emptyIntel,
    scamNumberMatch: {
      id: "test-1",
      phoneNumber: "+91 98765 43210",
      category: "Digital Arrest Scam",
      seriesType: "10-digit-mobile",
      riskLevel: "critical",
      reportCount: 20,
      notes: "test",
      isVerifiedScam: true,
    },
    intelScore: 60,
    hardFloor: 86,
  };
  const isBare = isBareUnknownMobileCheck({
    source: "call",
    text: "Incoming call check for number 9876543210",
    hasAttachments: false,
    entities,
    rules,
    intel: intelHit,
  });
  assert.equal(isBare, false, "reported scam number must NOT be treated as bare unknown");
  const ai = buildDeterministicFallbackVerdict({
    source: "call",
    rules,
    intel: intelHit,
    entities,
    bareUnknownPhone: isBare,
  });
  assert.notEqual(ai.verdict, "unknown");
  const fused = fuseRiskSignals({ rules, intel: intelHit, ai, bareUnknownPhone: isBare });
  assert.ok(fused.finalScore >= 86, `expected >= 86 with directory hit, got ${fused.finalScore}`);
  assert.equal(fused.riskLevel, "critical");
  console.log(`[PASS] 9876543210 with scam directory hit -> score=${fused.finalScore} (${fused.riskLevel})`);
}

// 4. VoIP / high-risk carrier intel MUST remain elevated & NOT unknown
{
  const entities = extractEntities("Incoming call check for number 9876543210", "9876543210");
  const rules = runDeterministicRules({ text: "Incoming call check for number 9876543210", entities });
  const voipIntel = {
    ...emptyIntel,
    intelScore: 28,
    hardFloor: 58,
    signals: [{ en: "VoIP routing detected", hi: "VoIP", mr: "VoIP" }],
  };
  const isBare = isBareUnknownMobileCheck({
    source: "call",
    text: "Incoming call check for number 9876543210",
    hasAttachments: false,
    entities,
    rules,
    intel: voipIntel,
  });
  assert.equal(isBare, false, "VoIP-flagged number must NOT be treated as bare unknown");
  const ai = buildDeterministicFallbackVerdict({
    source: "call",
    rules,
    intel: voipIntel,
    entities,
    bareUnknownPhone: isBare,
  });
  const fused = fuseRiskSignals({ rules, intel: voipIntel, ai, bareUnknownPhone: isBare });
  assert.ok(fused.finalScore >= 58, `expected >= 58 with VoIP flag, got ${fused.finalScore}`);
  console.log(`[PASS] 9876543210 with VoIP carrier intel -> score=${fused.finalScore} (${fused.riskLevel})`);
}

// 5. Same 10-digit mobile WITH scam context text MUST still be high/critical & NOT unknown
{
  const text = "CBI digital arrest warrant! Stay on Skype video call and transfer Rs 50,000. Call 9876543210";
  const entities = extractEntities(text, "9876543210");
  const rules = runDeterministicRules({ text, entities });
  const isBare = isBareUnknownMobileCheck({
    source: "call",
    text,
    hasAttachments: false,
    entities,
    rules,
    intel: emptyIntel,
  });
  assert.equal(isBare, false, "scam text with mobile number must NOT be treated as bare unknown");
  const ai = buildDeterministicFallbackVerdict({
    source: "call",
    rules,
    intel: emptyIntel,
    entities,
    bareUnknownPhone: isBare,
  });
  const fused = fuseRiskSignals({ rules, intel: emptyIntel, ai, bareUnknownPhone: isBare });
  assert.ok(fused.finalScore >= 80, `expected >= 80 with scam text, got ${fused.finalScore}`);
  console.log(`[PASS] 9876543210 with digital arrest text -> score=${fused.finalScore} (${fused.riskLevel})`);
}

// 6. Verify all UI, timeline, engine & voice surfaces never show Safe or alert family for Unknown Caller
{
  const engineSrc = read("src/lib/threat-engine/index.ts");
  assert.ok(engineSrc.includes("const isFlaggedForFamily = bareUnknownPhone\n    ? false") || engineSrc.includes("bareUnknownPhone\r\n    ? false"), "must never flag/alert family for bareUnknownPhone");
  assert.ok(engineSrc.includes("const effectiveSignals = unknownContent"), "must replace AI signals with canonical Unknown signals");
  assert.ok(engineSrc.includes("const effectiveExplanation = unknownContent"), "must replace AI explanation with canonical Unknown explanation");
  assert.ok(engineSrc.includes("const effectiveActions = unknownContent"), "must replace AI actions with canonical Unknown actions");
  assert.ok(engineSrc.includes('decision: isFlaggedForFamily\r\n      ? "flagged_threat"\r\n      : bareUnknownPhone\r\n        ? "analyzed_unknown"') || engineSrc.includes('"analyzed_unknown"'));

  const badge = read("src/components/RiskBadge.tsx");
  assert.ok(badge.includes("if (unknown)") && badge.includes("bg-slate-100"), "RiskBadge must show neutral slate Unknown");
  for (const file of [
    "src/components/AnalysisResultCard.tsx",
    "src/components/CallIntelligencePanel.tsx",
    "src/components/UnifiedDashboardView.tsx",
    "src/components/ModuleWorkspaceView.tsx",
    "src/components/ThreatInspectionDrawer.tsx",
    "src/components/HelplineDrawer.tsx",
    "src/app/api/safety-bot/route.ts",
  ]) {
    const src = read(file);
    assert.ok(src.includes("isUnknownCallerRecord"), `${file} must handle isUnknownCallerRecord`);
  }
  console.log("[PASS] engine, RiskBadge, timeline, drawer, and safety-bot voice all handle Unknown without Safe/family alert");
}

// 7. Safety Bot recognizes Unknown callers in EN/HI/MR (saved or unsaved), prefers isUnknownCaller flag, and never falls back to another alert
{
  const timeline = [
    {
      id: "alert-digital-arrest",
      title: "Digital Arrest Extortion Call",
      category: "Digital Arrest Scam",
      riskScore: 95,
      status: "open",
    },
    {
      id: "saved-unknown-en",
      title: "Unknown Caller — No Evidence Yet",
      category: "Unknown Caller",
      riskScore: 10,
      status: "open",
    },
  ];

  // Missing saved threatId must NOT fall back to timeline[0]
  assert.equal(
    resolveMatchedTimelineItem({ threatId: "non-existent-id", timeline }),
    undefined,
    "missing threatId must never fall back to another alert"
  );
  // Missing unsaved threatTitle must NOT fall back to timeline[0]
  assert.equal(
    resolveMatchedTimelineItem({
      threatId: null,
      threatTitle: "अज्ञात कॉलर — कोई ठोस सबूत नहीं",
      timeline,
    }),
    undefined,
    "missing unsaved HI threatTitle must never fall back to another alert"
  );
  // General call (no id, no title) may still use timeline[0]
  assert.equal(
    resolveMatchedTimelineItem({ threatId: null, threatTitle: undefined, timeline })?.id,
    "alert-digital-arrest"
  );
  // Saved threatId resolves strictly to matching item
  assert.equal(
    resolveMatchedTimelineItem({ threatId: "saved-unknown-en", timeline })?.id,
    "saved-unknown-en"
  );

  // Explicit isUnknownCaller flag wins over title text (saved or unsaved, any language)
  assert.equal(
    isSafetyBotUnknownCaller({
      isUnknownCaller: true,
      matchedItem: undefined,
      threatTitle: "Arbitrary unsaved label",
    }),
    true,
    "explicit isUnknownCaller=true must recognize unsaved item regardless of title"
  );
  assert.equal(
    isSafetyBotUnknownCaller({
      isUnknownCaller: true,
      matchedItem: timeline[0],
      threatTitle: timeline[0].title,
    }),
    true,
    "explicit isUnknownCaller=true must win over matchedItem title"
  );
  assert.equal(
    isSafetyBotUnknownCaller({
      isUnknownCaller: false,
      matchedItem: timeline[1],
      threatTitle: "Unknown Caller — No Evidence Yet",
    }),
    false,
    "explicit isUnknownCaller=false must win over title matching"
  );

  // Fallback localized EN/HI/MR recognition when flag is omitted
  for (const localized of [
    { title: "Unknown Caller — No Evidence Yet", cat: "Unknown Caller" },
    { title: "अज्ञात कॉलर — कोई ठोस सबूत नहीं", cat: "अज्ञात कॉलर" },
    { title: "अनोळखी कॉलर — कोणताही पुरावा नाही", cat: "अनोळखी कॉलर" },
  ]) {
    assert.equal(
      isSafetyBotUnknownCaller({ matchedItem: undefined, threatTitle: localized.title }),
      true,
      `must recognize unsaved localized title: ${localized.title}`
    );
    assert.equal(
      isUnknownCallerRecord({ scamCategory: localized.cat }),
      true,
      `must recognize localized category: ${localized.cat}`
    );
  }

  // Flagged alert without flag must NOT be misclassified as Unknown
  assert.equal(
    isSafetyBotUnknownCaller({ matchedItem: timeline[0], threatTitle: timeline[0].title }),
    false
  );
  console.log("[PASS] Safety Bot Unknown detection works in EN/HI/MR (saved/unsaved), prefers isUnknownCaller flag, and never falls back to another alert");
}

// 8. Ask Safety Bot prompt for Unknown callers must NOT say "is flagged" (or HI/MR danger labels), while flagged alerts keep it
{
  for (const mode of ["inspect", "timeline"]) {
    const enUnknown = buildAskSafetyBotPrompt({
      titleText: "Unknown Caller — No Evidence Yet",
      language: "en",
      isUnknown: true,
      mode,
    });
    const hiUnknown = buildAskSafetyBotPrompt({
      titleText: "अज्ञात कॉलर — कोई ठोस सबूत नहीं",
      language: "hi",
      isUnknown: true,
      mode,
    });
    const mrUnknown = buildAskSafetyBotPrompt({
      titleText: "अनोळखी कॉलर — कोणताही पुरावा नाही",
      language: "mr",
      isUnknown: true,
      mode,
    });
    assert.ok(!/\bflagged\b/i.test(enUnknown), `Unknown EN ${mode} prompt must not say flagged: ${enUnknown}`);
    assert.ok(!/खतरनाक/.test(hiUnknown), `Unknown HI ${mode} prompt must not say खतरनाक: ${hiUnknown}`);
    assert.ok(!/धोकादायक/.test(mrUnknown), `Unknown MR ${mode} prompt must not say धोकादायक: ${mrUnknown}`);
    assert.ok(enUnknown.includes("Unknown"));
    assert.ok(hiUnknown.includes("अज्ञात"));
    assert.ok(mrUnknown.includes("अनोळखी"));
  }
  assert.ok(
    /\bflagged\b/i.test(
      buildAskSafetyBotPrompt({
        titleText: "Digital Arrest Scam",
        language: "en",
        isUnknown: false,
        mode: "inspect",
      })
    ),
    "flagged alert inspect prompt should retain flagged wording"
  );

  // Verify end-to-end propagation of isUnknownCaller & prompt helper across UI and API
  const providerSrc = read("src/components/UnityVaultProvider.tsx");
  const resultCardSrc = read("src/components/AnalysisResultCard.tsx");
  const drawerSrc = read("src/components/ThreatInspectionDrawer.tsx");
  const helplineSrc = read("src/components/HelplineDrawer.tsx");
  const botRouteSrc = read("src/app/api/safety-bot/route.ts");

  assert.ok(providerSrc.includes("isUnknownCaller?: boolean;"));
  assert.ok(resultCardSrc.includes("isUnknownCaller: isUnknown"));
  assert.ok(drawerSrc.includes("isUnknownCaller: isUnknown"));
  assert.ok(drawerSrc.includes("buildAskSafetyBotPrompt("));
  assert.ok(helplineSrc.includes("isUnknownCaller: resolvedFocus?.isUnknownCaller"));
  assert.ok(helplineSrc.includes('fd.append("isUnknownCaller"'));
  assert.ok(helplineSrc.includes('params.set("isUnknownCaller"'));
  assert.ok(helplineSrc.includes("buildAskSafetyBotPrompt("));
  assert.ok(botRouteSrc.includes("resolveMatchedTimelineItem("));
  assert.ok(botRouteSrc.includes("isSafetyBotUnknownCaller("));
  assert.ok(botRouteSrc.includes('fd.get("isUnknownCaller")'));
  assert.ok(botRouteSrc.includes("body.isUnknownCaller"));
  console.log("[PASS] Ask Safety Bot prompts avoid 'is flagged' for Unknown callers and propagate isUnknownCaller end-to-end");
}

// 9. Emergency 1930 override must beat the fixed Unknown caller reply in EN, HI, and MR
{
  const emergencySamples = [
    // English
    { lang: "en", text: "I shared my OTP with that unknown caller" },
    { lang: "en", text: "I paid money to the number they gave me" },
    { lang: "en", text: "I installed an app they sent on WhatsApp" },
    // Hindi (Devanagari — no ASCII \b boundaries)
    { lang: "hi", text: "मैंने उस अज्ञात कॉलर को OTP दे दिया" },
    { lang: "hi", text: "मैंने पैसे भेज दिए, अब क्या करूँ?" },
    { lang: "hi", text: "उन्होंने जो ऐप भेजा था वो मैंने इंस्टॉल कर लिया" },
    // Marathi (Devanagari — no ASCII \b boundaries)
    { lang: "mr", text: "मी त्या अनोळखी कॉलरला ओटीपी दिला" },
    { lang: "mr", text: "मी त्यांना पैसे पाठवले, आता काय करावे?" },
    { lang: "mr", text: "त्यांनी पाठवलेले अ‍ॅप मी इन्स्टॉल केले" },
  ];

  for (const sample of emergencySamples) {
    assert.equal(
      detectEmergencyIntent(sample.text),
      true,
      `expected emergency detection (${sample.lang}) for: ${sample.text}`
    );
    const reply = buildEmergency1930Reply(sample.lang);
    assert.ok(reply.includes("1930"), `expected 1930 in ${sample.lang} reply: ${reply}`);
  }

  // Non-emergency neutral Unknown question must NOT trigger 1930 override
  for (const safeQ of [
    "Who is calling from this number?",
    "यह नंबर किसका है?",
    "हा नंबर कोणाचा आहे?",
  ]) {
    assert.equal(detectEmergencyIntent(safeQ), false, `false positive emergency for: ${safeQ}`);
  }

  // Verify safety-bot/route.ts checks detectEmergencyIntent BEFORE the fixed Unknown caller reply
  const botRouteSrc = read("src/app/api/safety-bot/route.ts");
  const emergencyIdx = botRouteSrc.indexOf("if (detectEmergencyIntent(question))");
  const unknownIdx = botRouteSrc.indexOf("if (isMatchedUnknown)");
  assert.ok(emergencyIdx > -1, "safety-bot fallback must check detectEmergencyIntent(question)");
  assert.ok(unknownIdx > -1, "safety-bot fallback must check isMatchedUnknown");
  assert.ok(
    emergencyIdx < unknownIdx,
    "emergency 1930 reply MUST run before fixed Unknown caller reply"
  );
  assert.ok(
    botRouteSrc.includes('!candidateReply.includes("1930")'),
    "live AI reply must also guarantee 1930 guidance on detected emergency"
  );
  console.log("[PASS] Emergency 1930 steps override fixed Unknown reply in EN/HI/MR (OTP, payment, app install)");
}

// 10. POST /api/ingest/call multi-line metadata with explicit barePhoneCheck keeps unknown mobile Unknown (no family alert) while reported scam stays flagged
{
  const ingestContextLines = [
    "Incoming call screened on Android device: 9876543210",
    "Number series: Standard Personal Mobile Number (+91)",
    "Screening action: silence",
  ].join("\n");

  const entities = extractEntities(ingestContextLines, "9876543210");
  const rules = runDeterministicRules({ text: ingestContextLines, entities });

  // Without explicit flag, multi-line Android metadata used to bypass Unknown check
  assert.equal(
    isBareUnknownMobileCheck({
      source: "call",
      text: ingestContextLines,
      hasAttachments: false,
      entities,
      rules,
      intel: emptyIntel,
    }),
    false
  );

  // With explicit barePhoneCheck=true and zero corroborating evidence -> Unknown, <= 15 (no family alert)
  const isBareExplicit = isBareUnknownMobileCheck({
    source: "call",
    text: ingestContextLines,
    explicitBarePhoneCheck: true,
    hasAttachments: false,
    entities,
    rules,
    intel: emptyIntel,
  });
  assert.equal(isBareExplicit, true, "explicit barePhoneCheck must mark screened unknown mobile as Unknown");

  const hallucinatedAi = {
    aiScore: 92,
    verdict: "scam",
    title: { en: "Fake Scam", hi: "नकली", mr: "बनावट" },
    scamCategory: { en: "Scam", hi: "स्कैम", mr: "फसवणूक" },
    ruleSignals: [],
    explanation: { en: "Fake panic", hi: "नकली", mr: "बनावट" },
    recommendedActions: [],
    followUpQuestions: { en: [], hi: [], mr: [] },
    usedFallback: false,
    provider: "gemini-mock",
  };
  const fusedUnknown = fuseRiskSignals({
    rules,
    intel: emptyIntel,
    ai: hallucinatedAi,
    bareUnknownPhone: isBareExplicit,
  });
  assert.ok(fusedUnknown.finalScore <= 15);
  assert.equal(fusedUnknown.riskLevel, "low");

  // Reported scam number with explicit barePhoneCheck=true MUST STILL be flagged critical
  const scamIntel = {
    ...emptyIntel,
    scamNumberMatch: {
      id: "ingest-scam-1",
      phoneNumber: "+91 98765 43210",
      category: "Digital Arrest Scam",
      seriesType: "10-digit-mobile",
      riskLevel: "critical",
      reportCount: 12,
      notes: "reported",
      isVerifiedScam: true,
    },
    intelScore: 60,
    hardFloor: 86,
  };
  assert.equal(
    isBareUnknownMobileCheck({
      source: "call",
      text: ingestContextLines,
      explicitBarePhoneCheck: true,
      hasAttachments: false,
      entities,
      rules,
      intel: scamIntel,
    }),
    false,
    "reported scam number MUST override barePhoneCheck and stay flagged"
  );
  const scamVerdict = buildDeterministicFallbackVerdict({
    source: "call",
    rules,
    intel: scamIntel,
    entities,
    bareUnknownPhone: false,
  });
  const fusedScam = fuseRiskSignals({
    rules,
    intel: scamIntel,
    ai: scamVerdict,
    bareUnknownPhone: false,
  });
  assert.ok(fusedScam.finalScore >= 86);
  assert.equal(fusedScam.riskLevel, "critical");

  // Verify ingest route passes explicit barePhoneCheck and returns isUnknownCaller
  const ingestSrc = read("src/app/api/ingest/call/route.ts");
  assert.ok(ingestSrc.includes("barePhoneCheck"));
  assert.ok(ingestSrc.includes("isUnknownCaller: Boolean(analysis.isUnknownCaller)"));
  console.log("[PASS] POST /api/ingest/call uses explicit barePhoneCheck: unknown -> Unknown (<=15, no family alert), reported scam -> critical");
}

// 11. /api/ingest/call with normal callerName stays Unknown (no family alert); suspicious names, scam text & reported numbers still flag
{
  const makeIngestContext = (phone, callerName, extraText = "") =>
    [
      `Incoming call screened on Android device: ${phone}`,
      callerName ? `Caller display: ${callerName}` : "",
      "Number series: Standard Personal Mobile Number (+91)",
      extraText,
    ]
      .filter(Boolean)
      .join("\n");

  const hallucinatedAi = {
    aiScore: 95,
    verdict: "scam",
    title: { en: "Fake AI Panic", hi: "नकली", mr: "बनावट" },
    scamCategory: { en: "Scam", hi: "स्कैम", mr: "फसवणूक" },
    ruleSignals: [],
    explanation: { en: "Fake panic", hi: "नकली", mr: "बनावट" },
    recommendedActions: [],
    followUpQuestions: { en: [], hi: [], mr: [] },
    usedFallback: false,
    provider: "gemini-mock",
  };

  // Normal caller names (including local/colony names) with no scam evidence MUST stay Unknown (<=15, no family alert)
  for (const normalName of [
    "Ramesh",
    "Anita Patel",
    "Police Colony Ramesh",
    "Ramesh Police Colony",
    "Bank Colony Suresh",
    "पोलीस कॉलनी रमेश",
    "पुलिस कॉलोनी रमेश",
  ]) {
    const text = makeIngestContext("9876543210", normalName);
    const entities = extractEntities(text, "9876543210");
    const rules = runDeterministicRules({ text, senderLabel: normalName, entities });
    assert.equal(rules.hits.length, 0, `normal name "${normalName}" must produce 0 rule hits, got ${rules.hits.map((h) => h.id).join(",")}`);
    const isBare = isBareUnknownMobileCheck({
      source: "call",
      text,
      explicitBarePhoneCheck: true,
      hasAttachments: false,
      entities,
      rules,
      intel: emptyIntel,
    });
    assert.equal(isBare, true, `normal callerName "${normalName}" must remain Unknown`);
    const fused = fuseRiskSignals({ rules, intel: emptyIntel, ai: hallucinatedAi, bareUnknownPhone: isBare });
    assert.ok(fused.finalScore <= 15, `expected <= 15 for "${normalName}", got ${fused.finalScore}`);
    assert.equal(fused.riskLevel, "low");
  }

  // Harmless body messages containing a 10-digit number and authority/bank words MUST NOT be flagged
  for (const benignMsg of [
    "Your passport police verification is scheduled tomorrow. Contact officer at 9876543210",
    "Reminder: file your income tax return before July 31. Call CA 9876543210",
    "Your genuine HDFC Bank verification appointment is at 3 PM. Branch manager 9876543210",
  ]) {
    const entities = extractEntities(benignMsg, "9876543210");
    const rules = runDeterministicRules({ text: benignMsg, entities });
    assert.equal(
      rules.hits.length,
      0,
      `harmless message must produce 0 rule hits: "${benignMsg}" -> ${rules.hits.map((h) => h.id).join(",")}`
    );
  }

  // Suspicious caller names in EN, HI & MR claiming police / bank support MUST still be flagged (NOT Unknown)
  for (const suspicious of [
    { name: "Police", minScore: 45 },
    { name: "Mumbai Police Cyber Cell", minScore: 45 },
    { name: "HDFC Bank Support", minScore: 72 },
    { name: "Bank Support", minScore: 72 },
    { name: "पुलिस", minScore: 45 },
    { name: "पुलिस अधिकारी", minScore: 45 },
    { name: "बैंक सपोर्ट", minScore: 72 },
    { name: "HDFC बैंक सपोर्ट", minScore: 72 },
    { name: "पोलीस", minScore: 45 },
    { name: "पोलीस अधिकारी", minScore: 45 },
    { name: "बँक सपोर्ट", minScore: 72 },
    { name: "SBI कस्टमर केअर", minScore: 72 },
  ]) {
    const text = makeIngestContext("9876543210", suspicious.name);
    const entities = extractEntities(text, "9876543210");
    const rules = runDeterministicRules({ text, senderLabel: suspicious.name, entities });
    const isBare = isBareUnknownMobileCheck({
      source: "call",
      text,
      explicitBarePhoneCheck: true,
      hasAttachments: false,
      entities,
      rules,
      intel: emptyIntel,
    });
    assert.equal(isBare, false, `suspicious callerName "${suspicious.name}" must NOT be Unknown`);
    const verdict = buildDeterministicFallbackVerdict({
      source: "call",
      rules,
      intel: emptyIntel,
      entities,
      bareUnknownPhone: false,
    });
    const fused = fuseRiskSignals({ rules, intel: emptyIntel, ai: verdict, bareUnknownPhone: false });
    assert.ok(
      fused.finalScore >= suspicious.minScore,
      `expected >= ${suspicious.minScore} for "${suspicious.name}", got ${fused.finalScore}`
    );
  }

  // Normal callerName + reported scam directory hit MUST still be flagged critical
  {
    const text = makeIngestContext("9876543210", "Ramesh");
    const entities = extractEntities(text, "9876543210");
    const rules = runDeterministicRules({ text, senderLabel: "Ramesh", entities });
    const scamIntel = {
      ...emptyIntel,
      scamNumberMatch: {
        id: "scam-named-1",
        phoneNumber: "+91 98765 43210",
        category: "Fake Bank KYC",
        seriesType: "10-digit-mobile",
        riskLevel: "critical",
        reportCount: 8,
        notes: "reported",
        isVerifiedScam: true,
      },
      intelScore: 60,
      hardFloor: 86,
    };
    const isBare = isBareUnknownMobileCheck({
      source: "call",
      text,
      explicitBarePhoneCheck: true,
      hasAttachments: false,
      entities,
      rules,
      intel: scamIntel,
    });
    assert.equal(isBare, false);
    const verdict = buildDeterministicFallbackVerdict({
      source: "call",
      rules,
      intel: scamIntel,
      entities,
      bareUnknownPhone: false,
    });
    const fused = fuseRiskSignals({ rules, intel: scamIntel, ai: verdict, bareUnknownPhone: false });
    assert.ok(fused.finalScore >= 86);
    assert.equal(fused.riskLevel, "critical");
  }

  // Normal callerName + real scam messages (OTP, payment, threats, app-install) MUST still be flagged
  for (const scamExtra of [
    { msg: "Share your OTP immediately to avoid block", minScore: 72 },
    { msg: "Install AnyDesk now or your SIM will be blocked", minScore: 75 },
    { msg: "Your electricity will be disconnected tonight at 9:30 PM", minScore: 65 },
    { msg: "Digital arrest warrant issued, pay Rs 50,000 for verification", minScore: 82 },
  ]) {
    const text = makeIngestContext("9876543210", "Ramesh", scamExtra.msg);
    const entities = extractEntities(text, "9876543210");
    const rules = runDeterministicRules({ text, senderLabel: "Ramesh", entities });
    const isBare = isBareUnknownMobileCheck({
      source: "call",
      text,
      explicitBarePhoneCheck: true,
      hasAttachments: false,
      entities,
      rules,
      intel: emptyIntel,
    });
    assert.equal(isBare, false, `real scam must NOT be Unknown: ${scamExtra.msg}`);
    const verdict = buildDeterministicFallbackVerdict({
      source: "call",
      rules,
      intel: emptyIntel,
      entities,
      bareUnknownPhone: false,
    });
    const fused = fuseRiskSignals({ rules, intel: emptyIntel, ai: verdict, bareUnknownPhone: false });
    assert.ok(fused.finalScore >= scamExtra.minScore, `expected >= ${scamExtra.minScore} for "${scamExtra.msg}", got ${fused.finalScore}`);
  }

  const ingestSrc = read("src/app/api/ingest/call/route.ts");
  assert.ok(
    ingestSrc.includes("const barePhoneCheck = !body.matchedCategory?.trim();"),
    "/api/ingest/call must not drop barePhoneCheck just because callerName is present"
  );
  console.log("[PASS] harmless names & messages stay Unknown/0-hits; EN/HI/MR police/bank-support names, scams & reported numbers flag");
}

console.log("\nALL 11 BARE-MOBILE UNKNOWN TESTS PASSED!");
