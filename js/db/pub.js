/* 공개 카드·명부 publish.
   players/{uid} · who/{uid} · duel/roster/{uid} 쓰기.
   main.js 다음(사진 헬퍼·pw·enterGame), players.js(읽기)와 짝.
   호출: save/regPlayer/pubFall · create·corruption·duel 등. */
/* 공개 사진 맞추기. data URL 이면 업로드 후 C.img 를 URL 로 치환. 이미 URL 이면 meta·players.im 만. */
function pubPic(){if(!C||!C.img||!XON()||!UID)return Promise.resolve(null);
 const sig=picSigOf(C.img);if(C.picSig===sig&&(PICM[UID]||imgIsUrl(C.img)))return Promise.resolve({hi:PICC[UID]||C.img,md:PICM[UID]||C.img});
 picCacheForget(UID);picSeedSelf();
 if(imgIsUrl(C.img)){
  return (typeof stPicMeta==="function"?stPicMeta(UID):Promise.resolve(null)).then(meta=>{
   const hi=picOkSrc(meta&&meta.hi)||C.img,md=picOkSrc(meta&&meta.md)||C.img,ts=Number(meta&&meta.ts)||Date.now();
   C.picSig=sig;PICC[UID]=hi;PICCT[UID]=ts;PICM[UID]=md;PICMT[UID]=ts;
   if(DB)DB.doc("players/"+UID).patch({im:md,ts}).catch(()=>{});
   picPaintSelf();return{hi,md,ts}
  }).catch(()=>({hi:C.img,md:C.img}))
 }
 if(!imgIsData(C.img))return Promise.resolve(null);
 return commitImgToStorage(C.img).then(r=>{C.img=r.hi;save();picPaintSelf();return r}).catch(()=>null)
}
/* 공개 카드는 사진과 통째로 다시 쓰지 않는다. 이번 접속에서 바뀐 칸만 고친다.
   서버 미러(g·lv·pet·a·t + 동반 펫 xp): 등급·레벨·함께하기·속성·특성.
   클라가 씀: n·v·ti·tn·절망·타락·사진·전투력(정밀)·접속 등.
   players.pw / who.pw 는 표시용 캐시. pw 동일 시 그 칸 생략, who 는 WHO_MS 디바운스. */
let pubLast=null,whoT=null,whoLastSent=null;
const WHO_MS=3000;
/* 서버 미러 소유. pubSync·regPlayer 에서 이 칸은 PATCH 하지 않는다(n·v·ti·tn 은 클라). */
const ROSTER_SERVER={g:1,lv:1,pet:1,a:1,t:1};
/* 세션당 1회: 서버 create 가 놓친 서버 소유 칸을 클라가 심는다. */
let rosterSeeded=false;
const pubCopy=o=>JSON.parse(JSON.stringify(o));
function pubCard(){if(!C)return{};let power=0,q=null;try{power=typeof pw==="function"?pw():0}catch(e){power=0}try{q=typeof petCur==="function"?petCur():null}catch(e){q=null}
 const weapon=Number.isInteger(C.wp)&&C.wp>=0&&typeof WP!=="undefined"&&WP[C.wp]?WP[C.wp][0]+(wlv(C.wp)?" +"+wlv(C.wp):""):"없음";
 /* 성별(s)은 더 이상 쓰지 않는다. s:null 로 공개 카드의 옛 성별 칸을 지운다. */
 return{n:C.n,s:null,g:C.g,t:C.t||"",td:(typeof TD!=="undefined"&&TD[C.t])||"",a:(C.a||[]).join(" · "),v:C.v,lv:C.lv||1,cl:C.cl||0,ex:C.ex||0,dz:C.dz||0,wp:weapon,pw:power,ti:C.ti||"",tn:tiName(C.ti),rv:Number(C.rsv)||0,fc:C.fc||{},wf:Number(C.wf)||0,pet:q?{s:q.sp,n:q.nm,l:typeof petLv==="function"?petLv(q):1}:null,hf:C.healOff?1:0,du:{w:(C.stats&&C.stats.duW)||0,l:(C.stats&&C.stats.duL)||0},ev:C.dev&&typeof DEV!=="undefined"&&C.dev.id===DEV.id?{id:DEV.id,pt:C.dev.pt||0,w:C.dev.w||0,n:C.dev.n||0,t:C.dev.t||0}:null,db:(C.du&&!C.du.fin)?(C.du.t0||Date.now()):0,dr:C.dr||null,pf:C.pf&&typeof C.pf==="object"?C.pf:{},rel:Array.isArray(C.rel)&&C.rel.length?C.rel:null,fl:C.fall?1:0}}
