/* 사진 없는 명부(who) — Firestore who/{uid} 본선.
   RTDB who: 삭제 예정. 클라 캐시 교체(대략 이틀) 뒤 폴백·이중 쓰기 제거하고 FS 만 보도록 수정할 것.
   players 전체에는 프로필 사진이 들어 있어 받지 않는다.
   등록자 탭에서 이름을 입력했을 때만 명부를 받는다(접두어·limit, 전체 grab 아님).
   대련 검색·전적·이벤트 순위는 duel/roster(이름·전적·순위만)를 쓴다.
   보스 체력은 전투력 1위 한 명만 받는다. 명부는 5분 동안 다시 받지 않는다. */
let PLC=null,PLT=0,PLP=null;
const PL_TTL=300000;
const WHO_PAGE=250;
function whoFs(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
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
/* 전투력 1위. players 는 pw 순 찾기가 되어 있어 맨 끝 한 명만 받는다. 5분 동안 다시 쓰지 않는다. */
function plTop(){if(TOPC&&Date.now()-TOPT<PL_TTL)return Promise.resolve(TOPC);if(TOPP)return TOPP;
 TOPP=once(DB.collection("players").by("pw").limit(1)).then(sn=>{const d=(sn.docs||[])[0],p=d?d.data()||{}:{};TOPC={u:d?d.id:"",pw:Math.max(0,Number(p.pw)||0),lv:Math.max(1,Number(p.lv)||1)};TOPT=Date.now();TOPP=null;return TOPC},()=>{TOPP=null;return null});return TOPP}
function plClear(){PLC=null;PLT=0;DUC=null;DUT=0;WINC=null;WINSsince=Infinity;WINT=0;TOPC=null;TOPT=0;TOPP=null}
