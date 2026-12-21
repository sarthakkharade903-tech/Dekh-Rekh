-- =============================================================================
-- Migration 003: Directional Family Protection & Bidirectional Relation Labels
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

alter table public.family_links
  add column if not exists requester_relation text not null default 'Family';

-- Set new invites default requester_shares to false (Protector watches Protected
-- Member without automatically exposing Protector's personal alerts in reverse).
alter table public.family_links
  alter column requester_shares set default false;
