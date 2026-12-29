import * as S from './simpan.js';
import * as A from './api.js';
import * as U from './suara.js';

const app = document.getElementById('app');
const lembar = document.getElementById('lembar');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LOGO_W = 'M290 268H444V365L290 478ZM290 510L444 380V770L290 898ZM496 268H735C822 268 887 340 887 425C887 485 858 535 810 562C780 582 750 592 700 598C610 612 545 655 496 716V535C510 527 522 519 545 519H680C718 519 745 492 745 457C745 420 718 395 683 395H496Z';
const LOGO_K = 'M402 897C470 830 530 775 640 757C700 748 735 745 770 715C800 690 805 660 800 640C792 612 765 597 735 595C765 588 790 577 812 562C880 575 934 640 934 718C934 820 855 897 750 897Z';
const logo = `<svg aria-hidden="true" viewBox="290 268 644 630"><path fill="#fff" d="${LOGO_W}"/><path fill="#D8C3A5" d="${LOGO_K}"/></svg>`;
const GBR = {
  mik: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>',
  main: '<path d="M7 5l12 7-12 7z" fill="currentColor"/>', kanan: '<path d="M9 5l7 7-7 7"/>', kiri: '<path d="M15 5l-7 7 7 7"/>', tutup: '<path d="M6 6l12 12M18 6L6 18"/>',
  atur: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', rumah: '<path d="M4 11l8-7 8 7v9H4z"/>',
  bicara: '<path d="M4 5h16v11H11l-4 4v-4H4z"/>', frasa: '<path d="M6 4h12v16l-6-4-6 4z"/>', toefl: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 10l2 2 4-4M9 17h6"/>', tambah: '<path d="M12 5v14M5 12h14"/>',
};
const ikon = (n) => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24">${GBR[n]}</svg>`;
const kepala = (judul, kiri = 'beranda', kecil = '') => `<header class="atas pendek"><div class="baris">${kiri ? `<button class="ikon" data-a="${kiri}" aria-label="Kembali" style="margin-left:-12px">${ikon('kiri')}</button>` : ''}<h1 tabindex="-1" style="font-size:22px">${esc(judul)}</h1></div>${kecil ? `<p class="kutip">${esc(kecil)}</p>` : ''}</header>`;

const JARAK = [1, 3, 7, 14, 30];
const DIKUASAI = 3; // sudah lolos pengulangan berjarak 7 hari
const PERINGATAN = 'Jangan menyebut data rahasia atau informasi internal kantor.';
const ADEGAN = {
  perkenalan: { judul: 'Perkenalan', ket: 'Berkenalan dengan peserta acara dari negara lain', adegan: 'You are Kate, a participant from Australia at an international workshop. You meet the learner during the coffee break and get to know each other: names, jobs, the event.', buka: "Hi there! I don't think we've met. I'm Kate. What's your name?" },
  rapat: { judul: 'Rapat', ket: 'Memimpin rapat kerja singkat dengan mitra', adegan: 'You are Daniel, a partner from an international organization in a small work meeting. The learner leads the meeting. Talk about a simple fictional training program: goal, schedule, problems, next steps.', buka: 'Good morning! Thanks for setting up this meeting. What would you like to discuss first?' },
  tamu: { judul: 'Menerima tamu asing', ket: 'Menyambut tamu di kantor, dari lobi sampai minum teh', adegan: 'You are David Clark, a visitor from London who has just arrived in the lobby of the learner\'s office for a ten o\'clock meeting. The learner is your host.', buka: "Good morning. I'm David Clark. I have a meeting here at ten. Am I in the right place?" },
};

let M; // materi
let demo = false;
let layar = 0; // naik setiap ganti layar, agar proses lama tidak menimpa layar baru
let ses = null; // sesi harian yang sedang berjalan
let L = {}; // keadaan layar sekarang
let mundurKe = 'beranda';

/* ---------- Waktu dan statistik ---------- */
const tgl = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tambahHari = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return tgl(d); };
const selisih = (t) => Math.round((new Date(t + 'T00:00') - new Date(tgl() + 'T00:00')) / 864e5);
const idBaru = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nilai = (o) => Object.values(o);

