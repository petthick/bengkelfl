/* Form transaksi. Transaksi masuk antrean (layar langsung bebas); master data menunggu server. */
const petaBahan = () => Object.fromEntries((S.snap?.bahan || []).map(b => [b.id, { ...b }]));

/* Stok di layar memperhitungkan transaksi yang masih antre. Server tetap penentu akhir. */
function stokBayangan() {
  const m = petaBahan(), produk = Object.fromEntries(S.snap.produk.map(p => [p.id, p]));
  S.antrean.forEach(({ action, data: d }) => {
    if (action === 'saveSale') produk[d.id_produk]?.resep.forEach(r => { if (m[r.id]) m[r.id].stok -= r.qty * d.qty; });
    if (action === 'saveStockIn' && m[d.id_bahan]) m[d.id_bahan].stok += d.qty * d.konversi;
    if (action === 'saveOpname' && m[d.id_bahan]) m[d.id_bahan].stok = d.stok_fisik;
  });
  return m;
}

function formPenjualan(el, { cetak = false, idProduk } = {}) {
  const produk = S.snap.produk.filter(p => p.aktif);
  if (!produk.length) { el.innerHTML = '<p class="kosong">Belum ada produk. <a class="tautan" href="#produk" data-tutup>Buat produk</a></p>'; const a = $('a', el); a.onclick = () => $('#modal').innerHTML = ''; return; }
  const kanalAwal = Simpanan.get('kanal', 'Offline');
  el.innerHTML = `<form novalidate>
    ${fld('Produk', `<select name="id_produk">${produk.map(p => `<option value="${esc(p.id)}" ${p.id === idProduk ? 'selected' : ''}>${esc(p.nama)} (${rp(p.harga_jual)})</option>`).join('')}</select>`)}
    <div class="dua-kol">${fld('Jumlah', '<input name="qty" inputmode="decimal" value="1">')}${fld('Tanggal', inTgl())}</div>
    <div class="label">Kanal</div>${pil('kanal', S.snap.opsi.kanalJual, kanalAwal)}
    <div class="dua-kol">${fld('Harga kotor', inRp('gross'))}${fld('Biaya admin', inRp('admin'))}${fld('Ongkir ditanggung', inRp('ongkir'))}${fld('Promo', inRp('promo'))}</div>
    <label class="cek"><input type="checkbox" name="lunas"> Dana sudah diterima</label>
    <div class="kotak" style="margin:8px 0 14px"><span class="label">Net diterima</span><div class="sedang" data-net></div></div>
    <div data-stok hidden><div class="pita" role="alert">${ikon('awas')}<span></span></div>
      <label class="cek"><input type="checkbox" name="override"> Override opname (stok fisik sebenarnya ada)</label>
      ${fld('Catatan override (wajib)', '<input name="catatan_override" maxlength="200">')}</div>
    <div class="aksi">${cetak ? '<button class="btn" name="cetak" value="1">Simpan dan cetak</button>' : ''}<button class="btn utama">Simpan transaksi</button></div>
  </form>`;
  const f = $('form', el), x = f.elements;
  const prod = () => produk.find(p => p.id === x.id_produk.value);
  let grossManual = false, adminManual = false;
  function hitung(e) {
    const n = e?.target?.name;
    if (n === 'gross') grossManual = true;
    if (n === 'admin') adminManual = true;
    if (n === 'id_produk' || n === 'qty') grossManual = false;
    const kanal = f.querySelector('[name=kanal]:checked').value, qty = desimal(x.qty.value) || 0;
    if (!grossManual) x.gross.value = nf.format(Math.round(prod().harga_jual * qty));
    if (n === 'kanal') adminManual = false;
    if (!adminManual) x.admin.value = nf.format(Math.round(num(x.gross.value) * (Number(S.snap.pengaturan['potongan_' + kanal]) || 0) / 100));
    if (!e || n === 'kanal') x.lunas.checked = kanal !== 'Shopee';
    $('[data-net]', f).textContent = rp(num(x.gross.value) - num(x.admin.value) - num(x.ongkir.value) - num(x.promo.value));
    const stok = stokBayangan();
    const kurang = prod().resep.filter(r => stok[r.id] && stok[r.id].stok - r.qty * qty < -1e-9).map(r => `${stok[r.id].nama} tersisa ${nf.format(stok[r.id].stok)} ${stok[r.id].satuan_dasar}`);
    $('[data-stok]', f).hidden = !kurang.length;
    $('[data-stok] span', f).textContent = kurang.length ? 'Stok kurang: ' + kurang.join('; ') : '';
  }
  f.oninput = f.onchange = hitung;
  hitung();
  f.onsubmit = ev => {
    ev.preventDefault();
    const qty = desimal(x.qty.value), kurang = !$('[data-stok]', f).hidden;
    const d = { id_produk: x.id_produk.value, qty, tanggal: x.tanggal.value, kanal: f.querySelector('[name=kanal]:checked').value,
      gross: num(x.gross.value), admin: num(x.admin.value), ongkir: num(x.ongkir.value), promo: num(x.promo.value), lunas: x.lunas.checked };
    if (!(qty > 0)) return toast('Jumlah harus lebih dari 0', true);
    const net = d.gross - d.admin - d.ongkir - d.promo;
    if (net < 0) return toast('Potongan melebihi harga kotor', true);
    if (kurang) {
      if (!x.override.checked || !x.catatan_override.value.trim()) return toast('Stok kurang. Centang override dan isi catatan.', true);
      d.override = true; d.catatan_override = x.catatan_override.value.trim();
    }
    Simpanan.set('kanal', d.kanal);
    const nama = prod().nama;
    antrekan('saveSale', d, `Penjualan ${nama}`, net);
    if (ev.submitter?.name === 'cetak') cetakNota(nama, d, net);
    if ($('#modal').firstChild) tutupModal(); else { formPenjualan(el, { cetak, idProduk: d.id_produk }); }
  };
}

