/* 단서 탐색 로직. 인수인계: data/event/HANDOFF.md
   보상·시간: common.js CLUE_FORM. 이름·설명·log/extra: pack.js clue.
   화면 #clue. 출정 금지는 장기 토벌(lh*)과 동일. 기록 C.clue 만.
   출발·정산 모두 서버(clue/go·clue/take). 클라 c/clue·보상 가산 금지. */
const clueOf=id=>(CLUE||[]).find(x=>x.id===id);
const clueOn=()=>!!(C&&C.clue&&clueOf(C.clue.k));
let clueBusy=false;
const clueWhy={
 wait:"아직 돌아올 시간이 아니다.",gone:"탐색 기록을 찾지 못했다.",
 bad:"요청이 올바르지 않다.",acc:"계정을 찾지 못했다.",err:"서버에서 처리하지 못했다.",
 dup:"이미 받은 탐색이다.",busy:"이미 탐색 중이다.",other:"장기 토벌을 떠나 있는 동안에는 단서를 찾으러 떠날 수 없다.",
 fall:"타락한 동안에는 탐색을 떠날 수 없다.",mj:"정기 출정에 참가 신청한 동안에는 떠날 수 없다."
};
function clueReqId(){return "r"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36)}
async function clueWait(path,ms){ms=ms||25000;const t0=Date.now();
 while(Date.now()-t0<ms){try{const s=await DB.doc(path).get(),v=s.exists?s.data():null;if(v&&v.done)return v}catch(e){}
  await new Promise(r=>setTimeout(r,300))}
 return null}
async function clueSyncBg(after,accTs){
 if(typeof accSyncAfterServer==="function"){await accSyncAfterServer(accTs,after);return}
 try{if(typeof accSeen!=="undefined")accSeen=0;if(typeof accSyncIfNewer==="function")await accSyncIfNewer()}catch(e){}
 try{if(typeof after==="function")after()}catch(e){}}
function clueLines(res){const lines=Array.isArray(res&&res.lines)?res.lines.slice():[];
 if(!res||!res.inv||typeof matNm!=="function")return lines;
 const found=Array.isArray(res.found)?res.found:[];
 const ids=Object.keys(res.inv).filter(id=>id!=="mana"&&!found.some(x=>x&&x.id===id));
 if(!ids.length)return lines;
 const nice="· 공방 재료: "+ids.map(id=>matNm(id)+" +"+res.inv[id]).join(", ");
 const i=lines.findIndex(s=>String(s).indexOf("· 재료:")===0);
 if(i>=0)lines[i]=nice;else lines.push(nice);
 return lines}

function clueDraw(){const box=$("#clue");if(!box||!C)return;if(typeof ordMarks==="function")setTimeout(ordMarks,0);if(C.clue&&!clueOf(C.clue.k))C.clue=null;box.innerHTML="";const now=Date.now();
 /* 기간 밖(ord.js ordClosed): 떠나 있던 탐색 보상만 받게 하고 새로 떠나는 목록은 그리지 않는다. */
 if(typeof ordOpen==="function"&&!ordOpen()&&!clueOn()){const v=$("#v-ord");if(v)v.classList.remove("ord-trip");return}
 if(clueOn()){const h=C.clue,L=clueOf(h.k),done=now>=h.t1,w=elT("div","dq clue-on"+(done?" got":"")),cp=elT("div","dq-copy"),bar=elT("div","bar"),f=elT("i");
  f.style.width=Math.min(100,(now-h.t0)/Math.max(1,h.t1-h.t0)*100)+"%";bar.appendChild(f);
  cp.append(elT("b","","🔍 "+L.nm+(done?" · 귀환!":" · 탐색 중")),elT("small","",done?"탐색을 마치고 돌아왔다. 보상을 받자.":"남은 시간 "+cdTxt(h.t1-now)+" · 성공 확률 약 "+Math.round(lhChance(h.pw,L.pw||1)*100)+"%"),bar);
  const b=elT("button","chip",done?"보상 받기":"돌아가기");b.type="button";b.disabled=!!clueBusy;b.onclick=()=>clueClaim(!done);w.append(cp,b);box.appendChild(w);
  if(!done)box.appendChild(elT("p","hint","떠나 있는 동안 게임을 꺼 두어도 된다. 장기 토벌과 정기 출정에는 참가할 수 없다."));return}
 if(typeof lhOn==="function"&&lhOn())box.appendChild(elT("p","hint","장기 토벌을 떠나 있는 동안에는 단서를 찾으러 떠날 수 없다."));
 else if(C.mj&&Date.now()<C.mj.T0)box.appendChild(elT("p","hint","정기 출정에 참가 신청한 동안에는 떠날 수 없다."));
 // 탐색 고르기: 카드 격자. 위에 이름과 시간, 가운데 설명, 아래에 성공 확률과 보상을 작은 칩으로 보여 준다.
 const pv=pw(),grid=elT("div","clue-grid");CLUE.forEach(L=>{const req=L.pw||1,c=lhChance(pv,req),st=L.st||1,w=elT("div","clue-card"+(c<.4?" hard":""));
  const top=elT("div","clue-top");top.append(elT("b","",L.nm),elT("span","clue-hr",typeof tripWaitTxt==="function"?tripWaitTxt(L.hr):L.hr+"시간"));w.append(top,elT("p","clue-ds",L.ds));
  const chips=elT("div","clue-chips"),chip=(t,cls)=>chips.appendChild(elT("span","clue-chip"+(cls?" "+cls:""),t));
  chip("성공 "+Math.round(c*100)+"%",c<.4?"bad":c>=.7?"good":"");chip("권장 "+(L.pw||0));chip("💰 "+lhEst(L.g,L.hr,st));chip("✨ "+lhEst(L.ex,L.hr,st));if(L.m)chip("💎 "+L.m+"+");chip("절망 +"+L.dz,"dz");
  if(typeof CLP!=="undefined"&&typeof clpOn==="function"&&clpOn()&&L.clp){const sp=elT("span","clue-chip clp"),im=typeof clpImg==="function"?clpImg():null;if(im)sp.appendChild(im);else sp.appendChild(document.createTextNode(CLP.ic||""));sp.appendChild(document.createTextNode(" "+L.clp));chips.appendChild(sp)}w.appendChild(chips);
  const b=elT("button","btn g clue-go","출발");b.type="button";b.disabled=!!C.fall||(typeof lhOn==="function"&&lhOn())||!!(C.mj&&Date.now()<C.mj.T0)||clueBusy;b.onclick=()=>clueStart(L.id);w.appendChild(b);grid.appendChild(w)});box.appendChild(grid)}
