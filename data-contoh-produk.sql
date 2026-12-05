-- DATA CONTOH: 20 produk coffee shop (opsional). Jalankan setelah schema.sql.
-- Pemilik data: akun dengan email di bawah; bila tidak diganti, dipakai akun pertama yang terdaftar.
insert into public.produk (user_id, nama, kategori, harga, stok)
select o.id, v.nama, v.kategori, v.harga, v.stok
from (select coalesce((select id from auth.users where email = 'GANTI-EMAIL-KAMU'),
                      (select id from auth.users order by created_at limit 1)) as id) o,
(values
  ('Espresso', 'Kopi', 18000, null), ('Americano', 'Kopi', 22000, null), ('Latte', 'Kopi', 28000, null),
  ('Cappuccino', 'Kopi', 28000, null), ('Kopi Susu Gula Aren', 'Kopi', 25000, null), ('Mocha', 'Kopi', 30000, null),
  ('V60 Manual Brew', 'Kopi', 30000, null), ('Matcha Latte', 'Non Kopi', 30000, null), ('Coklat Panas', 'Non Kopi', 27000, null),
  ('Teh Lemon', 'Non Kopi', 18000, null), ('Jus Jeruk', 'Non Kopi', 22000, null), ('Air Mineral', 'Non Kopi', 8000, 48),
  ('Croissant', 'Makanan', 22000, 20), ('Roti Bakar', 'Makanan', 20000, 15), ('Kentang Goreng', 'Makanan', 20000, null),
  ('Nasi Goreng', 'Makanan', 35000, null), ('Mie Goreng', 'Makanan', 30000, null), ('Brownies', 'Makanan', 18000, 12),
  ('Donat', 'Makanan', 12000, 24), ('Cookies', 'Makanan', 15000, 20)
) as v (nama, kategori, harga, stok)
where o.id is not null;