function cetakNota(nama, d, net) {
  $('#cetak').innerHTML = `<b>BENGKEL FL</b><br>${esc(tgl(d.tanggal))}<hr>${esc(nama)}<br>${nf.format(d.qty)} pcs = ${rp(d.gross)}<hr>Total: <b>${rp(d.gross - d.promo)}</b><br>Kanal: ${esc(d.kanal)}<br>${d.lunas ? 'LUNAS' : 'MENUNGGU PEMBAYARAN'}<br><br>Terima kasih`;
  document.body.classList.add('cetak-nota');
  setTimeout(() => { print(); document.body.classList.remove('cetak-nota'); }, 50);
}

function formBarangMasuk(el, idBahan) {
  const bahan = S.snap.bahan;
  if (!bahan.length) { el.innerHTML = '<p class="kosong">Belum ada bahan. Tambahkan dulu di menu Stok.</p>'; return; }
  el.innerHTML = `<form novalidate>
    ${fld('Bahan', `<select name="id_bahan">${bahan.map(b => `<option value="${esc(b.id)}" ${b.id === idBahan ? 'selected' : ''}>${esc(b.nama)}</option>`).join('')}</select>`)}
    <div class="dua-kol">${fld('Jumlah dibeli', '<input name="qty" inputmode="decimal">')}${fld('Isi per satuan beli', '<input name="konversi" inputmode="decimal" value="1">')}</div>
    <p class="redup" data-info style="margin:-6px 0 12px"></p>
    <div class="dua-kol">${fld('Total harga', inRp('total'))}${fld('Tanggal', inTgl())}</div>
    <div class="label">Dibayar dari</div>${pil('kanal_bayar', S.snap.opsi.kanalBayar, 'Cash')}
    ${fld('Nomor nota / catatan', '<input name="catatan" maxlength="200">')}
    <div class="aksi"><button class="btn utama">Simpan barang masuk</button></div></form>`;
  const f = $('form', el), x = f.elements;
  f.oninput = f.onchange = () => {
    const b = bahan.find(b => b.id === x.id_bahan.value), masuk = (desimal(x.qty.value) || 0) * (desimal(x.konversi.value) || 0);
    $('[data-info]', f).textContent = `Stok bertambah ${nf.format(masuk)} ${b.satuan_dasar}` + (masuk && num(x.total.value) ? `, ${rp(num(x.total.value) / masuk)} per ${b.satuan_dasar}` : '');
  };
  f.oninput();
  f.onsubmit = e => {
    e.preventDefault();
    const d = { id_bahan: x.id_bahan.value, qty: desimal(x.qty.value), konversi: desimal(x.konversi.value), total: num(x.total.value), tanggal: x.tanggal.value, kanal_bayar: f.querySelector('[name=kanal_bayar]:checked').value, catatan: x.catatan.value };
    if (!(d.qty > 0 && d.konversi > 0 && d.total > 0)) return toast('Isi jumlah dan total harga', true);
    antrekan('saveStockIn', d, 'Barang masuk ' + bahan.find(b => b.id === d.id_bahan).nama, -d.total);
    tutupModal();
  };
}

