-- =============================================================================
-- Dekh-Rekh Phase 2 Database Schema, Privacy RLS & Seed Data
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. PROFILES (Unified single account per user, auto-created on signup)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'hi', 'mr')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- -----------------------------------------------------------------------------
-- 2. FAMILY LINKS (Consent-based linking into a unified Family Circle)
-- -----------------------------------------------------------------------------
create table if not exists public.family_links (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid references public.profiles(id) on delete cascade,
  invited_email text,
  relation_label text not null default 'Family',
  requester_relation text not null default 'Family',
  invite_code text not null unique,
  requester_shares boolean not null default false,
  member_shares boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_family_links_requester on public.family_links(requester_id);
create index if not exists idx_family_links_member on public.family_links(member_id);
create index if not exists idx_family_links_invited_email on public.family_links(lower(invited_email));
create index if not exists idx_family_links_invite_code on public.family_links(invite_code);

alter table public.family_links enable row level security;

-- -----------------------------------------------------------------------------
-- 3. DEVICE TOKENS (6-digit pairing tokens for Phase 10 Android Kotlin bridge)
-- -----------------------------------------------------------------------------
create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pairing_code text not null unique,
  device_label text not null default 'Primary Android Phone',
  platform text not null default 'android' check (platform in ('android', 'web')),
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_device_tokens_user on public.device_tokens(user_id);

alter table public.device_tokens enable row level security;

-- -----------------------------------------------------------------------------
-- 4. THREAT EVENTS (Flagged alerts ONLY — never stores private ordinary chats)
-- -----------------------------------------------------------------------------
create table if not exists public.threat_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('message', 'call', 'email', 'qr')),
  title_i18n jsonb not null,
  flagged_snippet text not null,
  risk_score integer not null check (risk_score >= 0 and risk_score <= 100),
  risk_level text not null check (risk_level in ('low', 'medium', 'high', 'critical')),
  scam_category_i18n jsonb not null,
  rule_signals_i18n jsonb not null default '[]'::jsonb,
  explanation_i18n jsonb not null,
  recommended_actions_i18n jsonb not null default '[]'::jsonb,
  indicators jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'family_acknowledged', 'marked_safe', 'confirmed_scam')),
  family_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_threat_events_user_created on public.threat_events(user_id, created_at desc);

alter table public.threat_events enable row level security;

-- -----------------------------------------------------------------------------
-- 5. TRUSTED ENTITIES (User- & family-managed whitelist)
-- -----------------------------------------------------------------------------
create table if not exists public.trusted_entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null check (entity_type in ('sender', 'phone', 'domain', 'upi_id')),
  entity_value text not null,
  label text not null,
  added_by_id uuid references public.profiles(id) on delete set null,
  added_by_name text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_trusted_entities_user on public.trusted_entities(user_id);

alter table public.trusted_entities enable row level security;

