-- =============================================================================
-- Dekh-Rekh Phase 6 Schema: Gmail OAuth & Threat Intel Cache
-- Safe to run standalone in Supabase Dashboard -> SQL Editor
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Encrypted Gmail OAuth Connections (Strict owner-only RLS — never visible to linked family)
create table if not exists public.gmail_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  gmail_address text not null,
  encrypted_refresh_token text not null,
  last_history_id text,
  watch_expiration timestamptz,
  last_scanned_at timestamptz,
  last_scan_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_gmail_connections_updated_at on public.gmail_connections;
create trigger trg_gmail_connections_updated_at
  before update on public.gmail_connections
  for each row execute function public.set_updated_at();

alter table public.gmail_connections enable row level security;

drop policy if exists "gmail_connections_owner_only" on public.gmail_connections;
create policy "gmail_connections_owner_only"
  on public.gmail_connections for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 2. Scanned Email Deduplication Log (Stores ONLY message IDs & verdict — NEVER private email text)
create table if not exists public.scanned_email_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  gmail_message_id text not null,
  verdict text not null check (verdict in ('skipped_newsletter', 'analyzed_safe', 'flagged_threat', 'whitelist_safe')),
  created_at timestamptz not null default now(),
  unique (user_id, gmail_message_id)
);

create index if not exists idx_scanned_email_logs_user_created
  on public.scanned_email_logs (user_id, created_at desc);

alter table public.scanned_email_logs enable row level security;

drop policy if exists "scanned_email_logs_owner_only" on public.scanned_email_logs;
create policy "scanned_email_logs_owner_only"
  on public.scanned_email_logs for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 3. Permanent Threat-Intel API Cache (Conserves 100-request free AbstractAPI limits)
create table if not exists public.intel_cache (
  cache_key text primary key,
  entity_type text not null check (entity_type in ('phone', 'email_domain')),
  provider text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.intel_cache enable row level security;

drop policy if exists "intel_cache_read_authenticated" on public.intel_cache;
create policy "intel_cache_read_authenticated"
  on public.intel_cache for select
  to authenticated
  using (true);

-- Explicit Grants
grant select, insert, update, delete on table
  public.gmail_connections,
  public.scanned_email_logs
to authenticated, service_role;

grant select on table public.intel_cache to authenticated;
grant all on table public.intel_cache to service_role;
