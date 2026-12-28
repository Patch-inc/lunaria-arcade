import json,hashlib
from pathlib import Path
d=Path(__file__).resolve().parents[1]/'dist'
assets=sorted(p.relative_to(d).as_posix() for p in d.rglob('*') if p.is_file() and 'download' not in p.relative_to(d).parts and p.name!='sw.js' and not p.name.startswith('qa-'))
h=hashlib.sha256()
for name in assets:h.update(name.encode());h.update((d/name).read_bytes())
s='''const VERSION = 'lunaria-arcade-__V__';
const files=__ASSETS__;
const scope=new URL(self.registration.scope);
const allowed=new Set(files.map(f=>new URL(f,scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(VERSION);
 await cache.addAll(files.map(f=>new Request(new URL(f,scope),{cache:'reload',credentials:'same-origin'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('lunaria-arcade-')&&key!==VERSION)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(event.request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html')){
   event.respondWith((async()=>{try{const r=await fetch(event.request);if(r.ok||r.status===401||r.status===403)return r;}catch{}
   return (await caches.open(VERSION)).match(new URL('index.html',scope))||Response.error();})());return;
 }
 if(allowed.has(url.href))event.respondWith((async()=>{const cache=await caches.open(VERSION);return (await cache.match(url.href))||fetch(event.request);})());
});
'''
s=s.replace("return (await caches.open(VERSION)).match(new URL('index.html',scope))||Response.error();","const cached=await (await caches.open(VERSION)).match(new URL('index.html',scope));return cached||Response.error();")
(d/'sw.js').write_text(s.replace('__V__',h.hexdigest()[:14]).replace('__ASSETS__',json.dumps(['./'+n for n in assets])), encoding='utf-8', newline='\n')
