Toko Online bergaya Shopee (HTML + CSS + JavaScript + Supabase)
================================================================

Setup
1. Buat project Supabase BARU (jangan pakai project aplikasi kepegawaian: pemicu pendaftaran di sana menolak akun pembeli).
2. SQL Editor > New query: tempel isi schema.sql lalu Run.
3. (Opsional) Jalankan data-contoh.sql untuk 24 produk contoh.
4. Isi config.js: SUPABASE_URL dan SUPABASE_ANON_KEY (Publishable key, BUKAN Secret key). Ubah juga NAMA_TOKO,
   INFO_TRANSFER, dan INFO_QRIS.
5. Authentication > Sign In / Providers > Email: matikan "Confirm email" agar pembeli langsung masuk setelah daftar.
6. Buka index.html di browser (atau lewat Live Server / npx serve).
7. Untuk mengaktifkan akun admin pertama, daftar dan login sekali lewat aplikasi (bisa melalui tab Daftar Admin), lalu jalankan di SQL Editor (ganti emailnya):
   update public.toko_profil set role = 'admin' where id = (select id from auth.users where email = 'emailkamu@gmail.com');

Pembeli (tanpa login pun bisa belanja)
- Beranda langsung menampilkan produk: pencarian, filter kategori, urutan (terbaru, terlaris, harga), label diskon.
- Detail produk, keranjang (tersimpan di perangkat), lalu Checkout. Login hanya diminta saat checkout.
- Menu bawah: Beranda, Kategori, Keranjang, Pesanan, Saya/Masuk.
- Pesanan: status Menunggu Pembayaran, Dikemas, Dikirim, Selesai, Dibatalkan. Pembeli bisa membatalkan (sebelum dikirim)
  dan mengonfirmasi pesanan diterima.
- Pembayaran: COD, Transfer bank, atau QRIS (instruksi dari config.js).

Admin (setelah role admin diaktifkan pemilik melalui Supabase, login dengan email dan kata sandi akun yang sama. Admin langsung diarahkan ke Dashboard Admin dan tidak melihat navigasi pembeli. Tersedia tombol Keluar di dashboard.)
- Ringkasan: omzet pesanan berstatus Dikirim/Selesai hari ini, pesanan yang perlu diproses, grafik 7 hari, produk terlaris, stok menipis.
- Kelola Produk: tambah, ubah, hapus, URL gambar atau unggah gambar, harga coret, stok, aktif/nonaktif.
- Pesanan: lihat semua pesanan, konfirmasi pembayaran, kirim, tandai selesai, batalkan.
- Laporan Penjualan: filter tanggal, total omzet, jumlah transaksi berhasil, jumlah produk terjual, rata-rata transaksi, produk terlaris, penjualan harian, dan rincian transaksi. Omzet laporan menghitung pesanan berstatus Dikirim atau Selesai; pesanan dibatalkan, Menunggu Pembayaran, dan Dikemas tidak dihitung sebagai penjualan berhasil.

Keamanan
- Harga, stok, dan ongkir dihitung di database saat checkout (bukan dari browser). Seluruh pesanan dibatalkan bila ada yang gagal.
- Row Level Security: pembeli hanya melihat pesanannya sendiri, hanya admin yang bisa mengubah produk dan status pesanan.

Batasan
- Satu toko dengan satu pemilik (belum multi-penjual seperti marketplace sungguhan).
- Gambar produk lewat URL (belum unggah file). Pembayaran Transfer/QRIS dikonfirmasi manual oleh admin.
- Pesanan yang belum dibayar menahan stok sampai dibatalkan (belum ada batas waktu otomatis).
- Ongkir tetap: Rp10.000, gratis di atas Rp150.000 (ubah di schema.sql dan app.js).


PENGATURAN ADMIN DAN UPLOAD GAMBAR
1. Daftarkan akun melalui menu Login Admin > Daftar Admin, lalu login minimal sekali. Form ini tidak otomatis memberi hak admin demi keamanan.
2. Pemilik toko meninjau pendaftar. Jika disetujui, di Supabase SQL Editor ubah role email yang disetujui dengan mengganti email berikut: 
   update public.toko_profil set role = 'admin' where id = (select id from auth.users where email = 'emailkamu@gmail.com');
3. Jalankan bagian paling bawah schema.sql (judul Supabase Storage untuk gambar produk) jika schema.sql sebelumnya sudah pernah dijalankan. Bagian ini membuat bucket publik bernama produk dan aturan upload khusus admin.
4. Keluar lalu login kembali. Buka menu Saya > Kelola toko > Produk > Tambah produk. Pilih gambar dari komputer (maksimal 5 MB).
5. Pastikan config.js sudah diisi dengan Project URL dan Publishable/anon key. Jangan gunakan Secret/service_role key di browser.


REGISTRASI ADMIN TERPISAH
- Di menu bawah Login Admin tersedia tiga tab: Masuk, Daftar Pembeli, dan Daftar Admin.
- Daftar Admin membuat akun Supabase biasa terlebih dahulu. Hak admin TIDAK diberikan dari browser.
- Setelah pendaftar login minimal sekali, pemilik dapat menyetujui dengan SQL: update public.toko_profil set role = 'admin' where id = (select id from auth.users where email = 'email-yang-disetujui@example.com');
- Pendaftar harus keluar dan masuk kembali agar menu Kelola Toko tampil. Jangan pernah memasukkan Supabase Secret/service_role key ke config.js.
