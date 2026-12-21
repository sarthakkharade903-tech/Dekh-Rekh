-- =============================================================================
-- Quick Fix: Grant schema & table permissions to authenticated and service_role
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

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

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());
