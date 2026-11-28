// Guarda a app no telemóvel para abrir mesmo sem rede. Muda a versão para forçar atualização.
const C = 'contas-v7';
const FILES = ['./', './index.html', './config.js', './icon-192.png', './icon-512.png'];
const LIBS = /^https:\/\/(www\.gstatic\.com\/firebasejs\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // bibliotecas (Firebase, letras): primeiro a cópia guardada, para a app abrir sem rede
  if (LIBS.test(e.request.url)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); return res;
    })));
    return;
  }
  if (u.origin !== location.origin || u.pathname.startsWith('/.netlify/')) return;
  // ficheiro minúsculo que diz qual é a versão mais recente: vai sempre à rede e não é guardado
  if (u.pathname.endsWith('/version.json')) return;
  // ficheiros da app: primeiro a rede (para receber atualizações), sem rede usa a cópia
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});

// 🔔 notificações (enviadas pela função do Firebase quando alguém junta uma despesa)
self.addEventListener('push', e => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch (x) {}
  const n = p.notification || p.data || {}, d = p.data || {};
  e.waitUntil(self.registration.showNotification(n.title || 'EvenJohn', {
    body: n.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || undefined, renotify: !!d.tag,
    data: { link: d.link || (p.fcmOptions && p.fcmOptions.link) || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = new URL((e.notification.data && e.notification.data.link) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.focus(); return w.navigate ? w.navigate(link) : null; }
    return self.clients.openWindow(link);
  }));
});
