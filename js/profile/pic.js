/* 프로필·아바타 사진.
   Storage pics/{uid}/hi|md · Firestore pics/{uid} · 캐시 PICC/PICM.
   main.js 다음 · roster/pub.js·profile.js 이전(pubPic·hiAv·commitImg).
   옛 wboss/pic* 는 읽기 fallback. */

/* 프로필 사진 본선: Storage pics/{uid}/hi|md + Firestore pics/{uid}.
   계정 C.img · players.im 은 https URL 만(data URL 금지·용량). 옛 wboss/pic* 는 읽기 fallback.
   TODO(2026-12-21 삭제): RTDB wboss/pic·picm 읽기 fallback 과 업로드·삭제 때의 RTDB 칸 비우기.
   캐시·옛 탭이 빠지면 midPic·bigPic 의 DB.doc("wboss/pic*") 분기와 clearPicsSelf·commitImgToStorage 의 RTDB 삭제를 걷어낸다.
   PICM/PICC 는 URL과 ts. 본인은 C.img(hi URL) 우선. */
const PICC={},PICM={},PICMT={},PICCT={};
let picOpenUid=null;
function picCacheForget(uid){
 if(!uid)return;
 try{delete PICM[uid];delete PICC[uid];delete PICMT[uid];delete PICCT[uid]}catch(e){}
 try{if(typeof AVC!=="undefined"){delete AVC[uid];delete AVT[uid]}if(typeof AV_TS!=="undefined")delete AV_TS[uid];if(typeof AV_CHK!=="undefined")delete AV_CHK[uid]}catch(e){}
}
function picOkSrc(s){s=String(s||"");return s&&(/^(https?:|data:image)/i.test(s))?s:""}
function imgIsUrl(s){return /^https?:\/\//i.test(String(s||""))}
function imgIsData(s){return /^data:image\//i.test(String(s||""))}
function picSigOf(s){s=String(s||"");return s?String(s.length)+":"+s.slice(-32):""}
/* 마을 허브·열린 프로필·채팅 아바타에 내 사진을 즉시 반영. */
function picPaintSelf(){
 if(!UID||!C||!C.img)return;
 const src=C.img,ts=Date.now();
 const hc=$("#hc img.av");if(hc){hc.src=src;hc.dataset.u=UID;hc.dataset.pts=String(ts)}
 document.querySelectorAll('img.av[data-u="'+UID+'"]').forEach(im=>{im.src=src;im.dataset.pts=String(ts)});
 try{if(typeof AVC!=="undefined"){AVC[UID]=src;if(typeof AV_TS!=="undefined")AV_TS[UID]=ts;if(typeof AV_CHK!=="undefined")AV_CHK[UID]=ts;if(typeof avPersist==="function")avPersist();if(typeof avApply==="function")avApply()}}catch(e){}
}
/* 업로드 전에 로컬 원본을 캐시에 심어, 크게 보기·허브가 옛 서버 사진을 쓰지 않게. */
function picSeedSelf(){
 if(!UID||!C||!C.img)return;
 const ts=Date.now(),hi=HIRES[C.img]||C.img;
 PICC[UID]=hi;PICCT[UID]=ts;PICM[UID]=imgIsUrl(C.img)?C.img:hi;PICMT[UID]=ts;
 picPaintSelf()
}
/* data URL → Storage 업로드. C.img 를 hi URL 로 바꾸고 players.im 에 md URL. */
async function commitImgToStorage(dataUrl){
 if(!UID||typeof stPubPics!=="function")throw new Error("ST");
 const hiData=HIRES[dataUrl]||dataUrl;
 const mdData=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>{try{res(sq(im,Math.min(PIC_MD,im.width,im.height),.9))}catch(e){rej(e)}};im.onerror=()=>rej(new Error("img"));im.src=hiData});
 const r=await stPubPics(UID,hiData,mdData);
 C.picSig=picSigOf(r.hi);PICC[UID]=r.hi;PICCT[UID]=r.ts;PICM[UID]=r.md;PICMT[UID]=r.ts;
 try{if(typeof playersFsPatch==="function")await playersFsPatch(UID,{im:r.md,ts:r.ts})}catch(e){}
 try{DB.doc("wboss/pic/"+UID).delete()}catch(e){}
 try{DB.doc("wboss/picm/"+UID).delete()}catch(e){}
 return r
}
/* 프로필 사진 삭제: Storage hi/md · Firestore pics · players.im · 계정 C.img · 캐시. */
async function clearPicsSelf(){
 if(!UID)return;
 try{if(typeof stClearPics==="function")await stClearPics(UID)}catch(e){}
 try{if(DB){DB.doc("wboss/pic/"+UID).delete();DB.doc("wboss/picm/"+UID).delete()}}catch(e){}
 if(C){
  try{if(C.img&&typeof HIRES!=="undefined"&&HIRES[C.img])delete HIRES[C.img]}catch(e){}
  try{delete C.img}catch(e){C.img=null}
  try{delete C.picSig}catch(e){C.picSig=null}
 }
 picCacheForget(UID);
 try{if(typeof playersFsPatch==="function")await playersFsPatch(UID,{im:null,ts:Date.now()})}catch(e){}
 try{if(typeof AVC!=="undefined"){delete AVC[UID];if(typeof AV_TS!=="undefined")delete AV_TS[UID];if(typeof AV_CHK!=="undefined")delete AV_CHK[UID];if(typeof avPersist==="function")avPersist();if(typeof avApply==="function")avApply()}}catch(e){}
}
/* 공개 사진·카드·who publish: js/roster/pub.js */
/* 카드용 중간 크기(Storage md / 옛 picm). 본인은 C.img 우선. */
async function midPic(uid,wantTs){
 if(!uid)return "";
 if(uid===UID&&C&&C.img)return C.img;
 const need=Number(wantTs)||0;
 if(PICM[uid]!=null&&(!need||(PICMT[uid]||0)>=need))return PICM[uid];
 if(PICM[uid]!=null){delete PICM[uid];delete PICMT[uid]}
 try{
  const meta=typeof stPicMeta==="function"?await stPicMeta(uid):null;
  const im=picOkSrc(meta&&meta.md);
  const dts=Number(meta&&meta.ts)||0;
  if(im){PICM[uid]=im;PICMT[uid]=dts||Date.now();return im}
 }catch(e){}
 try{
  const d=(await DB.doc("wboss/picm/"+uid).get()).data();
  const im=d&&typeof d.im==="string"&&d.im.startsWith("data:image")?d.im:"";
  const dts=Number(d&&d.ts)||0;
  if(im){PICM[uid]=im;PICMT[uid]=dts||Date.now();return im}
 }catch(e){}
 return""
}
const PIO=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(es=>{es.forEach(e=>{if(!e.isIntersecting)return;const t=e.target;PIO.unobserve(t);const u=t.dataset.u,need=Number(t.dataset.pts)||0;
 if(u===UID&&C&&C.img){t.src=C.img;return}
 midPic(u,need).then(m=>{if(m&&t.isConnected)t.src=m})})},{rootMargin:"200px"}):null;
