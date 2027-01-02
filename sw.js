const CACHE_NAME="seichin-dojo-shell-v50";
const APP_SHELL=["./","./index.html","./manifest.webmanifest","./assets/seichin-logo.webp","./assets/icon-192.png","./assets/icon-512.png","./src/styles/main.css","./src/app/main.js","./src/app/shell.js","./src/app/print-roster.js","./src/app/print-events.js","./src/data/repository.js","./src/domain/dojo.js","./src/integrations/google/client.js","./src/integrations/google/sync.js"];
const APP_ROOT=new URL(self.registration.scope).pathname;
const NETWORK_FIRST=url=>url.pathname===APP_ROOT||url.pathname.endsWith("/index.html")||(url.pathname.startsWith(APP_ROOT+"src/")&&(url.pathname.endsWith(".js")||url.pathname.endsWith(".css")));
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await Promise.all(APP_SHELL.map(async path=>{try{const response=await fetch(path,{cache:"reload"});if(response.ok)await cache.put(path,response);}catch(error){console.warn("Could not precache",path,error);}}));
 })());
 self.skipWaiting();
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith("seichin-dojo-shell-")&&k!==CACHE_NAME).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME);
  if(NETWORK_FIRST(url)){
   try{
    const response=await fetch(event.request,{cache:"no-store"});
    if(response.ok&&response.type==="basic")await cache.put(event.request,response.clone());
    return response;
   }catch{return await cache.match(event.request)||Response.error();}
  }
  const cached=await cache.match(event.request);
  if(cached)return cached;
  try{
   const response=await fetch(event.request);
   if(response.ok&&response.type==="basic")await cache.put(event.request,response.clone());
   return response;
  }catch{return Response.error();}
 })());
});
