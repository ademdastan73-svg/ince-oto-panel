-- Hızlı arama: üç harfli dizin + kelimeleri tek tek arayan sorgu
create extension if not exists pg_trgm with schema extensions;
create index if not exists parca_ara_dizin on public.parca using gin (ara extensions.gin_trgm_ops);
create or replace function public.parca_ara(q text) returns table(id bigint, kod text, ad text, marka text, oem text, arac text, fiyat numeric, tur text, liste text, tarih timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare m text := btrim(regexp_replace(ozel.sade(left(q, 200)), '[%_\\]', '', 'g')); k text := regexp_replace(m, '[^a-z0-9]', '', 'g'); s text;
begin
  if not ozel.yonetici_mi() or length(k) < 2 then return; end if;
  select '(' || string_agg(format('p.ara like %L', '%' || w || '%'), ' and ') || ')' into s from regexp_split_to_table(m, '\s+') w where w <> '';
  if length(k) >= 6 and k ~ '[0-9]{4}' then s := s || format(' or p.ara like %L', '%' || k || '%'); end if;
  return query execute 'select p.id, p.kod, p.ad, p.marka, p.oem, p.arac, p.fiyat, l.tur, l.ad, l.tarih from public.parca p join public.liste l on l.id = p.liste_id where l.hazir and (' || s || ') order by p.fiyat limit 60';
end $$;
