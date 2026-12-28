/* 공개 카드·명부 publish.
   players/{uid}·who/{uid}: Firestore 전용. duel/roster/{uid}: RTDB.
   main.js·profile/pic.js 다음. 읽기 캐시 js/db/players.js · UI js/roster.js.
   호출: save/regPlayer/pubFall · create·corruption·duel 등. */
/* 공개 사진 맞추기(pubPic): js/profile/pic.js */
/* 공개 카드는 사진과 통째로 다시 쓰지 않는다. 이번 접속에서 바뀐 칸만 고친다.
   등급·레벨·속성·특성·동반 사역마·이름·마을·칭호·절망·타락·사진·전투력은 저장할 때 클라가 맞춘다.
   서버 강제 동기화(rosterMirrorSync)는 어긋난 전체를 계정 기준으로 다시 쓸 때만 쓴다.
   players.pw / who.pw 는 표시용 캐시. pw 동일 시 그 칸 생략, who 는 WHO_MS 디바운스.
   공개 카드에 ex·토벌 횟수·자연 회복 꺼짐·특성 설명(td)·시설 기여(fc)·대련 전적(du)·대련 이벤트(ev)는 넣지 않는다. 프로필·등록자 목록이 읽지 않는다. 시설 기여는 계정 c.fc 와 score 카드에만 둔다. 대련 전적·이벤트 점수는 duel/roster 에만 둔다. du·ev 의 null 은 공개 카드에 남은 옛 칸을 지운다. */
const ROSTER_PUB_PAUSE=false;
let pubLast=null,pubLoginP=null,whoT=null,whoLastSent=null,duLastSent=null,flBusy=0,flAgain=0,flDone=null;
const WHO_MS=3000;
const pubCopy=o=>JSON.parse(JSON.stringify(o));
function pubCard(){if(!C)return{};let power=0,q=null;try{power=typeof pw==="function"?pw():0}catch(e){power=0}try{q=typeof petCur==="function"?petCur():null}catch(e){q=null}
 const weapon=Number.isInteger(C.wp)&&C.wp>=0&&typeof WP!=="undefined"&&WP[C.wp]?WP[C.wp][0]+(wlv(C.wp)?" +"+wlv(C.wp):""):"없음";
 /* 성별(s)은 더 이상 쓰지 않는다. s:null 로 공개 카드의 옛 성별 칸을 지운다. */
 /* gu = 협회 id. 프로필 테마가 «협회»일 때만 올린다(남이 볼 때 협회 모양을 고르는 데 쓴다). */
 return{n:C.n,s:null,g:C.g,t:C.t||"",a:(C.a||[]).join(" · "),v:C.v,lv:C.lv||1,dz:C.dz||0,wp:weapon,pw:power,ti:C.ti||"",tn:tiName(C.ti),rv:Number(C.rsv)||0,wf:Number(C.wf)||0,pet:q?{s:q.sp,n:q.nm,l:typeof petLv==="function"?petLv(q):1}:null,du:null,ev:null,dr:C.dr||null,pf:C.pf&&typeof C.pf==="object"?C.pf:{},pth:typeof pfThemeId==="function"?pfThemeId(C.pth):(C.pth==="ruin"?"ruin":"base"),gu:C.pth==="guild"&&C.guild?String(C.guild):null,rel:Array.isArray(C.rel)&&C.rel.length?C.rel:null,fl:C.fall?1:0,dm:Number(C.dm)===1?1:0}}
function pubRemember(){if(!C)return;pubLast=pubCopy(pubCard())}
function pubSame(a,b){if(a==null||b==null)return a==null&&b==null;if(typeof a==="number"||typeof b==="number")return Number(a)===Number(b);return JSON.stringify(a)===JSON.stringify(b)}
function flWant(){return C&&C.fall?1:0}
function flHeld(cur,missing){const want=flWant();if(missing||!cur)return false;return want?Number(cur.fl)===1:cur.fl===0}
/* 타락 표시는 이 쓰기만 올린다. 쓰는 동안 상태가 바뀌면, 끝난 뒤 지금 값으로 한 번 더 맞춘다.
   성공한 뒤에만 기억한다. 실패하면 기억을 그대로 두어, 다음 저장이 다시 쓴다. */
function pubFall(){if(ROSTER_PUB_PAUSE||!pubReady())return;flAgain=1;if(flBusy)return;flBusy=1;flAgain=0;
 const want=flWant();
 playersFsPatch(UID,{fl:want}).then(()=>{
  flBusy=0;
  if(flAgain||flWant()!==want){pubFall();return}
  flDone=want;if(pubLast)pubLast.fl=want;
 },()=>{flBusy=0;if(flAgain)pubFall()})}
/* 로그인 직후. 공개 카드를 읽어 지금 계정과 다른 칸만 고친다. 같은 값이면 쓰지 않는다.
   타락 표시는 읽은 값과 다를 때만 pubFall 이 쓴다. 다른 칸 쓰기에 fl 을 넣지 않는다.
   읽기에 실패하면 기억하지 않는다. 다음 저장이 다시 맞춘다.
   휴면 dm: 카드의 dm 이 0 이 아니거나 칸이 없으면 여기서 0 으로 고친다(등록자 목록이 dm==0 만 뽑는다).
   읽기에 실패하면 값을 모르므로 이번 접속에서 한 번만 dm:0 을 쓴다. */
