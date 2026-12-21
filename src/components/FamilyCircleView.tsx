"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

export function FamilyCircleView() {
  const {
    language,
    members,
    trustedEntities,
    inviteCode,
    addFamilyMember,
    toggleMemberConsent,
    removeFamilyMember,
    addTrustedEntity,
    removeTrustedEntity,
    resetDemoState,
  } = useUnityVault();

  const [memberName, setMemberName] = useState("");
  const [memberRelation, setMemberRelation] = useState("");
  const [memberEmail, setMemberEmail] = useState("");

  const [whitelistValue, setWhitelistValue] = useState("");
  const [whitelistLabel, setWhitelistLabel] = useState("");

  const selfMember = members.find((m) => m.isSelf) ?? members[0];
  const externalMembers = members.filter((m) => !m.isSelf);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-20 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>

        <button
          type="button"
          onClick={resetDemoState}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-xs font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{pickText(UI_COPY.resetDemoBtn, language)}</span>
        </button>
      </div>

      {/* Header */}
      <section className="rounded-3xl bg-indigo-brand p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-saffron-tint">
              <Users className="h-3.5 w-3.5 text-saffron-bright" />
              <span>{pickText(UI_COPY.accountAuthBadge, language)}</span>
            </span>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              {pickText(UI_COPY.familyPageTitle, language)}
            </h1>
            <p className="max-w-2xl text-sm text-indigo-100">
              {pickText(UI_COPY.familyPageSub, language)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 text-center sm:min-w-44">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
              <KeyRound className="h-3.5 w-3.5 text-saffron-bright" />
              <span>{pickText(UI_COPY.inviteCodeLabel, language)}</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-saffron-bright">
              {inviteCode}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Account + Add Member + Linked Members */}
        <div className="space-y-6 lg:col-span-7">
          {/* Your Individual Account */}
          <section className="rounded-3xl border border-border-warm bg-surface p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-indigo-brand">
                  {pickText(UI_COPY.accountCardTitle, language)}
                </h2>
                <p className="mt-1 text-sm font-bold text-ink">
                  {selfMember.name}
                </p>
                <p className="text-xs text-ink-secondary">{selfMember.email}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-tint px-3 py-1 text-xs font-bold text-indigo-brand">
                <ShieldCheck className="h-4 w-4 text-saffron-brand" />
                <span>{pickText(UI_COPY.youLabel, language)}</span>
              </span>
            </div>
          </section>

          {/* Add Family Member Form */}
          <section className="rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              <UserPlus className="h-5 w-5 text-saffron-brand" />
              <span>{pickText(UI_COPY.addMemberHeading, language)}</span>
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!memberName.trim()) return;
                addFamilyMember(memberName, memberRelation, memberEmail);
                setMemberName("");
                setMemberRelation("");
                setMemberEmail("");
              }}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder={pickText(
                  UI_COPY.addMemberNamePlaceholder,
                  language
                )}
                className="h-11 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none sm:col-span-2"
              />
              <input
                type="text"
                value={memberRelation}
                onChange={(e) => setMemberRelation(e.target.value)}
                placeholder={pickText(
                  UI_COPY.addMemberRelationPlaceholder,
                  language
                )}
                className="h-11 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
              <input
                type="text"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder={pickText(
                  UI_COPY.addMemberEmailPlaceholder,
                  language
                )}
                className="h-11 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white hover:bg-indigo-soft sm:col-span-2"
              >
                <Plus className="h-4 w-4" />
                <span>{pickText(UI_COPY.addMemberBtn, language)}</span>
              </button>
            </form>
          </section>

          {/* Linked Family Members */}
          <section className="space-y-3 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-base font-extrabold text-indigo-brand">
              {pickText(UI_COPY.linkedMembersHeading, language)} (
              {externalMembers.length})
            </h2>

            {externalMembers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-warm bg-canvas p-4 text-sm text-ink-secondary">
                {pickText(UI_COPY.noLinkedMembersNote, language)}
              </div>
            ) : (
              <div className="space-y-2.5">
                {externalMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-warm bg-canvas p-4"
                  >
                    <div>
                      <div className="text-sm font-bold text-ink">
                        {member.name}{" "}
                        <span className="font-normal text-ink-secondary">
                          ({pickText(member.relation, language)})
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted">
                        {member.email}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleMemberConsent(member.id)}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          member.consentActive
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        <Lock className="h-3 w-3" />
                        <span>
                          {member.consentActive
                            ? pickText(UI_COPY.consentActiveLabel, language)
                            : pickText(UI_COPY.consentPausedLabel, language)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => removeFamilyMember(member.id)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        {pickText(UI_COPY.removeMemberBtn, language)}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Trusted Whitelist */}
        <aside className="lg:col-span-5">
          <div className="rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-base font-extrabold text-indigo-brand">
              {pickText(UI_COPY.whitelistHeading, language)}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              {pickText(UI_COPY.whitelistDesc, language)}
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!whitelistValue.trim()) return;
                addTrustedEntity({
                  entityType: whitelistValue.includes("@")
                    ? "upi_id"
                    : whitelistValue.startsWith("+")
                      ? "phone"
                      : "sender",
                  value: whitelistValue.trim(),
                  label: whitelistLabel.trim() || "Verified Contact",
                  addedBy: selfMember.name,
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
                    onClick={() => removeTrustedEntity(entity.id)}
                    aria-label={`Remove ${entity.value}`}
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
