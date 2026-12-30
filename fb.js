// Firebase 어댑터 — 페이지 본문은 이 파일의 함수만 호출합니다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore, collection, doc, onSnapshot, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const LIB='https://www.gstatic.com/firebasejs/13.4.0/';
export function create(cfg){
  if(!cfg||!cfg.apiKey)throw new Error('no config');
  // 로그인: 이름+비밀번호만 쓰므로 팝업 로그인용 부품은 뺀다(휴대폰에서는 그 부품이 받아질 때까지 로그인 확인이 멈춰 있었다). 로그인 저장 위치·순서는 getAuth 와 같아 기존 로그인이 유지된다
  const app=initializeApp(cfg), auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence,browserSessionPersistence]}), db=getFirestore(app);
  // 사진 읽기 부품(앱 체크·제미나이)은 약 400KB라 앱을 열 때가 아니라 사진 화면에 들어갈 때 받는다.
  // 앱 체크 — AI(제미나이) 호출이 이 앱에서 온 것임을 증명. 예약 저장·조회에는 필요 없다(콘솔에서 Firestore·Authentication 앱 체크 '적용'을 켜면 이 순서를 되돌려야 한다)
  let aiP=null;
  const loadAI=()=>aiP||(aiP=(async()=>{const [C,A]=await Promise.all([import(LIB+'firebase-app-check.js'),import(LIB+'firebase-ai.js')]);
    let check=null;if(cfg.recaptchaKey){try{check=C.initializeAppCheck(app,{provider:new C.ReCaptchaEnterpriseProvider(cfg.recaptchaKey),isTokenAutoRefreshEnabled:true})}catch(e){}}
    return {A,C,check,ai:A.getAI(app,{backend:new A.GoogleAIBackend()})}})().catch(e=>{aiP=null;throw e}));
  const ref=p=>doc(db,...p.split('/')), col=c=>collection(db,c);
  const clean=o=>JSON.parse(JSON.stringify(o));
  const rows=s=>s.docs.map(d=>({...d.data(),id:d.id}));
  return {
    onAuth(cb){return onAuthStateChanged(auth,u=>cb(u?{uid:u.uid}:null))},
    async signIn(email,pw){return (await signInWithEmailAndPassword(auth,email,pw)).user.uid},
    async signUp(email,pw){return (await createUserWithEmailAndPassword(auth,email,pw)).user.uid},
    async signOut(){await signOut(auth)},
    // 본인 비밀번호 변경(현재 비밀번호 확인 후)
    async changePw(oldPw,newPw){const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,oldPw));await updatePassword(u,newPw)},
    myEmail(){return auth.currentUser?auth.currentUser.email:''},
    newId(c){return doc(col(c)).id},
    listenDoc(path,cb,err){return onSnapshot(ref(path),s=>cb(s.exists()?{...s.data(),id:s.id}:null),e=>err&&err(e))},
    listenCol(c,cb,err){return onSnapshot(col(c),s=>cb(rows(s)),e=>err&&err(e))},
    listenFrom(c,field,from,cb,err){return onSnapshot(query(col(c),where(field,'>=',from)),s=>cb(rows(s)),e=>err&&err(e))},
    // 서버에서 직접 조회(화면에 떠 있는 목록과 무관하게 최신 상태 확인용)
    async listWhere(c,field,value){const s=await getDocs(query(col(c),where(field,'==',value)));return rows(s)},
    // 기간 조회: from 이상 to 미만(월간 집계용)
    async listRange(c,field,from,to){const s=await getDocs(query(col(c),where(field,'>=',from),where(field,'<',to)));return rows(s)},
    async listBelow(c,field,value){const s=await getDocs(query(col(c),where(field,'<',value)));return rows(s)},
    async get(path){const s=await getDoc(ref(path));return s.exists()?{...s.data(),id:s.id}:null},
    async set(path,data){await setDoc(ref(path),clean(data))},
    async add(c,data){await setDoc(doc(col(c)),clean(data))},
    async update(path,data){await updateDoc(ref(path),clean(data))},
    async del(path){await deleteDoc(ref(path))},
    // 캡처 이미지에서 예약을 읽어 [{date,time,work,carNo,carModel,name,phone,memo}] 로 돌려준다
    // 명세서·송장 사진에서 배터리·패드 품목을 읽어 [{kind,code,qty}] 로 돌려준다
    async readParts(images,prompt,models){return this.readCapture(images,prompt,models,['kind','code','qty'])},
    // 사진 화면에 들어오면 미리 준비해 둔다(고르는 동안 끝난다). 실패해도 읽을 때 다시 한다
    warmAI(){loadAI().then(x=>x.check&&x.C.getToken(x.check)).catch(()=>{})},
    async readCapture(images,prompt,models,fields){
      const {A,ai}=await loadAI(), S=A.Schema;
      const props={};(fields||['date','time','work','carNo','carModel','name','phone','memo','quote']).forEach(k=>{props[k]=S.string()});
      const schema=S.object({properties:{items:S.array({items:S.object({properties:props})})}});
      const parts=[{text:prompt},...images.map(i=>({inlineData:{data:i.b64,mimeType:i.type}}))];
      const ask=async(m,think,signal)=>{
          const gc={responseMimeType:'application/json',responseSchema:schema,temperature:0};if(think)gc.thinkingConfig={thinkingLevel:'MINIMAL'};
          const r=await A.getGenerativeModel(ai,{model:m,generationConfig:gc},{timeout:60000}).generateContent(parts,{signal});
          const c=(r.response.candidates||[])[0]||{}, fr=String(c.finishReason||''), pf=r.response.promptFeedback||{};
          if(pf.blockReason)throw new Error('blocked:'+pf.blockReason);
          let t='';try{t=r.response.text()}catch(e){throw new Error('blocked:'+(fr||'no-text'))}
          let j;try{j=JSON.parse(t)}catch(e){
            // 내용이 많아 답이 중간에 끊긴 경우: 끝까지 온 건만 살린다
            const k=t.lastIndexOf('}');let ok=null;
            for(let i=k;i>0&&!ok;i=t.lastIndexOf('}',i-1)){try{ok=JSON.parse(t.slice(0,i+1)+']}')}catch(_){}}
            if(ok&&Array.isArray(ok.items)&&ok.items.length){ok.items.partial=true;return ok.items}
            throw new Error('cut:'+(fr||'json'))}
          const items=Array.isArray(j.items)?j.items:[];if(/MAX_TOKENS/i.test(fr))items.partial=true;return items};
      // 생각(추론) 단계는 가장 낮게: 표·양식 옮겨 적기에는 필요 없다. 모델이 이 설정을 거부하면 설정 없이 한 번 더.
      const one=async(m,signal)=>{try{return await ask(m,true,signal)}catch(e){if(!signal.aborted&&/thinking|400|invalid/i.test(String(e.message||e.code||'')))return ask(m,false,signal);throw e}};
      // 제미나이가 가끔 답 없이 멈춘다(재 보니 40초 넘게). 기다리다 늦으면 같은 요청을 하나 더 보내고, 먼저 온 답을 쓴다. 실패하면 바로 다음으로 넘어간다
      const plan=[models[0],...models], late=10000+4000*(images.length-1);
      return new Promise((res,rej)=>{
        const ac=new AbortController();let next=0,live=0,done=false,timer=null;const dead=new Set();
        const end=(f,v)=>{if(done)return;done=true;clearTimeout(timer);ac.abort();f(v)};
        const start=last=>{if(done)return;clearTimeout(timer);while(next<plan.length&&dead.has(plan[next]))next++;
          if(next>=plan.length){if(!live)end(rej,last||new Error('ai'));return}
          const m=plan[next++];live++;timer=setTimeout(start,late);
          one(m,ac.signal).then(v=>end(res,v),e=>{live--;const t=String(e.message||e.code||'');if(/quota|exhaust|\[4\d\d/i.test(t)||!/50\d|overload|unavailable|deadline|timeout|network|fetch/i.test(t))dead.add(m);start(e)})};
        start()});
    },
  };
}
