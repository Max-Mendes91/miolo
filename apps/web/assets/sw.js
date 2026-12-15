const PAGE_CACHE = 'miolo-page';

const PAGE_KEY = '/';

const PAGE_WAIT_MS = 3000;

const PAGE_HASHED = /^\/[^/]+-[a-z0-9]{8}\.[a-z0-9]+$/u;

self.addEventListener('install', () => void self.skipWaiting());

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function pageKeep(cache, answer) {
  const text = await answer.text();
  const kept = await cache.match(PAGE_KEY);

  if (kept && await kept.text() === text) {
    return;
  }

  await Promise.all((await cache.keys()).map((key) => cache.delete(key)));
  await cache.put(PAGE_KEY, new Response(text, { headers: { 'content-type': 'text/html;charset=utf-8' } }));
}

async function pageOpen(event) {
  const cache = await caches.open(PAGE_CACHE);
  const kept = await cache.match(PAGE_KEY);

  const fresh = fetch(event.request).then(async (answer) => {
    if (answer.ok && !answer.redirected) {
      await pageKeep(cache, answer.clone());
    } else if (kept && !answer.ok) {
      throw new Error(`The computer answered ${answer.status}`);
    }

    return answer;
  });

  event.waitUntil(fresh.catch(() => null));

  if (!kept) {
    return fresh;
  }

  const late = new Promise((resolve) => {
    setTimeout(() => resolve(kept), PAGE_WAIT_MS);
  });

  return Promise.race([fresh.catch(() => kept), late]);
}

async function pageFile(request) {
  const cache = await caches.open(PAGE_CACHE);
  const kept = await cache.match(request);

  if (kept) {
    return kept;
  }

  const answer = await fetch(request);

  if (answer.status === 200) {
    await cache.put(request, answer.clone());
  }

  return answer;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  if (event.request.mode === 'navigate' && url.pathname === PAGE_KEY) {
    event.respondWith(pageOpen(event));
  } else if (PAGE_HASHED.test(url.pathname)) {
    event.respondWith(pageFile(event.request));
  }
});

const NOTICE_ICON = '/icon-192.png';

const NOTICE_FACE_TILE = 128;

const NOTICE_FACE_TIMEOUT_MS = 1500;

// The PNG sheet uses BOT_BODIES as rows and BOT_COLORS as columns.
async function noticeIcon(faceIndex) {
  if (!Number.isInteger(faceIndex) || faceIndex < 0 || typeof OffscreenCanvas !== 'function') {
    return NOTICE_ICON;
  }

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), NOTICE_FACE_TIMEOUT_MS);

  try {
    const response = await fetch('/notification-faces.png', { signal: abort.signal });

    if (!response.ok) {
      return NOTICE_ICON;
    }

    const sheet = await createImageBitmap(await response.blob());

    try {
      const size = NOTICE_FACE_TILE;
      const columns = sheet.width / size;
      const rows = sheet.height / size;
      const canvas = new OffscreenCanvas(size, size);
      const context = canvas.getContext('2d');

      if (!context || !Number.isInteger(columns) || !Number.isInteger(rows) || faceIndex >= columns * rows) {
        return NOTICE_ICON;
      }

      context.drawImage(sheet, faceIndex % columns * size, Math.floor(faceIndex / columns) * size, size, size, 0, 0, size, size);

      const png = await canvas.convertToBlob({ type: 'image/png' });
      let data = '';

      for (const byte of new Uint8Array(await png.arrayBuffer())) {
        data += String.fromCharCode(byte);
      }

      return `data:image/png;base64,${  btoa(data)}`;
    } finally {
      sheet.close();
    }
  } catch {
    return NOTICE_ICON;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('push', (event) => {
  const notice = event.data ? event.data.json() : { title: 'Miolo', body: '', url: '/?mobile', tag: 'miolo' };

  event.waitUntil(noticeIcon(notice.bot ? notice.faceIndex : null).then((icon) => self.registration.showNotification(notice.title, {
    body: notice.body,
    tag: notice.tag,
    icon,
    badge: '/notification-badge.png',
    data: { url: notice.url },
  })));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? '/?mobile', self.location.origin).href;

  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const open = windows.find((each) => new URL(each.url).origin === self.location.origin);

    if (open) {
      return open.navigate(url).then((client) => (client ?? open).focus());
    }

    return self.clients.openWindow(url);
  }));
});
