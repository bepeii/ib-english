import * as S from './simpan.js';

export const status = { url: '', token: '', ai: false, pakai: [], terakhir: 0, perluMasuk: false, sibuk: false };

export class Galat extends Error {
  constructor(kode, info) { super(kode); this.kode = kode; this.info = info; }
}

const PESAN = {
  JARINGAN: 'Tidak ada koneksi internet. Coba lagi saat sudah tersambung.',
  BATAS_WAKTU: 'Jawaban terlalu lama. Internet mungkin lambat. Coba lagi.',
  PIN_SALAH: 'PIN salah.',
  TERKUNCI: 'Terlalu banyak percobaan.',
  BELUM_SIAP: 'Backend belum siap. Jalankan fungsi siapkan dan isi PIN di Script Properties.',
  TOKEN: 'Sesi masuk sudah berakhir. Masuk lagi dengan PIN.',
  KUOTA: 'Kuota AI gratis hari ini sudah habis.',
  AI_BELUM_ADA: 'API key Gemini belum diisi di Script Properties.',
  AI_KEY: 'API key Gemini ditolak. Periksa isinya di Script Properties.',
  AI_GAGAL: 'AI sedang tidak bisa menjawab. Coba lagi sebentar lagi.',
};
export const pesan = (e) => PESAN[e?.kode] || 'Ada gangguan di backend. Coba lagi.';

export function urlSah(u) {
  if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) return true;
  return location.hostname === 'localhost' && u.startsWith(location.origin);
}

export async function panggil(aksi, isi = {}, { url = status.url, batas = 60000 } = {}) {
  if (!navigator.onLine) throw new Galat('JARINGAN');
  const henti = new AbortController();
  const t = setTimeout(() => henti.abort(), batas);
  let r;
  try {
    // Tanpa header khusus, agar browser tidak mengirim preflight yang ditolak Apps Script.
    const res = await fetch(url, { method: 'POST', body: JSON.stringify({ aksi, token: status.token, ...isi }), signal: henti.signal });
    r = await res.json();
  } catch (e) {
    throw new Galat(henti.signal.aborted ? 'BATAS_WAKTU' : e instanceof SyntaxError ? 'SERVER' : 'JARINGAN');
  } finally {
    clearTimeout(t);
  }
  if (!r.ok) {
    if (r.kode === 'TOKEN') status.perluMasuk = true;
    throw new Galat(r.kode, r.pesan);
  }
  return r;
}

export async function masuk(url, pin) {
  const r = await panggil('masuk', { pin }, { url });
  Object.assign(status, { url, token: r.token, ai: r.ai, perluMasuk: false });
  await S.kvSet('url', url);
  await S.kvSet('token', r.token);
}

export async function muat() {
  status.url = (await S.kv('url')) || window.IB_BACKEND || '';
  status.token = (await S.kv('token')) || '';
  status.ai = !!(await S.kv('ai'));
  status.terakhir = (await S.kv('sinkron')) || 0;
}

/** Materi dikirim sekali agar sheet Dialogs dan Phrases terisi. */
function barisMateri(m) {
  const b = [];
  for (const d of m.dialogs) d.lines.forEach((l, i) => b.push({ sheet: 'Dialogs', baris: { id: d.id, judul: d.judul, situasi: d.situasi, level: d.level, urutan: i + 1, pembicara: l.who, teks: l.en, arti: l.id, audio: l.audio } }));
  for (const f of m.frasa) b.push({ sheet: 'Phrases', baris: { id: f.id, english: f.en, arti: f.arti, contoh: f.contoh, contoh_arti: f.contoh_id, ipa: '', audio: f.id, sumber: 'materi' } });
  return b;
}

export async function sinkron(materi) {
  if (!status.token || status.sibuk || status.perluMasuk || !navigator.onLine) return false;
  status.sibuk = true;
  try {
    const antre = (await S.antrean()).slice(0, 350);
    const kirimMateri = (await S.kv('materi')) !== materi.versi;
    const r = await panggil('sinkron', { tarik: true, ubah: [...antre.map(({ sheet, baris }) => ({ sheet, baris })), ...(kirimMateri ? barisMateri(materi) : [])] });
    await S.hapusAntrean(antre.map((a) => a.no));
    if (kirimMateri) await S.kvSet('materi', materi.versi);
    await S.gabung(r.data);
    status.pakai = r.pakai;
    status.ai = r.ai;
    status.terakhir = Date.now();
    await S.kvSet('ai', r.ai);
    await S.kvSet('sinkron', status.terakhir);
    return true;
  } catch (e) {
    console.warn('Sinkronisasi ditunda:', e.kode || e);
    return false;
  } finally {
    status.sibuk = false;
  }
}

export async function keluar() {
  status.token = '';
  status.ai = false;
  await S.kvHapus('token');
  await S.kvHapus('ai');
}
