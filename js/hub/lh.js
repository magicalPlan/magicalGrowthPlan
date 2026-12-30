/* 마을 허브 · 장기 토벌(lh).
   data LH · formula lhChance/lhEst. main.js 다음(tripNt*·accSoftSync).
   출발·정산 모두 서버(lh/go·lh/take). 클라 c/lh·보상 가산 금지. */

const lhOf=k=>LH.find(x=>x[0]===k),lhOn=()=>!!(C&&C.lh&&lhOf(C.lh.k));
let lhBusy=false,lhNtBusy=false;
const lhWhy={
 wait:"아직 돌아올 시간이 아니다.",gone:"토벌 기록을 찾지 못했다.",
 bad:"요청이 올바르지 않다.",acc:"계정을 찾지 못했다.",err:"서버에서 처리하지 못했다.",
 dup:"이미 받은 토벌이다.",busy:"이미 토벌 중이다.",other:"단서 탐색을 떠나 있는 동안에는 장기 토벌을 떠날 수 없다.",
 fall:"타락한 동안에는 토벌을 떠날 수 없다.",mj:"정기 출정에 참가 신청한 동안에는 떠날 수 없다."
};
function lhReqId(){return "r"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36)}
async function lhWait(path,ms){ms=ms||25000;const t0=Date.now();
 while(Date.now()-t0<ms){try{const s=await DB.doc(path).get(),v=s.exists?s.data():null;if(v&&v.done)return v}catch(e){}
  await new Promise(r=>setTimeout(r,300))}
 return null}
async function lhSyncBg(after,accTs){
 if(typeof accSyncAfterServer==="function"){await accSyncAfterServer(accTs,after);return}
 try{if(typeof accSeen!=="undefined")accSeen=0;if(typeof accSyncIfNewer==="function")await accSyncIfNewer()}catch(e){}
 try{if(typeof after==="function")after()}catch(e){}}
/* 정산 직전: 밀린 자연 회복을 저장까지 끝낸 뒤, 서버 반영과 동기화가 끝날 때까지 계정 저장을 막는다.
   회복 저장이 정산보다 늦게 도착하면 서버가 올린 절망도를 정산 전 값으로 덮는다. */
async function tripClaimReady(){
 try{if(typeof natHeal==="function")natHeal()}catch(e){}
 try{if(typeof saveNowOk==="function")await saveNowOk();else if(typeof saveNow==="function")await saveNow()}catch(e){}
 if(typeof accServerHoldEnter==="function")accServerHoldEnter();
}
function tripClaimDone(){
 if(typeof accServerHoldLeave==="function")accServerHoldLeave();
 try{if(typeof savePending!=="undefined"&&savePending&&typeof saveCloud==="function")saveCloud()}catch(e){}
}
function tripClaimHub(){try{if(typeof hub==="function"&&typeof $==="function"&&$("#v-hub")&&!$("#v-hub").hidden)hub()}catch(e){}}
/* c/lh·c/clue·lhpay·cluepay 는 서버만. 클라 PATCH 로 넣거나 지우지 않는다. */
function tripStripPatch(body){if(!body)return body;Object.keys(body).forEach(k=>{
 if(k==="c/lh"||k.indexOf("c/lh/")===0||k==="c/clue"||k.indexOf("c/clue/")===0)delete body[k];
 if(k==="lhpay"||k.indexOf("lhpay/")===0||k==="cluepay"||k.indexOf("cluepay/")===0)delete body[k]
});return body}
function lhLines(res){const lines=Array.isArray(res&&res.lines)?res.lines.slice():[];
 if(!res||!res.inv||typeof matNm!=="function")return lines;
 const ids=Object.keys(res.inv).filter(id=>id!=="mana");
 if(!ids.length)return lines;
 const nice="· 공방 재료: "+ids.map(id=>matNm(id)+" +"+res.inv[id]).join(", ");
 const i=lines.findIndex(s=>String(s).indexOf("· 재료:")===0);
 if(i>=0)lines[i]=nice;else lines.push(nice);
 return lines}

