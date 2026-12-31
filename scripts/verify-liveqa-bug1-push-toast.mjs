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

const { resolvePushRecipientIds } = await import("@/lib/pushDispatcher");
const { buildShareResultToast, getFamilySharingState } = await import(
  "@/lib/familySharing"
);

// 1. Both link directions strictly honor owner's sharing flag and exclude paused/pending/revoked/non-recipient accounts
{
  const links = [
    {
      requester_id: "son",
      member_id: "father",
      status: "active",
      requester_shares: false, // default on invite: son does NOT share to father
      member_shares: true, // father DOES share to son
    },
    {
      requester_id: "son",
      member_id: "mother",
      status: "active",
      requester_shares: true, // son DOES share to mother
      member_shares: false, // mother paused sharing to son
    },
    {
      requester_id: "son",
      member_id: "pending-user",
      status: "pending",
      requester_shares: true,
      member_shares: true,
    },
    {
      requester_id: "son",
      member_id: "revoked-user",
      status: "revoked",
      requester_shares: true,
      member_shares: true,
    },
    {
      requester_id: "stranger-a",
      member_id: "stranger-b",
      status: "active",
      requester_shares: true,
      member_shares: true,
    },
  ];

  // Direction A: owner = requester ("son")
  const sonRes = resolvePushRecipientIds({
    ownerUserId: "son",
    shouldNotifyFamily: true,
    links,
  });
  assert.deepEqual(sonRes.familyRecipientIds, ["mother"]);
  assert.deepEqual(sonRes.recipientIds.sort(), ["mother", "son"]);

  // Direction B: owner = member ("father", sharing active)
  const fatherRes = resolvePushRecipientIds({
    ownerUserId: "father",
    shouldNotifyFamily: true,
    links,
  });
  assert.deepEqual(fatherRes.familyRecipientIds, ["son"]);
  assert.deepEqual(fatherRes.recipientIds.sort(), ["father", "son"]);

  // Direction B: owner = member ("mother", sharing paused)
  const motherRes = resolvePushRecipientIds({
    ownerUserId: "mother",
    shouldNotifyFamily: true,
    links,
  });
  assert.deepEqual(motherRes.familyRecipientIds, []);
  assert.deepEqual(motherRes.recipientIds, ["mother"]);

  // Low-risk / shouldNotifyFamily=false never adds peers
  const lowRes = resolvePushRecipientIds({
    ownerUserId: "father",
    shouldNotifyFamily: false,
    links,
  });
  assert.deepEqual(lowRes.familyRecipientIds, []);
  assert.deepEqual(lowRes.recipientIds, ["father"]);
  console.log("[PASS] resolvePushRecipientIds excludes paused, pending, revoked, and unrelated accounts in both directions");
}

// 2. getFamilySharingState distinguishes active, paused, and no family linked
assert.equal(getFamilySharingState([]), "no_family_linked");
assert.equal(
  getFamilySharingState([{ isSelf: true, status: "active", iShareWithThem: true }]),
  "no_family_linked"
);
assert.equal(
  getFamilySharingState([
    { isSelf: true, status: "active", iShareWithThem: true },
    { isSelf: false, status: "active", iShareWithThem: false },
  ]),
  "sharing_paused"
);
assert.equal(
  getFamilySharingState([
    { isSelf: true, status: "active", iShareWithThem: true },
    { isSelf: false, status: "active", iShareWithThem: true },
  ]),
  "sharing_active"
);
console.log("[PASS] getFamilySharingState separates sharing_active, sharing_paused, and no_family_linked");

// 3. Toast never counts owner's own device pop-ups as "Shared with family"
{
  const noLinkToast = buildShareResultToast({
    sharingState: "no_family_linked",
    pushSummary: { sent: 3, ownerSent: 3, familySent: 0, familyRecipientsCount: 0 },
  });
  assert.ok(!/shared with family/i.test(noLinkToast), `must not claim shared with family: ${noLinkToast}`);
  assert.ok(noLinkToast.includes("no family linked") && noLinkToast.includes("3 pop-ups sent to your own devices"));

  const pausedToast = buildShareResultToast({
    sharingState: "sharing_paused",
    pushSummary: { sent: 3, ownerSent: 3, familySent: 0, familyRecipientsCount: 0 },
  });
  assert.ok(!/shared with family/i.test(pausedToast), `must not claim shared with family: ${pausedToast}`);
  assert.ok(pausedToast.includes("sharing is paused") && pausedToast.includes("3 pop-ups sent to your own devices"));

  const activeSentToast = buildShareResultToast({
    sharingState: "sharing_active",
    pushSummary: { sent: 3, ownerSent: 2, familySent: 1, familyRecipientsCount: 1 },
  });
  assert.equal(activeSentToast, "Shared with family (1 family alert pop-up sent).");

  const activeFeedOnlyToast = buildShareResultToast({
    sharingState: "sharing_active",
    pushSummary: { sent: 1, ownerSent: 1, familySent: 0, familyRecipientsCount: 1 },
  });
  assert.ok(activeFeedOnlyToast.includes("0 family pop-ups delivered"));
  console.log("[PASS] Share toast counts only real family deliveries and agrees with card state");
}

console.log("\nALL 3 LIVE-QA BUG-1 PUSH/TOAST TESTS PASSED!");
