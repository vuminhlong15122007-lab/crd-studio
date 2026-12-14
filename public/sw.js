// Only the application shell is cached. Drafts never enter the request path.
const version='crd-studio-web-df108d2ff37f'
const shell=['./','./index.html','./styles.css','./studio-ui.css','./cloud.css','./forms.css','./workbench.css','./projects.css','./card-ui.css','./explore.css','./studio.svg','./studio.webmanifest','./examples.js',
 ...['language','layout','compile','editor','manual','cloud-api','cloud','studio','projects','card-ui','workspace','explore','export','svg'].map(f=>'./src/'+f+'.js')]
const assets=new Set(shell.map(name=>new URL(name,self.location).href))
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('crd-studio-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin)return
 const key=event.request.mode==='navigate'?url.origin+url.pathname:event.request.url
 const sample=/^\/samples\/[a-zA-Z0-9-]+\.txt$/.test(url.pathname)&&!url.search
 if(!assets.has(key)&&!sample)return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  if(sample){const hit=await cache.match(key);if(hit)return hit}
  try{
   const response=await fetch(event.request)
   if(response.ok&&!sample)await cache.put(key,response.clone()).catch(()=>{})
   if(response.ok&&sample&&response.headers.get('content-type')?.startsWith('text/plain'))await cache.put(key,response.clone()).catch(()=>{})
   return response
  }catch{return (await cache.match(key))||Response.error()}
 })())
})
