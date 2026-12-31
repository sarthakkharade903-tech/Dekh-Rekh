-- =============================================================================
-- Dekh-Rekh Migration 008: Realtime Family Links Sync
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- Enables live workspace refresh when a linked member pauses, resumes,
-- or revokes sharing while another account already has a tab open.
-- Note: Keeps default replica identity (PK only) so invite_code/invited_email
-- are not emitted in DELETE event payloads.
-- =============================================================================

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'family_links'
  ) then
    alter publication supabase_realtime add table public.family_links;
  end if;
end $$;
