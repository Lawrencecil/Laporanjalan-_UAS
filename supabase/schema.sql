-- ============================================================================
-- LAPORJALAN — SKEMA DATABASE, TRIGGER, & KEAMANAN (RLS) SUPABASE
-- ============================================================================
-- Jalankan isi file ini di menu SQL Editor pada dashboard proyek Supabase.
-- Setelah itu, buat bucket Storage bernama `foto-laporan` (Public) di menu Storage,
-- batasi tipe MIME ke gambar (image/jpeg, image/png, image/webp) dan ukuran 2–5 MB.
-- ============================================================================

-- 1. Tabel profil & role pengguna (terhubung ke sistem Auth Supabase)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null,
  role text not null default 'warga' check (role in ('warga', 'petugas', 'admin')),
  poin integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Tabel inti laporan jalan rusak
create table public.laporan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  jenis_kerusakan text not null,
  deskripsi text,
  nama_jalan text not null,
  latitude double precision not null,
  longitude double precision not null,
  foto_url text not null,
  status text not null default 'Menunggu'
    check (status in ('Menunggu', 'Diverifikasi', 'Diproses', 'Selesai', 'Ditolak')),
  catatan_petugas text,
  foto_selesai_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Fungsi pembantu untuk membaca role user aktif (mencegah looping RLS)
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 4. Trigger: setiap user baru mendaftar -> otomatis masuk profiles sebagai 'warga'
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nama, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nama', ''), split_part(new.email, '@', 1)),
    'warga'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 5. Trigger: cegah user biasa mengubah role atau poin miliknya sendiri
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and public.get_my_role() is distinct from 'admin' then
    new.role := old.role;
    new.poin := old.poin;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute procedure public.guard_profile_columns();

-- 6. Aktifkan RLS & aturan akses untuk profiles
alter table public.profiles enable row level security;

create policy "Lihat profil sendiri atau oleh admin dan petugas"
  on public.profiles for select to authenticated
  using (auth.uid() = id or public.get_my_role() in ('admin', 'petugas'));

create policy "User update profil sendiri"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admin update semua profil"
  on public.profiles for update to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

-- 7. Aktifkan RLS & aturan akses untuk laporan
alter table public.laporan enable row level security;

create policy "Laporan dapat dibaca publik"
  on public.laporan for select
  using (true);

create policy "User login dapat membuat laporan"
  on public.laporan for insert to authenticated
  with check (auth.uid() = user_id and status = 'Menunggu');

create policy "Admin dan petugas dapat mengubah status laporan"
  on public.laporan for update to authenticated
  using (public.get_my_role() in ('admin', 'petugas'))
  with check (public.get_my_role() in ('admin', 'petugas'));

create policy "Admin dapat menghapus laporan"
  on public.laporan for delete to authenticated
  using (public.get_my_role() = 'admin');

-- 8. Aturan akses Storage untuk bucket 'foto-laporan'
create policy "Foto laporan dapat dibaca publik"
  on storage.objects for select
  using (bucket_id = 'foto-laporan');

create policy "User login unggah foto ke foldernya sendiri"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'foto-laporan'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Contoh menjadikan akun pertama sebagai admin (jalankan manual setelah daftar):
-- update public.profiles set role = 'admin' where id = 'UUID_AKUNMU';