async function clueStart(id){const L=clueOf(id);if(!L||clueOn()||clueBusy)return;
 if(C.fall){toast(clueWhy.fall);return}
 if(typeof lhOn==="function"&&lhOn()){toast(clueWhy.other);return}
 if(C.mj&&Date.now()<C.mj.T0){toast(clueWhy.mj);return}
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){toast("온라인에서만 떠날 수 있다.");return}
 const wait=typeof tripWaitTxt==="function"?tripWaitTxt(L.hr):L.hr+"시간";
 if(!confirm(L.nm+"("+wait+")을 떠날까? 떠나 있는 동안에는 장기 토벌과 정기 출정에 참가할 수 없다. 성공 확률 약 "+Math.round(lhChance(pw(),L.pw||1)*100)+"%"))return;
 clueBusy=true;clueDraw();
 const reqId=clueReqId(),path="clue/go/"+AUTH.uid+"/"+reqId;
 try{
  await DB.doc(path).set({k:id,ts:Date.now()});
  const res=await clueWait(path,25000);
  const accTs=res?Math.floor(Number(res.accTs)||0):0;
  if(!res||!res.done){toast("서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.");clueSyncBg(()=>{try{clueDraw()}catch(e){}},accTs);return}
  if(!res.ok){toast(clueWhy[res.why]||clueWhy.err);clueSyncBg(()=>{try{clueDraw()}catch(e){}},accTs);return}
  if(res.run&&typeof res.run==="object")C.clue=res.run;
  try{if(typeof titleState==="function")titleState()}catch(e){}
  const waitTx=typeof tripWaitTxt==="function"?tripWaitTxt(L.hr):L.hr+"시간";
  try{note("quest",(res.nm||L.nm)+"을(를) 떠났다. "+waitTx+" 뒤에 돌아온다.","","clue:go:"+(C.clue&&C.clue.sd||""))}catch(e){}
  toast("🔍 "+(res.nm||L.nm)+" 출발! "+waitTx+" 뒤에 돌아온다.");
  try{clueNtArm()}catch(e){}
  clueSyncBg(()=>{try{clueDraw()}catch(e){};try{if(typeof titleState==="function")titleState()}catch(e){}},accTs);
 }catch(e){toast("출발 요청을 보내지 못했다. 연결을 확인한 뒤 다시 시도해 보자.")}
 finally{clueBusy=false;clueDraw()}}
