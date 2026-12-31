/* Router hash. Pindah menu hanya merender dari data di memori: tanpa menunggu jaringan. */
document.documentElement.dataset.theme = Simpanan.get('tema', 'gelap');
const MENU = [['dashboard', 'Dashboard', 'dashboard'], ['kasir', 'Kasir', 'kasir'], ['kas', 'Kas', 'kas'], ['stok', 'Stok', 'stok'], ['produk', 'Produk', 'produk'], ['laporan', 'Laporan', 'laporan'], ['pengaturan', 'Pengaturan', 'atur']];
let halAktif = null;

function layarMasuk() {
  halAktif = null;
  $('#modal').innerHTML = '';
  const perluUrl = !window.CONFIG.API_URL;
  $('#app').innerHTML = `<main class="masuk-layar"><form class="kartu" novalidate><h1>Bengkel FL</h1><p class="redup" style="margin:4px 0 20px">Kasir, stok, dan keuangan bengkel</p>
    ${perluUrl ? fld('URL Web App (/exec)', `<input name="url" type="url" value="${esc(apiUrl())}" placeholder="https://script.google.com/macros/s/…/exec">`) : ''}
    ${fld('PIN', '<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="12">')}
    <button class="btn utama">Masuk</button></form></main>`;
  $('form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements, b = $('button', e.target);
    if (perluUrl) {
      const u = f.url.value.trim();
      if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u) && !u.startsWith(location.origin)) return toast('URL harus berupa alamat /exec Apps Script', true);
      Simpanan.set('apiUrl', u);
    }
    b.disabled = true; b.textContent = 'Memeriksa…';
    try {
      S.sesi = await panggil('login', undefined, undefined, f.pin.value);
      Simpanan.set('sesi', S.sesi);
      render(); await segarkan(); kirimAntrean();
    } catch (err) { toast(err.message, true); b.disabled = false; b.textContent = 'Masuk'; }
  };
}