let pubDmBlind=0;
function pubLogin(){if(!pubReady())return Promise.resolve();if(pubLoginP)return pubLoginP;
 pubLoginP=(async()=>{
  whoLoginSync();flDone=null;
  let cur=null,missing=false;
  try{const s=await playersGet(UID);if(s&&s.exists)cur=s.data()||{};else missing=true}catch(e){
   if(!pubDmBlind&&pubReady()&&Number(C.dm)!==1){pubDmBlind=1;playersFsPatch(UID,{dm:0}).catch(()=>{pubDmBlind=0})}
   return}
  if(!pubReady())return;
  const body=pubCard();
  const patch={};
  if(missing){Object.assign(patch,body);delete patch.fl}
  else Object.keys(body).forEach(k=>{
   if(k==="fl")return;
   if((k==="s"||k==="du"||k==="ev")&&body[k]==null){if(cur[k]!=null)patch[k]=null;return}
   if(!pubSame(body[k],cur[k]))patch[k]=body[k]==null?null:JSON.parse(JSON.stringify(body[k]));
  });
  if(Object.keys(patch).length){try{await playersFsPatch(UID,patch)}catch(e){return}}
  if(!pubReady())return;
  const next=pubCopy(body),held=flDone===flWant()||flHeld(cur,missing);
  if(held){next.fl=flWant();flDone=next.fl}else delete next.fl;
  pubLast=next;
  if(!held)pubFall();
  pubSync();
 })().finally(()=>{pubLoginP=null});
 return pubLoginP}
function pubReady(){return !!(UID&&C&&typeof playersFs==="function"&&playersFs())}
function pubSync(){if(ROSTER_PUB_PAUSE||!pubReady())return;if(!pubLast){if(!pubLoginP)pubLogin();return}const body=pubCard(),patch={},want=flWant();
 if(Number(pubLast.fl)!==want)pubFall();
 Object.keys(body).forEach(k=>{if(k==="fl")return;const a=JSON.stringify(body[k]);if(a!==JSON.stringify(pubLast[k]))patch[k]=JSON.parse(a)});
 if(Object.prototype.hasOwnProperty.call(patch,"pw")&&Number(patch.pw)===Number(pubLast.pw))delete patch.pw;
 if(!Object.keys(patch).length){const fl=pubLast.fl;pubLast=pubCopy(Object.assign({},pubLast,body));pubLast.fl=fl;return}
 if(patch.dz!=null){patch.dz=body.dz;patch.ts=Date.now()}
 const prev=pubLast,next=pubCopy(Object.assign({},pubLast,body));next.fl=pubLast.fl;pubLast=next;
 playersFsPatch(UID,patch).catch(()=>{if(pubLast===next)pubLast=prev});whoPut()}
/* 사진 없는 명부(Firestore who). 이름 검색은 이 칸만 읽고, 프로필 사진은 players/{나}/im 만 따로 받는다.
   whoPut(): 일반 저장은 WHO_MS(3초) 모아 한 번. 본문(JSON)이 직전과 같으면 patch 생략.
   whoPut(true): 타락·프로필·접속·회귀 직후만 즉시 flush. 로그인은 who 검색 칸을 읽어 다른 칸만 고친다.
   검색에 쓰는 n·nl·lv·ti·tn·pw 만 클라가 맞춘다. 휴면 dm 은 접속 해제와 휴면 스윕만 쓴다.
   la(휴면)는 Firestore activity/{uid} 만(actTouch). 허브 전투력·출정 자리 p 는 여기와 무관. */
/* who 클라 칸.
   dm 해제는 접속 때 whoLoginSync(읽은 dm 이 1 일 때만)와 whoClearDm(휴면에서 깨어남·읽기 실패)만. 평소 whoFlush 에 dm 을 넣지 않는다.
   lv 는 이름 검색 카드가 who 에서 읽는다. */
function whoClientBody(){const n=String(C&&C.n||"").slice(0,20);let power=0;try{power=typeof pw==="function"?pw():0}catch(e){power=0}
 return{n,nl:n.toLowerCase(),lv:Math.max(1,Number(C&&C.lv)||1),ti:String(C&&C.ti||"").slice(0,40),tn:String(typeof tiName==="function"?tiName(C&&C.ti):"").slice(0,40),pw:Math.max(0,Number(power)||0)}}
/* 로그인 때 who 검색 칸과 dm 을 읽어, 다른 칸만 고친다. 같으면 쓰지 않는다.
   dm 은 1(휴면)로 남아 있을 때만 0 으로 고친다. 칸이 없으면 휴면이 아니므로 쓰지 않는다. 읽기에 실패하면 dm:0 을 쓴다.
   옛 칸 정리는 이 브라우저에서 계정마다 한 번만 한다. */
