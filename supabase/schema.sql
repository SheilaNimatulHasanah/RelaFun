-- =====================================================================
-- RelaFun — skema database Supabase
-- Jalankan seluruh isi file ini di Supabase → SQL Editor → Run.
-- Hanya server Flask (service_role key) yang boleh membaca/menulis.
-- Siswa masuk cukup dengan nama panggilan (tanpa kode kelas).
-- =====================================================================

create table if not exists public.siswa (
  id           uuid primary key default gen_random_uuid(),
  nama         text not null check (char_length(nama) between 1 and 40),
  dibuat_pada  timestamptz not null default now()
);

create table if not exists public.progres_modul (
  siswa_id          uuid not null references public.siswa(id) on delete cascade,
  modul             smallint not null check (modul between 0 and 6),
  langkah_terakhir  smallint not null default 0,
  selesai           boolean not null default false,
  skor_kuis         smallint check (skor_kuis between 0 and 100),
  updated_at        timestamptz not null default now(),
  primary key (siswa_id, modul)
);

create table if not exists public.jawaban (
  id            bigint generated always as identity primary key,
  id_klien      text unique,          -- dibuat di HP, mencegah data ganda saat dikirim ulang
  siswa_id      uuid not null references public.siswa(id) on delete cascade,
  modul         smallint not null check (modul between 0 and 6),
  soal_id       text not null,
  jenis         text not null check (jenis in ('latihan', 'kuis')),
  jawaban       jsonb,
  benar         boolean,
  percobaan_ke  smallint,
  jumlah_hint   smallint,
  durasi_detik  integer,
  dibuat_pada   timestamptz not null default now()
);

create table if not exists public.skala_beban (
  id           bigint generated always as identity primary key,
  id_klien     text unique,
  siswa_id     uuid not null references public.siswa(id) on delete cascade,
  modul        smallint not null check (modul between 0 and 6),
  skor         smallint not null check (skor between 1 and 9),
  penjelasan   text check (char_length(penjelasan) <= 500),
  strategi     jsonb not null default '[]'::jsonb,   -- strategi metakognitif pilihan siswa (RMT)
  dibuat_pada  timestamptz not null default now()
);

-- Log Pembimbing Berpikir (AI Gemini / petunjuk cadangan) untuk analisis proses belajar.
create table if not exists public.bimbingan_ai (
  id             bigint generated always as identity primary key,
  id_klien       text unique,
  siswa_id       uuid not null references public.siswa(id) on delete cascade,
  modul          smallint check (modul between 0 and 6),          -- kosong untuk chat Beranda
  soal_id        text,                                            -- kosong untuk chat Beranda
  tahap          text not null check (tahap in ('pahami', 'rencana', 'periksa', 'umum')),
  bantuan_ke     smallint,
  jawaban_benar  boolean,
  pesan_siswa    text check (char_length(pesan_siswa) <= 300),
  balasan        text,
  fase           text check (fase in ('input', 'elaborasi', 'output')),
  sumber         text not null check (sumber in ('gemini', 'cadangan')),
  dibuat_pada    timestamptz not null default now()
);

create index if not exists idx_jawaban_siswa on public.jawaban(siswa_id, modul);
create index if not exists idx_skala_siswa on public.skala_beban(siswa_id, modul);
create index if not exists idx_bimbingan_siswa on public.bimbingan_ai(siswa_id, modul);

-- Row Level Security: aktif TANPA kebijakan publik.
-- Artinya tidak ada yang bisa mengakses tabel langsung dari internet;
-- hanya service_role (server Flask) yang melewati RLS.
alter table public.siswa          enable row level security;
alter table public.progres_modul  enable row level security;
alter table public.jawaban        enable row level security;
alter table public.skala_beban    enable row level security;
alter table public.bimbingan_ai   enable row level security;

-- Migrasi: bila database pernah dibuat dengan versi lama (memakai kode kelas),
-- baris berikut menghapus kolom & tabel kode kelas. Aman dijalankan berulang.
alter table public.siswa drop column if exists kode_kelas;
drop table if exists public.kelas;
-- Kolom strategi refleksi (ditambahkan bersama Pembimbing Berpikir & kerangka RMT).
alter table public.skala_beban add column if not exists strategi jsonb not null default '[]'::jsonb;
-- Bantu Kak! versi Beranda (chat umum) dicatat di bimbingan_ai dengan tahap 'umum', tanpa modul/soal.
alter table public.bimbingan_ai alter column modul drop not null;
alter table public.bimbingan_ai alter column soal_id drop not null;
alter table public.bimbingan_ai drop constraint if exists bimbingan_ai_tahap_check;
alter table public.bimbingan_ai add constraint bimbingan_ai_tahap_check
  check (tahap in ('pahami', 'rencana', 'periksa', 'umum'));