async function lhStart(k){const L=lhOf(k);if(!L||lhOn()||lhBusy)return;
 if(typeof clueOn==="function"&&clueOn()){toast(lhWhy.other);return}
 if(C.fall){toast(lhWhy.fall);return}
 if(C.mj&&Date.now()<C.mj.T0){toast(lhWhy.mj);return}
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){toast("온라인에서만 떠날 수 있다.");return}
 const wait=typeof tripWaitTxt==="function"?tripWaitTxt(L[2]):L[2]+"시간";
 if(!confirm(L[1]+"("+wait+")을 떠날까? 떠나 있는 동안에는 정기 출정에 참가할 수 없다. 성공 확률 약 "+Math.round(lhChance(pw(),L[3])*100)+"%"))return;
 lhBusy=true;hubLH();
 try{if(typeof loadingShow==="function")loadingShow("토벌을 준비하는 중...")}catch(e){}
 const reqId=lhReqId(),path="lh/go/"+AUTH.uid+"/"+reqId;
 try{
  await DB.doc(path).set({k,ts:Date.now()});
  const res=await lhWait(path,25000);
  const accTs=res?Math.floor(Number(res.accTs)||0):0;
  if(!res||!res.done){toast("서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.");lhSyncBg(()=>{try{hubLH()}catch(e){}},accTs);return}
  if(!res.ok){toast(lhWhy[res.why]||lhWhy.err);lhSyncBg(()=>{try{hubLH()}catch(e){}},accTs);return}
  /* 서버가 c/lh 씀. 클라 가산·saveNow 금지. UI 선반영 후 sync. */
  if(res.run&&typeof res.run==="object")C.lh=res.run;
  try{if(typeof titleState==="function")titleState()}catch(e){}
  const waitTx=typeof tripWaitTxt==="function"?tripWaitTxt(L[2]):L[2]+"시간";
  try{note("quest",(res.nm||L[1])+"을(를) 떠났다. "+waitTx+" 뒤에 돌아온다.","","lh:go:"+(C.lh&&C.lh.sd||""))}catch(e){}
  toast("🗺 "+(res.nm||L[1])+" 출발! "+waitTx+" 뒤에 돌아온다.");
  try{lhNtArm()}catch(e){}
  lhSyncBg(()=>{try{hubLH()}catch(e){};try{if(typeof titleState==="function")titleState()}catch(e){}},accTs);
 }catch(e){toast("출발 요청을 보내지 못했다. 연결을 확인한 뒤 다시 시도해 보자.")}
 finally{try{if(typeof loadingHide==="function")loadingHide()}catch(e){}lhBusy=false;hubLH()}}

/* 장기 토벌 정산(서버). early=철수. */
async function lhClaim(early){const h=C.lh,L=h&&lhOf(h.k);if(!L||lhBusy)return;const now=Date.now(),done=now>=h.t1;if(!done&&!early)return;
 if(early&&!confirm("지금 철수할까? 지난 시간만큼의 절반만 받고, 마력석은 받지 못한다."))return;
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){toast("온라인에서만 보상을 받을 수 있다.");return}
 lhBusy=true;hubLH();
 try{if(typeof loadingShow==="function")loadingShow("토벌에서 얻은 것을 정리하는 중...")}catch(e){}
 await tripClaimReady();
 const reqId=lhReqId(),path="lh/take/"+AUTH.uid+"/"+reqId;
 try{
  await DB.doc(path).set({early:early||!done?1:0,ts:Date.now()});
  const res=await lhWait(path,25000);
  const accTs=res?Math.floor(Number(res.accTs)||0):0;
  if(!res||!res.done){toast("서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.");await lhSyncBg(null,accTs);return}
  if(res.why==="dup"||res.why==="gone"){
   lhNtClear();try{C.lhGot=C.lhGot||{};if(h.sd||res.sd)C.lhGot[String(h.sd||res.sd)]=1}catch(e){}
   C.lh=null;hubLH();toast(lhWhy.dup);
   await lhSyncBg(()=>{tripClaimHub();try{hubLH()}catch(e){}},accTs);return}
  if(!res.ok){toast(lhWhy[res.why]||lhWhy.err);await lhSyncBg(()=>{tripClaimHub();try{hubLH()}catch(e){}},accTs);return}
  /* 서버가 지급·lh 제거. 클라 가산 금지. */
  /* if(!res.early&&typeof hmAdd==="function")hmAdd("lh"); */ /* [임시] 하모시온 집계 · 장기 토벌 완료 · 2026-12-28 삭제 (js/crystal/harmotion.js) */
  lhNtClear();if(typeof tripNtMark==="function")tripNtMark("lh",h.sd||res.sd);
  try{C.lhGot=C.lhGot||{};C.lhGot[String(h.sd||res.sd||"")]=1}catch(e){}
  C.lh=null;
  const tag=res.early?"철수":(res.success?"성공":"실패");
  const lines=lhLines(res);
  /* 보상 알림(c/nt)은 서버 pushTripNote 만. 클라는 팝업만. */
  const gPts=Math.max(0,Math.floor(Number(res.guard)||0));
  await lhSyncBg(()=>{
   try{if(gPts&&typeof guardAdd==="function")guardAdd(gPts)}catch(e){}
   try{if(typeof titleState==="function")titleState()}catch(e){}
   try{if(typeof checkTitles==="function")checkTitles()}catch(e){}
   try{if(typeof readProg==="function")readProg()}catch(e){}
   tripClaimHub();
   try{hubLH()}catch(e){}
  },accTs);
  alertBox("🗺 "+(res.nm||L[1])+" · "+tag,(res.head||"")+"\n\n"+lines.join("\n")+"\n\n"+(res.rw||""));
 }catch(e){toast("정산 요청을 보내지 못했다. 연결을 확인한 뒤 다시 시도해 보자.")}
 finally{tripClaimDone();try{if(typeof loadingHide==="function")loadingHide()}catch(e){}lhBusy=false;hubLH()}}

