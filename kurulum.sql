-- İnce Oto Panel veritabanı. Yalnız ozel.yonetici tablosundaki kullanıcı veri görebilir.
begin;
create schema if not exists ozel;
revoke all on schema ozel from public, anon;
grant usage on schema ozel to authenticated;
create table ozel.yonetici(user_id uuid primary key references auth.users(id) on delete cascade);
create function ozel.yonetici_mi() returns boolean language sql stable security definer set search_path = ''
  as $$ select exists(select 1 from ozel.yonetici where user_id = auth.uid()) $$;
revoke all on function ozel.yonetici_mi() from public, anon;
grant execute on function ozel.yonetici_mi() to authenticated;

create table public.talep(
  id bigint generated always as identity primary key,
  telefon text not null check (telefon ~ '^[0-9]{11,15}$'),
  ad text not null default '', arac text not null default '', sase text not null default '',
  parca text not null default '', kod text not null default '', mesaj text not null default '', notlar text not null default '',
  durum text not null default 'yeni' check (durum in ('yeni','bilgi','arastir','hazir','verildi','satildi','olmadi')),
  satis_orijinal numeric check (satis_orijinal > 0), satis_yan numeric check (satis_yan > 0), satis_cikma numeric check (satis_cikma > 0),
  olusturma timestamptz not null default now(), guncelleme timestamptz not null default now());
create table public.fiyat(
  id bigint generated always as identity primary key,
  talep_id bigint not null references public.talep(id) on delete cascade,
  tur text not null check (tur in ('orijinal','yan','cikma')), tutar numeric not null check (tutar > 0),
  satici text not null default '', link text not null default '' check (link = '' or link ~* '^https?://'), aciklama text not null default '', tarih timestamptz not null default now());
create table public.foto(
  id bigint generated always as identity primary key,
  talep_id bigint not null references public.talep(id) on delete cascade,
  veri text not null check (veri like '/9j/%' and length(veri) < 2100000),
  kaynak text not null default '', link text not null default '' check (link = '' or link ~* '^https?://'), ornek boolean not null default false);
create table public.ayar(id int primary key default 1 check (id = 1), kar numeric not null default 0 check (kar between 0 and 500));
insert into public.ayar default values;
create index on public.fiyat(talep_id);
create index on public.foto(talep_id);

create function public.guncelleme_yaz() returns trigger language plpgsql set search_path = ''
  as $$ begin new.guncelleme = now(); return new; end $$;
create trigger talep_guncelleme before update on public.talep for each row execute function public.guncelleme_yaz();

do $$ declare t text; begin
  foreach t in array array['talep','fiyat','foto','ayar'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy yonetici on public.%I for all to authenticated using ((select ozel.yonetici_mi())) with check ((select ozel.yonetici_mi()))', t);
  end loop;
end $$;
commit;
