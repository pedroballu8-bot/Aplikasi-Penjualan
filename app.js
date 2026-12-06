(function(){
  var cfg = window.APP_CONFIG || {};
  var configured = !!(window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    cfg.SUPABASE_URL.indexOf("GANTI") < 0 && cfg.SUPABASE_ANON_KEY.indexOf("GANTI") < 0);
  var db = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  var ONGKIR = 10000, GRATIS = 150000, STATUS = ["Semua", "Menunggu Pembayaran", "Dikemas", "Dikirim", "Selesai", "Dibatalkan"];

  var $ = function(id){ return document.getElementById(id); };
  var rupiah = function(n){ return "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID"); };
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; });
  }
  var toastTimer;
  function toast(msg){
    var t = $("toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove("show"); }, 2600);
  }
  function fmtWaktu(d){ return new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }); }
  function fmtD(d){ return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var WARNA = ["#0f2a5f", "#1f4a9e", "#6d28d9", "#0f766e", "#b45309", "#be123c", "#4338ca", "#0369a1"];
  function warna(s){ var h = 0, i; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return WARNA[h % WARNA.length]; }
  function thumb(nama, url, cls, extra){
    return '<div class="thumb ' + (cls || "") + '" style="background:' + warna(nama || "?") + '">' + esc((nama || "?").charAt(0).toUpperCase()) +
      (url ? '<img src="' + esc(url) + '" alt="" loading="lazy" onerror="this.remove()">' : "") + (extra || "") + '</div>';
  }
  function ongkirDari(sub){ return sub <= 0 ? 0 : (sub >= GRATIS ? 0 : ONGKIR); }
  function dlgClose(id){ var d = $(id); if (d.open) d.close(); }

  var produk = [], cart = {}, kat = "", user = null, prof = null, orders = [], oFilter = "Semua";
  var aTab = "dash", apoList = [], apoFilter = "Semua", editId = null, afterLogin = "";
  $("namaToko").textContent = cfg.NAMA_TOKO || "Toko"; document.title = cfg.NAMA_TOKO || "Toko";

  // ===== Navigasi =====
  function go(v){
    if (user && prof && prof.role === "admin" && v !== "admin") v = "admin";
    if (v === "admin" && !(user && prof && prof.role === "admin")) v = "me";
    document.body.classList.toggle("admin-mode", !!(user && prof && prof.role === "admin"));
    ["home", "kat", "cart", "orders", "me", "admin"].forEach(function(n){ $("v" + n.charAt(0).toUpperCase() + n.slice(1)).hidden = n !== v; });
    var tab = v === "admin" ? "me" : v;
    document.querySelectorAll(".tabbar button").forEach(function(b){ b.setAttribute("aria-selected", b.dataset.go === tab); });
    window.scrollTo(0, 0);
    if (v === "orders") loadOrders();
  }
  document.addEventListener("click", function(e){
    var b = e.target.closest("[data-go]");
    if (b) go(b.dataset.go);
  });
  $("goHome").addEventListener("click", function(){ kat = ""; $("q").value = ""; renderHome(); go("home"); });
  $("goCart").addEventListener("click", function(){ go("cart"); });
  $("q").addEventListener("input", function(){ renderHome(); go("home"); });
  $("urut").addEventListener("input", renderHome);

  // ===== Produk (beranda dan kategori) =====
  function vis(){ return produk.filter(function(p){ return p.aktif; }); }
  function loadProduk(){
    if (!db) { $("pgrid").innerHTML = '<p class="err">Supabase belum dikonfigurasi. Isi URL dan key di config.js.</p>'; return Promise.resolve(); }
    return db.from("toko_produk").select("*").order("created_at", { ascending: false }).then(function(res){
      if (res.error) { toast("Gagal memuat produk: " + res.error.message); produk = []; } else produk = res.data || [];
      renderHome(); renderKat(); renderCart();
    });
  }
  function card(p){
    var d = p.harga_coret && Number(p.harga_coret) > Number(p.harga) ? Math.round((1 - p.harga / p.harga_coret) * 100) : 0;
    return '<button class="card" data-id="' + p.id + '">' + thumb(p.nama, p.gambar_url, "", (d ? '<span class="diskon">-' + d + '%</span>' : "") + (p.stok <= 0 ? '<span class="habis">Stok habis</span>' : "")) +
      '<div class="info"><span class="nama">' + esc(p.nama) + '</span><div><span class="harga">' + rupiah(p.harga) + '</span>' + (d ? '<span class="coret">' + rupiah(p.harga_coret) + '</span>' : "") +
      '</div><small>Terjual ' + p.terjual + '</small></div></button>';
  }
  function renderHome(){
    // Admin dapat menambahkan produk langsung dari halaman beranda.
    if ($("homeTambah")) $("homeTambah").hidden = !(prof && prof.role === "admin");
    var kats = Array.from(new Set(vis().map(function(p){ return p.kategori; }))).sort();
    if (kat && kats.indexOf(kat) < 0) kat = "";
    $("chips").innerHTML = ['<button data-k="" aria-pressed="' + (kat === "") + '">Semua</button>'].concat(kats.map(function(k){
      return '<button data-k="' + esc(k) + '" aria-pressed="' + (kat === k) + '">' + esc(k) + '</button>'; })).join("");
    var q = $("q").value.trim().toLowerCase(), u = $("urut").value;
    var list = vis().filter(function(p){ return (!kat || p.kategori === kat) && (!q || (p.nama + " " + p.kategori).toLowerCase().indexOf(q) >= 0); });
    list.sort(function(a, b){
      if (u === "laris") return b.terjual - a.terjual;
      if (u === "murah") return a.harga - b.harga;
      if (u === "mahal") return b.harga - a.harga;
      return 0;
    });
    $("hasil").textContent = list.length + " produk";
    $("pgrid").innerHTML = list.map(card).join("") || '<p class="muted">Produk tidak ditemukan.</p>';
  }
  $("chips").addEventListener("click", function(e){ var b = e.target.closest("button[data-k]"); if (b) { kat = b.dataset.k; renderHome(); } });
  $("homeTambah").addEventListener("click", function(){ openPr(null); });
  $("pgrid").addEventListener("click", function(e){ var b = e.target.closest(".card"); if (b) openDetail(b.dataset.id); });
  function renderKat(){
    var m = {}; vis().forEach(function(p){ m[p.kategori] = (m[p.kategori] || 0) + 1; });
    $("katGrid").innerHTML = Object.keys(m).sort().map(function(k){
      return '<button data-k="' + esc(k) + '"><b>' + esc(k) + '</b><span class="muted">' + m[k] + ' produk</span></button>'; }).join("") || '<p class="muted">Belum ada kategori.</p>';
  }
  $("katGrid").addEventListener("click", function(e){ var b = e.target.closest("button[data-k]"); if (b) { kat = b.dataset.k; $("q").value = ""; renderHome(); go("home"); } });

  // ===== Detail produk =====
  function openDetail(id){
    var p = produk.find(function(x){ return x.id === id; });
    if (!p) return;
    var n = 1, habis = p.stok <= 0, d = p.harga_coret && Number(p.harga_coret) > Number(p.harga);
    $("dDetail").innerHTML = thumb(p.nama, p.gambar_url, "dthumb") + '<h2 style="margin-top:12px">' + esc(p.nama) + '</h2>' +
      '<div><span class="harga" style="font-size:1.4rem">' + rupiah(p.harga) + '</span>' + (d ? '<span class="coret">' + rupiah(p.harga_coret) + '</span>' : "") + '</div>' +
      '<p class="muted">' + esc(p.kategori) + ' | Terjual ' + p.terjual + ' | Stok ' + p.stok + '</p><p>' + esc(p.deskripsi || "Belum ada deskripsi.") + '</p>' +
      '<div class="rowbar"><span>Jumlah</span><span class="qty"><button id="dMin" aria-label="Kurangi">−</button><b id="dQty">1</b><button id="dPlus" aria-label="Tambah">+</button></span></div>' +
      '<div class="actions"><button id="dTutup">Tutup</button><button id="dKer"' + (habis ? " disabled" : "") + '>Masukkan keranjang</button><button class="primary" id="dBeli"' + (habis ? " disabled" : "") + '>Beli sekarang</button></div>';
    $("dMin").onclick = function(){ n = Math.max(1, n - 1); $("dQty").textContent = n; };
    $("dPlus").onclick = function(){ n = Math.min(Math.max(1, p.stok), n + 1); $("dQty").textContent = n; };
    $("dTutup").onclick = function(){ dlgClose("dlgDetail"); };
    $("dKer").onclick = function(){ if (tambah(p.id, n)) { toast("Masuk keranjang"); dlgClose("dlgDetail"); } };
    $("dBeli").onclick = function(){ if (tambah(p.id, n)) { dlgClose("dlgDetail"); go("cart"); openCheckout(); } };
    $("dlgDetail").showModal();
  }

  // ===== Keranjang =====
  // Keranjang dipisahkan per akun agar tidak terbawa ke akun lain.
  // Pengunjung yang belum login memakai keranjang khusus guest.
  function cartStorageKey(){ return "toko-keranjang-" + (user && user.id ? user.id : "guest"); }
  function loadCart(){
    try { cart = JSON.parse(localStorage.getItem(cartStorageKey())) || {}; }
    catch (e) { cart = {}; }
    badge();
    if (typeof renderCart === "function") renderCart();
  }
  function saveCart(){
    try { localStorage.setItem(cartStorageKey(), JSON.stringify(cart)); }
    catch (e) {}
    badge();
  }
  function badge(){
    var n = Object.keys(cart).reduce(function(s, k){ return s + cart[k]; }, 0);
    ["cnt0", "cnt1"].forEach(function(id){ $(id).textContent = n; $(id).hidden = n === 0; });
  }
  function tambah(id, n){
    var p = produk.find(function(x){ return x.id === id; });
    var baru = (cart[id] || 0) + n;
    if (!p || p.stok <= 0) { toast("Stok habis"); return false; }
    if (baru > p.stok) { toast("Stok tersisa " + p.stok); return false; }
    cart[id] = baru; saveCart(); renderCart(); return true;
  }
  function cartItems(){
    return Object.keys(cart).map(function(id){
      var p = vis().find(function(x){ return x.id === id; });
      return p ? { p: p, qty: cart[id] } : null;
    }).filter(Boolean);
  }
  function renderCart(){
    var items = cartItems(), sub = 0;
    items.forEach(function(i){ sub += i.p.harga * i.qty; });
    $("cartList").innerHTML = items.length ? items.map(function(i){
      return '<div class="cline">' + thumb(i.p.nama, i.p.gambar_url) + '<div><b>' + esc(i.p.nama) + '</b><div class="harga">' + rupiah(i.p.harga) + '</div>' +
        '<div class="rowbar" style="margin:6px 0 0"><span class="qty"><button data-c="-" data-id="' + i.p.id + '" aria-label="Kurangi">−</button><b>' + i.qty +
        '</b><button data-c="+" data-id="' + i.p.id + '" aria-label="Tambah">+</button></span><button class="danger" data-c="x" data-id="' + i.p.id + '">Hapus</button></div></div></div>';
    }).join("") : '<div class="panel hero"><p>Keranjangmu masih kosong.</p><button class="primary" data-go="home">Mulai belanja</button></div>';
    $("cartSum").hidden = !items.length;
    $("csSub").textContent = rupiah(sub); $("csOng").textContent = ongkirDari(sub) ? rupiah(ongkirDari(sub)) : "Gratis"; $("csTot").textContent = rupiah(sub + ongkirDari(sub));
    badge();
  }
  $("cartList").addEventListener("click", function(e){
    var b = e.target.closest("button[data-c]");
    if (!b) return;
    var id = b.dataset.id;
    if (b.dataset.c === "+") tambah(id, 1);
    else if (b.dataset.c === "-") { cart[id] = (cart[id] || 1) - 1; if (cart[id] <= 0) delete cart[id]; saveCart(); renderCart(); }
    else { delete cart[id]; saveCart(); renderCart(); }
  });

  // ===== Checkout =====
  function openCheckout(){
    var items = cartItems();
    if (!items.length) { toast("Keranjang masih kosong"); return; }
    if (!user) { afterLogin = "checkout"; go("me"); toast("Masuk dulu untuk checkout"); return; }
    var sub = items.reduce(function(s, i){ return s + i.p.harga * i.qty; }, 0);
    $("coNama").value = prof.nama || ""; $("coTelp").value = prof.telepon || ""; $("coAlamat").value = prof.alamat || ""; $("coCatatan").value = ""; $("coErr").textContent = "";
    $("coSub").textContent = rupiah(sub); $("coOng").textContent = ongkirDari(sub) ? rupiah(ongkirDari(sub)) : "Gratis"; $("coTot").textContent = rupiah(sub + ongkirDari(sub));
    $("dlgCheckout").showModal();
  }
  $("btnCheckout").addEventListener("click", openCheckout);
  $("coBatal").addEventListener("click", function(){ dlgClose("dlgCheckout"); });
  $("formCo").addEventListener("submit", function(e){
    e.preventDefault();
    var items = cartItems(), nama = $("coNama").value, telp = $("coTelp").value, alamat = $("coAlamat").value;
    if (!items.length) return;
    $("coBuat").disabled = true;
    db.rpc("toko_buat_pesanan", { p_items: items.map(function(i){ return { produk_id: i.p.id, qty: i.qty }; }), p_nama: nama, p_telepon: telp, p_alamat: alamat,
      p_metode: $("coMetode").value, p_catatan: $("coCatatan").value }).then(function(res){
      $("coBuat").disabled = false;
      if (res.error) { $("coErr").textContent = res.error.message; loadProduk(); return; }
      if (!prof.alamat) { prof.nama = prof.nama || nama; prof.telepon = telp; prof.alamat = alamat; db.rpc("toko_simpan_profil", { p_nama: prof.nama, p_telepon: telp, p_alamat: alamat }); }
      cart = {}; saveCart(); dlgClose("dlgCheckout"); toast("Pesanan berhasil dibuat"); loadProduk();
      return loadOrders().then(function(){ go("orders"); var o = orders.find(function(x){ return x.id === res.data.id; }); if (o) openOrder(o); });
    });
  });

  // ===== Pesanan =====
  function badgeS(s){ return '<span class="badge ' + (s === "Dibatalkan" ? "out" : (s === "Menunggu Pembayaran" ? "low" : "")) + '">' + s + '</span>'; }
  function chipsStatus(el, aktif){
    el.innerHTML = STATUS.map(function(s){ return '<button data-s="' + s + '" aria-pressed="' + (aktif === s) + '">' + s + '</button>'; }).join("");
  }
  function loadOrders(){
    if (!db || !user) { orders = []; renderOrders(); return Promise.resolve(); }
    return db.from("toko_pesanan").select("*, toko_pesanan_item(*)").eq("user_id", user.id).order("created_at", { ascending: false }).then(function(res){
      orders = res.data || []; renderOrders();
    });
  }
  function orderCard(o, admin){
    var its = o.toko_pesanan_item || [], f = its[0], a = "";
    if (admin) {
      if (o.status === "Menunggu Pembayaran") a += '<button class="primary" data-oa="bayar" data-id="' + o.id + '">Konfirmasi pembayaran</button>';
      if (o.status === "Dikemas") a += '<button class="primary" data-oa="kirim" data-id="' + o.id + '">Kirim pesanan</button>';
      if (o.status === "Dikirim") a += '<button class="primary" data-oa="selesai" data-id="' + o.id + '">Tandai selesai</button>';
    } else if (o.status === "Dikirim") a += '<button class="primary" data-oa="terima" data-id="' + o.id + '">Pesanan diterima</button>';
    if (o.status === "Menunggu Pembayaran" || o.status === "Dikemas") a += '<button class="danger" data-oa="batal" data-id="' + o.id + '">Batalkan</button>';
    return '<div class="ocard"><div class="ohead"><b>' + esc(o.nomor) + '</b>' + badgeS(o.status) + '</div>' +
      (admin ? '<div class="muted">' + esc(o.nama_penerima) + ' | ' + esc(o.telepon) + '</div>' : "") +
      (f ? '<div class="oitem">' + thumb(f.nama, f.gambar_url) + '<div><b>' + esc(f.nama) + '</b><div class="muted">' + f.qty + ' x ' + rupiah(f.harga) + (its.length > 1 ? ' dan ' + (its.length - 1) + ' produk lain' : "") + '</div></div><span></span></div>' : "") +
      '<div class="ohead"><span class="muted">' + fmtWaktu(o.created_at) + ' | ' + esc(o.metode) + '</span><span>Total <b class="harga">' + rupiah(o.total) + '</b></span></div>' +
      '<div class="acts"><button data-oa="detail" data-id="' + o.id + '">Detail</button>' + a + '</div></div>';
  }
  function renderOrders(){
    chipsStatus($("oChips"), oFilter);
    if (!user) { $("oList").innerHTML = '<div class="panel hero"><p>Masuk untuk melihat pesananmu.</p><button class="primary" data-go="me">Masuk</button></div>'; return; }
    var list = orders.filter(function(o){ return oFilter === "Semua" || o.status === oFilter; });
    $("oList").innerHTML = list.map(function(o){ return orderCard(o, false); }).join("") || '<p class="muted">Belum ada pesanan.</p>';
  }
  $("oChips").addEventListener("click", function(e){ var b = e.target.closest("button[data-s]"); if (b) { oFilter = b.dataset.s; renderOrders(); } });
  function openOrder(o){
    var items = (o.toko_pesanan_item || []).map(function(i){
      return '<div class="oitem">' + thumb(i.nama, i.gambar_url) + '<div><b>' + esc(i.nama) + '</b><div class="muted">' + i.qty + ' x ' + rupiah(i.harga) + '</div></div><b>' + rupiah(i.subtotal) + '</b></div>'; }).join("");
    var bayar = o.status === "Menunggu Pembayaran" && o.metode !== "COD"
      ? '<div class="panel"><b>Instruksi pembayaran</b><p>' + esc(o.metode === "QRIS" ? cfg.INFO_QRIS : cfg.INFO_TRANSFER) + '</p><p>Nomor pesanan: <b>' + esc(o.nomor) + '</b></p></div>' : "";
    $("dOrder").innerHTML = '<h2>' + esc(o.nomor) + '</h2><div class="ohead">' + badgeS(o.status) + '<span class="muted">' + fmtWaktu(o.created_at) + '</span></div>' + bayar +
      '<div class="ocard" style="margin-top:10px">' + items + '</div>' +
      '<div class="panel"><b>Dikirim ke</b><div>' + esc(o.nama_penerima) + ' | ' + esc(o.telepon) + '</div><div class="muted">' + esc(o.alamat) + '</div>' + (o.catatan ? '<div class="muted">Catatan: ' + esc(o.catatan) + '</div>' : "") + '</div>' +
      '<dl class="sum"><div><dt>Subtotal</dt><dd>' + rupiah(o.subtotal) + '</dd></div><div><dt>Ongkir</dt><dd>' + (Number(o.ongkir) ? rupiah(o.ongkir) : "Gratis") + '</dd></div><div class="tot"><dt>Total (' + esc(o.metode) + ')</dt><dd>' + rupiah(o.total) + '</dd></div></dl>' +
      '<div class="actions"><button id="oTutup">Tutup</button></div>';
    $("oTutup").onclick = function(){ dlgClose("dlgOrder"); };
    $("dlgOrder").showModal();
  }
  function orderAction(e, daftar, reload){
    var b = e.target.closest("button[data-oa]");
    var o = b && daftar().find(function(x){ return x.id === b.dataset.id; });
    if (!o) return;
    var a = b.dataset.oa, rpc = null;
    if (a === "detail") { openOrder(o); return; }
    if (a === "batal") { if (!confirm("Batalkan pesanan " + o.nomor + "?")) return; rpc = ["toko_batalkan_pesanan", { p_id: o.id }]; }
    if (a === "terima") rpc = ["toko_terima_pesanan", { p_id: o.id }];
    if (a === "bayar") rpc = ["toko_ubah_status", { p_id: o.id, p_status: "Dikemas" }];
    if (a === "kirim") rpc = ["toko_ubah_status", { p_id: o.id, p_status: "Dikirim" }];
    if (a === "selesai") rpc = ["toko_ubah_status", { p_id: o.id, p_status: "Selesai" }];
    if (!rpc) return;
    db.rpc(rpc[0], rpc[1]).then(function(res){
      if (res.error) { toast(res.error.message); return; }
      toast("Pesanan diperbarui"); reload(); loadProduk();
    });
  }
  $("oList").addEventListener("click", function(e){ orderAction(e, function(){ return orders; }, loadOrders); });

  // ===== Akun =====
  function renderMe(){
    $("meGuest").hidden = !!user; $("meUser").hidden = !user; $("lblMe").textContent = user ? "Akun" : "Login Admin";
    if (!user) return;
    var nama = (prof && prof.nama) || (user.user_metadata || {}).nama || user.email;
    $("pNama").textContent = nama; $("pEmail").textContent = user.email; $("avatar").textContent = (nama || "?").charAt(0).toUpperCase();
    $("pRole").textContent = prof && prof.role === "admin" ? "Admin" : "Pembeli"; $("mAdmin").hidden = !(prof && prof.role === "admin");
  }
  function showTab(t){
    $("loginForm").hidden = t !== "login";
    $("regForm").hidden = t !== "buyer";
    $("regAdminForm").hidden = t !== "admin";
    [["tabLogin","login"],["tabReg","buyer"],["tabRegAdmin","admin"]].forEach(function(x){
      $(x[0]).setAttribute("aria-selected", t === x[1] ? "true" : "false");
    });
    ["lErr","rErr","raErr"].forEach(function(id){ $(id).textContent = ""; });
  }
  $("tabLogin").addEventListener("click", function(){ showTab("login"); });
  $("tabReg").addEventListener("click", function(){ showTab("buyer"); });
  $("tabRegAdmin").addEventListener("click", function(){ showTab("admin"); });
  function daftarAkun(nama, email, pass, err, form, adminRequest){
    if (!db) { err.textContent = "Supabase belum dikonfigurasi."; return; }
    if (pass.length < 6) { err.textContent = "Kata sandi minimal 6 karakter."; return; }
    err.textContent = "Membuat akun...";
    db.auth.signUp({ email: email, password: pass, options: { data: { nama: nama } } }).then(function(res){
      if (res.error) { err.textContent = res.error.message; return; }
      if (res.data.session) {
        form.reset();
        if (adminRequest) {
          err.textContent = "Akun berhasil dibuat, tetapi belum memiliki hak admin. Minta pemilik toko mengaktifkan role admin di Supabase. Setelah disetujui, keluar lalu masuk kembali.";
          return afterAuth(res.data.user, true);
        }
        err.textContent = ""; toast("Akun pembeli berhasil dibuat"); return afterAuth(res.data.user, true);
      }
      form.reset();
      err.textContent = adminRequest
        ? "Pendaftaran diterima. Cek email untuk konfirmasi, lalu hubungi pemilik toko agar akun ditinjau dan diberi akses admin bila disetujui."
        : "Akun dibuat. Cek email untuk konfirmasi, lalu masuk.";
    }).catch(function(e){ err.textContent = e.message || "Pendaftaran gagal."; });
  }
  function afterAuth(u, nav){
    user = u;
    // Pindah ke ruang keranjang milik akun yang baru masuk (akun baru dimulai kosong).
    loadCart();
    return db.rpc("toko_profil_saya").then(function(res){
      if (res.error) toast("Profil belum siap. Sudah menjalankan schema.sql?");
      prof = res.data || { nama: "", telepon: "", alamat: "", role: "pembeli" };
      renderMe();
      return loadOrders().then(function(){
        if (afterLogin === "checkout" && prof.role !== "admin") { afterLogin = ""; go("cart"); openCheckout(); }
        else if (prof && prof.role === "admin") { go("admin"); setA("dash"); }
        else if (nav) go("me");
        else go("home");
      });
    });
  }
  $("loginForm").addEventListener("submit", function(e){
    e.preventDefault();
    if (!db) { $("lErr").textContent = "Supabase belum dikonfigurasi."; return; }
    $("lErr").textContent = "Memeriksa...";
    db.auth.signInWithPassword({ email: $("lUser").value.trim(), password: $("lPass").value }).then(function(res){
      if (res.error) { $("lErr").textContent = /confirm/i.test(res.error.message) ? "Email belum dikonfirmasi." : "Email atau kata sandi salah."; return; }
      $("lErr").textContent = ""; $("loginForm").reset(); return afterAuth(res.data.user, true);
    });
  });
  $("regForm").addEventListener("submit", function(e){
    e.preventDefault();
    var err = $("rErr");
    if ($("rPass").value !== $("rPass2").value) { err.textContent = "Kata sandi dan pengulangannya belum sama."; return; }
    daftarAkun($("rNama").value.trim(), $("rUser").value.trim(), $("rPass").value, err, $("regForm"), false);
  });
  $("regAdminForm").addEventListener("submit", function(e){
    e.preventDefault();
    var err = $("raErr");
    if ($("raPass").value !== $("raPass2").value) { err.textContent = "Kata sandi dan pengulangannya belum sama."; return; }
    daftarAkun($("raNama").value.trim(), $("raUser").value.trim(), $("raPass").value, err, $("regAdminForm"), true);
  });
  function logoutAkun(){
    db.auth.signOut().then(function(){
      user = null; prof = null; orders = [];
      // Setelah logout, tampilkan keranjang guest, bukan keranjang akun sebelumnya.
      loadCart(); renderMe(); renderOrders(); showTab("login"); go("home");
      toast("Kamu sudah keluar");
    });
  }
  $("mKeluar").addEventListener("click", logoutAkun);
  $("aLogout").addEventListener("click", logoutAkun);
  $("mPesanan").addEventListener("click", function(){ go("orders"); });
  $("mProfil").addEventListener("click", function(){
    $("ppNama").value = prof.nama || ""; $("ppTelp").value = prof.telepon || ""; $("ppAlamat").value = prof.alamat || ""; $("ppErr").textContent = ""; $("dlgProfil").showModal();
  });
  $("ppBatal").addEventListener("click", function(){ dlgClose("dlgProfil"); });
  $("formProf").addEventListener("submit", function(e){
    e.preventDefault();
    db.rpc("toko_simpan_profil", { p_nama: $("ppNama").value, p_telepon: $("ppTelp").value, p_alamat: $("ppAlamat").value }).then(function(res){
      if (res.error) { $("ppErr").textContent = res.error.message; return; }
      prof.nama = $("ppNama").value.trim(); prof.telepon = $("ppTelp").value.trim(); prof.alamat = $("ppAlamat").value.trim();
      dlgClose("dlgProfil"); renderMe(); toast("Profil disimpan");
    });
  });

  // ===== Kelola toko (admin) =====
  $("mAdmin").addEventListener("click", function(){ go("admin"); setA("dash"); });
  function setA(t){
    if (!(user && prof && prof.role === "admin")) { go("me"); return; }
    aTab = t;
    ["dash", "produk", "pesanan", "laporan"].forEach(function(n){ $("a" + n.charAt(0).toUpperCase() + n.slice(1)).hidden = n !== t; });
    document.querySelectorAll("#aTabs button").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.a === t); });
    if (t === "dash") loadADash(); if (t === "produk") renderAP(); if (t === "pesanan") loadAPO(); if (t === "laporan") initReport();
  }
  $("aTabs").addEventListener("click", function(e){ var b = e.target.closest("button[data-a]"); if (b) setA(b.dataset.a); });
  function loadADash(){
    var from = new Date(); from.setDate(from.getDate() - 29); from.setHours(0, 0, 0, 0);
    return db.from("toko_pesanan").select("*, toko_pesanan_item(*)").gte("created_at", from.toISOString()).then(function(res){
      var all = res.data || [];
      var list = all.filter(function(o){ return o.status === "Dikirim" || o.status === "Selesai"; }), td = fmtD(new Date());
      var hari = list.filter(function(o){ return fmtD(new Date(o.created_at)) === td; });
      var sum = function(a){ return a.reduce(function(s, o){ return s + Number(o.total); }, 0); };
      var proses = all.filter(function(o){ return o.status === "Menunggu Pembayaran" || o.status === "Dikemas"; }).length;
      var menipis = vis().filter(function(p){ return p.stok <= 5; }).length;
      $("aStats").innerHTML = [["Penjualan hari ini", rupiah(sum(hari))], ["Pesanan hari ini", hari.length], ["Perlu diproses", proses], ["Stok menipis", menipis]]
        .map(function(x){ return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join("");
      var days = [], i;
      for (i = 6; i >= 0; i--) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ d: d, k: fmtD(d), v: 0 }); }
      list.forEach(function(o){ var x = days.find(function(y){ return y.k === fmtD(new Date(o.created_at)); }); if (x) x.v += Number(o.total); });
      var max = Math.max.apply(null, days.map(function(x){ return x.v; }).concat([1]));
      $("aChart").innerHTML = days.map(function(x){
        return '<div class="col"><div class="bars"><i style="height:' + (x.v / max * 100) + '%" title="' + rupiah(x.v) + '"></i></div><small>' + x.d.toLocaleDateString("id-ID", { weekday: "short" }) + '</small></div>'; }).join("");
      var top = {};
      list.forEach(function(o){ (o.toko_pesanan_item || []).forEach(function(it){ top[it.nama] = (top[it.nama] || 0) + it.qty; }); });
      var pairs = Object.keys(top).map(function(k){ return [k, top[k]]; }).sort(function(a, b){ return b[1] - a[1]; }).slice(0, 5);
      var mx = Math.max.apply(null, pairs.map(function(p){ return p[1]; }).concat([1]));
      $("aTop").innerHTML = pairs.map(function(p){ return '<div class="hrow"><span>' + esc(p[0]) + '</span><div class="hbar"><i style="width:' + (p[1] / mx * 100) + '%"></i></div><b>' + p[1] + '</b></div>'; }).join("") || '<p class="muted">Belum ada penjualan.</p>';
    });
  }
  // ===== Laporan penjualan =====
  function initReport(){
    if (!$("repFrom").value || !$("repTo").value) {
      var to = new Date(); var from = new Date(); from.setDate(from.getDate() - 29);
      $("repFrom").value = fmtD(from); $("repTo").value = fmtD(to);
    }
    loadReport();
  }
  $("repApply").addEventListener("click", loadReport);
  $("repPrint").addEventListener("click", printReportPDF);
  function printReportPDF(){
    if (!(user && prof && prof.role === "admin")) { toast("Hanya admin yang dapat mencetak laporan."); return; }
    if (!$ ("repFrom").value || !$ ("repTo").value || $("repFrom").value > $("repTo").value) {
      toast("Pilih periode laporan yang valid terlebih dahulu."); return;
    }
    var fromText = new Date($("repFrom").value + "T00:00:00").toLocaleDateString("id-ID", {day:"2-digit", month:"long", year:"numeric"});
    var toText = new Date($("repTo").value + "T00:00:00").toLocaleDateString("id-ID", {day:"2-digit", month:"long", year:"numeric"});
    var popup = window.open("", "_blank");
    if (!popup) { toast("Izinkan pop-up browser untuk mencetak PDF."); return; }
    var content = $("aLaporan").cloneNode(true);
    content.querySelectorAll("button, input, .report-note, #repErr").forEach(function(el){ el.remove(); });
    var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Laporan Penjualan</title>' +
      '<style>body{font:13px Arial,sans-serif;color:#172033;margin:28px}h1{font-size:22px;margin:0 0 5px}h2{font-size:16px;margin:22px 0 9px}.meta{color:#555;margin-bottom:20px}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:14px 0}.stat,.panel{border:1px solid #ddd;border-radius:7px;padding:11px;break-inside:avoid}.stat b{display:block;font-size:17px;margin-bottom:5px}.stat span{color:#555}.panels{display:grid;grid-template-columns:1fr 1fr;gap:10px}.hrow{display:grid;grid-template-columns:130px 1fr 65px;gap:8px;align-items:center;padding:6px 0}.hbar{height:8px;background:#eee}.hbar i{display:block;height:8px;background:#375ca8}.report-day{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #eee}.table-scroll{overflow:visible}table{width:100%;border-collapse:collapse;font-size:11px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #ddd}th{background:#f1f3f6}.num{text-align:right}.print-foot{margin-top:24px;color:#777;font-size:10px}@page{size:A4;margin:14mm}@media print{body{margin:0}.panel,.stat{break-inside:avoid}}</style></head><body>' +
      '<h1>Laporan Penjualan Toko</h1><div class="meta">Periode: ' + fromText + ' – ' + toText + '<br>Dicetak: ' + new Date().toLocaleString("id-ID") + '</div>' +
      content.innerHTML + '<div class="print-foot">Laporan dibuat dari sistem toko online.</div><script>window.onload=function(){window.print();};<\/script></body></html>';
    popup.document.open(); popup.document.write(html); popup.document.close();
  }
  function loadReport(){
    if (!(user && prof && prof.role === "admin")) return;
    var fromVal = $("repFrom").value, toVal = $("repTo").value;
    $("repErr").textContent = "";
    if (!fromVal || !toVal || fromVal > toVal) { $("repErr").textContent = "Rentang tanggal tidak valid."; return; }
    var start = new Date(fromVal + "T00:00:00");
    var end = new Date(toVal + "T00:00:00"); end.setDate(end.getDate() + 1);
    $("repStats").innerHTML = '<div class="panel">Memuat laporan...</div>';
    return db.from("toko_pesanan").select("*, toko_pesanan_item(*)")
      .gte("created_at", start.toISOString()).lt("created_at", end.toISOString())
      .order("created_at", { ascending: false }).then(function(res){
        if (res.error) { $("repErr").textContent = "Gagal memuat laporan: " + res.error.message; $("repStats").innerHTML = ""; return; }
        var all = res.data || [];
        var sales = all.filter(function(o){ return o.status === "Dikirim" || o.status === "Selesai"; });
        var omzet = sales.reduce(function(n,o){ return n + Number(o.total || 0); }, 0);
        var qty = 0, top = {}, daily = {};
        sales.forEach(function(o){
          var day = fmtD(new Date(o.created_at)); daily[day] = (daily[day] || 0) + Number(o.total || 0);
          (o.toko_pesanan_item || []).forEach(function(it){ qty += Number(it.qty || 0); top[it.nama] = (top[it.nama] || 0) + Number(it.qty || 0); });
        });
        var avg = sales.length ? omzet / sales.length : 0;
        $("repStats").innerHTML = [["Total omzet",rupiah(omzet)],["Transaksi berhasil",sales.length],["Produk terjual",qty],["Rata-rata transaksi",rupiah(avg)]]
          .map(function(x){ return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join("");
        var topPairs = Object.keys(top).map(function(k){ return [k,top[k]]; }).sort(function(a,b){ return b[1]-a[1]; }).slice(0,8);
        var topMax = Math.max.apply(null, topPairs.map(function(x){return x[1];}).concat([1]));
        $("repTop").innerHTML = topPairs.map(function(x){ return '<div class="hrow"><span>' + esc(x[0]) + '</span><div class="hbar"><i style="width:' + (x[1]/topMax*100) + '%"></i></div><b>' + x[1] + ' pcs</b></div>'; }).join("") || '<p class="muted">Belum ada produk terjual pada periode ini.</p>';
        var days = Object.keys(daily).sort();
        $("repDaily").innerHTML = days.map(function(d){ return '<div class="report-day"><span>' + new Date(d + "T00:00:00").toLocaleDateString("id-ID", {day:"2-digit",month:"short",year:"numeric"}) + '</span><b>' + rupiah(daily[d]) + '</b></div>'; }).join("") || '<p class="muted">Belum ada penjualan pada periode ini.</p>';
        $("repRows").innerHTML = sales.map(function(o){ return '<tr><td>' + esc(new Date(o.created_at).toLocaleDateString("id-ID")) + '</td><td>' + esc(o.nomor) + '</td><td>' + esc(o.nama_penerima) + '</td><td>' + esc(o.status) + '</td><td class="num">' + rupiah(o.total) + '</td></tr>'; }).join("") || '<tr><td colspan="5" class="muted">Tidak ada transaksi berhasil pada periode ini.</td></tr>';
      });
  }

  function renderAP(){
    var q = $("apq").value.trim().toLowerCase();
    $("apRows").innerHTML = produk.filter(function(p){ return !q || (p.nama + " " + p.kategori).toLowerCase().indexOf(q) >= 0; }).map(function(p){
      return '<tr><td><b>' + esc(p.nama) + '</b></td><td>' + esc(p.kategori) + '</td><td class="num">' + rupiah(p.harga) + '</td><td class="num">' + p.stok + '</td><td class="num">' + p.terjual +
        '</td><td>' + (p.aktif ? '<span class="badge">Aktif</span>' : '<span class="badge out">Nonaktif</span>') + '</td><td><div class="acts"><button data-pa="edit" data-id="' + p.id + '">Ubah</button><button class="danger" data-pa="del" data-id="' + p.id + '">Hapus</button></div></td></tr>'; }).join("");
    $("katOpts").innerHTML = Array.from(new Set(produk.map(function(p){ return p.kategori; }))).map(function(k){ return '<option value="' + esc(k) + '">'; }).join("");
  }
  $("apq").addEventListener("input", renderAP);
  function openPr(p){
    editId = p ? p.id : null; $("dpTitle").textContent = p ? "Ubah produk" : "Tambah produk";
    $("fGambarFile").value = "";
    $("fNama").value = p ? p.nama : ""; $("fKat").value = p ? p.kategori : ""; $("fStok").value = p ? p.stok : 0; $("fHarga").value = p ? p.harga : "";
    $("fCoret").value = p && p.harga_coret ? p.harga_coret : ""; $("fGambar").value = p ? p.gambar_url : ""; $("fDesk").value = p ? p.deskripsi : "";
    $("fAktif").checked = p ? p.aktif : true; $("fErr").textContent = "";
    renderImagePreview(p ? p.gambar_url : "");
    $("dlgProduk").showModal();
  }
  function renderImagePreview(url){
    var el = $("fPreview");
    if (!url) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; el.innerHTML = '<img src="' + esc(url) + '" alt="Pratinjau gambar produk" onerror="this.parentNode.hidden=true">';
  }
  $("fGambar").addEventListener("input", function(){ renderImagePreview(this.value.trim()); });
  $("fGambarFile").addEventListener("change", function(){
    var f = this.files && this.files[0];
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type) || f.size > 5 * 1024 * 1024) {
      $("fErr").textContent = "Pilih gambar JPG, PNG, WEBP, atau GIF maksimal 5 MB."; this.value = ""; return;
    }
    $("fErr").textContent = "";
    var reader = new FileReader(); reader.onload = function(){ renderImagePreview(reader.result); }; reader.readAsDataURL(f);
  });
  function uploadProductImage(file){
    if (!file) return Promise.resolve($("fGambar").value.trim());
    if (!db || !db.storage) return Promise.reject(new Error("Supabase Storage belum tersedia."));
    var ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    var path = Date.now() + "-" + Math.random().toString(36).slice(2, 10) + "." + ext;
    return db.storage.from("produk").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type }).then(function(res){
      if (res.error) throw res.error;
      var pub = db.storage.from("produk").getPublicUrl(path);
      return pub.data.publicUrl;
    });
  }
  $("apTambah").addEventListener("click", function(){ openPr(null); });
  $("fBatal").addEventListener("click", function(){ dlgClose("dlgProduk"); });
  $("formPr").addEventListener("submit", function(e){
    e.preventDefault();
    var c = $("fCoret").value.trim();
    var harga = Number($("fHarga").value), hargaCoret = c === "" ? null : Number(c);
    if (!Number.isFinite(harga) || harga < 0) { $("fErr").textContent = "Harga produk tidak valid."; return; }
    if (hargaCoret !== null && (!Number.isFinite(hargaCoret) || hargaCoret < harga)) { $("fErr").textContent = "Harga coret harus sama atau lebih besar dari harga jual."; return; }
    var file = $("fGambarFile").files && $("fGambarFile").files[0];
    if (file && (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 5 * 1024 * 1024)) {
      $("fErr").textContent = "Pilih gambar JPG, PNG, WEBP, atau GIF maksimal 5 MB."; return;
    }
    var submit = $("formPr").querySelector('button[type="submit"]'); submit.disabled = true; $("fErr").textContent = file ? "Mengunggah gambar..." : "Menyimpan produk...";
    uploadProductImage(file).then(function(gambarUrl){
      var data = { nama: $("fNama").value.trim(), kategori: $("fKat").value.trim() || "Lainnya", deskripsi: $("fDesk").value.trim(), harga: harga,
        harga_coret: hargaCoret, stok: Math.max(0, parseInt($("fStok").value, 10) || 0), gambar_url: gambarUrl, aktif: $("fAktif").checked };
      var req = editId ? db.from("toko_produk").update(data).eq("id", editId) : db.from("toko_produk").insert(data);
      return req;
    }).then(function(res){
      if (res.error) { $("fErr").textContent = res.error.message; return; }
      dlgClose("dlgProduk"); toast("Produk berhasil disimpan dan diperbarui di beranda"); return loadProduk().then(renderAP);
    }).catch(function(err){ $("fErr").textContent = err.message || "Gagal menyimpan produk."; })
      .finally(function(){ submit.disabled = false; });
  });
  $("apRows").addEventListener("click", function(e){
    var b = e.target.closest("button[data-pa]");
    var p = b && produk.find(function(x){ return x.id === b.dataset.id; });
    if (!p) return;
    if (b.dataset.pa === "edit") { openPr(p); return; }
    if (!confirm("Hapus produk “" + p.nama + "”? Riwayat pesanan tetap tersimpan.")) return;
    db.from("toko_produk").delete().eq("id", p.id).then(function(res){
      if (res.error) { toast(res.error.message); return; }
      toast("Produk dihapus"); return loadProduk().then(renderAP);
    });
  });
  function loadAPO(){
    chipsStatus($("apoChips"), apoFilter);
    return db.from("toko_pesanan").select("*, toko_pesanan_item(*)").order("created_at", { ascending: false }).limit(200).then(function(res){
      apoList = res.data || []; renderAPO();
    });
  }
  function renderAPO(){
    chipsStatus($("apoChips"), apoFilter);
    $("apoList").innerHTML = apoList.filter(function(o){ return apoFilter === "Semua" || o.status === apoFilter; }).map(function(o){ return orderCard(o, true); }).join("") || '<p class="muted">Belum ada pesanan.</p>';
  }
  $("apoChips").addEventListener("click", function(e){ var b = e.target.closest("button[data-s]"); if (b) { apoFilter = b.dataset.s; renderAPO(); } });
  $("apoList").addEventListener("click", function(e){ orderAction(e, function(){ return apoList; }, loadAPO); });

  // ===== Mulai =====
  loadCart(); badge(); renderCart(); renderMe(); renderOrders(); go("home");
  loadProduk();
  if (db) db.auth.getSession().then(function(r){ if (r.data && r.data.session) afterAuth(r.data.session.user, false); });
})();
