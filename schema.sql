-- TOKO ONLINE (seperti marketplace): jalankan di Supabase SQL Editor, satu kali.
-- PENTING: pakai project Supabase BARU. Jangan di project aplikasi kepegawaian,
-- karena pemicu pendaftaran di sana menolak akun yang bukan admin atau pegawai.

create table public.toko_profil (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null default '',
  telepon text not null default '',
  alamat text not null default '',
  role text not null default 'pembeli' check (role in ('pembeli', 'admin')),
  created_at timestamptz not null default now()
);

create table public.toko_produk (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  kategori text not null default 'Lainnya',
  deskripsi text not null default '',
  harga numeric(14,2) not null check (harga >= 0),
  harga_coret numeric(14,2) check (harga_coret is null or harga_coret >= harga),
  stok integer not null default 0 check (stok >= 0),
  terjual integer not null default 0 check (terjual >= 0),
  gambar_url text not null default '',
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.toko_pesanan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nomor text not null unique,
  status text not null default 'Menunggu Pembayaran'
    check (status in ('Menunggu Pembayaran', 'Dikemas', 'Dikirim', 'Selesai', 'Dibatalkan')),
  subtotal numeric(14,2) not null default 0,
  ongkir numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  metode text not null check (metode in ('COD', 'Transfer', 'QRIS')),
  nama_penerima text not null,
  telepon text not null,
  alamat text not null,
  catatan text not null default '',
  created_at timestamptz not null default now()
);

create table public.toko_pesanan_item (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references public.toko_pesanan(id) on delete cascade,
  produk_id uuid references public.toko_produk(id) on delete set null,
  nama text not null,
  harga numeric(14,2) not null,
  qty integer not null check (qty > 0),
  subtotal numeric(14,2) not null,
  gambar_url text not null default ''
);

create index toko_pesanan_user_idx on public.toko_pesanan (user_id, created_at desc);
create index toko_item_pesanan_idx on public.toko_pesanan_item (pesanan_id);

-- ===== Fungsi bantu =====
create or replace function public.toko_is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.toko_profil where id = auth.uid() and role = 'admin') $$;

-- Membuat profil pembeli saat pertama kali login (tanpa pemicu pada tabel auth)
create or replace function public.toko_profil_saya() returns public.toko_profil
language plpgsql security definer set search_path = public as $$
declare r public.toko_profil;
begin
  if auth.uid() is null then raise exception 'Harus login'; end if;
  insert into public.toko_profil (id, nama)
  select u.id, coalesce(u.raw_user_meta_data->>'nama', '') from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
  select * into r from public.toko_profil where id = auth.uid();
  return r;
end $$;

