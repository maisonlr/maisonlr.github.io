/* MAISON LR : service worker. Changer VERSION à chaque mise en ligne qui modifie la coquille. */
importScripts('/config.js');
const VERSION = 'v2';
const COQUILLE = 'mlr-coquille-' + VERSION;
const PHOTOS = 'mlr-photos-' + VERSION;
const FICHIERS = ['/', '/index.html', '/tenue.html', '/v.html', '/manifest.webmanifest', '/pwa.css', '/pwa.js', '/config.js', '/pwa-notif.js', '/icones/badge.png',
  '/logo-noir.svg', '/logo-blanc.svg', '/logo-lr.jpg', '/logo-rond.png', '/essai/formes.json',
  '/icones/icone-192.png', '/icones/icone-512.png', '/icones/icone-maskable-512.png', '/icones/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(COQUILLE)
    .then(c => c.addAll(FICHIERS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith('mlr-') && n !== COQUILLE && n !== PHOTOS).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // Stock, Google et tout autre domaine : jamais interceptés, réseau direct.
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.searchParams.has('stock')) return;

  const photo = /^\/(photos|tenue|essai)\//.test(url.pathname) && !url.pathname.endsWith('.json');
  const nom = photo ? PHOTOS : COQUILLE;
  const page = req.mode === 'navigate';
  const cle = page ? url.origin + url.pathname : req;

  const ancien = caches.open(nom).then(c => c.match(cle));
  const reseau = fetch(req, { cache: 'no-cache' }).then(async rep => {
    if (rep.status === 200) {
      const copie = rep.clone();
      try { await (await caches.open(nom)).put(cle, copie); } catch (x) { /* stockage plein */ }
    }
    return rep;
  });
  e.waitUntil(reseau.catch(() => {}));

  if (page) {
    // Pages : le réseau d'abord (les prix y sont écrits) ; la dernière copie si le réseau manque ou tarde.
    e.respondWith(new Promise((ok, non) => {
      const tard = setTimeout(() => ancien.then(r => r && ok(r)), 3500);
      reseau.then(r => { clearTimeout(tard); if (r.status >= 500) ancien.then(a => ok(a || r)); else ok(r); },
        err => { clearTimeout(tard); ancien.then(a => a || caches.match('/index.html')).then(a => a ? ok(a) : non(err)); });
    }));
  } else {
    // Fichiers et photos : la copie tout de suite, mise à jour en arrière-plan.
    e.respondWith(ancien.then(a => a || reseau));
  }
});

/* ---------- Notifications : push sans contenu, le texte est lu auprès du service ---------- */
const PAR_DEFAUT = { titre: 'MAISON LR', texte: 'Du nouveau à la boutique. Touchez pour voir.', url: '/' };

async function dernierMessage() {
  const service = (self.MLR_CONFIG || {}).SERVICE_PUSH;
  if (!service) return PAR_DEFAUT;
  const stop = new AbortController(), delai = setTimeout(() => stop.abort(), 8000);
  try {
    const abo = await self.registration.pushManager.getSubscription();
    let id = '';
    if (abo) id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(abo.endpoint))),
      o => o.toString(16).padStart(2, '0')).join('');
    const rep = await fetch(service + '?action=message&id=' + id, { cache: 'no-store', signal: stop.signal });
    const m = await rep.json();
    if (typeof m.titre !== 'string' || typeof m.texte !== 'string' || !m.titre || !m.texte) return PAR_DEFAUT;
    // Seulement une page de notre site.
    const url = new URL(typeof m.url === 'string' ? m.url : '/', self.location.origin);
    return { titre: m.titre.slice(0, 80), texte: m.texte.slice(0, 200), n: m.n,
      url: url.origin === self.location.origin ? url.pathname + url.search + url.hash : '/' };
  } catch (e) { return PAR_DEFAUT; } finally { clearTimeout(delai); }
}

self.addEventListener('push', e => {
  e.waitUntil(dernierMessage().then(m => self.registration.showNotification(m.titre, {
    body: m.texte, lang: 'fr', icon: '/icones/icone-192.png', badge: '/icones/badge.png',
    tag: 'mlr-' + (m.n || 'info'), data: { url: m.url }
  })));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async fenetres => {
    const f = fenetres[0];
    if (!f) return self.clients.openWindow(cible);
    await f.focus();
    if (f.url !== cible) return f.navigate(cible).catch(() => self.clients.openWindow(cible));
  }));
});
