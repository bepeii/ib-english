// Penyimpanan lokal (IndexedDB) dan antrean sinkronisasi.
const TOKO = { kv: 'key', Reviews: 'phrase_id', Sessions: 'id', Mistakes: 'id', Phrases: 'id', rekaman: 'id', antre: 'no' };
let db;

export const data = { Settings: {}, Reviews: {}, Sessions: {}, Mistakes: {}, Phrases: {} };

const janji = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const toko = (n, m = 'readonly') => db.transaction(n, m).objectStore(n);

export async function buka() {
  const r = indexedDB.open('ib-english', 1);
  r.onupgradeneeded = () => {
    for (const [n, k] of Object.entries(TOKO)) r.result.createObjectStore(n, { keyPath: k, autoIncrement: n === 'antre' });
  };
  db = await janji(r);
  for (const n of ['Reviews', 'Sessions', 'Mistakes', 'Phrases']) {
    for (const b of await janji(toko(n).getAll())) data[n][b[TOKO[n]]] = b;
  }
  for (const b of await janji(toko('kv').getAll())) if (b.key.startsWith('set:')) data.Settings[b.key.slice(4)] = b;
}

export const kv = async (k) => (await janji(toko('kv').get(k)))?.value;
export const kvSet = (k, value) => janji(toko('kv', 'readwrite').put({ key: k, value }));
export const kvHapus = (k) => janji(toko('kv', 'readwrite').delete(k));

export const setelan = (k, d = '') => data.Settings[k]?.value ?? d;

function lokal(sheet, b) {
  if (sheet === 'Settings') {
    data.Settings[b.key] = b;
    return janji(toko('kv', 'readwrite').put({ ...b, key: 'set:' + b.key }));
  }
  data[sheet][b[TOKO[sheet]]] = b;
  return janji(toko(sheet, 'readwrite').put(b));
}

/** Simpan di perangkat dulu, lalu masukkan ke antrean untuk Spreadsheet. */
export async function catat(sheet, baris) {
  if (sheet === 'Settings' || sheet === 'Reviews') baris.updated_at = new Date().toISOString();
  await lokal(sheet, baris);
  await janji(toko('antre', 'readwrite').add({ sheet, baris }));
}
export const setSetelan = (key, value) => catat('Settings', { key, value: String(value) });

export const antrean = () => janji(toko('antre').getAll());
export async function hapusAntrean(no) {
  const t = toko('antre', 'readwrite');
  await Promise.all(no.map((n) => janji(t.delete(n))));
}

/** Gabungkan data dari Spreadsheet. Baris yang lebih baru menang. */
export async function gabung(d) {
  for (const [s, baris] of Object.entries(d || {})) {
    if (!data[s]) continue;
    for (const b of baris) {
      if (s === 'Phrases' && b.sumber !== 'saya') continue;
      const k = s === 'Settings' ? b.key : b[TOKO[s]];
      const ada = data[s][k];
      if (!k || (ada?.updated_at && ada.updated_at >= b.updated_at)) continue;
      await lokal(s, b);
    }
  }
}

export const simpanRekaman = (id, blob) => janji(toko('rekaman', 'readwrite').put({ id, blob, waktu: Date.now() }));
export const ambilRekaman = async (id) => (await janji(toko('rekaman').get(id)))?.blob;
export const jumlahRekaman = () => janji(toko('rekaman').count());
export const hapusRekaman = () => janji(toko('rekaman', 'readwrite').clear());
