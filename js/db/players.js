/* 명부 who · 공개 카드 players — Firestore 전용.
   who: 사진 없음 · 이름 접두어 검색. players: 프로필·친구·등록자 pw/lv 목록(페이지)·전투력 1위.
   등록자 첫 화면 목록은 dm==0 만, n·im·ts·ti·tn·lv·pw·dm 칸만 받는다. 레벨순은 lv 다음 pw. 휴면(dm==1)은 목록을 다 받은 뒤 따로 받는다. 상세는 클릭 때 players/{uid} 전체.
   대련 검색·전적·이벤트 순위는 duel/roster(RTDB).
   회귀 마커는 카드와 별도: meta/rst · rstu/{uid} · rr/{uid} (js/notice.js · accountRst). */
let PLC=null,PLT=0,PLP=null;
const PL_TTL=300000;
const WHO_PAGE=250;
function whoFs(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
function playersFs(){return whoFs()}
/* FS players/{uid} 단건. opt.mask 가 있으면 그 칸만 받는다. 채팅 사진은 im·ts. */
function playersGet(uid,opt){
 uid=String(uid||"");if(!uid)return Promise.reject(new Error("uid"));
 const fs=playersFs();if(!fs)return Promise.reject(new Error("FS"));
 return fs.doc("players/"+uid).get(opt)
}
/* FS players 부분 쓰기. 실패는 호출한 쪽이 받는다. 공개 카드는 성공한 뒤에만 기억한다. */
function playersFsPatch(uid,patch){
 if(!uid||!patch||!Object.keys(patch).length)return Promise.resolve();
 const fs=playersFs();if(!fs)return Promise.reject(new Error("FS"));
 return fs.doc("players/"+uid).patch(patch)
}
/* FS who 전체(페이지). 문서 id 순으로 받는다. */
async function whoFsGrabAll(){
 const fs=whoFs();if(!fs)throw new Error("FS");
 const docs=[];let cursor=null;
 for(;;){
  let q=fs.collection("who").by("__name__","ASC").limit(WHO_PAGE);
  if(cursor)q=q.after(cursor);
  const sn=await q.grab();
  const batch=sn.docs||[];
  if(!batch.length)break;
  docs.push(...batch);
  if(batch.length<WHO_PAGE)break;
  cursor=[batch[batch.length-1].id];
 }
 return{docs}
}
function plAll(maxAge){if(PLC&&Date.now()-PLT<(maxAge==null?PL_TTL:maxAge))return Promise.resolve(PLC);if(PLP)return PLP;
 PLP=whoFsGrabAll().then(sn=>{PLC=sn;PLT=Date.now();PLP=null;return sn},e=>{PLP=null;throw e});
 return PLP}
/* 휴면 who 문서만. 운영자 전체 보상이 활성 계정을 가릴 때 쓴다. */
async function whoDmIds(){
 const fs=whoFs();if(!fs)throw new Error("FS");
 const ids=[];let cursor=null;
 for(;;){
  let q=fs.collection("who").where("dm","==",1).by("dm","ASC").limit(WHO_PAGE).select(["dm"]);
  if(cursor)q=q.after(cursor);
  const sn=await q.grab();
  const batch=sn.docs||[];
  if(!batch.length)break;
  batch.forEach(d=>{if(d&&d.id)ids.push(d.id)});
  if(batch.length<WHO_PAGE)break;
  const last=batch[batch.length-1];
  cursor=[1,last.id];
 }
 return ids
}
/* 대련 슬림 명부(duel/roster). who 전체 대신 n·du·ev·db 만. */
let DUC=null,DUT=0,DUAP=null;
function duAll(maxAge){if(DUC&&Date.now()-DUT<(maxAge==null?PL_TTL:maxAge))return Promise.resolve(DUC);if(DUAP)return DUAP;
 DUAP=once(DB.collection("duel/roster")).then(sn=>{DUC=sn;DUT=Date.now();DUAP=null;return sn},e=>{DUAP=null;throw e});return DUAP}
/* 등록자 탭 이름 검색: Firestore who.nl 접두어(정확 일치 포함)·WHO_FIND 상한.
   목록을 열 때는 부르지 않고, 이름을 입력했을 때만 쿼리. 전체 who 받지 않음.
   who 는 사진이 없어, 맞은 사람의 players 에서 im·ts 만 덧붙인다. */
const WHO_FIND=20;
const WHO_FIND_SEL=["nl","n","lv","pw","ti","tn","dm"];
function apiRosterFind(q){
 q=String(q||"").trim().toLowerCase();if(!q)return Promise.resolve([]);
 const fs=whoFs();if(!fs)return Promise.resolve([]);
 const end=q+"\uf8ff";
 return fs.collection("who").where("nl",">=",q).where("nl","<=",end).by("nl","ASC").limit(WHO_FIND).select(WHO_FIND_SEL).grab()
  .then(async sn=>{
   const L=[];(sn.docs||[]).forEach(d=>{const p=d.data()||{};if(!p.n)return;L.push(Object.assign({u:d.id},p))});
   await Promise.all(L.map(async row=>{
    if(Number(row.dm)===1)return;
    try{
     const s=await fs.doc("players/"+row.u).get({mask:["im","ts"]});
     const p=s&&s.exists?s.data()||{}:{};
     if(typeof p.im==="string")row.im=p.im;
     if(p.ts!=null)row.ts=p.ts;
    }catch(e){}
   }));
   return L;
  })
}
let TOPC=null,TOPT=0,TOPP=null;
/* 전투력 1위. FS players pw DESC limit 1. 5분 캐시. */
function plTop(){if(TOPC&&Date.now()-TOPT<PL_TTL)return Promise.resolve(TOPC);if(TOPP)return TOPP;
 const fin=sn=>{const d=(sn&&sn.docs||[])[0],p=d?d.data()||{}:{};TOPC={u:d?d.id:"",pw:Math.max(0,Number(p.pw)||0),lv:Math.max(1,Number(p.lv)||1)};TOPT=Date.now();TOPP=null;return TOPC};
 const fs=playersFs();if(!fs)return Promise.resolve(null);
 TOPP=fs.collection("players").by("pw","DESC").limit(1).grab().then(fin,()=>{TOPP=null;return null});
 return TOPP}
/* 등록자 첫 화면 투영. orderBy 칸(pw|lv)과 레벨 동점용 pw 를 포함한다. */
const PL_LIST_SEL=["n","im","ts","ti","tn","lv","pw","dm"];
/* 등록자 탭 페이지: 휴면(dm==1)은 빼고 dm==0 만. 전투력순은 pw, 레벨순은 lv 다음 pw. 카드에 쓰는 칸만.
   dm 칸이 없는 옛 카드는 이 쿼리에 안 나온다. 로그인·저장 때 dm:0 을 심는다. */
function playersPage(field,limit,after){
 const fs=playersFs();if(!fs)return Promise.reject(new Error("FS"));
 field=field==="lv"?"lv":"pw";limit=Math.max(1,Number(limit)||20);
 let q=fs.collection("players").where("dm","==",0);
 q=field==="lv"?q.by("lv","DESC").then("pw","DESC"):q.by("pw","DESC");
 q=q.limit(limit).select(PL_LIST_SEL);
 if(after&&after.id!=null)q=field==="lv"?q.after([Math.max(0,Number(after.v)||0),Math.max(0,Number(after.pw)||0),after.id]):q.after([Math.max(0,Number(after.v)||0),after.id]);
 return q.grab()
}
/* 화원: 휴면 카드만. 활성 목록을 다 받은 뒤 받는다. */
function playersDmPage(limit,after){
 const fs=playersFs();if(!fs)return Promise.reject(new Error("FS"));
 limit=Math.max(1,Number(limit)||20);
 let q=fs.collection("players").where("dm","==",1).by("pw","DESC").limit(limit).select(PL_LIST_SEL);
 if(after&&after.id!=null)q=q.after([Math.max(0,Number(after.v)||0),after.id]);
 return q.grab()
}
function plClear(){PLC=null;PLT=0;DUC=null;DUT=0;TOPC=null;TOPT=0;TOPP=null}
