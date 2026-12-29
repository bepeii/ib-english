// Naikkan VERSI setiap kali mengubah berkas aplikasi atau audio.
const VERSI = 'ib-english-2';
const INTI = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/api.js', 'js/simpan.js', 'js/suara.js', 'data/materi.json', 'fonts/montserrat.woff2', 'icons/icon-192.png', 'icons/favicon-32.png'];
const segar = (u) => new Request(u, { cache: 'reload' });

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSI);
    await c.addAll(INTI.map(segar));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ib-english-') && k !== VERSI) await caches.delete(k);
    await self.clients.claim();
    // Audio diunduh di belakang layar agar pemasangan pertama tetap cepat.
    const c = await caches.open(VERSI);
    const m = await (await c.match('data/materi.json')).json();
    const id = [...m.dialogs.flatMap((d) => d.lines.map((l) => l.audio)), ...m.frasa.flatMap((f) => [f.id, f.id + 'x'])];
    (async () => { for (const a of id) { const u = `audio/${a}.mp3`; if (!(await c.match(u))) await c.add(u).catch(() => {}); } })();
  })());
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSI);
    const ada = await c.match(e.request, { ignoreSearch: true });
    if (ada) return ada;
    const r = await fetch(e.request);
    if (r.status === 200 && u.pathname.includes('/audio/')) c.put(e.request, r.clone());
    return r;
  })());
});
