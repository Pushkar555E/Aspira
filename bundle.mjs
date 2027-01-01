import { build } from "vite";
import {
  readdirSync,
  readFileSync as read,
  writeFileSync as write,
} from "node:fs";
const shell = read("dist/index.html", "utf8");
const standalone = await build({ mode: "standalone", build: { write: false } });
const asset = (name) => {
  const found = standalone.output.find(
    (a) => a.fileName === name.replace(/^\.\//, ""),
  );
  return found.type === "chunk" ? found.code : found.source;
};
let html = asset("index.html")
  .replace(
    /<script [^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, p) =>
      '<script type="module">' +
      asset(p).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link [^>]*href="([^"]+\.css)"[^>]*>/,
    (_, p) => "<style>" + asset(p) + "</style>",
  );
// Both builds render the same embedded license notices in Settings.
write("dist/Aspira.html", html);
for (const name of ["LICENSE", "THIRD-PARTY.txt"])
  write("dist/" + name, read(name));

// Cache only this build's public shell. Private workspace data stays in IndexedDB.
import { createHash } from "node:crypto";
const version = createHash("sha256").update(shell).digest("hex").slice(0, 16);
const paths = [
  "./",
  ...readdirSync("dist/assets").map((name) => "./assets/" + name),
];
write(
  "dist/sw.js",
  `
const cacheName = "aspira-shell-${version}";
const files = ${JSON.stringify(paths)}.map(path=>new URL(path,self.registration.scope).href);
self.addEventListener("install", event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)));
});
self.addEventListener("activate", event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith("aspira-shell-") && key!==cacheName)
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("message",event=>{
 if(event.data!=="check-shell" || !event.ports[0])return;
 event.waitUntil(caches.open(cacheName).then(cache=>cache.keys()).then(keys=>event.ports[0].postMessage(files.every(file=>keys.some(k=>k.url===file)))).catch(()=>event.ports[0].postMessage(false)));
});
self.addEventListener("notificationclick",event=>{
 if(!["aspira-public","aspira-inbox"].includes(event.notification.tag))return;
 event.notification.close();
 event.waitUntil(self.clients.openWindow(new URL(event.notification.tag==="aspira-inbox"?"./#inbox":"./#discover",self.registration.scope).href));
});
self.addEventListener("fetch", event=>{
  const req=event.request;
  const url = new URL(req.url);
  url.hash = "";
  if(req.method!=="GET" || !files.includes(url.href)) return;
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(url.href)).then(hit=>hit || fetch(req)));
});
`,
);
