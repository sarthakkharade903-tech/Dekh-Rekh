-- =============================================================================
-- Dekh-Rekh Phase 4 Migration: Web Push Subscriptions, Optional Phone & Realtime
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- 1. Optional phone number on profiles (for 1-tap "Call Family" on alerts)
alter table public.profiles
  add column if not exists phone text not null default '';

-- 2. Web Push Subscriptions (OS laptop pop-ups + Android browser push banners)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_own_all" on public.push_subscriptions;
create policy "push_subscriptions_own_all"
  on public.push_subscriptions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on table public.push_subscriptions
  to authenticated, service_role;

-- 3. Enable Supabase Realtime on threat_events so linked dashboards update live
alter table public.threat_events replica identity full;

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'threat_events'
  ) then
    alter publication supabase_realtime add table public.threat_events;
  end if;
end $$;
