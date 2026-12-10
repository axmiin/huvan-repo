-- Business profile (Settings > Business). REVIEW BEFORE RUNNING. Run in the Supabase SQL editor.
-- One row (id = 1). The app falls back to built-in defaults until a row exists.

create table if not exists public.business_profile (
  id             int primary key default 1 check (id = 1),
  business_name  text,
  phone          text,
  email          text,
  address        text,
  signatory      text,
  signatory_position text,
  account_name   text,
  account_number text,
  updated_at     timestamptz default now()
);

-- Already created the table earlier? This adds the newer column (safe to run repeatedly).
alter table public.business_profile add column if not exists signatory_position text;

alter table public.business_profile enable row level security;

-- Everyone signed in can read it (invoices and payslips need it).
drop policy if exists business_profile_read on public.business_profile;
create policy business_profile_read on public.business_profile for select to authenticated using (true);

-- Only owners can change it.
drop policy if exists business_profile_write on public.business_profile;
create policy business_profile_write on public.business_profile for all to authenticated
  using      (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));

-- Seed with the values that were hardcoded before.
insert into public.business_profile (id, business_name, phone, email, address, signatory, signatory_position, account_name, account_number)
values (1, 'Huvan Café', '+960 9977314 / +960 7718858', 'huvancafe@gmail.com',
        E'Sh. Funadhoo, Riyal\nRepublic of Maldives', 'Ali Azeem', 'Manager', 'Huvan Café', '7770000157347')
on conflict (id) do nothing;
