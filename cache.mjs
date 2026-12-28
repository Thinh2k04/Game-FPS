import fs from 'node:fs'
const files=['./',...fs.readdirSync('dist',{recursive:true}).filter(f=>fs.statSync('dist/'+f).isFile()).map(f=>'./'+f.replaceAll('\\','/'))]
fs.writeFileSync('dist/sw.js',`
const key='ngoam-${Date.now()}'
oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>skipWaiting()))
onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ngoam-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
onfetch=e=>e.respondWith(caches.open(key).then(c=>c.match(e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))
`)

