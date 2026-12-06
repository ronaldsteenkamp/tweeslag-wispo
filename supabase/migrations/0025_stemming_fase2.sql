-- Tweeslag Wispo · Stemmen fase 2 (stembureau)
-- Uitvoeren: Supabase → SQL Editor → New query → plak dit bestand → Run (na 0024). Mag vaker.
--
-- 1. Samen onthullen. Na de sluitingstijd is de bus dicht en wordt er niet meer gestemd, maar de
--    uitslag per kandidaat komt pas als De VakanCie de bus opent (knop in Beheer: onthul()), zodat
--    de groep samen telt. Vangnet: 12 uur na sluiten (21:30 → 09:30 bij het ontbijt) gaat hij vanzelf open.
-- 2. Stem wijzigen. Tot de sluitingstijd kun je je biljet terughalen en een ander hokje kiezen.
-- 3. Stemmen zonder bereik. De app bewaart een stem die niet weg kon en stuurt hem later, met het
--    moment van de tik (p_getikt). Die telt als hij vóór de sluitingstijd was en binnen 30 minuten
--    na sluiten binnenkomt, zolang de bus nog niet open is.
-- 4. Voortgang per appartement. stemvoortgang(): hoeveel bewoners per appartement al stemden op
--    een open stemming. Alleen aantallen, nooit wie of op wie.
--
-- De app werkt ook zonder deze migratie (dan gelden de oude regels: uitslag bij sluiten, niet wijzigen).

-- ---------------------------------------------------------------------------
-- 1. Onthullen
-- ---------------------------------------------------------------------------
alter table public.stemmingen add column if not exists onthuld_op timestamptz;

-- Het moment dat de uitslag zichtbaar wordt
create or replace function public.stemming_onthulling(s public.stemmingen)
returns timestamptz
language sql
immutable
as $$
  select coalesce(s.onthuld_op, s.sluit + interval '12 hours');
$$;

-- De VakanCie opent de bus (beheerder of redactie). Kan pas na sluiten; nog een keer drukken mag.
create or replace function public.onthul(p_stemming text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.stemmingen%rowtype;
begin
  if not (public.is_beheerder() or public.is_redactie()) then
    raise exception 'geen_beheerder';
  end if;
  select * into v from public.stemmingen where id = p_stemming;
  if not found then
    raise exception 'onbekend';
  end if;
  if now() < v.sluit then
    raise exception 'nog_open';
  end if;
  update public.stemmingen
  -- Nooit later dan het vangnet: een bus die al open was, gaat niet weer dicht
  set onthuld_op = least(coalesce(onthuld_op, now()), now(), sluit + interval '12 hours')
  where id = p_stemming
  returning onthuld_op into v.onthuld_op;
  return v.onthuld_op;
end;
$$;

-- stemstand(): per stemming het aantal stemmen (kandidaat = null), en pas na de onthulling ook
-- het aantal per kandidaat. Extra kolom: wanneer de uitslag opengaat (of al open is).
drop function if exists public.stemstand();
create or replace function public.stemstand()
returns table (stemming_id text, kandidaat text, stemmen integer, onthulling timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, null::text, count(st.id)::integer, public.stemming_onthulling(s)
  from public.stemmingen s
  left join public.stemmen st on st.stemming_id = s.id
  group by s.id
  union all
  select st.stemming_id, st.kandidaat, count(*)::integer, public.stemming_onthulling(s)
  from public.stemmen st
  join public.stemmingen s on s.id = st.stemming_id
  where s.sluit <= now() and public.stemming_onthulling(s) <= now()
  group by st.stemming_id, st.kandidaat, s.id;
$$;

-- ---------------------------------------------------------------------------
-- 2 + 3. stem(): wijzigen tot sluiten, en een late stem die vóór sluiten getikt is
-- Foutmeldingen: geen_naam, onbekend, nog_niet_open, gesloten, geen_kandidaat, niet_op_jezelf
-- ---------------------------------------------------------------------------
drop function if exists public.stem(text, text);
create or replace function public.stem(p_stemming text, p_kandidaat text, p_getikt timestamptz default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kiezer    text;
  v_stemming  public.stemmingen%rowtype;
  v_kandidaat text;
  v_moment    timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'niet ingelogd';
  end if;

  select naam into v_kiezer from public.deelnemers where user_id = auth.uid();
  if v_kiezer is null then
    raise exception 'geen_naam';
  end if;

  select * into v_stemming from public.stemmingen where id = p_stemming;
  if not found then
    raise exception 'onbekend';
  end if;

  -- Zonder bereik getikt: dat moment telt, als het geloofwaardig is (niet in de toekomst, en
  -- binnen 30 minuten na sluiten binnen, zolang de bus nog dicht is)
  if p_getikt is not null and p_getikt <= now() and p_getikt >= v_stemming.open
     and now() < v_stemming.sluit + interval '30 minutes'
     and now() < public.stemming_onthulling(v_stemming) then
    v_moment := p_getikt;
  end if;

  if v_moment < v_stemming.open then
    raise exception 'nog_niet_open';
  end if;
  if v_moment >= v_stemming.sluit then
    raise exception 'gesloten';
  end if;

  select k into v_kandidaat
  from unnest(v_stemming.kandidaten) as k
  where lower(k) = lower(trim(p_kandidaat))
  limit 1;
  if v_kandidaat is null then
    raise exception 'geen_kandidaat';
  end if;
  if lower(v_kandidaat) = lower(v_kiezer) then
    raise exception 'niet_op_jezelf';
  end if;

  -- Eén stem per naam; een nieuwe keuze vervangt de oude
  insert into public.stemmen (stemming_id, kiezer, kandidaat)
  values (v_stemming.id, v_kiezer, v_kandidaat)
  on conflict (stemming_id, (lower(kiezer)))
  do update set kandidaat = excluded.kandidaat, gemaakt = now(), door = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Voortgang per appartement (alleen open stemmingen, alleen aantallen)
-- ---------------------------------------------------------------------------
create or replace function public.stemvoortgang()
returns table (stemming_id text, kamer text, gestemd integer)
language sql
stable
security definer
set search_path = public
as $$
  select st.stemming_id, coalesce(d.kamer, ''), count(*)::integer
  from public.stemmen st
  join public.stemmingen s on s.id = st.stemming_id
  left join public.deelnemers d on lower(d.naam) = lower(st.kiezer)
  where now() >= s.open and now() < s.sluit
  group by st.stemming_id, coalesce(d.kamer, '');
$$;

-- ---------------------------------------------------------------------------
-- Rechten
-- ---------------------------------------------------------------------------
revoke all on function public.stemming_onthulling(public.stemmingen) from public, anon;
grant execute on function public.stemming_onthulling(public.stemmingen) to authenticated;
revoke all on function public.onthul(text) from public, anon;
grant execute on function public.onthul(text) to authenticated;
revoke all on function public.stemstand() from public, anon;
grant execute on function public.stemstand() to authenticated;
revoke all on function public.stem(text, text, timestamptz) from public, anon;
grant execute on function public.stem(text, text, timestamptz) to authenticated;
revoke all on function public.stemvoortgang() from public, anon;
grant execute on function public.stemvoortgang() to authenticated;

-- PostgREST de nieuwe functies laten zien
notify pgrst, 'reload schema';