function hubLH(){const box=$("#hlh");if(!box||!C)return;box.innerHTML="";const now=Date.now(),sm=$("#lhsum");if(sm)sm.textContent=lhOn()?(now>=C.lh.t1?"· 귀환! 보상 받기":"· "+lhOf(C.lh.k)[1]+" "+cdTxt(C.lh.t1-now)+" 남음"):"";
 if(lhOn()){const h=C.lh,L=lhOf(h.k),done=now>=h.t1,w=elT("div","dq lh-on"+(done?" got":"")),cp=elT("div","dq-copy"),bar=elT("div","bar"),f=elT("i");
  f.style.width=Math.min(100,(now-h.t0)/(h.t1-h.t0)*100)+"%";bar.appendChild(f);
  cp.append(elT("b","","🗺 "+L[1]+(done?" · 귀환!":" · 토벌 중")),elT("small","",done?"토벌을 마치고 돌아왔다. 보상을 받자.":"남은 시간 "+cdTxt(h.t1-now)+" · 성공 확률 약 "+Math.round(lhChance(h.pw,L[3])*100)+"%"),bar);
  const b=elT("button","chip",done?"보상 받기":"철수");b.type="button";b.disabled=!!lhBusy;b.onclick=()=>lhClaim(!done);w.append(cp,b);box.appendChild(w);
  if(!done)box.appendChild(elT("p","hint","떠나 있는 동안 게임을 꺼 두어도 된다. 정기 출정에는 참가할 수 없다."));return}
 if(typeof clueOn==="function"&&clueOn())box.appendChild(elT("p","hint","단서 탐색을 떠나 있는 동안에는 장기 토벌을 떠날 수 없다."));
 const pv=pw();LH.forEach(L=>{const w=elT("div","dq"),cp=elT("div","dq-copy"),c=lhChance(pv,L[3]),st=L[9]||1;
  cp.append(elT("b","",L[1]+" · "+(typeof tripWaitTxt==="function"?tripWaitTxt(L[2]):L[2]+"시간")),elT("small","",L[8]+" 권장 전투력 "+L[3]+" · 성공 약 "+Math.round(c*100)+"% · 골드 약 "+lhEst(L[4],L[2],st)+", 경험치 약 "+lhEst(L[5],L[2],st)+(L[7]?", 마력석 "+L[7]+"+":"")+" · 절망도 +"+L[6]));
  const b=elT("button","chip",lhBusy?"저장 중...":"출발");b.type="button";b.disabled=!!C.fall||(typeof clueOn==="function"&&clueOn())||lhBusy;b.onclick=()=>lhStart(L[0]);w.append(cp,b);box.appendChild(w)})}
/* 귀환 알림: t1 에 setTimeout 한 번(tripNt dedup). UI 남은 시간은 아래 30초 폴링(알림과 분리). */
let lhNtT=null;
function lhNtClear(){if(lhNtT){clearTimeout(lhNtT);lhNtT=null}}
function lhNtFire(){if(!C||!lhOn()||!UID||lhNtBusy)return;const h=C.lh,sd=h.sd,L=lhOf(h.k);if(!L)return;
 if(Date.now()<h.t1){lhNtArm();return}
 if(typeof tripNtHad==="function"&&tripNtHad("lh",sd)){h.nt=1;return}
 lhNtBusy=true;try{tripNtMark("lh",sd);h.nt=1;
  note("quest",L[1]+"에서 돌아왔다! 마을에서 보상을 받자.","","lh:ret:"+sd);toast("🗺 "+L[1]+"에서 돌아왔다! 보상을 받자.");try{ding()}catch(e){}}
 finally{lhNtBusy=false;if(!$("#v-hub").hidden)hubLH()}}
function lhNtArm(){lhNtClear();if(!C||!lhOn()||!UID)return;const h=C.lh;
 if(typeof tripNtHad==="function"&&tripNtHad("lh",h.sd)){h.nt=1;return}
 if(Date.now()>=h.t1){lhNtFire();return}
 lhNtT=setTimeout(()=>{lhNtT=null;lhNtFire()},Math.min(Math.max(0,h.t1-Date.now())+250,86400000))}
setInterval(()=>{if(C&&lhOn()&&!$("#v-hub").hidden)hubLH()},30000);

function lhFold(open){const b=$("#lhtog"),box=$("#hlh");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_lhopen",open?"1":"0")}catch(e){}}
$("#lhtog").onclick=()=>lhFold($("#hlh").hidden);
(()=>{let v="1";try{v=localStorage.getItem("mgr_lhopen")||"1"}catch(e){}if(v==="0")lhFold(false)})();
