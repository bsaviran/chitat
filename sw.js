// שומר את קובצי האפליקציה במכשיר, כדי שתיפתח מהר וגם בלי קליטה.
//   הדף עצמו        — מהרשת, ואם היא איטית או חסרה: העותק השמור. כך עדכון מופיע מיד
//   css / js        — העותק השמור מיד, ובדיקה ברקע לפעם הבאה
//   תמונות וגופנים  — העותק השמור. שינוי בתמונה מחייב להעלות את ה-?v שלה
//   data/           — app.js שומר בעצמו
const FILES = 'chitat-files';
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
    const { request } = e, url = new URL(request.url), local = url.origin === location.origin;
    if (request.method !== 'GET') return;
    if (request.mode === 'navigate') { e.respondWith(page(e, url)); return; }
    if (local ? !url.searchParams.has('v') || url.pathname.includes('/data/') : !FONTS.includes(url.origin)) return;
    e.respondWith(file(e, request, local && /\.(js|css)$/.test(url.pathname)));
});

async function download(key, request, options) {
    const r = await fetch(request, options);
    if (r.ok) { const copy = r.clone(); caches.open(FILES).then(c => c.put(key, copy)).catch(() => {}); }
    return r;
}

async function page(e, url) {
    const key = url.origin + url.pathname;
    const fresh = download(key, url.href, { cache: 'no-cache' });
    e.waitUntil(fresh.catch(() => {}));
    const saved = await caches.open(FILES).then(c => c.match(key)).catch(() => null);
    if (!saved) return fresh;
    const slow = new Promise(r => setTimeout(r, 2000, saved));
    return Promise.race([fresh.then(r => r.ok ? r : saved, () => saved), slow]);
}

async function file(e, request, revalidate) {
    const saved = await caches.open(FILES).then(c => c.match(request.url)).catch(() => null);
    if (!saved) return download(request.url, request);
    if (revalidate) e.waitUntil(download(request.url, request.url, { cache: 'no-cache' }).catch(() => {}));
    return saved;
}
