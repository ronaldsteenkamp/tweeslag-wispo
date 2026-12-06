-- Tweeslag Wispo · Stemmen fase 3: soorten stemmingen
-- Uitvoeren: Supabase → SQL Editor → New query → plak dit bestand → Run (na 0025). Mag vaker.
--
-- Tot nu toe stemde je altijd op een persoon. Nu ook op:
--   · een appartement (kandidaten = kamernummers; niet op je eigen appartement),
--   · een keuze (kandidaten = de opties uit stemmingen.json, bijv. het reislied),
--   · een foto uit het clubblad (geplaatste foto's; niet op je eigen foto).
-- Per stemming verder:
--   · op_jezelf: op jezelf stemmen mag (Valpartij, Koukleum, Rode Lantaarn),
--   · tussenstand: bij een keuze ziet iedereen de stand al terwijl hij open is.
-- De app zet deze velden vanuit stemmingen.json op de server (zoals de rest, via de beheerder).

-- ---------------------------------------------------------------------------
-- Kolommen
-- ---------------------------------------------------------------------------
alter table public.stemmingen add column if not exists soort text not null default 'persoon';
alter table public.stemmingen drop constraint if exists stemmingen_soort_check;
alter table public.stemmingen add constraint stemmingen_soort_check check (soort in ('persoon', 'appartement', 'keuze', 'foto'));
alter table public.stemmingen add column if not exists op_jezelf boolean not null default false;
alter table public.stemmingen add column if not exists tussenstand boolean not null default false;

-- 'Niet op jezelf' stond als vaste regel op de tabel stemmen; die regel zit nu in stem()
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.stemmen'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kiezer%kandidaat%'
  loop
    execute format('alter table public.stemmen drop constraint %I', c.conname);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- stem(): zoals in 0025, met de regels per soort
-- Extra foutmeldingen: eigen_appartement, eigen_foto
-- ---------------------------------------------------------------------------
create or replace function public.stem(p_stemming text, p_kandidaat text, p_getikt timestamptz default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kiezer    text;
  v_kamer     text;
  v_stemming  public.stemmingen%rowtype;
  v_kandidaat text;
  v_maker     text;
  v_moment    timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'niet ingelogd';
  end if;

  select naam, kamer into v_kiezer, v_kamer from public.deelnemers where user_id = auth.uid();
  if v_kiezer is null then
    raise exception 'geen_naam';
  end if;

  select * into v_stemming from public.stemmingen where id = p_stemming;
  if not found then
    raise exception 'onbekend';
  end if;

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

  if v_stemming.soort = 'foto' then
    -- Elke foto die in het clubblad staat (geplaatst, voor iedereen zichtbaar)
    select f.id::text, f.naam into v_kandidaat, v_maker
    from public.fotos f
    where f.id::text = lower(trim(p_kandidaat)) and f.status = 'goed' and f.zichtbaar = 'iedereen';
    if v_kandidaat is null then
      raise exception 'geen_kandidaat';
    end if;
    if lower(v_maker) = lower(v_kiezer) then
      raise exception 'eigen_foto';
    end if;
  else
    select k into v_kandidaat
    from unnest(v_stemming.kandidaten) as k
    where lower(k) = lower(trim(p_kandidaat))
    limit 1;
    if v_kandidaat is null then
      raise exception 'geen_kandidaat';
    end if;
    if v_stemming.soort = 'persoon' and not v_stemming.op_jezelf and lower(v_kandidaat) = lower(v_kiezer) then
      raise exception 'niet_op_jezelf';
    end if;
    if v_stemming.soort = 'appartement' and v_kamer is not null and lower(v_kandidaat) = lower(v_kamer) then
      raise exception 'eigen_appartement';
    end if;
  end if;

  insert into public.stemmen (stemming_id, kiezer, kandidaat)
  values (v_stemming.id, v_kiezer, v_kandidaat)
  on conflict (stemming_id, (lower(kiezer)))
  do update set kandidaat = excluded.kandidaat, gemaakt = now(), door = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- stemstand(): zoals in 0025; een keuze met tussenstand laat de stand al zien terwijl hij open is
-- ---------------------------------------------------------------------------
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
  where (s.sluit <= now() and public.stemming_onthulling(s) <= now())
     or (s.soort = 'keuze' and s.tussenstand)
  group by st.stemming_id, st.kandidaat, s.id;
$$;

revoke all on function public.stem(text, text, timestamptz) from public, anon;
grant execute on function public.stem(text, text, timestamptz) to authenticated;
revoke all on function public.stemstand() from public, anon;
grant execute on function public.stemstand() to authenticated;

notify pgrst, 'reload schema';