function formKas(el, jenis) {
  const keluar = jenis === 'keluar';
  el.innerHTML = `<form novalidate>
    <div class="dua-kol">${fld('Jumlah', inRp('jumlah'))}${fld('Tanggal', inTgl())}</div>
    ${fld('Kategori', `<select name="kategori">${opsi(keluar ? S.snap.opsi.keluar : S.snap.opsi.masuk)}</select>`)}
    <div class="label">${keluar ? 'Dibayar dari' : 'Masuk ke'}</div>${pil('kanal', S.snap.opsi.kanalBayar, 'Cash')}
    ${fld('Catatan', '<input name="catatan" maxlength="200">')}
    ${keluar ? '<p class="redup">Belanja bahan dicatat di "Barang masuk". "Prive" mengurangi kas, bukan laba.</p>' : '<p class="redup">Penjualan dicatat di "Penjualan". Menu ini untuk modal dan pemasukan lain.</p>'}
    <div class="aksi"><button class="btn utama">Simpan ${keluar ? 'pengeluaran' : 'pemasukan'}</button></div></form>`;
  const f = $('form', el), x = f.elements;
  f.onsubmit = e => {
    e.preventDefault();
    const jumlah = num(x.jumlah.value), kanal = f.querySelector('[name=kanal]:checked').value;
    if (!(jumlah > 0)) return toast('Isi jumlah', true);
    const d = { jumlah, tanggal: x.tanggal.value, kategori: x.kategori.value, catatan: x.catatan.value, [keluar ? 'kanal_bayar' : 'kanal']: kanal };
    antrekan(keluar ? 'saveExpense' : 'saveIncome', d, `${keluar ? 'Pengeluaran' : 'Pemasukan'} ${d.kategori}`, keluar ? -jumlah : jumlah);
    tutupModal();
  };
}

function catatTransaksi(tab = 'jual') {
  if (!S.snap) return toast('Menunggu data pertama dari server', true);
  const TAB = { jual: ['Penjualan', formPenjualan], masuk: ['Barang masuk', formBarangMasuk], keluar: ['Pengeluaran', el => formKas(el, 'keluar')] };
  bukaModal('Catat transaksi', el => {
    el.innerHTML = `<div class="tab" role="tablist">${Object.entries(TAB).map(([k, v]) => `<button type="button" role="tab" data-t="${k}">${v[0]}</button>`).join('')}</div><div></div>`;
    const pilih = k => { $$('[data-t]', el).forEach(b => b.setAttribute('aria-selected', b.dataset.t === k)); TAB[k][1](el.lastElementChild); };
    $$('[data-t]', el).forEach(b => b.onclick = () => pilih(b.dataset.t));
    pilih(tab);
  });
}

function formOpname(b) {
  bukaModal('Opname: ' + b.nama, el => {
    el.innerHTML = `<form novalidate><p class="redup" style="margin-bottom:12px">Tercatat di sistem: ${nf.format(b.stok)} ${esc(b.satuan_dasar)}</p>
      ${fld('Stok fisik', '<input name="stok" inputmode="decimal">')}${fld('Catatan (wajib)', '<input name="catatan" maxlength="200">')}
      <div class="aksi"><button class="btn utama">Simpan opname</button></div></form>`;
    const f = $('form', el);
    f.onsubmit = e => {
      e.preventDefault();
      const v = f.elements.stok.value.trim(), stok = desimal(v), catatan = f.elements.catatan.value.trim();
      if (v === '' || !(stok >= 0) || !catatan) return toast('Isi stok fisik dan catatan', true);
      antrekan('saveOpname', { id_bahan: b.id, stok_fisik: stok, catatan }, 'Opname ' + b.nama);
      tutupModal();
    };
  });
}

function formCair(s) {
  bukaModal('Tandai dana cair', el => {
    el.innerHTML = `<form novalidate><p class="redup" style="margin-bottom:12px">${esc(s.nama_produk)}, ${tgl(s.tanggal)}. Sesuaikan bila dana yang masuk berbeda; selisihnya dicatat sebagai biaya admin.</p>
      ${fld('Dana yang cair', inRp('jumlah', Number(s.net)))}${fld('Tanggal cair', inTgl('tanggal_cair'))}
      <div class="aksi"><button class="btn utama">Tandai lunas</button></div></form>`;
    const f = $('form', el);
    f.onsubmit = e => {
      e.preventDefault();
      const jumlah = num(f.elements.jumlah.value);
      antrekan('markPaid', { id: s.id, jumlah_cair: jumlah, tanggal_cair: f.elements.tanggal_cair.value }, 'Dana cair ' + s.nama_produk, jumlah);
      tutupModal();
    };
  });
}

