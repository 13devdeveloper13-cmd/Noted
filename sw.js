const C='noted-v25';const F=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png',
  './js/core.js','./js/links.js','./js/sync.js','./js/partner.js','./js/vendor/peerjs.min.js','./js/vendor/qrcode.js','./js/vendor/jsQR.js','./js/audio.js','./js/today.js','./js/notes.js','./js/icons.js','./js/activities.js','./js/emails.js','./js/alarms.js','./js/calendar.js','./js/native.js','./js/app.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
