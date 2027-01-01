/* eslint-env serviceworker */
/* eslint-disable no-restricted-globals */
/**
 * Lets the app open and show what was seen before, without internet.
 *
 * The build fills in FILES and VERSION (see offlineWorker in vite.config.ts).
 * Changes never pass through here. New invoices wait in outbox.ts instead.
 */
// eslint-disable-next-line no-undef
const FILES = __FILES__;
const VERSION = '__VERSION__';

const APP = `offline-app-${VERSION}`;
const DATA = 'offline-data';
const MAX_ANSWERS = 600;
const PAGE_TIMEOUT = 5000;
const DATA_TIMEOUT = 20000;

// Documents and backups can be large, and the links of files expire.
const SKIPPED = /^\/api\/(attachment-files|attachments|office|export)(\/|$)/;

self.addEventListener('install', (event) => {
  event.waitUntil(saveApp());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('offline-app-') && name !== APP) {
          await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  );
});

/** The pages that signed out. Answers that still arrive are not saved. */
const signedOut = new Set();

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'offline-clear') return;
  signedOut.add(event.source.id);
  event.waitUntil(
    caches.delete(DATA).then(() => event.ports[0].postMessage('done')),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    if (!url.pathname.startsWith('/api/')) event.respondWith(getPage(request));
  } else if (url.pathname.startsWith('/api/')) {
    const isJson = (request.headers.get('accept') ?? '').includes('json');
    if (isJson && !SKIPPED.test(url.pathname)) {
      event.respondWith(getData(event));
    }
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(
      caches.match(request.url, { cacheName: APP }).then(
        // A cached answer is only missing when the browser made room.
        (saved) => saved ?? fetch(request),
      ),
    );
  }
});

/** Saves the files of this version. Takes the ones that did not change. */
async function saveApp() {
  const cache = await caches.open(APP);
  const queue = [...FILES];

  const work = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const isPage = file === '/index.html';
      const saved = isPage ? undefined : await caches.match(file);
      if (saved) {
        await cache.put(file, saved);
      } else {
        await cache.add(
          new Request(file, { cache: isPage ? 'reload' : 'default' }),
        );
      }
    }
  };
  await Promise.all([work(), work(), work(), work()]);
}

const withTimeout = (answer, time) =>
  Promise.race([
    answer,
    new Promise((_, reject) =>
      setTimeout(() => reject(new TypeError('No answer in time.')), time),
    ),
  ]);

async function getPage(request) {
  const saved = await caches.match('/index.html', { cacheName: APP });
  if (!saved) return fetch(request);

  try {
    return await withTimeout(fetch(request), PAGE_TIMEOUT);
  } catch {
    return saved;
  }
}

/** Each user, workspace and language has answers of its own. */
async function getKey(request) {
  const owner = ['authorization', 'organization-id', 'accept-language']
    .map((name) => request.headers.get(name) ?? '')
    .join('\n');
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(owner),
  );
  const id = [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  const url = new URL(request.url);
  url.searchParams.set('offline-owner', id);
  return url.href;
}

async function getData(event) {
  const { request } = event;
  const key = await getKey(request);
  const answer = fetch(request).then((response) => {
    // The server itself is away, and only the computer before it answers.
    if ([502, 503, 504].includes(response.status)) {
      throw new TypeError('The server does not answer.');
    }
    return response;
  });

  // Saved even when it comes after the saved one was shown.
  event.waitUntil(
    answer.then(
      (response) => {
        tell(event, true);
        return saveData(event.clientId, key, response.clone());
      },
      () => {},
    ),
  );
  const saved = await caches.match(key, { cacheName: DATA });
  if (!saved)
    return answer.catch((error) => {
      tell(event, false);
      throw error;
    });

  try {
    // The copy has to be made before the page reads the answer.
    return (await withTimeout(answer, DATA_TIMEOUT)).clone();
  } catch {
    tell(event, false);
    return saved;
  }
}

async function saveData(clientId, key, response) {
  if (signedOut.has(clientId)) return;
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.includes('json')) return;

  const cache = await caches.open(DATA);
  // The newest goes last, so the first ones are the oldest.
  await cache.delete(key);
  await cache.put(key, response);

  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(keys.length - MAX_ANSWERS, 0))) {
    await cache.delete(old);
  }
}

/** Tells the page whether the server answers. */
async function tell(event, isOnline) {
  const client = await self.clients.get(event.clientId);
  client?.postMessage({ type: 'offline-mode', isOnline });
}
