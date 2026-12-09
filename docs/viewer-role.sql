-- Viewer role: database side.  REVIEW BEFORE RUNNING - written without access to your Supabase project.
--
-- The app hides write controls for viewers and refuses their writes client-side, but that is only a
-- convenience: anyone can call Supabase directly with their login token. These policies make the database
-- enforce it. Run in the Supabase SQL editor, ideally on a test project first.

-- 1) Allow the new role value. Only needed if profiles.role has a CHECK constraint or enum.
--    Look first:  select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.profiles'::regclass;
--    Then, for a CHECK constraint (adjust the constraint name):
-- alter table public.profiles drop constraint profiles_role_check;
-- alter table public.profiles add constraint profiles_role_check
--   check (role in ('pending', 'staff', 'viewer', 'owner'));
--    For an enum type instead:  alter type <your_role_enum> add value if not exists 'viewer';

-- 2) Helper: the caller's role (security definer so it works inside policies without recursion).
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- 3) Per table: viewers (and owners/staff) can read; only owners/staff can write.
--    IMPORTANT: Postgres ORs permissive policies together. Any existing broader policy
--    (e.g. "authenticated can do everything") must be dropped, or viewers can still write.
--    List yours with:  select tablename, policyname, cmd, qual from pg_policies where schemaname = 'public';
do $$
declare t text;
begin
  foreach t in array array['accounts','expenses','sales','transfers','invoices','menu_categories','menu_items','menu_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using (public.app_role() in ('owner','staff','viewer'))$p$, t || '_read', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (public.app_role() in ('owner','staff')) with check (public.app_role() in ('owner','staff'))$p$, t || '_write', t);
  end loop;

  -- Owner-only data: owners read/write, viewers read.
  foreach t in array array['staff','payroll','bonus_ranges']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using (public.app_role() in ('owner','viewer'))$p$, t || '_read', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (public.app_role() = 'owner') with check (public.app_role() = 'owner')$p$, t || '_write', t);
  end loop;
end $$;

-- 4) profiles: everyone can read; users may update only their own email; only owners change roles.
--    (Do this carefully - a mistake here can lock owners out. Test with a second account.)
--    A column-level approach is safest: revoke update on profiles.role from authenticated and expose a
--    security-definer function set_user_role(target uuid, new_role text) that checks app_role() = 'owner'
--    and refuses to demote the last owner. The Settings page would then call that function.
