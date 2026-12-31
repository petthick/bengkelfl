const WARNA_KANAL = { Cash: 'var(--c1)', Transfer: 'var(--c4)', Shopee: '#EDB932', Offline: 'var(--c3)' };
const kosong = t => `<p class="kosong">${t}</p>`;
const persen = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;

function barisJual(s) {
  return `<div><div class="nama"><b>${esc(s.nama_produk)}</b><small>${tgl(s.tanggal)}, ${nf.format(s.qty)} pcs</small>
    <div class="tanda">${badgeKanal(s.kanal)}${s.status === 'Menunggu' ? badge('Menunggu', 'amber') : ''}</div></div><div class="nilai">${rp(s.net)}</div></div>`;
}
const barisAntre = x => `<div><div class="nama"><b>${esc(x.label)}</b><small>Dalam antrean kirim</small></div>${badge('Menyimpan', 'amber')}<div class="nilai">${x.nilai === undefined ? '' : rp(x.nilai)}</div></div>`;

function grafikGaris(tren) {
  const nilai = tren.flatMap(t => [t.masuk, t.keluar, t.laba]), max = Math.max(1, ...nilai), min = Math.min(0, ...nilai);
  const Y = v => 170 - (v - min) / (max - min) * 160, X = i => 10 + i * 116;
  const garis = (k, w) => `<polyline fill="none" stroke="${w}" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${tren.map((t, i) => X(i) + ',' + Y(t[k])).join(' ')}"><title>${k}</title></polyline>`;
  return `<svg class="garis" viewBox="0 0 600 180" preserveAspectRatio="none" role="img" aria-label="Tren kas masuk, kas keluar, dan laba 6 bulan">
    <line x1="0" x2="600" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--garis)"/>${garis('masuk', 'var(--c1)')}${garis('keluar', 'var(--c2)')}${garis('laba', '#EDB932')}</svg>
    <div style="display:flex;justify-content:space-between">${tren.map(t => `<small>${tgl(t.bulan + '-01', { month: 'short' })}</small>`).join('')}</div>`;
}

