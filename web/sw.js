const cacheName = "myrecall-shell-v13";
const files = [
  "/",
  "/js/app.js?v=600",
  "/js/views.js",
  "/js/focus.js",
  "/js/security.js",
  "/js/notifications.js",
  "/js/reminders.js?v=410",
  "/horizon.svg",
  "/js/workspace.js",
  "/js/replies.js",
  "/js/intelligence.js?v=510",
  "/js/offers.js",
  "/js/encoder.js",
  "/ml/ort.wasm.min.js",
  "/ml/ort-wasm-simd.wasm",
  "/ml/ort-wasm.wasm",
  "/ml/encoder.onnx",
  "/ml/tokenizer.json",
  "/js/api.js",
  "/js/search.js",
  "/js/storage.js",
  "/js/graphics.js",
  "/js/media.js?v=410",
  "/style.css?v=500",
  "/192.png",
  "/512.png",
  "/manifest.webmanifest",
  "/ocr/tesseract.min.js",
  "/ocr/worker.min.js",
  "/ocr/tesseract-core-lstm.wasm.js",
  "/ocr/eng.traineddata.gz",
];
self.oninstall = (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(files)));
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k !== cacheName &&
                (k.startsWith("myrecall-shell-") || k.startsWith("recall-v1")),
            )
            .map((k) => caches.delete(k)),
        ),
      ),
  );
self.onfetch = (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.origin === location.origin &&
    (u.pathname === "/" || files.includes(u.pathname + u.search))
  )
    e.respondWith(
      fetch(e.request, { cache: "no-cache" }).catch(() =>
        caches.match(u.pathname === "/" ? "/" : u.pathname + u.search, {
          cacheName,
        }),
      ),
    );
};
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const tabs = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const tab = tabs.find((t) => new URL(t.url).pathname === "/");
      if (tab) {
        await tab.focus();
        tab.postMessage("open-tasks");
      } else await clients.openWindow("/#tasks");
    })(),
  );
});
