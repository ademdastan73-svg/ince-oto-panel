-- Toptancı fiyat listeleri ve parça arama
begin;
create function ozel.sade(t text) returns text language sql immutable set search_path = ''
  as $$ select lower(translate(coalesce(t, ''), 'İIıŞşĞğÜüÖöÇç', 'iiissgguuoocc')) $$;
grant execute on function ozel.sade(text) to authenticated;
create table public.liste(
  id bigint generated always as identity primary key,
  ad text not null check (length(ad) between 1 and 100), tur text not null check (tur in ('orijinal','yan','cikma')),
  hazir boolean not null default false, adet int not null default 0, tarih timestamptz not null default now());
create table public.parca(
  id bigint generated always as identity primary key,
  liste_id bigint not null references public.liste(id) on delete cascade,
  kod text not null default '', ad text not null default '', marka text not null default '', oem text not null default '', arac text not null default '',
  fiyat numeric not null check (fiyat > 0),
  ara text generated always as (ozel.sade(kod || ' ' || ad || ' ' || marka || ' ' || oem || ' ' || arac)
    || ' ' || regexp_replace(ozel.sade(kod || ' ' || oem), '[-./]', '', 'g') || ' ' || regexp_replace(ozel.sade(kod), '[^a-z0-9]', '', 'g')) stored);
create index on public.parca(liste_id);
do $$ declare t text; begin
  foreach t in array array['liste','parca'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy yonetici on public.%I for all to authenticated using ((select ozel.yonetici_mi())) with check ((select ozel.yonetici_mi()))', t);
  end loop;
end $$;

create function public.parca_ara(q text) returns table(id bigint, kod text, ad text, marka text, oem text, arac text, fiyat numeric, tur text, liste text, tarih timestamptz)
language sql stable security definer set search_path = '' as $$
  with s as (select regexp_replace(ozel.sade(left(q, 200)), '[%_\\]', '', 'g') as m),
  k as (select (select array_agg('%' || w || '%') from regexp_split_to_table(btrim(m), '\s+') w where w <> '') as kelime,
               regexp_replace(m, '[^a-z0-9]', '', 'g') as kod from s)
  select p.id, p.kod, p.ad, p.marka, p.oem, p.arac, p.fiyat, l.tur, l.ad, l.tarih
  from k, public.parca p join public.liste l on l.id = p.liste_id
  where (select ozel.yonetici_mi()) and l.hazir and length(k.kod) >= 2
    and (p.ara like all (k.kelime) or (length(k.kod) >= 6 and k.kod ~ '[0-9]{4}' and p.ara like '%' || k.kod || '%'))
  order by p.fiyat limit 60 $$;

-- Yeni liste tamamen yüklenince eskisinin yerine tek seferde geçer
create function public.liste_bitir(l bigint) returns setof bigint language plpgsql security definer set search_path = '' as $$
begin
  if not ozel.yonetici_mi() then raise exception 'yetkisiz'; end if;
  update public.liste set hazir = true, tarih = now(), adet = (select count(*) from public.parca where liste_id = l) where id = l;
  return query update public.liste e set hazir = false from public.liste y where y.id = l and e.ad = y.ad and e.id <> l returning e.id;
end $$;
create function public.liste_temizle(l bigint) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not ozel.yonetici_mi() then raise exception 'yetkisiz'; end if;
  update public.liste set hazir = false where id = l;
  delete from public.parca where id in (select p.id from public.parca p where p.liste_id = l limit 10000);
  get diagnostics n = row_count;
  if n = 0 then delete from public.liste where id = l; end if;
  return n;
end $$;
revoke all on function public.parca_ara(text), public.liste_bitir(bigint), public.liste_temizle(bigint) from public, anon;
grant execute on function public.parca_ara(text), public.liste_bitir(bigint), public.liste_temizle(bigint) to authenticated;
commit;
