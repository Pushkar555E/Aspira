import { readFileSync as read, writeFileSync as write } from "node:fs";
const shell = read("dist/index.html", "utf8");
let html = shell
  .replace(
    /<script [^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, p) =>
      '<script type="module">' +
      read("dist/" + p, "utf8").replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link [^>]*href="([^"]+\.css)"[^>]*>/,
    (_, p) => "<style>" + read("dist/" + p, "utf8") + "</style>",
  );
write(
  "dist/Aspira.html",
  html +
    "\n<!--\n" +
    read("THIRD-PARTY.txt", "utf8").replaceAll("--", "—") +
    "\n-->",
);

// Cache only this build's public shell. Private workspace data stays in localStorage.
import { createHash } from "node:crypto";
const version = createHash("sha256").update(shell).digest("hex").slice(0, 16);
const paths = [
  "./",
  ...Array.from(
    shell.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g),
    (m) => m[1],
  ),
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
self.addEventListener("fetch", event=>{
  const req=event.request;
  const url = new URL(req.url);
  url.hash = "";
  if(req.method!=="GET" || !files.includes(url.href)) return;
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(url.href)).then(hit=>hit || fetch(req)));
});
`,
);
