/* Service Worker do Hub Gestão (gestao.institutofacaamigos.com.br).
   Cacheia APENAS o App Shell (HTML, CSS, JS, manifest e ícones).
   NUNCA cacheia API (Supabase/gestao-hub), Google Sign-In ou requisições autenticadas. */
const CACHE_NAME = 'hub-gestao-v4';
const APP_SHELL = [
  '/',
  '/gestao.webmanifest',
  '/assets/hub.css?v=7',
  '/assets/hub-core.js?v=6',
  '/assets/hub-pwa.js?v=1',
  '/assets/hub-entrar.js?v=2',
  '/assets/hub-senha.js?v=1',
  '/assets/hub-inicio.js?v=7',
  '/assets/hub-picker.js?v=2',
  '/assets/hub-nova-pessoa.js?v=1',
  '/assets/hub-pessoas.js?v=1',
  '/assets/hub-ficha.js?v=1',
  '/assets/hub-cadastro.js?v=2',
  '/assets/hub-minha-ficha.js?v=1',
  '/assets/hub-acessos.js?v=2',
  '/assets/hub-sistemas.js?v=2',
  '/assets/hub-seo.js?v=1',
  '/assets/hub-plano.js?v=2',
  '/assets/hub-leads.js?v=1',
  '/img/hub-icon-192.png',
  '/img/hub-icon-512.png',
  '/img/logo-simbolo.png',
];

const STATIC_RE = /^\/(?:assets\/hub[\w.-]*\.(?:js|css)|img\/hub-[\w.-]+\.png|img\/logo-simbolo\.png|gestao\.webmanifest)$/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        APP_SHELL.map((url) =>
          fetch(url, { cache: 'reload' }).then((resp) => {
            if (resp && resp.ok) return cache.put(url, resp);
          })
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('hub-gestao-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('Authorization')) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegação (HTML): Network-First com fallback para o App Shell em cache
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copia));
          }
          return resp;
        })
        .catch(() => caches.match('/').then((cached) => cached || new Response('Sem conexão. Tente novamente quando a internet voltar.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })))
    );
    return;
  }

  // Assets estáticos do Hub: Stale-While-Revalidate
  if (STATIC_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const rede = fetch(req)
            .then((resp) => {
              if (resp && resp.ok) cache.put(req, resp.clone());
              return resp;
            })
            .catch(() => cached);
          return cached || rede;
        })
      )
    );
  }
});