/* 단서 탐색 정산(서버). early=중도 귀환. */
async function clueClaim(early){const h=C.clue,L=h&&clueOf(h.k);if(!L||clueBusy)return;const now=Date.now(),done=now>=h.t1;if(!done&&!early)return;
 if(early&&!confirm("지금 돌아갈까? 지난 시간만큼의 절반만 받고, 마력석은 받지 못한다."))return;
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){toast("온라인에서만 보상을 받을 수 있다.");return}
 clueBusy=true;clueDraw();
 try{if(typeof loadingShow==="function")loadingShow("오늘의 수확을 정리하는 중...")}catch(e){}
 if(typeof tripClaimReady==="function")await tripClaimReady();
 else try{if(typeof natHeal==="function")natHeal()}catch(e){}
 const reqId=clueReqId(),path="clue/take/"+AUTH.uid+"/"+reqId;
 try{
  await DB.doc(path).set({early:early||!done?1:0,ts:Date.now()});
  const res=await clueWait(path,25000);
  const accTs=res?Math.floor(Number(res.accTs)||0):0;
  if(!res||!res.done){toast("서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.");await clueSyncBg(null,accTs);return}
  if(res.why==="dup"||res.why==="gone"){
   clueNtClear();try{C.clueGot=C.clueGot||{};if(h.sd||res.sd)C.clueGot[String(h.sd||res.sd)]=1}catch(e){}
   C.clue=null;clueDraw();toast(clueWhy.dup);
   await clueSyncBg(()=>{if(typeof tripClaimHub==="function")tripClaimHub();try{clueDraw()}catch(e){}},accTs);return}
  if(!res.ok){toast(clueWhy[res.why]||clueWhy.err);await clueSyncBg(()=>{if(typeof tripClaimHub==="function")tripClaimHub();try{clueDraw()}catch(e){}},accTs);return}
  /* 서버가 지급·clue 제거. 클라 가산 금지. */
  /* if(!res.early&&typeof hmAdd==="function")hmAdd("clue"); */ /* [임시] 하모시온 집계 · 단서 탐색 완료 · 2026-12-28 삭제 (js/crystal/harmotion.js) */
  clueNtClear();if(typeof tripNtMark==="function")tripNtMark("clue",h.sd||res.sd);
  try{C.clueGot=C.clueGot||{};C.clueGot[String(h.sd||res.sd||"")]=1}catch(e){}
  C.clue=null;
  const tag=res.early?"귀환":(res.success?"성공":"실패");
  const lines=clueLines(res);
  /* 보상 알림(c/nt)은 서버 pushTripNote 만. 클라는 팝업만. */
  const gPts=Math.max(0,Math.floor(Number(res.guard)||0));
  await clueSyncBg(()=>{
   try{if(gPts&&typeof guardAdd==="function")guardAdd(gPts)}catch(e){}
   try{if(typeof titleState==="function")titleState()}catch(e){}
   try{if(typeof checkTitles==="function")checkTitles()}catch(e){}
   if(typeof tripClaimHub==="function")tripClaimHub();
   try{clueDraw()}catch(e){}
  },accTs);
  alertBox("🔍 "+(res.nm||L.nm)+" · "+tag,(res.head||"")+"\n\n"+lines.join("\n")+"\n\n"+(res.rw||""));
 }catch(e){toast("정산 요청을 보내지 못했다. 연결을 확인한 뒤 다시 시도해 보자.")}
 finally{if(typeof tripClaimDone==="function")tripClaimDone();try{if(typeof loadingHide==="function")loadingHide()}catch(e){}clueBusy=false;clueDraw()}}
/* 귀환 알림: t1 에 setTimeout 한 번(lh 와 동일). UI 는 아래 30초 폴링만. */
let clueNtT=null,clueNtBusy=false;
function clueNtClear(){if(clueNtT){clearTimeout(clueNtT);clueNtT=null}}
function clueNtFire(){if(!C||!clueOn()||!UID||clueNtBusy)return;const h=C.clue,sd=h.sd,L=clueOf(h.k);if(!L)return;
 if(Date.now()<h.t1){clueNtArm();return}
 if(typeof tripNtHad==="function"&&tripNtHad("clue",sd)){h.nt=1;return}
 clueNtBusy=true;try{if(typeof tripNtMark==="function")tripNtMark("clue",sd);h.nt=1;
  note("quest",L.nm+"에서 돌아왔다! 장기 의뢰에서 보상을 받자.","","clue:ret:"+sd);toast("🔍 "+L.nm+"에서 돌아왔다! 보상을 받자.");try{ding()}catch(e){}}
 finally{clueNtBusy=false;if($("#v-ord")&&!$("#v-ord").hidden)clueDraw()}}
function clueNtArm(){clueNtClear();if(!C||!clueOn()||!UID)return;const h=C.clue;
 if(typeof tripNtHad==="function"&&tripNtHad("clue",h.sd)){h.nt=1;return}
 if(Date.now()>=h.t1){clueNtFire();return}
 clueNtT=setTimeout(()=>{clueNtT=null;clueNtFire()},Math.min(Math.max(0,h.t1-Date.now())+250,86400000))}
/* 장기 의뢰 화면이 열려 있을 때만 남은 시간 UI 갱신. 알림·저장은 하지 않는다. */
setInterval(()=>{if(C&&clueOn()&&$("#v-ord")&&!$("#v-ord").hidden)clueDraw()},30000);
