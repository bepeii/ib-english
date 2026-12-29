// Pemutar audio materi, suara bawaan perangkat, dan perekam.
import { setelan } from './simpan.js';

const el = new Audio();
el.preload = 'auto';
const url = new Map();
let selesai = null;
let kunci = false;

// iPhone hanya mengizinkan audio setelah ada sentuhan, jadi pemutar dibuka pada sentuhan pertama.
export function bukaKunci() {
  if (kunci) return;
  kunci = true;
  el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
  el.play().catch(() => {});
  if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
}

export async function siapkan(id) {
  if (!url.has(id)) {
    const r = await fetch(`audio/${id}.mp3`);
    if (!r.ok) throw new Error('audio ' + id);
    url.set(id, URL.createObjectURL(await r.blob()));
  }
  return url.get(id);
}

export function berhenti() {
  el.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  selesai?.();
  selesai = null;
}

function mainkan(src, laju) {
  berhenti();
  return new Promise((ok, no) => {
    selesai = ok;
    el.onended = () => { selesai = null; ok(); };
    el.src = src;
    el.preservesPitch = true;
    el.defaultPlaybackRate = laju;
    el.playbackRate = laju;
    el.play().catch((e) => { if (e.name !== 'AbortError') { selesai = null; no(e); } });
  });
}

export const laju = () => Number(setelan('laju', '1'));
export const putar = async (id, l = laju()) => mainkan(await siapkan(id), l);

export async function putarBlob(blob) {
  const u = URL.createObjectURL(blob);
  try { await mainkan(u, 1); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
}

/* ---------- Suara perangkat ---------- */

export function suaraInggris() {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices().filter((v) => /^en[-_](US|GB)/i.test(v.lang));
}

function pilihSuara() {
  const v = suaraInggris();
  const aksen = setelan('aksen', 'en-US');
  return v.find((x) => x.voiceURI === setelan('suara'))
    || v.find((x) => x.lang.replace('_', '-') === aksen && /natural|premium|enhanced|google/i.test(x.name))
    || v.find((x) => x.lang.replace('_', '-') === aksen) || v[0];
}

export function ucap(teks, l = laju()) {
  berhenti();
  const v = pilihSuara();
  if (!v) return Promise.reject(new Error('Tidak ada suara bahasa Inggris'));
  return new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(teks);
    u.voice = v;
    u.lang = v.lang;
    u.rate = l;
    const beres = () => { clearTimeout(t); ok(); };
    const t = setTimeout(beres, 3000 + (teks.length * 130) / l); // sebagian browser tidak mengirim tanda selesai
    u.onend = beres;
    u.onerror = beres;
    selesai = beres;
    speechSynthesis.speak(u);
  });
}

/* ---------- Perekam ---------- */

const MAKS_DETIK = 45;
let rekam = null;
export const sedangRekam = () => !!rekam;

export async function mulaiRekam(padaTingkat, padaPenuh) {
  berhenti();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw Object.assign(new Error(), { name: 'TidakDidukung' });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume?.();
  let aliran;
  try {
    aliran = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    ctx.close();
    throw e;
  }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  const mr = new MediaRecorder(aliran, mime ? { mimeType: mime } : undefined);
  const potong = [];
  mr.ondataavailable = (e) => { if (e.data.size) potong.push(e.data); };
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  ctx.createMediaStreamSource(aliran).connect(an);
  const buf = new Float32Array(an.fftSize);
  const mulai = performance.now();
  rekam = { mr, aliran, ctx, potong, mulai };
  const r = rekam;
  (function ukur() {
    if (rekam !== r) return;
    an.getFloatTimeDomainData(buf);
    const d = (performance.now() - mulai) / 1000;
    padaTingkat?.(Math.min(1, Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length) * 6), d);
    if (d >= MAKS_DETIK) return padaPenuh?.();
    requestAnimationFrame(ukur);
  })();
  mr.start();
}

export async function selesaiRekam() {
  const r = rekam;
  if (!r) return null;
  rekam = null;
  await new Promise((ok) => { r.mr.onstop = ok; if (r.mr.state === 'inactive') ok(); else r.mr.stop(); });
  r.aliran.getTracks().forEach((t) => t.stop());
  const blob = new Blob(r.potong, { type: r.mr.mimeType || 'audio/webm' });
  let bunyi = null;
  try { bunyi = await r.ctx.decodeAudioData(await blob.arrayBuffer()); } catch { /* rekaman kosong atau rusak */ }
  r.ctx.close();
  return { blob, bunyi, detik: Math.round((performance.now() - r.mulai) / 1000), hening: !bunyi || senyap(bunyi) };
}

export async function batalRekam() { if (rekam) await selesaiRekam(); }

function senyap(b) {
  const d = b.getChannelData(0);
  const n = Math.floor(b.sampleRate / 20);
  let keras = 0;
  for (let i = 0; i + n < d.length; i += n) {
    let s = 0;
    for (let j = i; j < i + n; j++) s += d[j] * d[j];
    if (Math.sqrt(s / n) > 0.012) keras++;
  }
  return keras < 5; // kurang dari seperempat detik suara
}

/** Ubah ke WAV 16 kHz mono: diterima Gemini dan sama di semua HP. */
export async function keWav(bunyi) {
  const L = 16000;
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(bunyi.duration * L)), L);
  const s = off.createBufferSource();
  s.buffer = bunyi;
  s.connect(off.destination);
  s.start();
  const d = (await off.startRendering()).getChannelData(0);
  const v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const tulis = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tulis(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); tulis(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, L, true); v.setUint32(28, L * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  tulis(36, 'data'); v.setUint32(40, d.length * 2, true);
  d.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  const u8 = new Uint8Array(v.buffer);
  let b = '';
  for (let i = 0; i < u8.length; i += 8192) b += String.fromCharCode(...u8.subarray(i, i + 8192));
  return btoa(b);
}