function kerangka() {
  $('#app').innerHTML = `<div id="kerangka"><nav class="rail" aria-label="Navigasi utama"><div class="merek"><b>Bengkel FL</b><small>Workshop kayu dan akrilik</small></div>
      ${MENU.map(([k, n, i]) => `<a href="#${k}" data-m="${k}">${ikon(i)}<span>${n}</span></a>`).join('')}</nav><div class="tirai-rail"></div>
    <div class="utamaan"><header class="atas"><button class="tbl-ikon hanya-hp" data-menu aria-label="Buka menu">${ikon('menu')}</button><h1></h1>
      <span class="redup tanggal">${tgl(hariIni(), { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</span>
      <input type="search" id="cari" placeholder="Cari transaksi, bahan, produk" aria-label="Cari">
      <button class="tbl-ikon" data-notif aria-label="Notifikasi">${ikon('lonceng')}</button>
      <a class="tbl-ikon" href="#pengaturan" aria-label="Profil dan pengaturan">${ikon('atur')}</a>
      <button class="btn utama" data-catat>${ikon('tambah')} Catat transaksi</button></header>
      <div id="pita"></div><main id="isi"></main></div>
    <nav class="bawah" aria-label="Navigasi bawah">${[MENU[0], MENU[1]].map(taut).join('')}<button data-catat aria-label="Catat transaksi">${ikon('tambah')}</button>${[MENU[3], MENU[5]].map(taut).join('')}</nav></div>`;
  const k = $('#kerangka');
  $('[data-menu]').onclick = () => k.classList.add('buka');
  $('.tirai-rail').onclick = () => k.classList.remove('buka');
  $$('[data-catat]').forEach(b => b.onclick = () => catatTransaksi());
  $('[data-notif]').onclick = notifikasi;
  $('#cari').oninput = () => {
    const h = rute();
    if (!['kas', 'stok', 'produk'].includes(h)) location.hash = 'kas'; else perbarui();
  };
}
const taut = ([k, n, i]) => `<a href="#${k}" data-m="${k}">${ikon(i)}<span>${n}</span></a>`;
const rute = () => HALAMAN[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';

function daftarPeringatan() {
  const d = S.snap;
  if (!d) return [];
  const tipis = d.bahan.filter(b => b.stok_minimum > 0 && b.stok <= b.stok_minimum).length;
  return [d.peringatan, S.gagal.length && `${S.gagal.length} transaksi ditolak server`, tipis && `${tipis} bahan menipis`, d.menunggu.length && `${d.menunggu.length} penjualan menunggu dana cair`].filter(Boolean);
}
function notifikasi() { bukaModal('Notifikasi', `<div class="daftar">${daftarPeringatan().map(t => `<div>${ikon('awas')}<span>${esc(t)}</span></div>`).join('') || kosong('Tidak ada notifikasi.')}</div>`); }

function pita() {
  const p = $('#pita');
  p.innerHTML = [
    S.offline ? `<div class="pita">Koneksi ke server terputus. ${S.antrean.length} transaksi menunggu dikirim; jangan hapus data peramban.</div>` : '',
    S.snap?.peringatan ? `<div class="pita">${esc(S.snap.peringatan)}</div>` : '',
    ...S.gagal.map((g, i) => `<div class="pita">${ikon('awas')}<span style="flex:1">${esc(g.label)} ditolak: ${esc(g.pesan)}</span><button class="btn" data-buang="${i}">Mengerti, hapus</button></div>`)
  ].join('');
  $$('[data-buang]', p).forEach(b => b.onclick = () => { S.gagal.splice(Number(b.dataset.buang), 1); simpanAntrean(); });
  const n = $('[data-notif]');
  n.querySelector('.titik')?.remove();
  if (daftarPeringatan().length) n.insertAdjacentHTML('beforeend', '<i class="titik"></i>');
}

function render() {
  if (!S.sesi || S.sesi.kedaluwarsa < Date.now()) return layarMasuk();
  if (!$('#kerangka')) kerangka();
  const r = rute(), h = HALAMAN[r];
  halAktif = r;
  $('#kerangka').classList.remove('buka');
  $$('[data-m]').forEach(a => a.classList.toggle('aktif', a.dataset.m === r));
  $('.atas h1').textContent = h.judul;
  pita();
  const el = document.createElement('div');
  $('#isi').replaceChildren(el);
  if (!S.snap) { el.innerHTML = `<p class="kosong">${S.offline ? 'Server tidak terjangkau. Periksa koneksi dan URL, lalu muat ulang.' : 'Memuat data pertama…'}</p>`; return; }
  h.render(el);
}

/* Data baru datang: halaman berformulir hanya memperbarui daftarnya agar ketikan tidak hilang. */
function perbarui() {
  if (!S.sesi) return layarMasuk();
  if (!$('#kerangka')) return render();
  pita();
  const h = HALAMAN[halAktif], el = $('#isi').firstElementChild;
  if (!S.snap || !h) return render();
  if (!h.stabil) h.render(el);
  else if (!el.firstElementChild || el.firstElementChild.classList.contains('kosong')) render();
  else h.perbarui(el);
}

function keluar() {
  if (S.antrean.length && !confirm('Masih ada transaksi belum terkirim dan akan hilang. Tetap keluar?')) return;
  panggil('logout').catch(() => {});
  S.sesi = null; S.snap = null; S.antrean = []; S.gagal = []; S.periode = {};
  ['sesi', 'snap', 'antrean', 'gagal', 'periode'].forEach(k => Simpanan.del(k));
  layarMasuk();
}

addEventListener('hashchange', render);
document.addEventListener('bfl:data', perbarui);
document.addEventListener('bfl:ubah', perbarui);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.sesi) { kirimAntrean(); segarkan(); } });
render();
if (S.sesi) { segarkan(); kirimAntrean(); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
