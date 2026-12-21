"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  type InvitePreviewData,
  useUnityVault,
} from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

const TARGET_RELATIONS = [
  "Father",
  "Mother",
  "Son",
  "Daughter",
  "Spouse",
  "Grandparent",
];

export function FamilyCircleView() {
  const {
    loading,
    profile,
    language,
    members,
    pendingIncoming,
    trustedEntities,
    deviceTokens,
    createFamilyInvite,
    acceptFamilyInvite,
    toggleMySharing,
    declineIncomingInvite,
    removeFamilyLink,
    addTrustedEntity,
    removeTrustedEntity,
    generateDeviceToken,
    deleteDeviceToken,
  } = useUnityVault();

  const [relationLabel, setRelationLabel] = useState("Father");
  const [invitedEmail, setInvitedEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);

  const [consentPreview, setConsentPreview] =
    useState<InvitePreviewData | null>(null);
  const [shareMyThreats, setShareMyThreats] = useState(true);
  const [approvingConsent, setApprovingConsent] = useState(false);

  const [whitelistValue, setWhitelistValue] = useState("");
  const [whitelistLabel, setWhitelistLabel] = useState("");
  const [deviceLabel, setDeviceLabel] = useState("");

  const externalLinks = members.filter((m) => !m.isSelf);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-20 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>
      </div>

      {/* Header */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-brand via-indigo-brand to-indigo-soft p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-saffron-tint">
              <Users className="h-3.5 w-3.5 text-saffron-bright" />
              <span>{pickText(UI_COPY.accountCardTitle, language)}</span>
            </span>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              {pickText(UI_COPY.familyPageTitle, language)}
            </h1>
            <p className="max-w-2xl text-sm text-indigo-100">
              {pickText(UI_COPY.familyPageSub, language)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs sm:min-w-60">
            {loading || !profile ? (
              <div className="space-y-2">
                <div className="h-4 w-28 animate-pulse rounded bg-white/25" />
                <div className="h-3 w-44 animate-pulse rounded bg-white/15" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 text-xs font-bold text-saffron-bright">
                  <ShieldCheck className="h-4 w-4" />
                  <span>{profile.fullName}</span>
                </div>
                <div className="mt-1 truncate text-xs text-indigo-100">
                  {profile.email}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Incoming Requests Waiting for Legal Consent */}
      {pendingIncoming.length > 0 && (
        <section className="space-y-3 rounded-3xl border-2 border-saffron-brand bg-saffron-tint/40 p-6 shadow-sm">
          <h2 className="text-base font-extrabold text-amber-950">
            {pickText(UI_COPY.incomingInvitesHeading, language)} (
            {pendingIncoming.length})
          </h2>
          <div className="space-y-2.5">
            {pendingIncoming.map((inv) => (
              <div
                key={inv.linkId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-surface p-4"
              >
                <div>
                  <div className="text-sm font-bold text-ink">
                    {inv.requesterName}{" "}
                    <span className="font-normal text-ink-secondary">
                      ({inv.requesterEmail})
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-indigo-brand">
                    {inv.relationLabel}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShareMyThreats(true);
                      setConsentPreview({
                        linkId: inv.linkId,
                        requesterId: inv.requesterId,
                        requesterName: inv.requesterName,
                        requesterEmail: inv.requesterEmail,
                        relationLabel: inv.relationLabel,
                      });
                    }}
                    className="rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft"
                  >
                    {pickText(UI_COPY.previewInviteBtn, language)}
                  </button>
                  <button
                    type="button"
                    onClick={() => void declineIncomingInvite(inv.linkId)}
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    {pickText(UI_COPY.declineInviteBtn, language)}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Clean Invite Form + Family Links */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              <UserPlus className="h-5 w-5 text-saffron-brand" />
              <span>{pickText(UI_COPY.inviteCodeHeading, language)}</span>
            </h2>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!invitedEmail.trim()) return;
                setSendingInvite(true);
                const ok = await createFamilyInvite(
                  relationLabel.trim() || "Family",
                  invitedEmail.trim()
                );
                setSendingInvite(false);
                if (ok) {
                  setInvitedEmail("");
                }
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary">
                  {pickText(UI_COPY.inviteRelationLabel, language)}
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {TARGET_RELATIONS.map((rel) => (
                    <button
                      key={rel}
                      type="button"
                      onClick={() => setRelationLabel(rel)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                        relationLabel === rel
                          ? "bg-indigo-brand text-white"
                          : "border border-border-warm bg-canvas text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {rel}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={relationLabel}
                  onChange={(e) => setRelationLabel(e.target.value)}
                  placeholder={pickText(
                    UI_COPY.addMemberRelationPlaceholder,
                    language
                  )}
                  className="h-11 w-full rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-email-input"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
                >
                  {pickText(UI_COPY.inviteEmailLabel, language)}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
                  <input
                    id="invite-email-input"
                    type="email"
                    required
                    value={invitedEmail}
                    onChange={(e) => setInvitedEmail(e.target.value)}
                    placeholder={pickText(
                      UI_COPY.addMemberEmailPlaceholder,
                      language
                    )}
                    className="h-11 w-full rounded-xl border border-border-warm bg-canvas pr-4 pl-10 text-sm text-ink focus:border-indigo-brand focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={sendingInvite || !invitedEmail.trim()}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>
                  {sendingInvite
                    ? "..."
                    : pickText(UI_COPY.createInviteBtn, language)}
                </span>
              </button>
            </form>
          </section>

          {/* Active & Pending Family Links */}
          <section className="space-y-3 rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
            <h2 className="text-base font-extrabold text-indigo-brand">
              {pickText(UI_COPY.linkedMembersHeading, language)} (
              {externalLinks.length})
            </h2>

            {externalLinks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-warm bg-canvas p-4 text-sm text-ink-secondary">
                {pickText(UI_COPY.noLinkedMembersNote, language)}
              </div>
            ) : (
              <div className="space-y-3">
                {externalLinks.map((member) => (
                  <div
                    key={member.linkId || member.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border-warm bg-canvas p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="text-sm font-bold text-ink">
                        {member.name}{" "}
                        <span className="font-normal text-ink-secondary">
                          ({member.relation})
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted">
                        {member.email}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {member.status === "pending" ? (
                          <span className="inline-flex items-center rounded-full bg-saffron-tint px-2.5 py-0.5 text-[11px] font-bold text-amber-950">
                            {pickText(UI_COPY.pendingOutgoingLabel, language)}
                          </span>
                        ) : (
                          <>
                            {member.consentActive && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold text-indigo-brand">
                                <ShieldCheck className="h-3 w-3" />
                                {pickText(
                                  UI_COPY.statusMonitoringLabel,
                                  language
                                )}
                              </span>
                            )}
                            {member.iShareWithThem ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                <Lock className="h-3 w-3" />
                                {pickText(
                                  UI_COPY.statusSharingOnLabel,
                                  language
                                )}
                              </span>
                            ) : (
                              !member.consentActive && (
                                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                  {pickText(
                                    UI_COPY.statusSharingPausedLabel,
                                    language
                                  )}
                                </span>
                              )
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {member.status === "active" &&
                        member.linkId &&
                        (!member.isRequester || member.iShareWithThem) && (
                          <button
                            type="button"
                            onClick={() =>
                              void toggleMySharing(
                                member.linkId!,
                                !member.iShareWithThem
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-border-warm bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:bg-subtle"
                          >
                            {member.iShareWithThem ? (
                              <>
                                <PauseCircle className="h-3.5 w-3.5 text-amber-700" />
                                <span>
                                  {pickText(UI_COPY.pauseSharingBtn, language)}
                                </span>
                              </>
                            ) : (
                              <>
                                <PlayCircle className="h-3.5 w-3.5 text-emerald-700" />
                                <span>
                                  {pickText(UI_COPY.resumeSharingBtn, language)}
                                </span>
                              </>
                            )}
                          </button>
                        )}

                      {member.linkId && (
                        <button
                          type="button"
                          onClick={() => void removeFamilyLink(member.linkId!)}
                          className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                        >
                          {member.status === "pending"
                            ? pickText(UI_COPY.cancelInviteBtn, language)
                            : pickText(UI_COPY.removeMemberBtn, language)}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Trusted Whitelist + Android Device Pairing */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
            <h2 className="text-base font-extrabold text-indigo-brand">
              {pickText(UI_COPY.whitelistHeading, language)}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              {pickText(UI_COPY.whitelistDesc, language)}
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!whitelistValue.trim()) return;
                await addTrustedEntity({
                  value: whitelistValue.trim(),
                  label: whitelistLabel.trim() || "Verified Contact",
                });
                setWhitelistValue("");
                setWhitelistLabel("");
              }}
              className="mt-4 space-y-2.5"
            >
              <input
                type="text"
                value={whitelistValue}
                onChange={(e) => setWhitelistValue(e.target.value)}
                placeholder={pickText(
                  UI_COPY.whitelistValuePlaceholder,
                  language
                )}
                className="h-10 w-full rounded-xl border border-border-warm bg-canvas px-3 text-xs text-ink focus:border-indigo-brand focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={whitelistLabel}
                  onChange={(e) => setWhitelistLabel(e.target.value)}
                  placeholder={pickText(
                    UI_COPY.whitelistLabelPlaceholder,
                    language
                  )}
                  className="h-10 flex-1 rounded-xl border border-border-warm bg-canvas px-3 text-xs text-ink focus:border-indigo-brand focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-1 rounded-xl bg-indigo-brand px-4 text-xs font-bold text-white hover:bg-indigo-soft"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{pickText(UI_COPY.addWhitelistBtn, language)}</span>
                </button>
              </div>
            </form>

            {trustedEntities.length > 0 && (
              <ul className="mt-4 space-y-2">
                {trustedEntities.map((entity) => (
                  <li
                    key={entity.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-border-warm bg-canvas px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-bold text-ink">
                        {entity.value}
                      </div>
                      <div className="truncate text-[11px] text-ink-secondary">
                        {entity.label} • {entity.entityType}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeTrustedEntity(entity.id)}
                      aria-label={`Remove ${entity.value}`}
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              <Smartphone className="h-5 w-5 text-saffron-brand" />
              <span>{pickText(UI_COPY.devicePairingHeading, language)}</span>
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              {pickText(UI_COPY.devicePairingDesc, language)}
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await generateDeviceToken(deviceLabel || undefined);
                setDeviceLabel("");
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                placeholder="Phone label (e.g. Android Phone)"
                className="h-10 flex-1 rounded-xl border border-border-warm bg-canvas px-3 text-xs text-ink focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1 rounded-xl bg-indigo-brand px-3.5 text-xs font-bold text-white hover:bg-indigo-soft"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{pickText(UI_COPY.generateDeviceBtn, language)}</span>
              </button>
            </form>

            {deviceTokens.length > 0 && (
              <ul className="mt-4 space-y-2">
                {deviceTokens.map((dt) => (
                  <li
                    key={dt.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-border-warm bg-canvas px-3.5 py-2.5"
                  >
                    <div>
                      <div className="font-mono text-sm font-extrabold text-indigo-brand">
                        {dt.pairingCode}
                      </div>
                      <div className="text-[11px] text-ink-secondary">
                        {dt.deviceLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteDeviceToken(dt.id)}
                      aria-label="Revoke device token"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Legal Consent & Privacy Disclosure Modal */}
      {consentPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-brand/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={pickText(UI_COPY.consentModalTitle, language)}
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-border-warm bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
                <Lock className="h-5 w-5 text-saffron-brand" />
                <span>{pickText(UI_COPY.consentModalTitle, language)}</span>
              </div>
              <button
                type="button"
                onClick={() => setConsentPreview(null)}
                aria-label={pickText(UI_COPY.closeLabel, language)}
                className="rounded-xl p-1 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-canvas p-4 text-sm">
              <div className="font-bold text-ink">
                {consentPreview.requesterName}
              </div>
              {consentPreview.requesterEmail && (
                <div className="text-xs text-ink-secondary">
                  {consentPreview.requesterEmail}
                </div>
              )}
              <div className="mt-1 text-xs font-semibold text-indigo-brand">
                {consentPreview.relationLabel}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-ink-secondary">
              {pickText(UI_COPY.consentModalBody, language)}
            </p>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-border-warm bg-canvas p-3.5 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={shareMyThreats}
                onChange={(e) => setShareMyThreats(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-indigo-brand"
              />
              <span>{pickText(UI_COPY.consentShareToggle, language)}</span>
            </label>

            <button
              type="button"
              disabled={approvingConsent || !shareMyThreats}
              onClick={async () => {
                setApprovingConsent(true);
                const ok = await acceptFamilyInvite(
                  consentPreview.linkId,
                  shareMyThreats
                );
                setApprovingConsent(false);
                if (ok) {
                  setConsentPreview(null);
                }
              }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-brand px-4 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4 text-saffron-bright" />
              <span>
                {approvingConsent
                  ? "..."
                  : pickText(UI_COPY.approveConsentBtn, language)}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