const semuaFrasa = () => [...M.frasa, ...nilai(S.data.Phrases).map((p) => ({ id: p.id, en: p.english, arti: p.arti, contoh: p.contoh, contoh_id: p.contoh_arti, saya: true }))];
const jatuhTempo = () => { const m = new Map(semuaFrasa().map((f) => [f.id, f])); return nilai(S.data.Reviews).filter((r) => r.jatuh_tempo <= tgl() && m.has(r.phrase_id)).sort((a, b) => a.jatuh_tempo.localeCompare(b.jatuh_tempo)).map((r) => m.get(r.phrase_id)); };
const dikuasai = () => nilai(S.data.Reviews).filter((r) => Number(r.tahap) >= DIKUASAI).length;
const menitBicara = () => Math.floor(nilai(S.data.Sessions).reduce((a, s) => a + Number(s.detik_bicara || 0), 0) / 60);
function beruntun() {
  const h = new Set(nilai(S.data.Sessions).map((s) => s.tanggal));
  const d = new Date();
  if (!h.has(tgl(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (h.has(tgl(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function ringkasan(s) { try { return JSON.parse(s.ringkasan) || {}; } catch { return {}; } }
function dialogBerikut() {
  const kali = new Map(M.dialogs.map((d) => [d.id, 0]));
  for (const s of nilai(S.data.Sessions)) if (s.jenis === 'harian') { const d = ringkasan(s).dialog; if (kali.has(d)) kali.set(d, kali.get(d) + 1); }
  const min = Math.min(...kali.values());
  return M.dialogs.find((d) => kali.get(d.id) === min);
}
const frasaDialog = (id) => M.frasa.filter((f) => f.dialog === id);

/* ---------- Tampilan ---------- */
function tampil(html, keadaan = {}, { fokus = true } = {}) {
  U.berhenti();
  U.batalRekam();
  layar++;
  L = keadaan;
  app.innerHTML = (demo ? '<div class="demo">MODE DEMO: belum tersambung ke AI dan Spreadsheet</div>' : '') + html;
  if (fokus) { scrollTo(0, 0); app.querySelector('h1')?.focus({ preventScroll: true }); }
}
const nav = (aktif) => `<nav class="nav" aria-label="Menu utama">${[['beranda', 'rumah', 'Beranda'], ['bicara', 'bicara', 'Bicara'], ['frasa', 'frasa', 'Frasa'], ['toefl', 'toefl', 'TOEFL']].map(([a, i, t]) => `<button data-a="${a}" ${a === aktif ? 'aria-current="page"' : ''}>${ikon(i)}${t}</button>`).join('')}</nav>`;
const kartu = (a, v, judul, ket, garis) => `<button class="kartu ${garis ? 'garis' : ''}" data-a="${a}" data-v="${esc(v)}"><span class="tumpuk"><b>${esc(judul)}</b><span class="kecil">${esc(ket)}</span></span>${ikon('kanan')}</button>`;
const kata = (t, hilang) => { let i = -1; return t.split(/(\s+)/).map((k) => { if (!k.trim()) return k; i++; return `<button class="kata ${hilang?.has(i) ? 'hilang' : ''}" data-a="kata" data-v="${esc(k)}">${esc(k)}</button>`; }).join(''); };
const pilihLaju = () => `<div class="laju" role="group" aria-label="Kecepatan">${[0.75, 1, 1.25].map((l) => `<button data-a="laju" data-v="${l}" aria-pressed="${U.laju() === l}">${String(l).replace('.', ',')}x</button>`).join('')}</div>`;
const tombolMik = (ket = 'Ketuk untuk merekam') => `<button class="mik" id="mik" data-a="mik" aria-label="Mulai merekam">${ikon('mik')}</button><p class="ket" id="ket" aria-live="polite">${ket}</p>`;
const kabar = (t, galat) => { const k = document.getElementById('kabar'); if (k) k.innerHTML = t ? `<div class="kabar ${galat ? 'galat' : ''}">${t}</div>` : ''; if (t) k.scrollIntoView({ block: 'center' }); };
const alasanTanpaAI = () => (demo ? 'Mode demo tidak memakai AI.' : !navigator.onLine ? 'Anda sedang offline.' : A.status.perluMasuk ? 'Sesi masuk sudah berakhir.' : !A.status.ai ? 'API key Gemini belum diisi.' : L.kuota || kuotaHabis ? 'Kuota AI gratis hari ini sudah habis.' : '');
let kuotaHabis = false;

function halMasuk(galat = '') {
  const u = A.status.url;
  tampil(`<main class="muka">${logo}<h1 tabindex="-1">IB English</h1><form class="tumpuk l" data-f="masuk">
    ${u ? '' : `<label>Alamat backend (URL /exec dari Apps Script)<input name="url" type="url" inputmode="url" required value="${esc(u)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off"></label>`}
    <label>PIN<input class="pin" name="pin" type="text" inputmode="numeric" pattern="[0-9]{6,12}" maxlength="12" title="6 sampai 12 angka" required autocomplete="off"></label>
    <div id="kabar" role="alert">${galat ? `<div class="kabar galat">${esc(galat)}</div>` : ''}</div>
    <button class="btn utama">Masuk</button></form>
    <div class="tumpuk">${u ? '<button class="btn teks" data-a="ubahUrl">Ubah alamat backend</button>' : ''}<button class="btn teks" data-a="demo">Coba mode demo dulu</button></div></main>`);
}

function halBeranda() {
  const n = jatuhTempo().length;
  const sudah = nilai(S.data.Sessions).some((s) => s.jenis === 'harian' && s.tanggal === tgl());
  const d = ses ? M.dialogs.find((x) => x.id === ses.dialog) : dialogBerikut();
  const t = S.setelan('toefl_tanggal');
  const sisa = t ? selisih(t) : null;
  const baru = nilai(S.data.Reviews).map((r) => r.jatuh_tempo).sort()[0];
  tampil(`<header class="atas"><div class="baris pisah"><div class="merek">${logo}IB English</div><button class="ikon" data-a="atur" aria-label="Pengaturan" style="margin-right:-10px">${ikon('atur')}</button></div>
    <div class="tumpuk"><p class="aksen">${ses ? 'Latihan belum selesai' : sudah ? 'Latihan hari ini selesai. Mau lanjut?' : 'Latihan hari ini, 15 menit'}</p><h1 tabindex="-1">${esc(d.judul)}</h1><p class="kutip" lang="en">"${esc(frasaDialog(d.id)[0].en)}"</p></div>
    <button class="btn utama" data-a="mulai">${ikon('mik')}${ses ? 'Lanjutkan latihan' : sudah ? 'Latihan berikutnya' : 'Mulai latihan hari ini'}</button></header>
    <main class="isi"><div class="tiga angka"><div><b>${beruntun()}</b><span>hari beruntun</span></div><div><b>${menitBicara()}</b><span>menit berbicara</span></div><div><b>${dikuasai()}</b><span>frasa dikuasai</span></div></div>
    ${A.status.perluMasuk ? kartu('masukLagi', '', 'Masuk lagi untuk sinkronisasi', 'Progres Anda tetap aman di HP ini') : ''}
    ${n ? kartu('ulang', '', `${n} frasa perlu diulang`, `Sekitar ${Math.max(1, Math.ceil(n / 4))} menit, bisa tanpa internet`) : `<div class="kartu"><span class="tumpuk"><b>Tidak ada frasa untuk diulang</b><span class="kecil">${baru ? `Berikutnya ${esc(tglIndo(baru))}` : 'Frasa muncul di sini setelah latihan pertama'}</span></span></div>`}
    ${kartu('toefl', '', sisa === null ? 'Kapan tes TOEFL Anda?' : sisa > 0 ? `Tes TOEFL ${sisa} hari lagi` : sisa === 0 ? 'Tes TOEFL hari ini. Semoga lancar!' : 'Tanggal tes TOEFL sudah lewat', t ? `${S.setelan('toefl_jenis', 'iBT')}, target ${S.setelan('toefl_target', '-').replace('.', ',')}` : 'Isi tanggal dan target skor', true)}</main>${nav('beranda')}`);
}
const tglIndo = (t) => new Date(t + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

function halBicara() {
  const a = alasanTanpaAI();
  tampil(`${kepala('Bicara', '')}<main class="isi"><section class="tumpuk l"><h2>Roleplay dengan AI</h2>${a ? `<div class="kabar">${a} Roleplay diganti latihan peran dari dialog tersimpan.</div>` : ''}${Object.entries(ADEGAN).map(([k, x]) => kartu('peranLepas', k, x.judul, x.ket)).join('')}</section>
    <section class="tumpuk l"><h2>Shadowing per dialog</h2>${M.dialogs.map((d) => kartu('tiruLepas', d.id, d.judul, `${ADEGAN[d.situasi].judul}, level ${d.level}`, true)).join('')}</section></main>${nav('bicara')}`);
}

function halFrasa() {
  const daftar = semuaFrasa().filter((f) => S.data.Reviews[f.id] || f.saya);
  const st = (f) => { const r = S.data.Reviews[f.id]; return !r ? 'Belum diulang' : Number(r.tahap) >= DIKUASAI ? 'Dikuasai' : r.jatuh_tempo <= tgl() ? 'Perlu diulang' : `Diulang lagi ${tglIndo(r.jatuh_tempo)}`; };
  tampil(`${kepala('Frasa', '')}<main class="isi">${jatuhTempo().length ? '<button class="btn utama" data-a="ulang">Mulai mengulang</button>' : ''}
    ${daftar.length ? `<div class="tumpuk l">${daftar.map((f) => `<div class="kartu garis"><span class="tumpuk"><b lang="en">${esc(f.en)}</b><span class="kecil">${esc(f.arti)}</span><span class="kecil" style="color:var(--redup)">${st(f)}${f.saya ? ', frasa Anda' : ''}</span></span><button class="ikon" data-a="dengarFrasa" data-v="${esc(f.id)}" aria-label="Dengar: ${esc(f.en)}">${ikon('main')}</button></div>`).join('')}</div>` : '<p>Frasa dari setiap latihan akan terkumpul di sini. Mulai latihan pertama untuk mendapatkan 4 frasa.</p>'}
    <form class="tumpuk l" data-f="frasa"><h2>Tambah frasa sendiri</h2><label>Frasa bahasa Inggris<input name="en" lang="en" required maxlength="150"></label><label>Arti<input name="arti" required maxlength="150"></label><button class="btn">${ikon('tambah')}Simpan frasa</button></form></main>${nav('frasa')}`);
}

function halToefl() {
  const j = S.setelan('toefl_jenis', 'iBT');
  tampil(`${kepala('TOEFL', '')}<main class="isi"><form class="tumpuk l" data-f="toefl"><h2>Rencana tes Anda</h2>
    <label>Jenis tes<select name="jenis"><option ${j === 'iBT' ? 'selected' : ''} value="iBT">TOEFL iBT (skala 1 sampai 6)</option><option ${j === 'ITP' ? 'selected' : ''} value="ITP">TOEFL ITP Level 1 (310 sampai 677)</option></select></label>
    <label>Target skor<input name="target" inputmode="decimal" required value="${esc(S.setelan('toefl_target').replace('.', ','))}"></label>
    <label>Tanggal tes<input name="tanggal" type="date" required value="${esc(S.setelan('toefl_tanggal'))}"></label>
    <div id="kabar" role="status"></div><button class="btn">Simpan rencana</button></form>
    <p class="kecil">Latihan soal dan simulasi masuk di Tahap 2.</p></main>${nav('toefl')}`);
}

async function halAtur() {
  const n = (await S.antrean()).length;
  const rek = await S.jumlahRekaman();
  const batas = Number(S.setelan('batas_harian')) || 0;
  const pakai = A.status.pakai.reduce((a, p) => a + Number(p.permintaan), 0);
  const v = U.suaraInggris();
  const tema = S.setelan('tema', 'auto');
  const aksen = S.setelan('aksen', 'en-US');
  tampil(`${kepala('Pengaturan')}<main class="isi">
    <section class="tumpuk l"><h2>Kuota AI hari ini</h2>${demo ? '<p>Tersedia setelah masuk dengan PIN.</p>' : `<p>${pakai} permintaan${batas ? `, perkiraan sisa ${Math.max(0, batas - pakai)} dari ${batas}` : ''}.</p>${A.status.pakai.map((p) => `<p class="kecil">${esc(p.layanan)}: ${esc(p.permintaan)} permintaan, ${Number(p.token).toLocaleString('id-ID')} token, ${esc(p.gagal)} gagal</p>`).join('')}
      <label>Batas permintaan per hari (lihat di AI Studio)<input type="number" min="0" inputmode="numeric" data-s="batas_harian" value="${batas || ''}" placeholder="Belum diisi"></label>`}</section>
    <section class="tumpuk l"><h2>Suara dan tampilan</h2>
      <label>Aksen suara HP<select data-s="aksen"><option value="en-US" ${aksen === 'en-US' ? 'selected' : ''}>Amerika</option><option value="en-GB" ${aksen === 'en-GB' ? 'selected' : ''}>Inggris</option></select></label>
      <label>Suara untuk roleplay<select data-s="suara"><option value="">Pilih otomatis</option>${v.map((x) => `<option value="${esc(x.voiceURI)}" ${x.voiceURI === S.setelan('suara') ? 'selected' : ''}>${esc(x.name)} (${esc(x.lang)})</option>`).join('')}</select></label>
      ${v.length ? '<button class="btn garis" data-a="tesSuara">Dengar contoh suara</button>' : '<div class="kabar">HP ini belum punya suara bahasa Inggris. Tambahkan dari pengaturan text-to-speech HP.</div>'}
      <label>Tampilan<select data-s="tema">${[['auto', 'Ikuti HP'], ['terang', 'Terang'], ['gelap', 'Gelap']].map(([k, t]) => `<option value="${k}" ${k === tema ? 'selected' : ''}>${t}</option>`).join('')}</select></label></section>
    <section class="tumpuk l"><h2>Data</h2><p>${n ? `${n} perubahan menunggu dikirim ke Spreadsheet.` : 'Semua perubahan sudah terkirim.'} ${A.status.terakhir ? `<span class="kecil">Terakhir ${new Date(A.status.terakhir).toLocaleString('id-ID')}</span>` : ''}</p>
      <div id="kabar" role="status"></div>${demo ? '' : '<button class="btn garis" data-a="sinkron">Sinkronkan sekarang</button>'}
      <p>${rek} rekaman tersimpan di HP ini saja. Rekaman hanya dikirim ke Gemini saat Anda roleplay atau memilih "Periksa kata".</p>${rek ? '<button class="btn garis" data-a="hapusRekaman">Hapus semua rekaman</button>' : ''}</section>
    <section class="tumpuk l"><h2>Tentang suara</h2><p class="kecil">Audio dialog dan frasa adalah Suara AI yang dibuat dengan Kokoro (Apache 2.0). Suara roleplay memakai Suara AI bawaan HP. Pelafalan IPA dari CMU Pronouncing Dictionary, dengan beberapa koreksi manual.</p></section>
    <button class="btn garis" data-a="keluar">${demo ? 'Keluar dari mode demo' : 'Keluar'}</button></main>`);
}

/* ---------- Sesi harian ---------- */
const LANGKAH = ['ulang', 'dialog', 'tiru', 'peran', 'ringkas'];
const NAMA = { ulang: 'Ulangi frasa', dialog: 'Dialog baru', tiru: 'Tirukan', peran: 'Roleplay', ringkas: 'Ringkasan' };
const simpanSes = () => S.kvSet('aktif', ses);
const kepalaSesi = (judul) => {
  if (!ses || L0 !== 'sesi') return kepala(judul, 'tutup');
  const i = LANGKAH.indexOf(ses.langkah);
  return `<header class="atas pendek"><div class="langkah" role="img" aria-label="Langkah ${i + 1} dari 5">${LANGKAH.map((_, j) => `<i class="${j <= i ? 'sudah' : ''}"></i>`).join('')}</div><div class="baris pisah"><h1 tabindex="-1" style="font-size:22px">${esc(judul)}</h1><button class="ikon" data-a="tutup" aria-label="Jeda latihan" style="margin-right:-12px">${ikon('tutup')}</button></div></header>`;
};
let L0 = 'lepas'; // 'sesi' = bagian dari sesi harian, 'lepas' = latihan sendiri
let detikLepas = 0, mulaiLepas = 0;

async function mulaiSesi() {
  L0 = 'sesi';
  if (!ses) {
    ses = { tanggal: tgl(), dialog: dialogBerikut().id, langkah: jatuhTempo().length ? 'ulang' : 'dialog', durasi: 0, bicara: 0, koreksi: [] };
    await simpanSes();
  }
  buatLangkah();
}
function buatLangkah() {
  const d = M.dialogs.find((x) => x.id === ses.dialog);
  if (ses.langkah === 'ulang') { const f = jatuhTempo().slice(0, 8); return f.length ? halUlang(f) : maju(); }
  if (ses.langkah === 'dialog') return halDialog(d);
  if (ses.langkah === 'tiru') return halTiru(d, 4);
  if (ses.langkah === 'peran') return halPraPeran(d.situasi, d);
  return halRingkas();
}
async function maju() {
  if (L0 !== 'sesi') return selesaiLepas();
  if (ses.langkah === 'dialog') {
    for (const f of frasaDialog(ses.dialog)) if (!S.data.Reviews[f.id]) await S.catat('Reviews', { phrase_id: f.id, tahap: 0, jatuh_tempo: tambahHari(1), terakhir: tgl(), hasil: 'baru' });
  }
  ses.langkah = LANGKAH[LANGKAH.indexOf(ses.langkah) + 1];
  await simpanSes();
  buatLangkah();
}
function mulaiLepas_(ke) { L0 = 'lepas'; detikLepas = 0; mulaiLepas = Date.now(); mundurKe = ke; }
async function selesaiLepas() {
  if (detikLepas > 0 || L.jenis === 'ulang') await S.catat('Sessions', { id: idBaru(), tanggal: tgl(), jenis: L.jenis || 'latihan', durasi: Math.round((Date.now() - mulaiLepas) / 1000), detik_bicara: detikLepas, ringkasan: JSON.stringify({ judul: L.judul || '' }) });
  detikLepas = 0;
  A.sinkron(M);
  PERGI[mundurKe]();
}
async function tambahBicara(detik) {
  if (L0 === 'sesi' && ses) { ses.bicara += detik; await simpanSes(); } else detikLepas += detik;
}
setInterval(() => { if (L0 === 'sesi' && ses && L.sesi && !document.hidden) { ses.durasi++; if (ses.durasi % 15 === 0) simpanSes(); } }, 1000);

/* Ulangi frasa */
function halUlang(daftar, i = 0) {
  const f = daftar[i];
  tampil(`${kepalaSesi(NAMA.ulang)}<main class="isi"><p class="kecil">Frasa ${i + 1} dari ${daftar.length}. Ucapkan dalam bahasa Inggris, lalu lihat jawabannya.</p><p class="kalimat">${esc(f.arti)}</p><div id="jawab" class="tumpuk l"></div><div id="kabar"></div></main>
    <div class="bawah" id="bawah">${tombolMik()}<button class="btn garis" data-a="bukaFrasa">Lihat jawaban</button></div>`, { sesi: true, jenis: 'ulang', judul: 'Ulangi frasa', daftar, i, f, rekId: 'f-' + f.id, setelah: () => bukaFrasa() });
  if (!f.saya) U.siapkan(f.id).catch(() => {});
}
function bukaFrasa() {
  const f = L.f;
  document.getElementById('jawab').innerHTML = `<p class="kalimat" lang="en">${kata(f.en)}</p>${f.contoh ? `<div class="baris pisah"><p lang="en">${esc(f.contoh)}</p><button class="ikon" data-a="dengarContoh" data-v="${esc(f.id)}x" aria-label="Dengar contoh kalimat">${ikon('main')}</button></div><p class="kecil">${esc(f.contoh_id)}</p>` : ''}<div class="baris" style="flex-wrap:wrap"><button class="btn garis" style="width:auto" data-a="dengarFrasa" data-v="${esc(f.id)}">${ikon('main')}Dengar</button>${L.rekam ? `<button class="btn garis" style="width:auto" data-a="rekamanku">${ikon('main')}Rekaman saya</button>` : ''}</div>`;
  document.getElementById('bawah').innerHTML = '<p class="ket">Seberapa lancar Anda mengucapkannya?</p><div class="tiga"><button class="btn garis" data-a="nilai" data-v="lupa">Lupa</button><button class="btn garis" data-a="nilai" data-v="ragu">Ragu</button><button class="btn" data-a="nilai" data-v="bisa">Bisa</button></div>';
  dengarFrasa(f.id);
}
async function nilaiFrasa(h) {
  const { f, i, daftar } = L;
  let t = Number(S.data.Reviews[f.id]?.tahap || 0);
  t = h === 'bisa' ? Math.min(JARAK.length - 1, t + 1) : h === 'lupa' ? 0 : t;
  await S.catat('Reviews', { phrase_id: f.id, tahap: t, jatuh_tempo: tambahHari(JARAK[t]), terakhir: tgl(), hasil: h });
  if (i + 1 < daftar.length) halUlang(daftar, i + 1); else maju();
}
async function dengarFrasa(id) {
  const f = semuaFrasa().find((x) => x.id === id);
  if (f) await (f.saya ? U.ucap(f.en) : U.putar(id)).catch(gagalPutar);
}
const gagalPutar = () => kabar('Audio tidak bisa diputar. Periksa volume dan koneksi, lalu coba lagi.', true);

/* Dialog baru */
function halDialog(d) {
  tampil(`${kepalaSesi(d.judul)}<main class="isi"><div class="baris pisah" style="flex-wrap:wrap"><span class="kecil">Suara AI. Ketuk baris untuk mendengar.</span>${pilihLaju()}</div>
    <div class="tumpuk l">${d.lines.map((l, i) => `<button class="dlg ${l.who === 'B' ? 'saya' : ''}" data-a="baris" data-v="${i}"><b lang="en">${esc(l.en)}</b><span class="kecil arti">${esc(l.id)}</span></button>`).join('')}</div>
    <section class="tumpuk l"><h2>4 frasa baru</h2>${frasaDialog(d.id).map((f) => `<div class="kartu garis"><span class="tumpuk"><b lang="en">${kata(f.en)}</b><span class="kecil">${esc(f.arti)}</span></span><button class="ikon" data-a="dengarFrasa" data-v="${f.id}" aria-label="Dengar: ${esc(f.en)}">${ikon('main')}</button></div>`).join('')}</section><div id="kabar"></div></main>
    <div class="bawah"><button class="btn garis" data-a="putarSemua">${ikon('main')}Putar semua</button><button class="btn" data-a="maju">Lanjut menirukan</button></div>`, { sesi: true, d });
  d.lines.forEach((l) => U.siapkan(l.audio).catch(() => {}));
}
async function putarBaris(i) {
  const n = layar;
  const b = app.querySelectorAll('.dlg');
  b.forEach((x, j) => x.classList.toggle('main', j === i));
  if (L.semua) b[i].scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  try { await U.putar(L.d.lines[i].audio); } catch { gagalPutar(); L.semua = false; }
  if (n === layar) b[i].classList.remove('main');
}
async function putarSemua() {
  const n = layar;
  const kode = (L.semua = idBaru());
  for (let i = 0; i < L.d.lines.length; i++) { await putarBaris(i); if (n !== layar || L.semua !== kode) return; }
  L.semua = false;
}

/* Shadowing */
function halTiru(d, maks) {
  let baris = d.lines.filter((l) => l.who === 'B');
  if (!maks) baris = d.lines;
  halTiruBaris({ d, baris, i: 0, babak: 1 });
}
function halTiruBaris(k) {
  const l = k.baris[k.i];
  const buta = k.babak === 2;
  tampil(`${kepalaSesi(NAMA.tiru)}<main class="isi"><p class="kecil">Kalimat ${k.i + 1} dari ${k.baris.length}. ${buta ? 'Sekarang ucapkan tanpa melihat teks.' : 'Dengar, lalu tirukan irama dan tekanannya.'}</p>
    <div id="teks">${teksTiru(l, buta)}</div><p>${esc(l.id)}</p>
    <div class="baris" style="flex-wrap:wrap"><button class="btn garis" style="width:auto" data-a="contoh">${ikon('main')}Dengar contoh</button>${pilihLaju()}</div><div id="hasil" class="tumpuk l"></div><div id="kabar" role="status"></div>
    <div class="baris pisah"><button class="btn teks" style="width:auto" data-a="teks">${buta ? 'Tampilkan teks' : 'Sembunyikan teks'}</button><button class="btn teks" style="width:auto" data-a="lapor" data-v="${l.audio}">Laporkan pelafalan salah</button></div></main>
    <div class="bawah">${tombolMik()}<button class="btn garis" id="lanjut" data-a="tiruLanjut">${buta ? (k.i + 1 < k.baris.length ? 'Kalimat berikutnya' : 'Selesai menirukan') : 'Coba tanpa teks'}</button></div>`,
  { ...k, sesi: true, l, buta, jenis: 'tiru', judul: k.d.judul, rekId: `${l.audio}-${k.babak}`, setelah: hasilTiru });
  U.siapkan(l.audio).then(() => { if (L.l === l && !buta && !U.sedangRekam()) return U.putar(l.audio); }).catch(gagalPutar);
}
const teksTiru = (l, buta, hilang) => (buta ? '<p class="sembunyi kecil">Teks disembunyikan</p>' : `<p class="kalimat" lang="en">${kata(l.en, hilang)}</p>`);
function hasilTiru() {
  document.getElementById('hasil').innerHTML = `<div class="dua"><button class="btn garis" data-a="rekamanku">Rekaman saya</button><button class="btn garis" data-a="banding">Bandingkan</button></div>${alasanTanpaAI() ? '' : '<button class="btn garis" data-a="periksa">Periksa kata dengan AI</button>'}`;
  document.getElementById('hasil').scrollIntoView({ block: 'center' });
  const b = document.getElementById('lanjut');
  b.classList.remove('garis');
}
function tiruLanjut() {
  if (L.babak === 1) return halTiruBaris({ ...inti(), babak: 2 });
  if (L.i + 1 < L.baris.length) return halTiruBaris({ ...inti(), i: L.i + 1, babak: 1 });
  maju();
}
const inti = () => ({ d: L.d, baris: L.baris, i: L.i });

const PANJANG = { "i'm": 'i am', "it's": 'it is', "we're": 'we are', "you're": 'you are', "that's": 'that is', "there's": 'there is', "here's": 'here is', "let's": 'let us', "don't": 'do not', "haven't": 'have not', "i'll": 'i will', "i'd": 'i would', "we've": 'we have', "isn't": 'is not', "everyone's": 'everyone is', "what's": 'what is' };
const ANGKA = { 2: 'two', 5: 'five', '5th': 'fifth', 30: 'thirty' };
/** Kata target yang tidak ditemukan dalam transkrip, sebagai nomor urut kata. */
export function kataHilang(target, didengar) {
  const urai = (t) => t.toLowerCase().replace(/’/g, "'").replace(/wi[- ]?fi/g, 'wifi').split(/\s+/).map((k) => k.replace(/^[^\w']+|[^\w']+$/g, '')).map((k) => (PANJANG[k] || ANGKA[k] || k).split(' '));
  const a = urai(target).flatMap((p, i) => p.filter(Boolean).map((w) => ({ w, i })));
  const b = urai(didengar).flat().filter(Boolean);
  const t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i].w === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const h = new Set();
  for (let i = 0, j = 0; i < a.length;) {
    if (j < b.length && a[i].w === b[j]) { i++; j++; } else if (j < b.length && t[i][j + 1] > t[i + 1][j]) j++; else h.add(a[i++].i);
  }
  return h;
}
async function periksa() {
  const n = layar, r = L.rekam;
  kabar('<span class="memuat">Mendengarkan rekaman…</span>');
  try {
    const q = await A.panggil('transkrip', { audio: await U.keWav(r.bunyi) });
    if (n !== layar) return;
    if (!q.didengar) return kabar('AI tidak mendengar kata yang jelas. Coba rekam lebih dekat ke mikrofon.', true);
    const h = kataHilang(L.l.en, q.didengar);
    document.getElementById('teks').innerHTML = teksTiru(L.l, false, h);
    kabar(`Yang terdengar: "<span lang="en">${esc(q.didengar)}</span>"<br>${h.size ? `${h.size} kata bergaris merah tidak terdeteksi. Dengar contohnya, lalu coba lagi.` : 'Semua kata terdeteksi.'}`);
  } catch (e) { if (n === layar) galatAI(e); }
}

/* ---------- Roleplay ---------- */
function halPraPeran(kunci, d) {
  const a = alasanTanpaAI();
  const x = ADEGAN[kunci];
  if (a) {
    return tampil(`${kepalaSesi('Latihan peran')}<main class="isi"><div class="kabar">${a} Kita pakai dialog tersimpan: lawan bicara diputar dari audio, Anda mengisi bagian Anda.</div><h2>${esc(d.judul)}</h2><p>Anda akan melihat artinya dulu. Ucapkan dalam bahasa Inggris, lalu bandingkan.</p></main><div class="bawah"><button class="btn utama" data-a="peranLokal">Mulai latihan peran</button>${L0 === 'sesi' ? '<button class="btn teks" data-a="maju">Lewati</button>' : ''}</div>`, { sesi: true, d, kunci });
  }
  tampil(`${kepalaSesi(x.judul)}<main class="isi"><p>${esc(x.ket)}. Bicara sekitar 5 menit, lalu ketuk Selesai untuk melihat koreksi.</p><div class="tumpuk"><h2>Coba pakai frasa ini</h2>${frasaDialog(d.id).map((f) => `<p lang="en">${esc(f.en)}</p>`).join('')}</div><div class="kabar"><b>${PERINGATAN}</b><br>Suara Anda dikirim ke Google Gemini untuk diproses. Pada paket gratis, Google dapat memakainya untuk mengembangkan produk.</div></main><div class="bawah"><button class="btn utama" data-a="peranAI">${ikon('mik')}Mulai bicara</button>${L0 === 'sesi' ? '<button class="btn teks" data-a="maju">Lewati</button>' : ''}</div>`, { sesi: true, d, kunci });
}

function halPeran() {
  const { d, kunci } = L;
  const x = ADEGAN[kunci];
  tampil(`${kepalaSesi(x.judul)}<main class="isi" id="obrolan" style="gap:16px" aria-live="polite"></main><div class="bawah"><div id="kabar" role="status"></div><div class="tiga"><button class="btn garis" data-a="petunjuk">Beri petunjuk</button><button class="btn garis" data-a="pelan">Ulangi lebih pelan</button><button class="btn garis" data-a="tanya">Bagaimana mengatakan ini?</button></div>${tombolMik()}<div class="dua"><button class="btn teks" data-a="ketik">Ketik jawaban</button><button class="btn garis" data-a="peranSelesai">Selesai</button></div></div>`,
    { sesi: true, d, kunci, jenis: 'peran', judul: x.judul, riwayat: [], mulai: Date.now(), rekId: 'peran', setelah: (r) => kirimPeran({ rekam: r }), konteks: () => ({ adegan: x.adegan, frasa: frasaDialog(d.id).map((f) => f.en), riwayat: L.riwayat }) });
  gelembung('ai', x.buka);
}
function gelembung(siapa, teks) {
  L.riwayat.push({ siapa, teks });
  const b = document.createElement('div');
  b.className = 'dlg' + (siapa === 'ai' ? '' : ' saya');
  b.lang = 'en';
  b.textContent = teks;
  document.getElementById('obrolan').append(b);
  scrollTo(0, document.body.scrollHeight);
  if (siapa === 'ai') U.ucap(teks).catch(() => kabar('HP ini belum punya suara bahasa Inggris. Baca teksnya, atau pasang suara di pengaturan HP.'));
}
async function kirimPeran({ rekam, teks }) {
  const n = layar;
  sibuk(true);
  kabar('<span class="memuat">Lawan bicara sedang berpikir…</span>');
  try {
    const r = await A.panggil('balas', { ...L.konteks(), ...(rekam ? { audio: await U.keWav(rekam.bunyi) } : { teks }) });
    if (n !== layar) return;
    if (!r.didengar) return kabar('Ucapan belum terdengar jelas. Coba lagi lebih dekat ke mikrofon.', true);
    kabar(Date.now() - L.mulai > 3e5 ? 'Sudah 5 menit. Ketuk Selesai kapan saja untuk melihat koreksi.' : '');
    gelembung('saya', r.didengar);
    gelembung('ai', r.balasan);
  } catch (e) { if (n === layar) galatAI(e); } finally { if (n === layar) sibuk(false); }
}
function sibuk(y) { L.sibuk = y; app.querySelectorAll('.bawah button').forEach((b) => { b.disabled = y; }); }
function galatAI(e) {
  if (e.kode === 'KUOTA') { kuotaHabis = true; return halKuota(); }
  kabar(esc(A.pesan(e)) + (e.kode === 'TOKEN' ? ' <button class="btn teks" data-a="masukLagi">Masuk lagi</button>' : ''), true);
}
function halKuota() {
  const { d, kunci, jenis, riwayat } = L;
  if (jenis !== 'peran') { kabar('Kuota AI gratis hari ini sudah habis. Anda tetap bisa membandingkan rekaman dengan contoh.'); document.querySelector('[data-a=periksa]')?.remove(); return; }
  tampil(`${kepalaSesi('Roleplay')}<main class="isi"><h2>Kuota AI hari ini sudah terpakai</h2><p>${riwayat?.some((r) => r.siapa === 'saya') ? 'Percakapan Anda sudah tercatat sebagai waktu bicara. ' : ''}Lanjutkan dengan latihan peran dari dialog tersimpan. Latihan ini tidak butuh AI.</p></main><div class="bawah"><button class="btn utama" data-a="peranLokal">Lanjut latihan peran</button><button class="btn garis" data-a="maju">${L0 === 'sesi' ? 'Lanjut ke ringkasan' : 'Selesai'}</button></div>`, { sesi: true, d, kunci, jenis, judul: ADEGAN[kunci].judul });
}
async function petunjuk() {
  const n = layar;
  sibuk(true);
  kabar('<span class="memuat">Mencari petunjuk…</span>');
  try { const r = await A.panggil('petunjuk', L.konteks()); if (n === layar) kabar(`${esc(r.arahan)}<br>Contoh: <b lang="en">${esc(r.contoh)}</b>`); } catch (e) { if (n === layar) galatAI(e); } finally { if (n === layar) sibuk(false); }
}
async function peranSelesai() {
  const saya = L.riwayat.filter((r) => r.siapa === 'saya');
  if (!saya.length) return maju();
  const { riwayat, d, kunci, judul } = L;
  tampil(`${kepalaSesi('Koreksi')}<main class="isi" id="korek"><p class="memuat">Memeriksa percakapan Anda…</p></main><div class="bawah"><button class="btn" data-a="maju">Lanjut</button></div>`, { sesi: true, jenis: 'peran', judul, d, kunci });
  const n = layar;
  const el = document.getElementById('korek');
  try {
    const r = await A.panggil('koreksi', { riwayat });
    for (const k of r.koreksi) await S.catat('Mistakes', { id: idBaru(), tanggal: tgl(), sumber: 'roleplay ' + kunci, jawaban: k.asli, perbaikan: k.baik, penjelasan: k.alasan, selesai: '' });
    if (L0 === 'sesi' && ses) { ses.koreksi = r.koreksi; await simpanSes(); }
    if (n !== layar) return;
    el.innerHTML = `<p>${esc(r.pujian)}</p>${r.koreksi.length ? r.koreksi.map(kartuKoreksi).join('') : '<p>Tidak ada kesalahan penting kali ini.</p>'}`;
  } catch (e) {
    if (e.kode === 'KUOTA') kuotaHabis = true;
    if (n === layar) el.innerHTML = `<div class="kabar">Koreksi belum tersedia. ${esc(A.pesan(e))} Waktu bicara Anda tetap dihitung.</div>`;
  }
}
const kartuKoreksi = (k) => `<div class="kartu garis"><span class="tumpuk"><span class="kecil">Anda mengatakan</span><span lang="en">${esc(k.asli)}</span><span class="kecil">Lebih baik</span><b lang="en">${esc(k.baik)}</b><span>${esc(k.alasan)}</span></span><button class="ikon" data-a="ucap" data-v="${esc(k.baik)}" aria-label="Dengar kalimat yang lebih baik">${ikon('main')}</button></div>`;

/* Latihan peran tanpa AI: audio tersimpan untuk A, Anda mengisi B. */
function halLokal(d, i = 0, kunci = L.kunci) {
  const l = d.lines[i];
  if (!l) return maju();
  if (l.who === 'A') {
    tampil(`${kepalaSesi('Latihan peran')}<main class="isi"><p class="kecil">Lawan bicara (Suara AI)</p><p class="kalimat" lang="en">${kata(l.en)}</p><p>${esc(l.id)}</p><div id="kabar"></div></main><div class="bawah"><button class="btn garis" data-a="contoh">${ikon('main')}Dengar lagi</button><button class="btn" data-a="lokalLanjut">${i + 1 < d.lines.length ? 'Giliran saya' : 'Selesai'}</button></div>`, { sesi: true, d, i, l, kunci, jenis: 'peran', judul: d.judul });
    U.putar(l.audio).catch(gagalPutar);
  } else {
    tampil(`${kepalaSesi('Latihan peran')}<main class="isi"><p class="kecil">Giliran Anda. Ucapkan dalam bahasa Inggris.</p><p class="kalimat">${esc(l.id)}</p><div id="jawab" class="tumpuk l"></div><div id="kabar"></div></main><div class="bawah" id="bawah">${tombolMik()}<button class="btn garis" data-a="lokalBuka">Lihat jawaban</button></div>`, { sesi: true, d, i, l, kunci, jenis: 'peran', judul: d.judul, rekId: l.audio + '-p', setelah: () => lokalBuka() });
    U.siapkan(l.audio).catch(() => {});
  }
}
function lokalBuka() {
  document.getElementById('jawab').innerHTML = `<p class="kalimat" lang="en">${kata(L.l.en)}</p><p class="kecil">Jawaban Anda boleh berbeda selama maknanya sama.</p><div class="dua"><button class="btn garis" data-a="contoh">Dengar contoh</button>${L.rekam ? '<button class="btn garis" data-a="rekamanku">Rekaman saya</button>' : ''}</div>`;
  document.getElementById('bawah').innerHTML = `<button class="btn" data-a="lokalLanjut">${L.i + 1 < L.d.lines.length ? 'Lanjut' : 'Selesai'}</button>`;
}

/* Ringkasan */
async function halRingkas() {
  const s = ses;
  const d = M.dialogs.find((x) => x.id === s.dialog);
  const f = frasaDialog(d.id).slice(0, 3);
  if (!s.disimpan) {
    s.disimpan = idBaru();
    await simpanSes();
  }
  await S.catat('Sessions', { id: s.disimpan, tanggal: tgl(), jenis: 'harian', durasi: s.durasi, detik_bicara: s.bicara, ringkasan: JSON.stringify({ dialog: d.id, judul: d.judul, frasa: f.map((x) => x.en), perbaikan: s.koreksi[0]?.baik || '' }) });
  const lama = s.durasi, bicara = s.bicara;
  const h = kepalaSesi('Latihan selesai');
  tampil(`${h}<main class="isi"><div class="tiga angka"><div><b>${Math.max(1, Math.round(lama / 60))}</b><span>menit latihan</span></div><div><b>${bicara < 60 ? bicara : Math.round(bicara / 60)}</b><span>${bicara < 60 ? 'detik' : 'menit'} berbicara</span></div><div><b>${beruntun()}</b><span>hari beruntun</span></div></div>
    <section class="tumpuk l"><h2>3 frasa baru</h2>${f.map((x) => `<div class="kartu"><span class="tumpuk"><b lang="en">${esc(x.en)}</b><span class="kecil">${esc(x.arti)}</span></span><button class="ikon" data-a="dengarFrasa" data-v="${x.id}" aria-label="Dengar: ${esc(x.en)}">${ikon('main')}</button></div>`).join('')}</section>
    <section class="tumpuk l"><h2>1 hal untuk diperbaiki</h2>${s.koreksi[0] ? kartuKoreksi(s.koreksi[0]) : '<p>Belum ada koreksi dari roleplay. Besok, ucapkan ulang 3 frasa ini tanpa melihat teks.</p>'}</section><div id="kabar"></div></main><div class="bawah"><button class="btn" data-a="beranda">Ke beranda</button></div>`);
  ses = null;
  L0 = 'lepas';
  detikLepas = 0;
  mundurKe = 'beranda';
  await S.kvHapus('aktif');
  A.sinkron(M);
}

/* ---------- Perekaman ---------- */
async function tekanMik() {
  const n = layar;
  const m = document.getElementById('mik');
  const ket = document.getElementById('ket');
  if (L.sibuk || !m) return;
  if (U.sedangRekam()) {
    m.disabled = true;
    const r = await U.selesaiRekam();
    if (n !== layar) return;
    m.disabled = false;
    m.classList.remove('hidup');
    m.style.setProperty('--t', 0);
    m.innerHTML = ikon('mik');
    m.setAttribute('aria-label', 'Mulai merekam');
    ket.textContent = 'Ketuk untuk merekam lagi';
    if (r.hening) return kabar('Suara tidak terdeteksi. Dekatkan HP ke mulut dan pastikan mikrofon tidak tertutup.', true);
    kabar('');
    L.rekam = r;
    await S.simpanRekaman(L.rekId, r.blob).catch(() => {});
    await tambahBicara(r.detik);
    if (n === layar) L.setelah(r);
    return;
  }
  if (L.buka) return;
  L.buka = true;
  ket.textContent = 'Menyiapkan mikrofon…';
  try {
    await U.mulaiRekam((t, d) => { m.style.setProperty('--t', t); const s = `Merekam ${Math.floor(d)} detik. Ketuk untuk berhenti.`; if (ket.textContent !== s) ket.textContent = s; }, tekanMik);
    if (n !== layar) return void U.batalRekam();
    m.classList.add('hidup');
    m.innerHTML = ikon('stop');
    m.setAttribute('aria-label', 'Berhenti merekam');
    kabar('');
  } catch (e) {
    if (n !== layar) return;
    ket.textContent = 'Ketuk untuk merekam';
    kabar({
      NotAllowedError: 'Mikrofon belum diizinkan. Buka izin situs di pengaturan browser, aktifkan Mikrofon, lalu muat ulang aplikasi. Sementara itu Anda bisa berlatih tanpa merekam.',
      NotFoundError: 'Mikrofon tidak ditemukan di perangkat ini.', NotReadableError: 'Mikrofon sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.',
    }[e.name] || 'Perekaman tidak didukung di browser ini. Coba Safari atau Chrome terbaru.', true);
  } finally { L.buka = false; }
}

/* ---------- Lembar kecil ---------- */
function bukaLembar(html) {
  lembar.innerHTML = html + '<button class="btn garis" data-a="tutupLembar" style="margin-top:16px">Tutup</button>';
  if (!lembar.open) lembar.showModal();
}
function lembarKata(k) {
  const w = k.toLowerCase().replace(/’/g, "'").replace(/^[^\w]+|[^\w]+$/g, '');
  const p = M.ipa[w];
  bukaLembar(`<div class="tumpuk l"><h2 lang="en" style="font-size:24px">${esc(w === 'i' ? 'I' : w)}</h2>${p ? `<p class="ipa">${esc(p)}</p>${p.includes('ˈ') ? '<p class="kecil">Tekankan suku kata setelah tanda ˈ</p>' : ''}` : '<p class="kecil">Belum ada di kamus pelafalan.</p>'}<button class="btn" data-a="ucap" data-v="${esc(w)}">${ikon('main')}Dengar kata</button></div>`);
}

/* ---------- Aksi ---------- */
const PERGI = {
  beranda: () => { L0 = 'lepas'; halBeranda(); }, bicara: halBicara, frasa: halFrasa, toefl: halToefl, atur: halAtur,
};
const AKSI = {
  ...PERGI,
  demo: async () => { demo = true; await S.kvSet('demo', true); PERGI.beranda(); },
  ubahUrl: tampilUrl,
  masukLagi: () => halMasuk(),
  mulai: mulaiSesi, maju,
  tutup: () => { if (L0 === 'sesi') { simpanSes(); PERGI.beranda(); } else selesaiLepas(); },
  ulang: () => { const f = jatuhTempo(); if (!f.length) return PERGI.frasa(); mulaiLepas_('beranda'); halUlang(f); },
  dengarContoh: (v) => U.putar(v).catch(gagalPutar),
  bukaFrasa, nilai: nilaiFrasa, dengarFrasa,
  baris: (v) => { L.semua = false; putarBaris(Number(v)); }, putarSemua,
  tiruLepas: (v) => { mulaiLepas_('bicara'); halTiru(M.dialogs.find((d) => d.id === v)); },
  peranLepas: (v) => { mulaiLepas_('bicara'); const p = M.dialogs.filter((d) => d.situasi === v); halPraPeran(v, p[Math.floor(Math.random() * p.length)]); },
  contoh: () => U.putar(L.l.audio).catch(gagalPutar),
  rekamanku: () => U.putarBlob(L.rekam.blob).catch(gagalPutar),
  banding: async () => { const n = layar; const r = L.rekam.blob; try { await U.putar(L.l.audio); if (n === layar) await U.putarBlob(r); } catch { gagalPutar(); } },
  periksa, tiruLanjut,
  teks: (_, b) => { L.buta = !L.buta; document.getElementById('teks').innerHTML = teksTiru(L.l, L.buta); b.textContent = L.buta ? 'Tampilkan teks' : 'Sembunyikan teks'; },
  lapor: async (v, b) => { await S.catat('Mistakes', { id: 'audio-' + v, tanggal: tgl(), sumber: 'pelafalan audio', jawaban: L.l.en, perbaikan: '', penjelasan: 'Audio ' + v + ' perlu dibuat ulang', selesai: '' }); b.disabled = true; b.textContent = 'Laporan tersimpan'; },
  peranAI: halPeran, peranLokal: () => halLokal(L.d), lokalBuka, lokalLanjut: () => halLokal(L.d, L.i + 1),
  petunjuk, peranSelesai,
  pelan: () => { const a = L.riwayat.filter((r) => r.siapa === 'ai').pop(); U.ucap(a.teks, 0.7).catch(() => {}); },
  tanya: () => bukaLembar('<form class="tumpuk l" data-f="tanya"><h2>Bagaimana mengatakan ini?</h2><label>Tulis dalam bahasa Indonesia<input name="teks" required maxlength="300"></label><button class="btn">Terjemahkan</button><div id="jawabTanya" role="status"></div></form>'),
  ketik: () => bukaLembar('<form class="tumpuk l" data-f="ketik"><h2>Ketik jawaban</h2><label>Dalam bahasa Inggris<input name="teks" lang="en" required maxlength="500"></label><button class="btn">Kirim</button></form>'),
  mik: tekanMik, kata: lembarKata, ucap: (v) => U.ucap(v).catch(() => kabar('HP ini belum punya suara bahasa Inggris.', true)),
  tutupLembar: () => { lembar.close(); U.berhenti(); },
  laju: async (v) => { await S.setSetelan('laju', v); app.querySelectorAll('.laju button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  tesSuara: () => U.ucap('Good morning, everyone. Shall we get started?').catch(() => {}),
  sinkron: async () => { kabar('<span class="memuat">Menyinkronkan…</span>'); const n = layar; const ok = await A.sinkron(M); if (n !== layar) return; if (ok) { await halAtur(); kabar('Sudah sinkron.'); } else kabar('Belum bisa sinkron. Periksa koneksi, atau keluar lalu masuk lagi.', true); },
  hapusRekaman: async () => { await S.hapusRekaman(); halAtur(); },
  keluar: async () => { demo = false; await S.kvHapus('demo'); await A.keluar(); halMasuk(); },
};
function tampilUrl() { const u = A.status.url; A.status.url = ''; halMasuk(); A.status.url = u; app.querySelector('[name=url]').value = u; }

const FORM = {
  masuk: async (f, tombol) => {
    const url = (f.get('url') || A.status.url).trim();
    if (!A.urlSah(url)) return kabar('Alamat backend harus berbentuk https://script.google.com/macros/s/…/exec', true);
    tombol.disabled = true;
    kabar('<span class="memuat">Memeriksa PIN…</span>');
    try {
      await A.masuk(url, f.get('pin'));
      demo = false;
      await S.kvHapus('demo');
      kabar('<span class="memuat">Mengambil progres…</span>');
      await A.sinkron(M);
      tema();
      PERGI.beranda();
    } catch (e) {
      kabar(esc(A.pesan(e) + (e.kode === 'PIN_SALAH' ? ` Sisa ${e.info} percobaan.` : e.kode === 'TERKUNCI' ? ` Coba lagi dalam ${e.info} menit.` : '')), true);
      tombol.disabled = false;
    }
  },
  frasa: async (f) => {
    const id = 's' + idBaru();
    await S.catat('Phrases', { id, english: f.get('en').trim(), arti: f.get('arti').trim(), contoh: '', contoh_arti: '', ipa: '', audio: '', sumber: 'saya' });
    await S.catat('Reviews', { phrase_id: id, tahap: 0, jatuh_tempo: tgl(), terakhir: '', hasil: 'baru' });
    halFrasa();
    A.sinkron(M);
  },
  toefl: async (f) => {
    const t = Number(String(f.get('target')).replace(',', '.'));
    const ibt = f.get('jenis') === 'iBT';
    if (ibt ? !(t >= 1 && t <= 6 && t * 2 === Math.round(t * 2)) : !(Number.isInteger(t) && t >= 310 && t <= 677)) return kabar(ibt ? 'Target iBT antara 1 dan 6, kelipatan 0,5.' : 'Target ITP antara 310 dan 677.', true);
    await S.setSetelan('toefl_jenis', f.get('jenis'));
    await S.setSetelan('toefl_target', t);
    await S.setSetelan('toefl_tanggal', f.get('tanggal'));
    kabar('Rencana tersimpan. Hitung mundurnya ada di Beranda.');
    A.sinkron(M);
  },
  tanya: async (f, tombol) => {
    const o = document.getElementById('jawabTanya');
    tombol.disabled = true;
    o.innerHTML = '<p class="memuat">Menerjemahkan…</p>';
    try {
      const r = await A.panggil('terjemah', { teks: f.get('teks') });
      o.innerHTML = `<div class="kartu"><span class="tumpuk"><b lang="en">${esc(r.inggris)}</b><span class="kecil">${esc(r.catatan)}</span></span><button class="ikon" type="button" data-a="ucap" data-v="${esc(r.inggris)}" aria-label="Dengar">${ikon('main')}</button></div>`;
    } catch (e) { if (e.kode === 'KUOTA') { kuotaHabis = true; lembar.close(); halKuota(); } else o.innerHTML = `<div class="kabar galat">${esc(A.pesan(e))}</div>`; }
    tombol.disabled = false;
  },
  ketik: (f) => { lembar.close(); kirimPeran({ teks: f.get('teks') }); },
};

document.addEventListener('click', (e) => {
  U.bukaKunci();
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) AKSI[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('submit', (e) => { e.preventDefault(); FORM[e.target.dataset.f](new FormData(e.target), e.target.querySelector('button:not([type=button])')); });
document.addEventListener('change', async (e) => {
  const k = e.target.dataset.s;
  if (!k) return;
  await S.setSetelan(k, e.target.value);
  if (k === 'aksen') await S.setSetelan('suara', '');
  tema();
  if (k === 'aksen' || k === 'batas_harian') halAtur();
});
const gelap = matchMedia('(prefers-color-scheme: dark)');
function tema() { const t = S.setelan('tema', 'auto'); document.documentElement.dataset.tema = t === 'auto' ? (gelap.matches ? 'gelap' : 'terang') : t; }
gelap.addEventListener('change', tema);
addEventListener('online', () => A.sinkron(M));
document.addEventListener('visibilitychange', () => { if (document.hidden && ses) simpanSes(); });

async function mulai() {
  try {
    [M] = await Promise.all([fetch('data/materi.json').then((r) => r.json()), S.buka()]);
    await A.muat();
    demo = !!(await S.kv('demo'));
    ses = (await S.kv('aktif')) || null;
    if (ses && (ses.tanggal !== tgl() || ses.disimpan)) { ses = null; await S.kvHapus('aktif'); }
    tema();
    if (!A.status.token && !demo) halMasuk();
    else {
      PERGI.beranda();
      const n = layar;
      if (await A.sinkron(M) && n === layar) { tema(); PERGI.beranda(); } else if (A.status.perluMasuk && n === layar) PERGI.beranda();
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = '<main class="muka"><h1>Aplikasi belum bisa dibuka</h1><p>Matikan mode penyamaran jika aktif, periksa koneksi, lalu muat ulang.</p></main>';
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn(e));
  navigator.storage?.persist?.();
}
mulai();
