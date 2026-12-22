-- =============================================================================
-- Dekh-Rekh Phase 5 Migration: Safety Bot 4-Portal Timeline Memory Persistence
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

create table if not exists public.safety_bot_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'bot')),
  content text not null,
  portal_source text check (portal_source in ('message', 'call', 'email', 'qr', 'general')),
  threat_id uuid references public.threat_events(id) on delete set null,
  provider text not null default 'gemini-3.5-flash-lite',
  created_at timestamptz not null default now()
);

create index if not exists idx_safety_bot_messages_user_created
  on public.safety_bot_messages(user_id, created_at desc);

alter table public.safety_bot_messages enable row level security;

drop policy if exists "safety_bot_messages_own_all" on public.safety_bot_messages;
create policy "safety_bot_messages_own_all"
  on public.safety_bot_messages for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on table public.safety_bot_messages
  to authenticated, service_role;
