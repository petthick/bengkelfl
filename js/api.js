/* Transport + state lokal (cache-first) + antrean simpan. */
const Simpanan = {
  get(k, d) { try { const v = localStorage.getItem('bfl.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bfl.' + k, JSON.stringify(v)); } catch { /* penuh/diblokir */ } },
  del(k) { try { localStorage.removeItem('bfl.' + k); } catch { } }
};

const S = {
  sesi: Simpanan.get('sesi', null),
  snap: Simpanan.get('snap', null),
  antrean: Simpanan.get('antrean', []),
  gagal: Simpanan.get('gagal', []),
  periode: Simpanan.get('periode', {}),
  menyegarkan: false,
  offline: false
};

const apiUrl = () => window.CONFIG.API_URL || Simpanan.get('apiUrl', '');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12));

async function panggil(action, data, key, pin) {
  const batal = new AbortController();
  const t = setTimeout(() => batal.abort(), 30000);
  let j;
  try {
    const r = await fetch(apiUrl(), {
      method: 'POST', redirect: 'follow', signal: batal.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, data, pin, token: S.sesi && S.sesi.token, idempotency_key: key })
    });
    j = await r.json();
  } catch {
    throw Object.assign(new Error('Tidak bisa menghubungi server.'), { kode: 'JARINGAN' });
  } finally { clearTimeout(t); }
  if (!j.ok) {
    if (j.code === 'TIDAK_SAH') sesiHabis();
    throw Object.assign(new Error(j.error), { kode: j.code });
  }
  if (j.snapshot) pakaiSnapshot(j.snapshot);
  return j.data;
}

let generasi = 0;
function pakaiSnapshot(s) {
  generasi++;
  S.snap = s; Simpanan.set('snap', s);
  Object.values(S.periode).forEach(p => p.usang = true);
}

function sesiHabis() { S.sesi = null; Simpanan.del('sesi'); document.dispatchEvent(new Event('bfl:ubah')); }

async function segarkan() {
  if (!S.sesi || S.menyegarkan) return;
  S.menyegarkan = true;
  try { pakaiSnapshot(await panggil('bootstrap')); S.offline = false; }
  catch (e) { if (e.kode === 'JARINGAN') S.offline = true; else if (e.kode !== 'TIDAK_SAH') toast(e.message, true); }
  S.menyegarkan = false;
  document.dispatchEvent(new Event('bfl:data'));
}

/* Data per periode: tampilkan cache dulu, perbarui di latar belakang. */
const sedangAmbil = {};
function dataPeriode(from, to) {
  const k = from + '|' + to, c = S.periode[k];
  if ((!c || c.usang) && !sedangAmbil[k] && S.sesi) {
    sedangAmbil[k] = true;
    const g = generasi;
    panggil('listTransactions', { from, to }).then(d => {
      S.periode[k] = { d, usang: g !== generasi };
      const kunci = Object.keys(S.periode);
      if (kunci.length > 4) delete S.periode[kunci[0]];
      Simpanan.set('periode', S.periode);
      delete sedangAmbil[k];
      document.dispatchEvent(new Event('bfl:data'));
    }).catch(() => { setTimeout(() => delete sedangAmbil[k], 10000); });
  }
  return c ? c.d : null;
}

/* Antrean: layar langsung merespons, pengiriman berurutan di belakang, aman diulang (idempotency_key). */
let mengirim = false;
function antrekan(action, data, label, nilai) {
  S.antrean.push({ key: uuid(), action, data, label, nilai, coba: 0 });
  simpanAntrean();
  kirimAntrean();
}
function simpanAntrean() { Simpanan.set('antrean', S.antrean); Simpanan.set('gagal', S.gagal); document.dispatchEvent(new Event('bfl:data')); }

async function kirimAntrean() {
  if (mengirim || !S.sesi) return;
  mengirim = true;
  while (S.antrean.length && S.sesi) {
    const x = S.antrean[0];
    try {
      await panggil(x.action, x.data, x.key);
      S.antrean.shift(); S.offline = false; simpanAntrean(); toast(x.label + ' tersimpan');
    } catch (e) {
      if (e.kode === 'TIDAK_SAH') break;
      if (e.kode === 'JARINGAN') { S.offline = true; simpanAntrean(); break; }
      if ((e.kode === 'SIBUK' || e.kode === 'SERVER') && ++x.coba < 5) break;
      S.antrean.shift(); S.gagal.push({ ...x, pesan: e.message }); simpanAntrean();
      toast(x.label + ' DITOLAK: ' + e.message, true);
    }
  }
  mengirim = false;
}
addEventListener('online', kirimAntrean);
setInterval(kirimAntrean, 15000);