function hiAv(img,uid,wantTs){
 if(!img||!uid)return;
 img.dataset.u=uid;
 const need=Number(wantTs)||0;
 if(need)img.dataset.pts=String(need);
 if(uid===UID&&C&&C.img){img.src=C.img;return}
 if(PICM[uid]&&(!need||(PICMT[uid]||0)>=need)){img.src=PICM[uid];return}
 if(PICM[uid]!=null&&need&&(PICMT[uid]||0)<need){delete PICM[uid];delete PICMT[uid]}
 if(PIO)PIO.observe(img);else midPic(uid,need).then(m=>{if(m&&img.isConnected)img.src=m})
}
/* 크게 보기(Storage hi / 옛 pic). force: 눌러 볼 때 서버 원본을 다시 맞춘다. 본인은 HIRES·C.img. */
async function bigPic(uid,wantTs,force){
 if(!uid)return"";
 if(uid===UID&&C&&C.img)return HIRES[C.img]||C.img;
 const need=Number(wantTs)||0;
 if(force||(need&&(PICCT[uid]||0)<need)){delete PICC[uid];delete PICCT[uid]}
 else if(PICC[uid]!=null&&(!need||(PICCT[uid]||0)>=need))return PICC[uid];
 if(PICC[uid]!=null){delete PICC[uid];delete PICCT[uid]}
 try{
  const meta=typeof stPicMeta==="function"?await stPicMeta(uid):null;
  const im=picOkSrc(meta&&meta.hi);
  const dts=Number(meta&&meta.ts)||0;
  if(im){PICC[uid]=im;PICCT[uid]=dts||Date.now();return im}
 }catch(e){}
 try{
  const d=(await DB.doc("wboss/pic/"+uid).get()).data();
  const im=d&&typeof d.im==="string"&&d.im.startsWith("data:image")?d.im:"";
  const dts=Number(d&&d.ts)||0;
  if(im){PICC[uid]=im;PICCT[uid]=dts||Date.now();return im}
 }catch(e){}
 return""
}
/* 작은 사진으로 먼저 열고, 원본(wboss/pic)을 받아 바꿔 끼운다. */
async function picOpen(uid,small,cap,wantTs){
 picOpenUid=uid||null;
 const local=uid===UID&&C&&C.img?(HIRES[C.img]||C.img):"";
 imgOpen(local||small,cap);
 let need=Number(wantTs)||0;
 if(!need&&uid){const el=document.querySelector('img.av[data-u="'+uid+'"]');need=Number(el&&el.dataset.pts)||0}
 const big=await bigPic(uid,need,true);
 if(big&&picOpenUid===uid&&!$("#imgo").hidden)$("#imgoi").src=big
}
function thumb(src,cb){if(!src)return cb("");const im=new Image();im.onload=()=>{try{cb(sq(im,AV_SMALL,.8))}catch(e){cb("")}};im.onerror=()=>cb("");im.src=src}
/* 공개 사진 맞추기. data URL 이면 업로드 후 C.img 를 URL 로 치환. 이미 URL 이면 meta·players.im 만. */
function pubPic(){if(!C||!C.img||!XON()||!UID)return Promise.resolve(null);
 const sig=picSigOf(C.img);if(C.picSig===sig&&(PICM[UID]||imgIsUrl(C.img)))return Promise.resolve({hi:PICC[UID]||C.img,md:PICM[UID]||C.img});
 picCacheForget(UID);picSeedSelf();
 if(imgIsUrl(C.img)){
  return (typeof stPicMeta==="function"?stPicMeta(UID):Promise.resolve(null)).then(meta=>{
   const hi=picOkSrc(meta&&meta.hi)||C.img,md=picOkSrc(meta&&meta.md)||C.img,ts=Number(meta&&meta.ts)||Date.now();
   C.picSig=sig;PICC[UID]=hi;PICCT[UID]=ts;PICM[UID]=md;PICMT[UID]=ts;
   if(typeof playersFsPatch==="function")playersFsPatch(UID,{im:md,ts}).catch(()=>{});
   picPaintSelf();return{hi,md,ts}
  }).catch(()=>({hi:C.img,md:C.img}))
 }
 if(!imgIsData(C.img))return Promise.resolve(null);
 return commitImgToStorage(C.img).then(r=>{C.img=r.hi;save();picPaintSelf();return r}).catch(()=>null)
}
