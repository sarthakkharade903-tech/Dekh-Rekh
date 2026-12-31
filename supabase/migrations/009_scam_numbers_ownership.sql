-- =============================================================================
-- Dekh-Rekh Migration 009: Ownership Tracking for Community Scam Numbers
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- Tracks who submitted a community scam report so PATCH/DELETE only allow
-- the original reporter to edit/remove their own unverified entries.
-- Seeded/global rows keep created_by = NULL and remain read-only to users.
-- =============================================================================

alter table public.scam_numbers
  add column if not exists created_by uuid references public.profiles(id) on delete set null;

create index if not exists idx_scam_numbers_created_by
  on public.scam_numbers(created_by);
