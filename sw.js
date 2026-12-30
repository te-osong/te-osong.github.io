// 타이어이글스 예약 — 서비스 워커. 앱 화면은 새 버전을 먼저 찾고, 인터넷이 느리면(1.5초) 저장해 둔 화면으로 먼저 연다.
// 새 버전은 뒤에서 마저 받아 두었다가 다음에 열 때 쓴다. 번호가 붙은 파일과 Firebase 부품은 내용이 바뀌지 않으므로 저장해 둔 것을 바로 쓴다. 예약 자료는 저장하지 않는다.
const C='te-resv-v74', LIB='te-lib-13.4.0', V='?v=35', LIBU='https://www.gstatic.com/firebasejs/13.4.0/';
self.addEventListener('install',e=>{self.skipWaiting();
  e.waitUntil(caches.open(C).then(c=>Promise.all(['./','fb.js'+V,'firebase-config.js'+V].map(u=>fetch(u,{cache:'reload'}).then(r=>r.ok&&c.put(u,r))))).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('te-')&&x!==C&&x!==LIB).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const keep=(name,req,r)=>{if(r&&r.ok){const cp=r.clone();caches.open(name).then(c=>c.put(req,cp)).catch(()=>{})}return r};
const saved=(name,req)=>caches.open(name).then(c=>c.match(req)).catch(()=>undefined);
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(q.url.startsWith(LIBU)){e.respondWith(saved(LIB,q).then(h=>h||fetch(q).then(r=>keep(LIB,q,r))));return}
  if(u.origin!==location.origin)return;
  if(u.search===V){e.respondWith(saved(C,q).then(h=>h||fetch(q).then(r=>keep(C,q,r))));return}
  const key=q.mode==='navigate'?'./':q, net=fetch(q).then(r=>keep(C,key,r));
  if(q.mode!=='navigate'){e.respondWith(net.catch(()=>saved(C,q).then(h=>h||Response.error())));return}
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(new Promise(res=>{let done=false;const out=r=>{if(!done&&r){done=true;res(r)}};
    const t=setTimeout(()=>saved(C,key).then(out),1500);
    net.then(r=>{clearTimeout(t);r.ok?out(r):saved(C,key).then(h=>out(h||r))},()=>{clearTimeout(t);saved(C,key).then(h=>out(h||Response.error()))})}))});
