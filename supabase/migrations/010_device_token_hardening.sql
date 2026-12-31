-- =============================================================================
-- Dekh-Rekh Migration 010: Hardened Device Pairing & Hashed Bearer Tokens
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- Adds SHA-256 token hashing for high-entropy companion bearer tokens,
-- 15-minute pairing code expiry, pairing timestamp, and failed-attempt count.
-- =============================================================================

alter table public.device_tokens
  add column if not exists token_hash text,
  add column if not exists pairing_expires_at timestamptz,
  add column if not exists paired_at timestamptz,
  add column if not exists failed_attempts integer not null default 0;

create unique index if not exists idx_device_tokens_token_hash
  on public.device_tokens(token_hash)
  where token_hash is not null;
