// 화면 파일만 저장해 빨리 열리게 한다. 명단과 기록은 저장하지 않는다.
const V='v1',C='chowon-admin-'+V,F=['./','index.html','app.css','app.js','store.js','config.js','fb.js','geo.js','plan.js','leaflet.js','leaflet.css','chowon.png','icon-192.png','manifest.webmanifest','z11.webp','z13.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('chowon-admin-')&&x!=C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 const img=/\.(webp|png)$/.test(u.pathname),put=r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r};
 e.respondWith(img?caches.match(e.request).then(r=>r||fetch(e.request).then(put)):fetch(e.request).then(put).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});
