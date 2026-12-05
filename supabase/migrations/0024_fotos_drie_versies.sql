-- Tweeslag Wispo · fotomuur: drie versies per foto
-- De app maakt sinds december 2026 per foto drie JPEG's: groot (<id>.jpg, 2560 px, panorama 4000),
-- midden (<id>-midden.jpg, 1280 px) en klein (<id>-klein.jpg, 640 px). Een grote versie is
-- meestal 0,6 tot 1,5 MB, dus de bucket gaat van max. 1 MB naar max. 3 MB per bestand. En de
-- middenversie van een geplaatste foto mag de maker, net als groot en klein, niet zelf weghalen.
--
-- Uitvoeren: Supabase → SQL Editor → New query → plak dit bestand → Run (na 0023_lawine_vertaling.sql).
-- Het script mag vaker uitgevoerd worden.

-- Bucket: max. 3 MB per bestand (alleen JPEG/WebP, privé: ongewijzigd)
update storage.buckets
   set file_size_limit = 3145728
 where id = 'fotos';

-- De bestanden (groot, midden en klein) in de bucket; zie 0009_fotos_alleen_beheer_verwijdert.sql
drop policy if exists "fotobestanden verwijderen" on storage.objects;
create policy "fotobestanden verwijderen" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fotos'
    and (
      public.is_beheerder()
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and not exists (
          select 1 from public.fotos f
          where f.pad = storage.objects.name
             or replace(f.pad, '.jpg', '-klein.jpg') = storage.objects.name
             or replace(f.pad, '.jpg', '-midden.jpg') = storage.objects.name
        )
      )
    )
  );