const WHO_LOGIN_SEL=["n","nl","lv","pw","ti","tn"];
const WHO_OLD={v:null,fl:null,dz:null,du:null,ev:null,db:null,g:null,a:null,rv:null,on:null};
function whoTrimOld(){if(!UID)return;const k="mgr_who_trim_"+UID;try{if(localStorage.getItem(k)==="1")return}catch(e){}
 const fs=whoFsReady();if(!fs)return;
 fs.doc("who/"+UID).patch(WHO_OLD).then(()=>{try{localStorage.setItem(k,"1")}catch(e){}},()=>{})}
function whoLoginSync(){if(ROSTER_PUB_PAUSE||!C||!UID||!C.n)return;const fs=whoFsReady();if(!fs)return;
 const b=whoClientBody(),s=JSON.stringify(b);whoLastSent=s;
 fs.doc("who/"+UID).get({mask:WHO_LOGIN_SEL.concat("dm")}).then(sn=>{
  const cur=sn&&sn.exists?sn.data()||{}:{};
  const patch={};WHO_LOGIN_SEL.forEach(k=>{if(!pubSame(b[k],cur[k]))patch[k]=b[k]});
  if(Number(cur.dm)===1)patch.dm=0;
  if(!Object.keys(patch).length){whoTrimOld();return}
  fs.doc("who/"+UID).patch(patch).then(()=>whoTrimOld(),()=>{if(whoLastSent===s)whoLastSent=null});
 },()=>{if(whoLastSent===s)whoLastSent=null;whoPut(true);whoClearDm()})}
/* 휴면 표시 해제(dm:0). FS who. isDm 은 dm===1 만 본다. */
function whoClearDm(){if(!UID)return;const fs=whoFsReady();if(fs)fs.doc("who/"+UID).patch({dm:0}).catch(()=>{})}
/* 대련장 전용 슬림 명부. 이름·전적·대련중만. 이벤트 점수(ev)는 서버(duelDevScore)만 쓴다.
   본문이 직전과 같으면 쓰지 않는다. 레벨·전투력만 바뀐 저장은 대련 명부를 다시 쓰지 않는다. */
function duRosterBody(){const st=C&&C.stats||{};return{n:String(C&&C.n||"").slice(0,20),du:{w:Math.max(0,Number(st.duW)||0),l:Math.max(0,Number(st.duL)||0)},db:(C&&C.du&&!C.du.fin)?Math.max(0,Number(C.du.t0)||Date.now()):0}}
function duRosterFlush(){if(ROSTER_PUB_PAUSE||!C||!UID||!DB)return;const d=duRosterBody(),s=JSON.stringify(d);if(s===duLastSent)return;duLastSent=s;
 /* patch: 서버가 쓰는 ev 를 set 으로 지우지 않는다. 실패하면 기억을 지워, 다음 저장이 다시 쓴다. */
 DB.doc("duel/roster/"+UID).patch(d).catch(()=>{if(duLastSent===s)duLastSent=null})}
function whoFsReady(){if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT&&typeof fsdb==="function")FS=fsdb(FB_PROJECT);return FS}
function whoFlush(){if(ROSTER_PUB_PAUSE||!C||!UID||!C.n)return;duRosterFlush();const b=whoClientBody();
 const s=JSON.stringify(b);if(s===whoLastSent)return;whoLastSent=s;
 const fs=whoFsReady();
 if(fs)fs.doc("who/"+UID).patch(b).catch(()=>{if(whoLastSent===s)whoLastSent=null})}
function whoPut(now){if(!C||!UID)return;if(now){if(whoT){clearTimeout(whoT);whoT=null}whoFlush();return}
 if(whoT)return;whoT=setTimeout(()=>{whoT=null;whoFlush()},WHO_MS)}
function regPlayer(pic){if(!C||!UID)return;if(!pic){pubSync();return}
 const sig=picSigOf(C.img);
 if(C.img&&C.picSig!==sig){picCacheForget(UID);picSeedSelf()}
 Promise.resolve(pubPic()).then(r=>{try{
  if(!pubReady())return;
  const im=picOkSrc((r&&r.md)||PICM[UID]||(imgIsUrl(C.img)?C.img:""))||"";
  const body=pubCard();body.im=im||null;body.ts=Date.now();delete body.fl;
  if(ROSTER_PUB_PAUSE)return;
  const prev=pubLast,next=pubCopy(body);if(prev)next.fl=prev.fl;else delete next.fl;pubLast=next;
  playersFsPatch(UID,body).catch(()=>{if(pubLast===next)pubLast=prev});whoPut(true);if(Number(next.fl)!==flWant())pubFall();
  try{if(typeof AVC!=="undefined"){AVC[UID]=im;if(typeof AV_TS!=="undefined")AV_TS[UID]=body.ts||Date.now();if(typeof AV_CHK!=="undefined")AV_CHK[UID]=Date.now();if(typeof avPersist==="function")avPersist();if(typeof avApply==="function")avApply()}}catch(e2){}
  picPaintSelf()
 }catch(e){}})}