const HALAMAN = {
  dashboard: { judul: 'Dashboard', render(el) {
    const d = S.snap, b = d.bulanIni, lalu = d.tren[d.tren.length - 2];
    const beda = lalu && lalu.laba > 0 ? persen(b.laba - lalu.laba, lalu.laba) : null;
    const bagian = [['Potongan marketplace', b.potongan, 'var(--c2)'], ['Modal bahan (HPP)', b.hpp, 'var(--c1)'], ['Biaya operasional', b.biaya, 'var(--c3)'], ['Laba bersih', b.laba, '#EDB932']];
    const dasar = Math.max(1, bagian.reduce((t, x) => t + Math.max(0, x[1]), 0));
    const maxBar = Math.max(1, ...d.tren.flatMap(t => [t.masuk, t.keluar]));
    const totalKanal = Object.values(d.kanal).reduce((a, c) => a + c, 0);
    let sudut = 0;
    const irisan = Object.entries(d.kanal).map(([k, v]) => { const a = sudut; sudut += totalKanal ? v / totalKanal * 100 : 0; return `${WARNA_KANAL[k]} ${a}% ${sudut}%`; }).join(',');
    const tipis = d.bahan.filter(x => x.stok_minimum > 0 && x.stok <= x.stok_minimum).sort((a, c) => a.stok / a.stok_minimum - c.stok / c.stok_minimum);
    const antre = S.antrean.slice().reverse().slice(0, 4);
    el.innerHTML = `<div class="dasbor">
    <div class="grid"><section class="kartu s12 u1">
      <div class="hero"><div><span class="label">Laba bersih bulan ini</span> ${beda === null ? '' : badge((beda >= 0 ? '+' : '') + nf.format(beda) + '% dari bulan lalu', beda >= 0 ? 'hijau' : 'merah')}
          <div class="besar">${rp(b.laba)}</div><small>Margin ${nf.format(persen(b.laba, b.gross - b.potongan))}% dari penjualan net</small></div>
        <div class="kotak omzet"><span class="label">Omzet kotor bulan ini</span><div class="sedang">${rp(b.gross)}</div></div>
        <div class="kotak saldo"><span class="label">Saldo kas</span><div class="sedang">${rp(d.saldo)}</div><small>Dihitung sejak ${tgl(d.pengaturan.tanggal_saldo_awal)}</small></div></div>
      <div class="tumpuk">${bagian.map(([n, v, w]) => `<i style="width:${Math.max(0, v) / dasar * 100}%;background:${w}" title="${n}: ${rp(v)}"></i>`).join('')}</div>
      <div class="legenda">${bagian.map(([n, v, w]) => `<div><i style="background:${w}"></i><span class="redup">${n}</span><b>${rp(v)}</b></div>`).join('')}</div>
    </section></div>
    <div class="grid">
      <section class="kartu s7 u5"><div class="kepala"><h2>Kas 6 bulan terakhir</h2><div class="legenda"><div><i style="background:var(--c1)"></i>Masuk</div><div><i style="background:var(--c2)"></i>Keluar</div></div></div>
        <div class="batang">${d.tren.map(t => `<div><div class="dua"><i style="height:${t.masuk / maxBar * 100}%;background:var(--c1)" title="Masuk ${rp(t.masuk)}"></i><i style="height:${t.keluar / maxBar * 100}%;background:var(--c2)" title="Keluar ${rp(t.keluar)}"></i></div><small>${tgl(t.bulan + '-01', { month: 'short' })}</small></div>`).join('')}</div></section>
      <section class="kartu s5 u5"><div class="kepala"><h2>Penjualan per kanal</h2><small>Omzet bulan ini</small></div>
        ${totalKanal ? `<div class="donat-wrap"><div class="donat" style="background:conic-gradient(${irisan})" role="img" aria-label="Porsi penjualan per kanal"></div><ul>${Object.entries(d.kanal).map(([k, v]) => `<li><i style="background:${WARNA_KANAL[k]}"></i>${k}<b>${rp(v)}</b><small>${Math.round(v / totalKanal * 100)}%</small></li>`).join('')}</ul></div>` : kosong('Belum ada penjualan bulan ini.')}</section>
    </div>
    <div class="grid">
      <section class="kartu s7 u3"><div class="kepala"><h2>Transaksi terbaru</h2><a class="tautan" href="#kas">Lihat semua</a></div>
        <div class="daftar">${antre.map(barisAntre).join('')}${d.terbaru.slice(0, 6).map(barisJual).join('') || (antre.length ? '' : kosong('Belum ada penjualan. Tekan "Catat transaksi".'))}</div></section>
      <section class="kartu s5 u4"><div class="kepala"><h2>Stok menipis</h2><span class="keluar">${ikon('awas')}</span></div>
        <div class="daftar">${tipis.slice(0, 6).map(x => { const kritis = x.stok <= x.stok_minimum / 2; return `<div><div class="nama"><b>${esc(x.nama)}</b><small>Sisa ${nf.format(x.stok)} ${esc(x.satuan_dasar)}, minimum ${nf.format(x.stok_minimum)}</small><div class="meter"><i style="width:${Math.max(0, Math.min(100, x.stok / x.stok_minimum * 100))}%;background:${kritis ? 'var(--c2)' : '#EDB932'}"></i></div></div>${badge(kritis ? 'Kritis' : 'Menipis', kritis ? 'merah' : 'amber')}</div>`; }).join('') || kosong('Semua bahan di atas batas minimum.')}</div></section>
    </div>
    <div class="grid"><section class="kartu s12 u5"><div class="kepala"><h2>Tren 6 bulan</h2><div class="legenda"><div><i style="background:var(--c1)"></i>Kas masuk</div><div><i style="background:var(--c2)"></i>Kas keluar</div><div><i style="background:#EDB932"></i>Laba</div></div></div>${grafikGaris(d.tren)}</section></div></div>`;
  } },

  kasir: { judul: 'Kasir', stabil: true, render(el) {
    el.innerHTML = `<div class="grid"><section class="kartu s7"><div data-form></div></section>
      <section class="kartu s5"><div class="kepala"><h2>Penjualan terakhir</h2></div><div class="daftar" data-hidup></div></section></div>`;
    formPenjualan($('[data-form]', el), { cetak: true });
    this.perbarui(el);
  }, perbarui(el) {
    $('[data-hidup]', el).innerHTML = S.antrean.filter(x => x.action === 'saveSale').map(barisAntre).join('') + S.snap.terbaru.map(barisJual).join('') || kosong('Belum ada penjualan.');
  } },

  kas: { judul: 'Kas', stabil: true, render(el) {
    const h = S.snap.hari;
    el.innerHTML = `<div class="alat">${fld('Dari', `<input type="date" name="dari" value="${h.slice(0, 8)}01">`)}${fld('Sampai', `<input type="date" name="sampai" value="${h}">`)}
      ${fld('Kanal', `<select name="kanal">${opsi(['Semua', ...S.snap.opsi.kanalJual])}</select>`)}
      <button class="btn utama" data-baru="keluar">Catat pengeluaran</button><button class="btn" data-baru="masuk">Catat pemasukan</button></div><div data-hidup></div>`;
    $$('[data-baru]', el).forEach(b => b.onclick = () => bukaModal(b.textContent, m => formKas(m, b.dataset.baru)));
    $('.alat', el).onchange = () => { this.batas = 100; this.perbarui(el); };
    el.lastElementChild.onclick = e => {
      const c = e.target.closest('[data-cair]');
      if (c) formCair(S.snap.menunggu.find(s => s.id === c.dataset.cair));
      if (e.target.closest('[data-lagi]')) { this.batas += 100; this.perbarui(el); }
    };
    this.batas = 100; this.perbarui(el);
  }, perbarui(el) {
    const dari = $('[name=dari]', el).value, sampai = $('[name=sampai]', el).value, kanal = $('[name=kanal]', el).value;
    const cari = ($('#cari')?.value || '').toLowerCase();
    const d = dari && sampai ? dataPeriode(dari, sampai) : null;
    const dalam = t => t >= dari && t <= sampai;
    const baris = !d ? [] : [
      ...d.penjualan.filter(s => s.status === 'Lunas' && dalam(s.tanggal_cair)).map(s => ({ t: s.tanggal_cair, w: s.waktu, n: s.nama_produk, k: s.kanal, ket: 'Penjualan', v: Number(s.net) })),
      ...d.pengeluaran.map(x => ({ t: x.tanggal, w: x.waktu, n: x.catatan || x.kategori, k: x.kanal_bayar, ket: x.kategori, v: -x.jumlah })),
      ...d.pemasukan.map(x => ({ t: x.tanggal, w: x.waktu, n: x.catatan || x.kategori, k: x.kanal, ket: x.kategori, v: Number(x.jumlah) }))
    ].filter(x => (kanal === 'Semua' || x.k === kanal) && (x.n + ' ' + x.ket).toLowerCase().includes(cari)).sort((a, b) => (b.t + b.w).localeCompare(a.t + a.w));
    const masuk = baris.reduce((t, x) => t + Math.max(0, x.v), 0), keluar = baris.reduce((t, x) => t - Math.min(0, x.v), 0);
    const tunggu = S.snap.menunggu.filter(s => !S.antrean.some(a => a.action === 'markPaid' && a.data.id === s.id));
    $('[data-hidup]', el).innerHTML = `${tunggu.length ? `<div class="grid"><section class="kartu s12"><div class="kepala"><h2>Menunggu dana cair</h2>${badge(rp(tunggu.reduce((t, s) => t + Number(s.net), 0)), 'amber')}</div><div class="daftar">${tunggu.map(s => `<div><div class="nama"><b>${esc(s.nama_produk)}</b><small>${tgl(s.tanggal)}, ${esc(s.kanal)}</small></div><div class="nilai">${rp(s.net)}</div><button class="btn" data-cair="${esc(s.id)}">Cair</button></div>`).join('')}</div></section></div>` : ''}
      <div class="grid"><section class="kartu s6"><span class="label">Kas masuk</span><div class="sedang masuk">${d ? rp(masuk) : '…'}</div></section><section class="kartu s6"><span class="label">Kas keluar</span><div class="sedang keluar">${d ? rp(keluar) : '…'}</div></section></div>
      <section class="kartu"><div class="daftar">${S.antrean.filter(x => x.action !== 'saveSale' && x.nilai !== undefined).map(barisAntre).join('')}${!d ? kosong('Memuat…') : baris.slice(0, this.batas).map(x => `<div><div class="nama"><b>${esc(x.n)}</b><small>${tgl(x.t)}, ${esc(x.ket)}</small></div>${badgeKanal(x.k)}<div class="nilai ${x.v >= 0 ? 'masuk' : 'keluar'}">${x.v >= 0 ? '+' : ''}${rp(x.v)}</div></div>`).join('') || kosong('Tidak ada transaksi pada filter ini.')}</div>
      ${baris.length > this.batas ? '<button class="btn" data-lagi>Tampilkan lagi</button>' : ''}</section>`;
  } },

  stok: { judul: 'Stok', render(el) {
    const cari = ($('#cari')?.value || '').toLowerCase();
    const list = S.snap.bahan.filter(b => b.nama.toLowerCase().includes(cari));
    el.innerHTML = `<div class="alat"><button class="btn utama" data-masuk>Barang masuk</button><button class="btn" data-baru>Tambah bahan</button></div>
      <section class="kartu"><div class="daftar">${list.map(b => { const tipis = b.stok_minimum > 0 && b.stok <= b.stok_minimum; return `<div style="flex-wrap:wrap"><div class="nama" style="flex-basis:180px"><b>${esc(b.nama)}</b><small>${rp(b.harga_rata)} per ${esc(b.satuan_dasar)}</small></div>
        ${tipis ? badge('Menipis', 'merah') : ''}<div class="nilai">${nf.format(b.stok)} ${esc(b.satuan_dasar)}</div><button class="tautan" data-opname="${esc(b.id)}">Opname</button><button class="tautan" data-ubah="${esc(b.id)}">Ubah</button></div>`; }).join('') || kosong('Belum ada bahan.')}</div></section>`;
    $('[data-masuk]', el).onclick = () => catatTransaksi('masuk');
    $('[data-baru]', el).onclick = () => formBahan();
    $$('[data-opname]', el).forEach(x => x.onclick = () => formOpname(S.snap.bahan.find(b => b.id === x.dataset.opname)));
    $$('[data-ubah]', el).forEach(x => x.onclick = () => formBahan(S.snap.bahan.find(b => b.id === x.dataset.ubah)));
  } },

  produk: { judul: 'Produk', render(el) {
    const cari = ($('#cari')?.value || '').toLowerCase(), peta = petaBahan();
    el.innerHTML = `<div class="alat"><button class="btn utama" data-baru>Tambah produk</button></div><section class="kartu"><div class="daftar">${S.snap.produk.filter(p => p.nama.toLowerCase().includes(cari)).map(p => `<div style="flex-wrap:wrap"><div class="nama" style="flex-basis:200px"><b>${esc(p.nama)}</b><small>${p.resep.map(r => `${esc(peta[r.id]?.nama || '?')} ${nf.format(r.qty)}`).join(', ') || 'Tanpa resep'}</small></div>
      ${p.aktif ? '' : badge('Nonaktif', 'merah')}<div class="nilai">${rp(p.harga_jual)}<br><small>HPP ${rp(p.hpp)}, margin ${nf.format(persen(p.harga_jual - p.hpp, p.harga_jual))}%</small></div><button class="tautan" data-ubah="${esc(p.id)}">Ubah</button></div>`).join('') || kosong('Belum ada produk.')}</div></section>`;
    $('[data-baru]', el).onclick = () => formProduk();
    $$('[data-ubah]', el).forEach(x => x.onclick = () => formProduk(S.snap.produk.find(p => p.id === x.dataset.ubah)));
  } },

  laporan: { judul: 'Laporan', stabil: true, render(el) {
    const h = S.snap.hari;
    el.innerHTML = `<div class="alat">${fld('Dari', `<input type="date" name="dari" value="${h.slice(0, 8)}01">`)}${fld('Sampai', `<input type="date" name="sampai" value="${h}">`)}<button class="btn" data-cetak>Cetak / simpan PDF</button></div><div data-hidup></div>`;
    $('.alat', el).onchange = () => this.perbarui(el);
    $('[data-cetak]', el).onclick = () => print();
    this.perbarui(el);
  }, perbarui(el) {
    const dari = $('[name=dari]', el).value, sampai = $('[name=sampai]', el).value;
    const d = dari && sampai ? dataPeriode(dari, sampai) : null, w = $('[data-hidup]', el);
    if (!d) return w.innerHTML = kosong('Memuat…');
    const dalam = t => t >= dari && t <= sampai, jml = (a, f) => a.reduce((t, x) => t + Number(f(x)), 0);
    const jual = d.penjualan.filter(s => dalam(s.tanggal)), cair = d.penjualan.filter(s => s.status === 'Lunas' && dalam(s.tanggal_cair));
    const gross = jml(jual, s => s.gross), admin = jml(jual, s => s.admin), ongkir = jml(jual, s => s.ongkir), promo = jml(jual, s => s.promo), net = jml(jual, s => s.net), hpp = jml(jual, s => s.hpp);
    const kelompok = a => Object.entries(a.reduce((m, x) => (m[x.kategori] = (m[x.kategori] || 0) + Number(x.jumlah), m), {}));
    const biaya = kelompok(d.pengeluaran.filter(x => !['Belanja bahan', 'Prive'].includes(x.kategori))), totalBiaya = jml(biaya, x => x[1]);
    const kMasuk = [['Penjualan cair', jml(cair, s => s.net)], ...kelompok(d.pemasukan)], kKeluar = kelompok(d.pengeluaran);
    const tr = (n, v, c = '') => `<tr class="${c}"><td>${esc(n)}</td><td>${rp(v)}</td></tr>`;
    w.innerHTML = `<p style="margin-bottom:12px"><b>Bengkel FL</b>, periode ${tgl(dari)} sampai ${tgl(sampai)}</p><div class="grid">
      <section class="kartu s6"><h2>Laba rugi</h2><table>${tr('Omzet kotor', gross)}${tr('Biaya admin', -admin)}${tr('Ongkir', -ongkir)}${tr('Promo', -promo)}${tr('Penjualan net', net, 'total')}${tr('HPP', -hpp)}${tr('Laba kotor', net - hpp, 'total')}${biaya.map(([n, v]) => tr(n, -v)).join('')}${tr('Laba bersih', net - hpp - totalBiaya, 'total')}</table></section>
      <section class="kartu s6"><h2>Arus kas</h2><table>${kMasuk.map(([n, v]) => tr(n, v)).join('')}${tr('Total kas masuk', jml(kMasuk, x => x[1]), 'total')}${kKeluar.map(([n, v]) => tr(n, -v)).join('')}${tr('Total kas keluar', -jml(kKeluar, x => x[1]), 'total')}${tr('Arus kas bersih', jml(kMasuk, x => x[1]) - jml(kKeluar, x => x[1]), 'total')}</table></section></div>`;
  } },

  pengaturan: { judul: 'Pengaturan', stabil: true, render(el) {
    const p = S.snap.pengaturan;
    el.innerHTML = `<div class="grid">
      <section class="kartu s6"><h2 style="margin-bottom:12px">Saldo dan potongan</h2><form data-atur novalidate>
        <div class="dua-kol">${fld('Saldo awal', inRp('saldo_awal', Number(p.saldo_awal)))}${fld('Berlaku sejak', `<input type="date" name="tanggal_saldo_awal" value="${esc(p.tanggal_saldo_awal)}">`)}
        ${S.snap.opsi.kanalJual.map(k => fld(`Potongan ${k} (%)`, `<input name="potongan_${k}" inputmode="decimal" value="${String(p['potongan_' + k]).replace('.', ',')}">`)).join('')}</div>
        <div class="aksi"><button class="btn utama">Simpan pengaturan</button></div></form></section>
      <section class="kartu s6"><h2 style="margin-bottom:12px">Ganti PIN</h2><form data-pin novalidate>
        ${fld('PIN lama', '<input type="password" name="lama" inputmode="numeric" autocomplete="current-password">')}${fld('PIN baru (6-12 angka)', '<input type="password" name="baru" inputmode="numeric" autocomplete="new-password">')}
        <div class="aksi"><button class="btn utama">Ganti PIN</button></div></form>
        <h2 style="margin:24px 0 12px">Perangkat ini</h2><div class="aksi" style="justify-content:flex-start"><button class="btn" data-tema>Ganti tema terang/gelap</button><button class="btn" data-keluar>Keluar</button></div></section></div>`;
    const f = $('[data-atur]', el), x = f.elements;
    kirimLangsung(f, 'saveSettings', () => ({ saldo_awal: num(x.saldo_awal.value), tanggal_saldo_awal: x.tanggal_saldo_awal.value, ...Object.fromEntries(S.snap.opsi.kanalJual.map(k => ['potongan_' + k, desimal(x['potongan_' + k].value) || 0])) }), () => {});
    const g = $('[data-pin]', el);
    kirimLangsung(g, 'changePin', () => ({ pin_lama: g.elements.lama.value, pin_baru: g.elements.baru.value }), () => { toast('PIN diganti. Masuk lagi.'); sesiHabis(); });
    $('[data-tema]', el).onclick = () => { const t = document.documentElement.dataset.theme === 'terang' ? 'gelap' : 'terang'; document.documentElement.dataset.theme = t; Simpanan.set('tema', t); };
    $('[data-keluar]', el).onclick = keluar;
  }, perbarui() {} }
};
