import { createHash } from "node:crypto";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import {
  cacheEligible,
  cacheNameForVersion,
} from "../src/features/offline/cachePolicy";
export function offlinePlugin(): Plugin {
  let directory = "";
  return {
    name: "datashadow-public-offline-cache",
    apply: "build",
    configResolved(config) {
      directory = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const assets = (await readdir(resolve(directory, "assets")))
        .filter((name) => /\.(js|css|svg|png|ico|woff2?)$/.test(name))
        .map((name) => "/assets/" + name);
      const approved = ["/index.html", ...assets];
      const hash = createHash("sha256");
      for (const path of approved)
        hash.update(await readFile(resolve(directory, "." + path)));
      const version = hash.digest("hex").slice(0, 16);
      const name = cacheNameForVersion(version);
      const code = `const CACHE=${JSON.stringify(name)};
const APPROVED=${JSON.stringify(approved)};
const eligible=${cacheEligible.toString()};
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{await cache.addAll(APPROVED.map(path=>new Request(path,{cache:'reload',credentials:'omit'})));}catch(error){await caches.delete(CACHE);throw error;}
 // A new version waits until old tabs close. Never silently reload an unlocked workspace.
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('datashadow-public-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='CACHE_STATUS')event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);let ready=true;for(const path of APPROVED)if(!await cache.match(path))ready=false;
 event.ports[0]?.postMessage({ready,cache:CACHE,count:APPROVED.length});
})());});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(request.mode==='navigate' && (url.pathname==='/'||url.pathname==='/index.html') && !url.search){event.respondWith((async()=>{
  const cached=await (await caches.open(CACHE)).match('/index.html');
  let complete=!!cached;const cache=await caches.open(CACHE);for(const path of APPROVED)if(!await cache.match(path))complete=false;
  if(complete)return cached;
  try{return await fetch(request);}catch{return new Response('<!doctype html><title>DataShadow offline</title><h1>Application resources unavailable</h1><p>Reconnect and reload to install the public application cache. No workspace data is stored in this cache.</p>',{status:503,headers:{'Content-Type':'text/html'}});}
 })());return;}
 if(eligible(request.url,request.method,self.location.origin,APPROVED))event.respondWith((async()=>{
  const cache=await caches.open(CACHE),cached=await cache.match(url.pathname);if(cached)return cached;
  const response=await fetch(request);if(response.ok&&response.type!=='opaque'&&!response.redirected)await cache.put(url.pathname,response.clone());return response;
 })());
});`;
      await writeFile(resolve(directory, "sw.js"), code);
    },
  };
}