function pubRemember(){if(!C)return;pubLast=pubCopy(pubCard())}
function pubStripServer(patch){if(!patch)return patch;Object.keys(ROSTER_SERVER).forEach(k=>{delete patch[k]});return patch}
function pubSeedServer(patch,body){if(rosterSeeded||!patch||!body)return patch;rosterSeeded=true;Object.keys(ROSTER_SERVER).forEach(k=>{if(Object.prototype.hasOwnProperty.call(body,k))patch[k]=body[k]});return patch}
function pubSync(){if(!DB||!C||!pubLast)return;const body=pubCard(),patch={};
 Object.keys(body).forEach(k=>{const a=JSON.stringify(body[k]);if(a!==JSON.stringify(pubLast[k]))patch[k]=JSON.parse(a)});
 if(Object.prototype.hasOwnProperty.call(patch,"pw")&&Number(patch.pw)===Number(pubLast.pw))delete patch.pw;
 if(!C.fall&&Object.prototype.hasOwnProperty.call(patch,"fl"))patch.fl=null;
 pubStripServer(patch);pubSeedServer(patch,body);
 if(!Object.keys(patch).length){pubLast=pubCopy(Object.assign({},pubLast,body));if(!C.fall)pubLast.fl=0;return}
 if(patch.dz!=null||patch.hf!=null){patch.dz=body.dz;patch.ts=Date.now()}
 const prev=pubLast,next=pubCopy(Object.assign({},pubLast,body));if(!C.fall)next.fl=0;pubLast=next;
 DB.doc("players/"+UID).patch(patch).catch(()=>{if(pubLast===next)pubLast=prev});whoPut()}
/* 사진 없는 명부. 목록·접속·보스는 이 칸만 읽고, 프로필 사진은 players/{나}/im 만 따로 받는다.
   whoPut(): 일반 저장은 WHO_MS(3초) 모아 한 번. 본문(JSON)이 직전과 같으면 patch 생략.
   whoPut(true): 타락·프로필·접속·회귀 직후만 즉시 flush.
   서버 소유(g·lv·pet·a·t)는 who 에 안 씀. n·v·ti·tn·on·대련·타락·절망·pw·ev 는 클라 PATCH.
   la(휴면)는 Firestore activity/{uid} 만(actTouch). 허브 전투력·출정 자리 p 는 여기와 무관. */
/* who 클라 칸. on=세션 스탬프(보스 등 산정·ON_WIN. UI 표시 없음).
   dm 해제는 접속 시 players/who dm:null 경로(goOnline)가 담당. */
function whoClientBody(){const b=pubCard(),o={n:String(b.n||"").slice(0,20),v:String(b.v||"").slice(0,24),ti:String(b.ti||"").slice(0,40),tn:String(b.tn||"").slice(0,40),pw:Math.max(0,Number(b.pw)||0),on:onlineStamp(),du:b.du||{w:0,l:0},db:Math.max(0,Number(b.db)||0),fl:b.fl?1:0,dz:Math.max(0,Number(b.dz)||0)};if(b.ev)o.ev=b.ev;return o}
/* 대련장 전용 슬림 명부. 이름·전적·접속/대련중만. 이벤트 점수(ev)는 서버(duelDevScore)만 쓴다. */
function duRosterBody(){const b=pubCard();return{n:String(b.n||"").slice(0,20),du:b.du||{w:0,l:0},db:Math.max(0,Number(b.db)||0),on:onlineStamp()}}
function whoFlush(){if(!DB||!C||!UID||!C.n)return;const b=whoClientBody();
 const s=JSON.stringify(b);if(s===whoLastSent)return;whoLastSent=s;
 DB.doc("who/"+UID).patch(b).catch(()=>{if(whoLastSent===s)whoLastSent=null});
 /* roster 는 patch: 서버가 쓰는 ev 를 set 으로 지우지 않는다. */
 const d=duRosterBody();DB.doc("duel/roster/"+UID).patch(d).catch(()=>{})}
function whoPut(now){if(!DB||!C||!UID)return;if(now){if(whoT){clearTimeout(whoT);whoT=null}whoFlush();return}
 if(whoT)return;whoT=setTimeout(()=>{whoT=null;whoFlush()},WHO_MS)}
/* 친구 창과 프로필은 계정 기록이 아니라 공개 카드 players/{나}.fl 을 본다.
   공개 카드는 이번 접속에서 바뀐 칸만 고치므로, 타락 표시를 지우는 저장이 한 번 빠지면 다음 접속은 이미 지워진 것으로 기억하고 다시 쓰지 않는다.
   그래서 타락이 아닐 때는 fl 칸을 지우고, 타락 중일 때는 1로 다시 적는다. null 은 그 칸을 지운다. */
function pubFall(){if(!DB||!C||!UID)return;const on=!!C.fall;DB.doc("players/"+UID).patch({fl:on?1:null}).catch(()=>{});if(pubLast)pubLast.fl=on?1:0;whoPut(true)}
function regPlayer(pic){if(!DB||!C)return;if(!pic){pubSync();return}
 const sig=picSigOf(C.img);
 if(C.img&&C.picSig!==sig){picCacheForget(UID);picSeedSelf()}
 Promise.resolve(pubPic()).then(r=>{try{
  const im=picOkSrc((r&&r.md)||PICM[UID]||(imgIsUrl(C.img)?C.img:""))||"";
  const body=pubCard();body.im=im;body.ts=Date.now();
  const prev=pubLast,next=pubCopy(body);pubLast=next;
  const patch=pubSeedServer(pubStripServer(pubCopy(body)),body);
  DB.doc("players/"+UID).patch(patch).catch(()=>{if(pubLast===next)pubLast=prev});whoPut(true);
  try{if(typeof AVC!=="undefined"){AVC[UID]=im;if(typeof AV_TS!=="undefined")AV_TS[UID]=body.ts||Date.now();if(typeof AV_CHK!=="undefined")AV_CHK[UID]=Date.now();if(typeof avPersist==="function")avPersist();if(typeof avApply==="function")avApply()}}catch(e2){}
  picPaintSelf()
 }catch(e){}})}