create or replace function public.toko_simpan_profil(p_nama text, p_telepon text, p_alamat text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.toko_profil set nama = trim(p_nama), telepon = trim(p_telepon), alamat = trim(p_alamat) where id = auth.uid();
end $$;

-- ===== Checkout: harga dan stok dihitung di database, semua atau tidak sama sekali =====
-- Ongkir: Rp10.000, gratis bila subtotal minimal Rp150.000 (ubah angka di bawah bila perlu)
create or replace function public.toko_buat_pesanan(
  p_items jsonb, p_nama text, p_telepon text, p_alamat text, p_metode text, p_catatan text default ''
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_nomor text;
  v_sub numeric := 0;
  v_ongkir numeric;
  v_it jsonb;
  v_qty integer;
  v_p record;
begin
  if v_uid is null then raise exception 'Masuk dulu untuk checkout'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Keranjang kosong'; end if;
  if p_metode not in ('COD', 'Transfer', 'QRIS') then raise exception 'Metode pembayaran tidak valid'; end if;
  if length(trim(coalesce(p_nama, ''))) = 0 or length(trim(coalesce(p_telepon, ''))) = 0 or length(trim(coalesce(p_alamat, ''))) = 0 then
    raise exception 'Nama, telepon, dan alamat wajib diisi';
  end if;
  v_nomor := 'ORD-' || to_char(now() at time zone 'Asia/Makassar', 'YYMMDD') || '-' || upper(substr(v_id::text, 1, 6));
  insert into public.toko_pesanan (id, user_id, nomor, metode, nama_penerima, telepon, alamat, catatan, status)
  values (v_id, v_uid, v_nomor, p_metode, trim(p_nama), trim(p_telepon), trim(p_alamat), coalesce(p_catatan, ''),
          case when p_metode = 'COD' then 'Dikemas' else 'Menunggu Pembayaran' end);

  for v_it in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_it->>'qty')::integer;
    if v_qty is null or v_qty < 1 then raise exception 'Jumlah tidak valid'; end if;
    update public.toko_produk set stok = stok - v_qty, terjual = terjual + v_qty
     where id = (v_it->>'produk_id')::uuid and aktif and stok >= v_qty
    returning id, nama, harga, gambar_url into v_p;
    if not found then raise exception 'Stok tidak cukup atau produk tidak tersedia'; end if;
    insert into public.toko_pesanan_item (pesanan_id, produk_id, nama, harga, qty, subtotal, gambar_url)
    values (v_id, v_p.id, v_p.nama, v_p.harga, v_qty, v_p.harga * v_qty, v_p.gambar_url);
    v_sub := v_sub + v_p.harga * v_qty;
  end loop;

  v_ongkir := case when v_sub >= 150000 then 0 else 10000 end;
  update public.toko_pesanan set subtotal = v_sub, ongkir = v_ongkir, total = v_sub + v_ongkir where id = v_id;
  return jsonb_build_object('id', v_id, 'nomor', v_nomor, 'total', v_sub + v_ongkir);
end $$;

-- Pembatalan (pembeli untuk pesanannya, atau admin): stok dikembalikan
create or replace function public.toko_batalkan_pesanan(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.toko_pesanan; i record;
begin
  select * into r from public.toko_pesanan where id = p_id for update;
  if r.id is null then raise exception 'Pesanan tidak ditemukan'; end if;
  if r.user_id <> auth.uid() and not public.toko_is_admin() then raise exception 'Tidak berhak'; end if;
  if r.status not in ('Menunggu Pembayaran', 'Dikemas') then raise exception 'Pesanan berstatus % tidak bisa dibatalkan', r.status; end if;
  for i in select * from public.toko_pesanan_item where pesanan_id = p_id loop
    update public.toko_produk set stok = stok + i.qty, terjual = greatest(0, terjual - i.qty) where id = i.produk_id;
  end loop;
  update public.toko_pesanan set status = 'Dibatalkan' where id = p_id;
end $$;

-- Admin: Menunggu Pembayaran > Dikemas > Dikirim > Selesai
create or replace function public.toko_ubah_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.toko_pesanan;
begin
  if not public.toko_is_admin() then raise exception 'Hanya admin'; end if;
  select * into r from public.toko_pesanan where id = p_id for update;
  if r.id is null then raise exception 'Pesanan tidak ditemukan'; end if;
  if not ((r.status = 'Menunggu Pembayaran' and p_status = 'Dikemas') or (r.status = 'Dikemas' and p_status = 'Dikirim')
          or (r.status = 'Dikirim' and p_status = 'Selesai')) then
    raise exception 'Perubahan status dari % ke % tidak diizinkan', r.status, p_status;
  end if;
  update public.toko_pesanan set status = p_status where id = p_id;
end $$;

-- Pembeli: konfirmasi pesanan diterima
create or replace function public.toko_terima_pesanan(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.toko_pesanan set status = 'Selesai' where id = p_id and user_id = auth.uid() and status = 'Dikirim';
  if not found then raise exception 'Pesanan tidak bisa diselesaikan'; end if;
end $$;

-- ===== Keamanan (Row Level Security) =====
alter table public.toko_profil enable row level security;
alter table public.toko_produk enable row level security;
alter table public.toko_pesanan enable row level security;
alter table public.toko_pesanan_item enable row level security;

create policy produk_baca on public.toko_produk for select to anon, authenticated using (aktif or public.toko_is_admin());
create policy produk_admin on public.toko_produk for all to authenticated using (public.toko_is_admin()) with check (public.toko_is_admin());
create policy profil_baca on public.toko_profil for select to authenticated using (id = auth.uid() or public.toko_is_admin());
create policy pesanan_baca on public.toko_pesanan for select to authenticated using (user_id = auth.uid() or public.toko_is_admin());
create policy item_baca on public.toko_pesanan_item for select to authenticated
  using (exists (select 1 from public.toko_pesanan p where p.id = pesanan_id and (p.user_id = auth.uid() or public.toko_is_admin())));
-- Pesanan dan profil hanya diubah lewat fungsi di atas, tidak langsung dari browser.

-- ===== Menjadikan akun sebagai ADMIN (setelah akunnya mendaftar dan login sekali) =====
-- update public.toko_profil set role = 'admin' where id = (select id from auth.users where email = 'emailkamu@gmail.com');


-- ===== Supabase Storage untuk gambar produk =====
-- Bucket publik agar gambar produk dapat ditampilkan di beranda.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produk', 'produk', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'gambar_produk_baca') then
    create policy gambar_produk_baca on storage.objects for select to anon, authenticated using (bucket_id = 'produk');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'gambar_produk_admin_upload') then
    create policy gambar_produk_admin_upload on storage.objects for insert to authenticated with check (bucket_id = 'produk' and public.toko_is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'gambar_produk_admin_update') then
    create policy gambar_produk_admin_update on storage.objects for update to authenticated using (bucket_id = 'produk' and public.toko_is_admin()) with check (bucket_id = 'produk' and public.toko_is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'gambar_produk_admin_delete') then
    create policy gambar_produk_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'produk' and public.toko_is_admin());
  end if;
end $$;
