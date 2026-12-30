// Refresh the public shell on each service worker release. Shell revision 2.8.17.
const name='knightly-static-2.7.0'
const shell=['/','/app.js','/app.css','/knight.svg','/inter.woff2','/manrope.woff2','/manifest.webmanifest','/knight-192.png','/knight-512.png']
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(name)
 await cache.addAll(shell.map(path=>new Request(path,{cache:'reload',credentials:'omit'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('knightly-static-')&&k!==name)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==location.origin||req.headers.has('range'))return
 const path=u.pathname==='/index.html'?'/':u.pathname
 const engine=/^\/(sf19-lite|sf19-full-(?:\d|1[01])|model|ort)\.bin$/.test(path)
 if(!shell.includes(path)&&!engine)return
 e.respondWith((async()=>{
  const c=await caches.open(name)
  const hit=await c.match(path)
  if(hit)return hit
  try{
   const res=await fetch(req)
   if(!res.ok&&res.status>=500)return await c.match(path)||res
   return res
  }catch{return await c.match(path)||Response.error()}
 })())
})
