const cacheName = "myrecall-shell-v85";
const files = [
  "/",
  "/js/app.js?v=850",
  "/js/daily.js",
  "/js/memory.js",
  "/js/planner.js",
  "/js/assistant.js",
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
  "/style.css?v=850",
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
self.addEventListener("push",event=>{
  const msg=event.data.json();
  const actions=[{action:"snooze",title:"Snooze 10m"},{action:"done",title:"Done"},{action:"reschedule",title:"Reschedule"}];
  const options={body:msg.body,tag:"myrecall-"+msg.owner+"-"+msg.tag,
    icon:"/192.png",data:{owner:msg.owner,id:msg.id,day:msg.day,stamp:msg.stamp}};
  event.waitUntil(self.registration.showNotification(msg.title,
    {...options,actions:msg.id?actions.slice(0,self.Notification?.maxActions??3):[]})
    .catch(()=>self.registration.showNotification(msg.title,options)));
});
self.addEventListener("notificationclick", event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const {owner,id,day,stamp}=event.notification.data||{};
    const action=event.action||"";
    const tabs=await clients.matchAll({type:"window",includeUncontrolled:true});
    const tab=tabs.find(t=>new URL(t.url).pathname==="/");
    if(tab){
      await tab.focus();
      tab.postMessage(id?{taskId:id,owner,day,stamp,action}:"open-tasks");
    } else {
      const params=new URLSearchParams({owner,id,day,stamp,action});
      await clients.openWindow(id?"/#alert?"+params:"/#tasks");
    }
  })());
});
