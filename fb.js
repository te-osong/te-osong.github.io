// Firebase 어댑터 — 페이지 본문은 이 파일의 함수만 호출합니다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js";
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js";
import { getFirestore, collection, doc, onSnapshot, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export function create(cfg){
  if(!cfg||!cfg.apiKey)throw new Error('no config');
  const app=initializeApp(cfg), auth=getAuth(app), db=getFirestore(app);
  // 앱 체크 — AI(제미나이) 호출이 이 앱에서 온 것임을 증명. 실패해도 예약 저장·조회는 그대로 동작
  if(cfg.recaptchaKey){try{initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(cfg.recaptchaKey),isTokenAutoRefreshEnabled:true})}catch(e){}}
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
    async readCapture(images,prompt,models,fields){
      const ai=getAI(app,{backend:new GoogleAIBackend()});
      const S=Schema;
      const props={};(fields||['date','time','work','carNo','carModel','name','phone','memo','quote']).forEach(k=>{props[k]=S.string()});
      const schema=S.object({properties:{items:S.array({items:S.object({properties:props})})}});
      const parts=[{text:prompt},...images.map(i=>({inlineData:{data:i.b64,mimeType:i.type}}))];
      let last;
      // 생각(추론) 단계를 낮게: 표·양식 옮겨 적기는 깊은 추론이 필요 없어 응답이 빨라진다. 모델이 이 설정을 거부하면 설정 없이 한 번 더.
      const tries=[];for(const m of models){tries.push([m,true]);tries.push([m,false])}
      for(const [m,low] of tries){
        if(!low&&!(last&&/thinking|400|invalid/i.test(String(last.message||last.code||''))))continue;
        try{const gc={responseMimeType:'application/json',responseSchema:schema,temperature:0};if(low)gc.thinkingConfig={thinkingLevel:'LOW'};
          // 첫 모델이 붙잡고 있으면 오래 기다리지 않고 다음 모델로 넘어간다
          const model=getGenerativeModel(ai,{model:m,generationConfig:gc},{timeout:m===models[0]?30000:90000});
          const r=await model.generateContent(parts);
          const c=(r.response.candidates||[])[0]||{}, fr=String(c.finishReason||''), pf=r.response.promptFeedback||{};
          if(pf.blockReason)throw new Error('blocked:'+pf.blockReason);
          let t='';try{t=r.response.text()}catch(e){throw new Error('blocked:'+(fr||'no-text'))}
          let j;try{j=JSON.parse(t)}catch(e){
            // 내용이 많아 답이 중간에 끊긴 경우: 끝까지 온 건만 살린다
            const k=t.lastIndexOf('}');let ok=null;
            for(let i=k;i>0&&!ok;i=t.lastIndexOf('}',i-1)){try{ok=JSON.parse(t.slice(0,i+1)+']}')}catch(_){}}
            if(ok&&Array.isArray(ok.items)&&ok.items.length){ok.items.partial=true;return ok.items}
            throw new Error('cut:'+(fr||'json'))}
          const items=Array.isArray(j.items)?j.items:[];if(/MAX_TOKENS/i.test(fr))items.partial=true;return items}
        catch(e){last=e}
      }
      throw last||new Error('ai');
    },
  };
}
