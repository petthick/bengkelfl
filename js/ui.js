const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const rp = n => (n < 0 ? '-' : '') + 'Rp' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.abs(Number(n) || 0));
const num = s => { const t = String(s ?? '').trim().replace(/\./g, '').replace(',', '.'); return t === '' ? 0 : Number(t); };
const desimal = s => { const t = String(s ?? '').trim(); return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const tgl = (s, opt = { day: 'numeric', month: 'short', year: 'numeric' }) => s ? new Intl.DateTimeFormat('id-ID', { ...opt, timeZone: 'UTC' }).format(new Date(s.slice(0, 10) + 'T00:00:00Z')) : '';

const IKON = {
  dashboard: '<path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z"/>',
  kasir: '<path d="M4 10h16l1 10H3zM7 10V4h10v6M9 14h.01M12 14h.01M15 14h.01"/>',
  kas: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7V6a2 2 0 0 1 2-2h11M16 13.5h.01"/>',
  stok: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
  produk: '<path d="M12 3l5 8H7zM4 14h7v7H4zM17.5 14a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/>',
  laporan: '<path d="M4 21V10M10 21V3M16 21v-8M22 21H2"/>',
  atur: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4"/>',
  tambah: '<path d="M12 5v14M5 12h14"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', tutup: '<path d="M6 6l12 12M18 6L6 18"/>',
  awas: '<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>',
  lonceng: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'
};
const ikon = n => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${IKON[n]}</svg>`;
const badge = (teks, jenis = 'info') => `<span class="badge ${jenis}">${esc(teks)}</span>`;
const badgeKanal = k => badge(k, { Shopee: 'amber', Transfer: 'hijau', Cash: 'info', Offline: 'biru' }[k] || 'info');

let tToast;
function toast(pesan, galat) {
  const el = $('#toast');
  el.textContent = pesan; el.className = 'tampil' + (galat ? ' galat' : '');
  clearTimeout(tToast); tToast = setTimeout(() => el.className = '', galat ? 6000 : 2500);
}

function bukaModal(judul, isi) {
  $('#modal').innerHTML = `<div class="tirai"><div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(judul)}">
    <header><h2>${esc(judul)}</h2><button type="button" class="tbl-ikon" data-tutup aria-label="Tutup">${ikon('tutup')}</button></header>
    <div class="isi"></div></div></div>`;
  const badan = $('#modal .isi');
  if (typeof isi === 'function') isi(badan); else badan.innerHTML = isi;
  $$('#modal [data-tutup]').forEach(b => b.onclick = tutupModal);
  const f = $('input,select', badan); if (f && matchMedia('(min-width:768px)').matches) f.focus();
}
function tutupModal() { $('#modal').innerHTML = ''; document.dispatchEvent(new Event('bfl:data')); }
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').firstChild) tutupModal(); });

/* Titik ribuan otomatis untuk input nominal */
addEventListener('input', e => {
  if (!e.target.matches('input[data-rp]')) return;
  const d = e.target.value.replace(/\D/g, '');
  e.target.value = d ? nf.format(Number(d)) : '';
});

const fld = (label, html, kelas = '') => `<label class="fld ${kelas}"><span>${label}</span>${html}</label>`;
const inRp = (name, val = '') => `<div class="rp"><i>Rp</i><input name="${name}" data-rp inputmode="numeric" autocomplete="off" value="${val === '' ? '' : nf.format(val)}"></div>`;
const inTgl = (name = 'tanggal') => `<input type="date" name="${name}" value="${hariIni()}" required>`;
const opsi = (daftar, terpilih) => daftar.map(o => `<option ${o === terpilih ? 'selected' : ''}>${esc(o)}</option>`).join('');
const pil = (name, daftar, terpilih) => `<div class="pil">${daftar.map(o => `<label><input type="radio" name="${name}" value="${esc(o)}" ${o === terpilih ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
