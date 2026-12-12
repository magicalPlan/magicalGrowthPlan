/* 명부 who · 공개 카드 players — Firestore 본선.
   RTDB who / RTDB players: 삭제 예정. 클라 캐시 교체(대략 이틀) 뒤 폴백·이중 쓰기 제거하고 FS 만 보도록 수정할 것.
   who: 사진 없음 · 이름 접두어 검색. players: 프로필·친구·등록자 pw/lv 목록(페이지)·전투력 1위.
   대련 검색·전적·이벤트 순위는 duel/roster. 시즌 rst/rstu 는 당분간 RTDB players 하위 경로. */
let PLC=null,PLT=0,PLP=null;
const PL_TTL=300000;
const WHO_PAGE=250;
function whoFs(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
function playersFs(){return whoFs()}
/* FS players/{uid} 단건. 없으면 RTDB 폴백(삭제 예정). */
function playersGet(uid){
 uid=String(uid||"");if(!uid)return Promise.reject(new Error("uid"));
 const fs=playersFs();
 if(fs)return fs.doc("players/"+uid).get().then(s=>{
  if(s&&s.exists&&s.data()&&s.data().n)return s;
  if(!DB)return s;
  return DB.doc("players/"+uid).get()
 },()=>DB?DB.doc("players/"+uid).get():Promise.reject(new Error("FS")));
 return DB.doc("players/"+uid).get()
}
/* FS players 부분 쓰기(이중 쓰기용). 실패는 무시. */
function playersFsPatch(uid,patch){
 const fs=playersFs();if(!fs||!uid||!patch||!Object.keys(patch).length)return Promise.resolve();
 return fs.doc("players/"+uid).patch(patch).catch(()=>{})
}
/* FS who 전체(페이지). 문서에 on 이 없으면 목록에서 빠질 수 있음 → 마이그레이션·whoPut 이 on 을 심음. */
async function whoFsGrabAll(){
 const fs=whoFs();if(!fs)throw new Error("FS");
 const docs=[];let cursor=null;
 for(;;){
  let q=fs.collection("who").by("on","ASC").limit(WHO_PAGE);
  if(cursor)q=q.after(cursor);
  const sn=await q.grab();
  const batch=sn.docs||[];
  if(!batch.length)break;
  docs.push(...batch);
  if(batch.length<WHO_PAGE)break;
  const last=batch[batch.length-1],d=last.data()||{};
  cursor=[Math.max(0,Number(d.on)||0),last.id];
 }
 return{docs}
}
async function whoFsGrabSince(since){
 const fs=whoFs();if(!fs)throw new Error("FS");
 since=Math.max(0,Number(since)||0);
 const docs=[];let cursor=null;
 for(;;){
  let q=fs.collection("who").where("on",">=",since).by("on","ASC").limit(WHO_PAGE);
  if(cursor)q=q.after(cursor);
  const sn=await q.grab();
  const batch=sn.docs||[];
  if(!batch.length)break;
  docs.push(...batch);
  if(batch.length<WHO_PAGE)break;
  const last=batch[batch.length-1],d=last.data()||{};
  cursor=[Math.max(0,Number(d.on)||0),last.id];
 }
 return{docs}
}
/* RTDB 폴백 — 삭제 예정. FS 정착 후 whoRtdb*·plAll/plSince 폴백 제거하고 FS 전용으로 고칠 것. */
function whoRtdbAll(){return once(DB.collection("who"))}
function whoRtdbSince(since){return once(DB.collection("who").by("on").from(Number(since)||0))}
function plAll(maxAge){if(PLC&&Date.now()-PLT<(maxAge==null?PL_TTL:maxAge))return Promise.resolve(PLC);if(PLP)return PLP;
 PLP=whoFsGrabAll().then(sn=>{
  if(sn&&sn.docs&&sn.docs.length){PLC=sn;PLT=Date.now();PLP=null;return sn}
  return whoRtdbAll().then(r=>{PLC=r;PLT=Date.now();PLP=null;return r})
 },()=>whoRtdbAll().then(r=>{PLC=r;PLT=Date.now();PLP=null;return r},e=>{PLP=null;throw e}));
 return PLP}
/* 대련 슬림 명부(duel/roster). who 전체 대신 n·du·ev·on·db 만. */
let DUC=null,DUT=0,DUAP=null;
function duAll(maxAge){if(DUC&&Date.now()-DUT<(maxAge==null?PL_TTL:maxAge))return Promise.resolve(DUC);if(DUAP)return DUAP;
 DUAP=once(DB.collection("duel/roster")).then(sn=>{DUC=sn;DUT=Date.now();DUAP=null;return sn},e=>{DUAP=null;throw e});return DUAP}
function plSince(since){
 return whoFsGrabSince(since).then(sn=>{
  if(sn&&sn.docs&&sn.docs.length)return sn;
  return whoRtdbSince(since)
 },()=>whoRtdbSince(since))
}
/* 등록자 탭 이름 검색: Firestore who.nl 접두어(정확 일치 포함)·WHO_FIND 상한.
   목록을 열 때는 부르지 않고, 이름을 입력했을 때만 쿼리. 전체 who 받지 않음. */
const WHO_FIND=20;
function apiRosterFind(q){
 q=String(q||"").trim().toLowerCase();if(!q)return Promise.resolve([]);
 const fs=whoFs();if(!fs)return Promise.resolve([]);
 const end=q+"\uf8ff";
 return fs.collection("who").where("nl",">=",q).where("nl","<=",end).by("nl","ASC").limit(WHO_FIND).grab()
  .then(sn=>{const L=[];(sn.docs||[]).forEach(d=>{const p=d.data()||{};if(!p.n)return;L.push(Object.assign({u:d.id},p))});return L})
}
let WINC=null,WINSsince=Infinity,WINT=0,WINP=null;
/* 최근 접속 구간. 이미 더 넓은 기간을 받아 두었으면 그대로 쓴다. 끝나면 onFresh 를 한 번 부른다. */
function plWindow(since,onFresh){since=Number(since)||0;if(WINC&&WINSsince<=since&&Date.now()-WINT<PL_TTL)return WINC;if(WINP)return WINC&&WINSsince<=since?WINC:null;
 const want=since;WINP=plSince(want).then(sn=>{WINP=null;WINC=sn;WINSsince=want;WINT=Date.now();try{onFresh&&onFresh()}catch(e){}return sn},()=>{WINP=null;return null});
 return null}
let TOPC=null,TOPT=0,TOPP=null;
/* 전투력 1위. FS players pw DESC limit 1 → RTDB 폴백(삭제 예정). 5분 캐시. */
function plTop(){if(TOPC&&Date.now()-TOPT<PL_TTL)return Promise.resolve(TOPC);if(TOPP)return TOPP;
 const fin=sn=>{const d=(sn&&sn.docs||[])[0],p=d?d.data()||{}:{};TOPC={u:d?d.id:"",pw:Math.max(0,Number(p.pw)||0),lv:Math.max(1,Number(p.lv)||1)};TOPT=Date.now();TOPP=null;return TOPC};
 const fs=playersFs();
 if(fs){
  TOPP=fs.collection("players").by("pw","DESC").limit(1).grab().then(sn=>{
   if(sn&&sn.docs&&sn.docs.length)return fin(sn);
   return once(DB.collection("players").by("pw").limit(1)).then(fin,()=>{TOPP=null;return null})
  },()=>once(DB.collection("players").by("pw").limit(1)).then(fin,()=>{TOPP=null;return null}));
  return TOPP
 }
 TOPP=once(DB.collection("players").by("pw").limit(1)).then(fin,()=>{TOPP=null;return null});return TOPP}
/* 등록자 탭 페이지: FS pw|lv DESC · after 커서. RTDB 폴백은 roster.js. */
function playersPage(field,limit,after){
 const fs=playersFs();if(!fs)return Promise.reject(new Error("FS"));
 field=field==="lv"?"lv":"pw";limit=Math.max(1,Number(limit)||20);
 let q=fs.collection("players").by(field,"DESC").limit(limit);
 if(after&&after.id!=null)q=q.after([Math.max(0,Number(after.v)||0),after.id]);
 return q.grab()
}
function plClear(){PLC=null;PLT=0;DUC=null;DUT=0;WINC=null;WINSsince=Infinity;WINT=0;TOPC=null;TOPT=0;TOPP=null}