/* Master data: kirim langsung; kunci idempotency sama bila tombol ditekan ulang setelah gagal. */
function kirimLangsung(form, action, ambil, sesudah) {
  const key = uuid();
  form.onsubmit = async e => {
    e.preventDefault();
    const tombol = e.submitter || $('button:not([type=button])', form), teks = tombol.textContent;
    tombol.disabled = true; tombol.textContent = 'Menyimpan…';
    try { await panggil(action, ambil(), key); toast('Tersimpan'); sesudah(); }
    catch (err) { toast(err.message, true); }
    tombol.disabled = false; tombol.textContent = teks;
  };
}

function formBahan(b) {
  bukaModal(b ? 'Ubah bahan' : 'Tambah bahan', el => {
    el.innerHTML = `<form novalidate>${fld('Nama', `<input name="nama" value="${esc(b?.nama)}" maxlength="100">`)}
      <div class="dua-kol">${fld('Satuan dasar', `<input name="satuan" value="${esc(b?.satuan_dasar)}" placeholder="lembar, pcs, meter">`)}${fld('Stok minimum', `<input name="min" inputmode="decimal" value="${b ? String(b.stok_minimum).replace('.', ',') : ''}">`)}</div>
      ${b ? '' : `<div class="dua-kol">${fld('Stok awal', '<input name="stok" inputmode="decimal">')}${fld('Harga per satuan', inRp('harga'))}</div>`}
      <div class="aksi"><button class="btn utama">Simpan</button></div></form>`;
    const f = $('form', el), x = f.elements;
    kirimLangsung(f, 'saveMaterial', () => ({ id: b?.id, nama: x.nama.value, satuan_dasar: x.satuan.value, stok_minimum: desimal(x.min.value) || 0, ...(b ? {} : { stok: desimal(x.stok.value) || 0, harga_rata: num(x.harga.value) }) }), tutupModal);
  });
}

function formProduk(p) {
  const bahan = S.snap.bahan, peta = petaBahan();
  bukaModal(p ? 'Ubah produk' : 'Tambah produk', el => {
    const barisResep = (r = {}) => `<div class="baris-resep" style="display:flex;gap:8px;margin-bottom:8px">
      <select aria-label="Bahan">${bahan.map(b => `<option value="${esc(b.id)}" ${b.id === r.id ? 'selected' : ''}>${esc(b.nama)} (${esc(b.satuan_dasar)})</option>`).join('')}</select>
      <input aria-label="Qty per produk" inputmode="decimal" placeholder="qty" style="max-width:90px" value="${r.qty ? String(r.qty).replace('.', ',') : ''}">
      <button type="button" class="tbl-ikon" aria-label="Hapus baris">${ikon('tutup')}</button></div>`;
    el.innerHTML = `<form novalidate>${fld('Nama produk', `<input name="nama" value="${esc(p?.nama)}" maxlength="100">`)}
      ${fld('Harga jual', inRp('harga', p ? p.harga_jual : ''))}
      <div class="label" style="margin-bottom:6px">Resep bahan per 1 produk</div><div data-resep>${(p?.resep || []).map(barisResep).join('')}</div>
      <button type="button" class="btn" data-tambah ${bahan.length ? '' : 'disabled'}>Tambah bahan</button>
      <div class="kotak" style="margin:14px 0"><span class="label">HPP saat ini</span><div class="sedang" data-hpp></div></div>
      <label class="cek"><input type="checkbox" name="aktif" ${p && !p.aktif ? '' : 'checked'}> Tampil di kasir</label>
      <div class="aksi"><button class="btn utama">Simpan</button></div></form>`;
    const f = $('form', el), wadah = $('[data-resep]', f);
    const resep = () => $$('.baris-resep', wadah).map(d => ({ id: $('select', d).value, qty: desimal($('input', d).value) })).filter(r => r.qty > 0);
    const hitung = () => $('[data-hpp]', f).textContent = rp(resep().reduce((t, r) => t + r.qty * peta[r.id].harga_rata, 0));
    wadah.onclick = e => { const b = e.target.closest('button'); if (b) { b.parentNode.remove(); hitung(); } };
    $('[data-tambah]', f).onclick = () => { wadah.insertAdjacentHTML('beforeend', barisResep()); hitung(); };
    f.oninput = f.onchange = hitung; hitung();
    kirimLangsung(f, 'saveProduct', () => ({ id: p?.id, nama: f.elements.nama.value, harga_jual: num(f.elements.harga.value), resep: resep(), aktif: f.elements.aktif.checked }), tutupModal);
  });
}
