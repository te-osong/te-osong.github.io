// Firebase 어댑터 — 페이지 본문은 이 파일의 함수만 호출합니다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, collection, doc, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, query, where } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

export function create(cfg){
  if(!cfg||!cfg.apiKey)throw new Error('no config');
  const app=initializeApp(cfg), auth=getAuth(app), db=getFirestore(app);
  const ref=p=>doc(db,...p.split('/')), col=c=>collection(db,c);
  const clean=o=>JSON.parse(JSON.stringify(o));
  const rows=s=>s.docs.map(d=>({...d.data(),id:d.id}));
  return {
    onAuth(cb){return onAuthStateChanged(auth,u=>cb(u?{uid:u.uid}:null))},
    async signIn(email,pw){return (await signInWithEmailAndPassword(auth,email,pw)).user.uid},
    async signUp(email,pw){return (await createUserWithEmailAndPassword(auth,email,pw)).user.uid},
    async signOut(){await signOut(auth)},
    newId(c){return doc(col(c)).id},
    listenDoc(path,cb,err){return onSnapshot(ref(path),s=>cb(s.exists()?{...s.data(),id:s.id}:null),e=>err&&err(e))},
    listenCol(c,cb,err){return onSnapshot(col(c),s=>cb(rows(s)),e=>err&&err(e))},
    listenFrom(c,field,from,cb,err){return onSnapshot(query(col(c),where(field,'>=',from)),s=>cb(rows(s)),e=>err&&err(e))},
    async get(path){const s=await getDoc(ref(path));return s.exists()?{...s.data(),id:s.id}:null},
    async set(path,data){await setDoc(ref(path),clean(data))},
    async add(c,data){await setDoc(doc(col(c)),clean(data))},
    async update(path,data){await updateDoc(ref(path),clean(data))},
    async del(path){await deleteDoc(ref(path))},
  };
}
