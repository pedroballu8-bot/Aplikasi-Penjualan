-- DATA CONTOH: 24 produk toko (fiktif, tanpa gambar). Jalankan setelah schema.sql.
-- Gambar produk bisa ditambahkan nanti lewat menu Kelola Toko (isi URL gambar).
insert into public.toko_produk (nama, kategori, deskripsi, harga, harga_coret, stok, terjual)
values
  ('Biji Kopi Arabika Gayo 250g', 'Biji Kopi', 'Arabika Gayo single origin, roasting medium dengan aroma floral dan cokelat. Cocok untuk V60 dan espresso.', 85000, 99000, 40, 128),
  ('Biji Kopi Robusta Dampit 250g', 'Biji Kopi', 'Robusta Dampit roasting medium-dark, body tebal dan crema pekat. Favorit untuk kopi susu.', 65000, null, 55, 214),
  ('Biji Kopi Arabika Flores Bajawa 250g', 'Biji Kopi', 'Arabika Flores Bajawa dengan rasa manis karamel dan sedikit rempah.', 90000, 105000, 30, 76),
  ('House Blend Coffee Shop 500g', 'Biji Kopi', 'Racikan rumah arabika dan robusta, seimbang dan nyaman untuk harian.', 120000, 140000, 25, 95),
  ('Kopi Bubuk Tubruk 200g', 'Kopi Bubuk', 'Kopi bubuk giling kasar untuk seduh tubruk atau French press.', 32000, null, 80, 310),
  ('Drip Bag Arabika (10 sachet)', 'Kopi Praktis', 'Kopi celup praktis, tinggal seduh dengan air panas. Isi 10 sachet.', 55000, 65000, 60, 402),
  ('Kopi Susu Gula Aren Botol 250ml', 'Minuman Siap Minum', 'Es kopi susu gula aren siap minum, tahan 3 hari di kulkas.', 22000, null, 70, 520),
  ('Cold Brew Botol 500ml', 'Minuman Siap Minum', 'Cold brew seduh dingin 18 jam, rasa halus dan rendah asam.', 48000, 55000, 35, 143),
  ('Teh Melati Premium 100g', 'Teh', 'Teh melati pilihan dengan aroma harum, cocok disajikan panas atau dingin.', 28000, null, 50, 88),
  ('Matcha Powder 100g', 'Teh', 'Bubuk matcha untuk latte, kue, dan minuman dingin.', 75000, 89000, 20, 64),
  ('Cookies Cokelat Chip Toples', 'Camilan', 'Cookies renyah dengan cokelat chip, isi 250g dalam toples.', 42000, null, 45, 260),
  ('Brownies Panggang Box', 'Camilan', 'Brownies fudgy panggang, satu box isi 9 potong.', 58000, 65000, 30, 181),
  ('Croissant Butter (isi 4)', 'Camilan', 'Croissant butter berlapis, dipanggang segar setiap hari.', 60000, null, 18, 97),
  ('Tumbler Stainless 500ml', 'Merchandise', 'Tumbler stainless tahan panas dan dingin hingga 8 jam, logo Coffee Shop.', 95000, 120000, 40, 152),
  ('Mug Keramik Coffee Shop', 'Merchandise', 'Mug keramik tebal 300ml, aman untuk microwave.', 45000, null, 60, 203),
  ('Totebag Kanvas', 'Merchandise', 'Totebag kanvas kuat dengan sablon logo, ukuran 38x42 cm.', 35000, null, 70, 119),
  ('French Press 600ml', 'Alat Seduh', 'French press kaca borosilikat 600ml dengan saringan stainless.', 135000, 159000, 15, 58),
  ('V60 Dripper Keramik', 'Alat Seduh', 'Dripper V60 ukuran 02 bahan keramik untuk seduh manual.', 85000, null, 22, 71),
  ('Kertas Filter V60 (isi 100)', 'Alat Seduh', 'Kertas filter putih ukuran 02, isi 100 lembar.', 30000, null, 90, 266),
  ('Timbangan Kopi Digital', 'Alat Seduh', 'Timbangan digital 0,1 gram dengan timer untuk seduh manual.', 165000, 199000, 12, 44),
  ('Gilingan Kopi Manual', 'Alat Seduh', 'Hand grinder burr keramik, ukuran giling bisa diatur.', 210000, 250000, 10, 39),
  ('Paket Hadiah Kopi dan Mug', 'Paket Hemat', 'Satu bungkus biji kopi 250g dan satu mug keramik dalam kotak hadiah.', 125000, 145000, 20, 87),
  ('Paket Mulai Seduh V60', 'Paket Hemat', 'V60 dripper, kertas filter 100, dan biji kopi arabika 250g.', 175000, 205000, 14, 52),
  ('Syrup Vanilla 750ml', 'Bahan Minuman', 'Sirup vanilla untuk latte dan minuman dingin.', 68000, null, 28, 72);
