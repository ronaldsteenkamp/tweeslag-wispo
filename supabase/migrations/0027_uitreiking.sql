-- Tweeslag Wispo · Prijsuitreiking in de terugbus
-- Uitvoeren: Supabase → SQL Editor → New query → plak dit bestand → Run (na 0026). Mag vaker.
--
-- De VakanCie (beheerder of redactie) klikt de uitreiking door; op alle telefoons die het scherm
-- open hebben verschijnt dan tegelijk dezelfde stap (Realtime, met elke 10 seconden een vangnet).
-- Er is één rij: de stap waar de uitreiking nu is (0 = nog niet begonnen).
--
-- De app werkt ook zonder deze migratie: dan klikt iedereen de uitreiking zelf door.

create table if not exists public.uitreiking (
  id integer primary key default 1 check (id = 1),
  stap integer not null default 0 check (stap between 0 and 100),
  bijgewerkt timestamptz not null default now()
);

insert into public.uitreiking (id, stap) values (1, 0) on conflict (id) do nothing;

alter table public.uitreiking enable row level security;

-- Iedereen met de app (ook anonieme apparaten) mag de stap lezen; schrijven alleen via uitreiking_zet()
drop policy if exists "uitreiking lezen" on public.uitreiking;
create policy "uitreiking lezen" on public.uitreiking for select to authenticated using (true);

create or replace function public.uitreiking_zet(p_stap integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_beheerder() or public.is_redactie()) then
    raise exception 'geen_beheerder';
  end if;
  update public.uitreiking
  set stap = greatest(0, least(100, p_stap)), bijgewerkt = now()
  where id = 1;
  return greatest(0, least(100, p_stap));
end;
$$;

revoke all on function public.uitreiking_zet(integer) from public;
grant execute on function public.uitreiking_zet(integer) to authenticated;

-- Realtime: wijzigingen van de stap meteen naar alle telefoons
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'uitreiking'
     ) then
    alter publication supabase_realtime add table public.uitreiking;
  end if;
end;
$$;