-- -----------------------------------------------------------------------------
-- 6. SCAM NUMBERS DIRECTORY (Fraud caller reference & reports)
-- -----------------------------------------------------------------------------
create table if not exists public.scam_numbers (
  id uuid primary key default gen_random_uuid(),
  phone_number text not null unique,
  category text not null,
  series_type text not null default '10-digit-mobile',
  risk_level text not null default 'high' check (risk_level in ('low', 'medium', 'high', 'critical')),
  report_count integer not null default 1,
  notes text not null default '',
  is_verified_scam boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.scam_numbers enable row level security;

-- -----------------------------------------------------------------------------
-- 7. HELPER SECURITY DEFINER FUNCTIONS (Prevents RLS infinite recursion)
-- -----------------------------------------------------------------------------
create or replace function public.is_linked_profile(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    target_profile_id = auth.uid()
    or exists (
      select 1
      from public.family_links fl
      where fl.status in ('pending', 'active')
        and (
          (fl.requester_id = target_profile_id and (
            fl.member_id = auth.uid()
            or lower(fl.invited_email) = lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
          ))
          or
          (fl.member_id = target_profile_id and fl.requester_id = auth.uid())
        )
    );
$$;

create or replace function public.can_view_user_threats(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    target_user_id = auth.uid()
    or exists (
      select 1
      from public.family_links fl
      where fl.status = 'active'
        and (
          (fl.requester_id = target_user_id and fl.member_id = auth.uid() and fl.requester_shares = true)
          or
          (fl.member_id = target_user_id and fl.requester_id = auth.uid() and fl.member_shares = true)
        )
    );
$$;

create or replace function public.can_manage_user_whitelist(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    target_user_id = auth.uid()
    or exists (
      select 1
      from public.family_links fl
      where fl.status = 'active'
        and (
          (fl.requester_id = target_user_id and fl.member_id = auth.uid() and fl.requester_shares = true)
          or
          (fl.member_id = target_user_id and fl.requester_id = auth.uid() and fl.member_shares = true)
        )
    );
$$;

-- -----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY POLICIES
-- -----------------------------------------------------------------------------

-- profiles
drop policy if exists "profiles_select_own_or_linked" on public.profiles;
create policy "profiles_select_own_or_linked"
  on public.profiles for select
  to authenticated
  using (public.is_linked_profile(id));

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- family_links
drop policy if exists "family_links_select_involved" on public.family_links;
create policy "family_links_select_involved"
  on public.family_links for select
  to authenticated
  using (
    requester_id = auth.uid()
    or member_id = auth.uid()
    or (
      status = 'pending'
      and invited_email is not null
      and lower(invited_email) = lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
    )
  );

drop policy if exists "family_links_insert_requester" on public.family_links;
create policy "family_links_insert_requester"
  on public.family_links for insert
  to authenticated
  with check (requester_id = auth.uid());

drop policy if exists "family_links_update_involved" on public.family_links;
create policy "family_links_update_involved"
  on public.family_links for update
  to authenticated
  using (
    requester_id = auth.uid()
    or member_id = auth.uid()
    or (
      status = 'pending'
      and invited_email is not null
      and lower(invited_email) = lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
    )
  )
  with check (
    requester_id = auth.uid()
    or member_id = auth.uid()
  );

drop policy if exists "family_links_delete_involved" on public.family_links;
create policy "family_links_delete_involved"
  on public.family_links for delete
  to authenticated
  using (requester_id = auth.uid() or member_id = auth.uid());

-- device_tokens
drop policy if exists "device_tokens_own_all" on public.device_tokens;
create policy "device_tokens_own_all"
  on public.device_tokens for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- threat_events
drop policy if exists "threat_events_select_permitted" on public.threat_events;
create policy "threat_events_select_permitted"
  on public.threat_events for select
  to authenticated
  using (public.can_view_user_threats(user_id));

drop policy if exists "threat_events_insert_own" on public.threat_events;
create policy "threat_events_insert_own"
  on public.threat_events for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "threat_events_update_permitted" on public.threat_events;
create policy "threat_events_update_permitted"
  on public.threat_events for update
  to authenticated
  using (public.can_view_user_threats(user_id))
  with check (public.can_view_user_threats(user_id));

-- trusted_entities
drop policy if exists "trusted_entities_select_permitted" on public.trusted_entities;
create policy "trusted_entities_select_permitted"
  on public.trusted_entities for select
  to authenticated
  using (public.can_manage_user_whitelist(user_id));

drop policy if exists "trusted_entities_insert_permitted" on public.trusted_entities;
create policy "trusted_entities_insert_permitted"
  on public.trusted_entities for insert
  to authenticated
  with check (public.can_manage_user_whitelist(user_id));

drop policy if exists "trusted_entities_delete_permitted" on public.trusted_entities;
create policy "trusted_entities_delete_permitted"
  on public.trusted_entities for delete
  to authenticated
  using (public.can_manage_user_whitelist(user_id));

-- scam_numbers
drop policy if exists "scam_numbers_select_authenticated" on public.scam_numbers;
create policy "scam_numbers_select_authenticated"
  on public.scam_numbers for select
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 9. AUTO-PROFILE TRIGGER ON SUPABASE AUTH SIGNUP
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lang text;
begin
  v_lang := coalesce(new.raw_user_meta_data ->> 'preferred_lang', 'en');
  if v_lang not in ('en', 'hi', 'mr') then
    v_lang := 'en';
  end if;

  insert into public.profiles (id, full_name, email, preferred_lang)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'User'), '@', 1)),
    coalesce(new.email, ''),
    v_lang
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        preferred_lang = excluded.preferred_lang,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 10. SEED DATA: KNOWN SCAM CALLER DIRECTORY (Reference intelligence only)
-- -----------------------------------------------------------------------------
insert into public.scam_numbers (phone_number, category, series_type, risk_level, report_count, notes, is_verified_scam)
values
  ('+91 81092 34904', 'Digital Arrest / TRAI Impersonation', '10-digit-mobile', 'critical', 47, 'Reported impersonating TRAI / CBI officials claiming SIM deactivation.', true),
  ('+91 98204 00120', 'Fake Electricity Disconnection Officer', '10-digit-mobile', 'critical', 33, 'Used in utility disconnection SMS threats pushing malicious APK links.', true),
  ('+91 79001 44812', 'AnyDesk KYC Remote-Access Fraud', '10-digit-mobile', 'high', 21, 'Requests victims to install AnyDesk or TeamViewer for bank KYC updates.', true),
  ('+91 14088 12345', 'Unsolicited Promotional / Telemarketing', '140-promo-series', 'low', 12, 'TRAI 140 promotional telemarketing series.', false)
on conflict (phone_number) do nothing;

-- -----------------------------------------------------------------------------
-- 11. EXPLICIT GRANTS FOR SUPABASE API ROLES (authenticated & service_role)
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table
  public.profiles,
  public.family_links,
  public.device_tokens,
  public.threat_events,
  public.trusted_entities,
  public.scam_numbers
to authenticated, service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on function
  public.is_linked_profile(uuid),
  public.can_view_user_threats(uuid),
  public.can_manage_user_whitelist(uuid)
to authenticated, service_role;
