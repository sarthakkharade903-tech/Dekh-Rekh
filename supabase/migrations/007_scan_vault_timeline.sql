-- =============================================================================
-- Dekh-Rekh Phase 8 Upgrade: Private Scan Vault Storage & Timeline Media History
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- 1. Extend threat_events with privacy scope, stored vault files, and AI summary
alter table public.threat_events
  add column if not exists is_private boolean not null default false,
  add column if not exists attachments jsonb not null default '[]'::jsonb,
  add column if not exists ai_context_summary text not null default '';

create index if not exists idx_threat_events_user_private_created
  on public.threat_events(user_id, is_private, created_at desc);

-- 2. Enforce private-scan isolation at PostgreSQL RLS layer:
--    * is_private = true  -> visible ONLY to the owner (never shared with family links)
--    * is_private = false -> visible to owner OR consented family protectors
drop policy if exists "threat_events_select_permitted" on public.threat_events;
create policy "threat_events_select_permitted"
  on public.threat_events for select
  to authenticated
  using (
    user_id = auth.uid()
    or (coalesce(is_private, false) = false and public.can_view_user_threats(user_id))
  );

drop policy if exists "threat_events_update_permitted" on public.threat_events;
create policy "threat_events_update_permitted"
  on public.threat_events for update
  to authenticated
  using (
    user_id = auth.uid()
    or (coalesce(is_private, false) = false and public.can_view_user_threats(user_id))
  )
  with check (
    user_id = auth.uid()
    or (coalesce(is_private, false) = false and public.can_view_user_threats(user_id))
  );

drop policy if exists "threat_events_delete_permitted" on public.threat_events;
create policy "threat_events_delete_permitted"
  on public.threat_events for delete
  to authenticated
  using (
    user_id = auth.uid()
    or (coalesce(is_private, false) = false and public.can_view_user_threats(user_id))
  );

-- 3. Provision private Supabase Storage bucket "scan-vault" (8 MB max per object)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'scan-vault',
  'scan-vault',
  false,
  8388608,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'audio/mpeg',
    'audio/wav',
    'audio/mp4',
    'audio/ogg',
    'audio/webm'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = 8388608,
      allowed_mime_types = excluded.allowed_mime_types;

-- Owner-only Storage object RLS policies (paths stored under "<user_id>/<file>")
drop policy if exists "scan_vault_select_own" on storage.objects;
create policy "scan_vault_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'scan-vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "scan_vault_insert_own" on storage.objects;
create policy "scan_vault_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'scan-vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "scan_vault_delete_own" on storage.objects;
create policy "scan_vault_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'scan-vault'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
