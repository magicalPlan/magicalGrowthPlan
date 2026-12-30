/* 사역마 출정. 성장 기록 › 무인 상점 #gsrbox.
   표·대사는 data/pet-raid.js. 출발·보상은 서버(functions/pex.js · account/pet-raid.js). 클라는 요청·표시만.
   · 함께하기 펫은 보낼 수 없다. 동시에 최대 PEX_MAX마리. 맵은 여러 마리가 같아도 된다.
   · 완료 시각(t1) 스탬프만 두고, 받을 때 서버가 굴린다(클라 타이머 보상 금지).
   · c/pex 는 서버 권위(pexStripPatch). 출발 확정은 pex/go → Function 이 c/pex 에 씀. sync 는 화면 맞춤용.
   · 실패·거절 UX: pexAlert → alertBox(공용). 성공 짧은 알림만 toast. 조용히 return 하지 말 것. */
let pexBusy=false,pexPickPet=null,pexPickMap=null,pexNtBusy=false;
const pexWhy={
 bad:"요청이 올바르지 않다.",acc:"계정을 찾지 못했다.",pet:"그 사역마가 없다.",with:"함께하는 사역마는 보낼 수 없다.",
 full:"이미 세 마리가 출정 중이다.",busy:"그 사역마는 이미 출정 중이다.",
 wait:"아직 돌아올 시각이 아니다.",gone:"이미 돌아온 출정이다.",dup:"이미 받은 보상이다.",err:"서버에서 처리하지 못했다."
};
/* 출정/귀환 실패·거절용. 공용 alertBox(title,body) — js/main.js · #alo.
   alertBox 가 없을 때만 toast 로 폴백. 새 거절 사유는 pexWhy 에 키를 추가하고 여기/서버 why 를 맞출 것. */
function pexAlert(msg){const x=String(msg||"보내지 못했다.");try{if(typeof alertBox==="function"){alertBox("사역마 출정",x);return}}catch(e){}try{if(typeof toast==="function")toast(x)}catch(e){}}
function pexRuns(){if(!C||!C.pex||typeof C.pex!=="object")return[];return Object.keys(C.pex).map(id=>{const r=C.pex[id];if(!r||typeof r!=="object")return null;const row=typeof PEXM!=="undefined"&&PEXM[r.k];if(!row)return null;return{id,petId:String(r.petId||""),k:String(r.k||""),t0:Number(r.t0)||0,t1:Number(r.t1)||0,sd:String(r.sd||""),nt:r.nt?1:0,row}}).filter(x=>x&&x.petId&&x.t1>x.t0)}
function pexAwaySet(){const s=new Set();pexRuns().forEach(r=>s.add(r.petId));return s}
function pexAway(q){return!!(q&&pexAwaySet().has(q.id))}
function pexPetOf(id){return(C?petsFix(C):[]).find(q=>q&&q.id===id)||null}
function pexLootCell(cell){if(!cell||typeof cell!=="object")return"";if(cell.g)return"골드 "+cell.g;const id=cell.id,n=Math.max(1,Math.floor(Number(cell.n)||1));let nm=id;try{if(typeof matNm==="function")nm=matNm(id);else{const it=typeof ITM!=="undefined"&&ITM.find(t=>t[0]===id);const m=typeof MAT!=="undefined"&&MAT.find(t=>t[0]===id);nm=(it&&it[1])||(m&&m[1])||id}}catch(e){}return nm+(n>1?" ×"+n:"")}
/* 맵 칸용 짧은 보상. 기본·조각·특별(+50%)만. */
function pexLootLite(L){if(!L)return"";const a=[pexLootCell(L[3]),pexLootCell(L[6]),pexLootCell(L[7])].filter(Boolean);const bonus=pexLootCell(L[8]);if(bonus)a.push(bonus+"("+(typeof pexHalfPct==="function"?pexHalfPct(L[8]):50)+"%)");return a.join(" · ")}
function pexFill(tpl,nm){return String(tpl||"").replace(/\$\{사역마\s*이름\}/g,nm).replace(/\$\{사역마이름\}/g,nm)}
/* c/pex·pexpay·c/dex/px 는 서버(pexClaim)만 쓴다. 클라 PATCH 로 넣거나 지우지 않는다. */
function pexStripPatch(body){if(!body)return body;Object.keys(body).forEach(k=>{if(k==="c/pex"||k.indexOf("c/pex/")===0||k==="pexpay"||k.indexOf("pexpay/")===0||k==="c/dex/px"||k.indexOf("c/dex/px/")===0)delete body[k]});return body}
async function pexSync(){try{if(typeof accSyncIfNewer==="function")await accSyncIfNewer()}catch(e){}
 try{if(!C||!accFsReady()||!UID)return;const s=await accDoc("accounts/"+UID+"/c/pex").get();C.pex=s.exists?s.data():null}catch(e){}}
/* done 직후 UI를 막고 기다리지 않는다. 계정 sync 는 백그라운드.
   accTs=done.accTs(서버 계정 ts). 워터마크 대기 후 sync, 실패·없음만 accSeen=0. */
function pexSyncBg(after,accTs){
 const go=async()=>{
  if(typeof accSyncAfterServer==="function"){await accSyncAfterServer(accTs,after);return}
  try{accSeen=0;if(typeof accSyncIfNewer==="function")await accSyncIfNewer();else await pexSync()}catch(e){try{await pexSync()}catch(e2){}}
  try{if(typeof after==="function")after()}catch(e){}
 };
 go()
}
async function pexWait(path,ms){ms=ms||20000;const t0=Date.now();
 while(Date.now()-t0<ms){try{const s=await DB.doc(path).get(),v=s.exists?s.data():null;if(v&&v.done)return v}catch(e){}await new Promise(r=>setTimeout(r,400))}
 return null}
function pexShowRw(res){if(!res||!res.ok)return;
 const nm=res.nm||"출정",tag=res.early?"중도 귀환":"귀환",head=res.head||(res.early?"중간에 돌아왔다.":"출정을 마치고 돌아왔다.");
 const sc=res.sc&&res.sc.tx?("\n\n「"+(res.sc.ti||"")+"」\n"+pexFill(res.sc.tx,res.petNm||"사역마")):"";
 const rw=res.rw||(Array.isArray(res.lines)?res.lines.join(", "):"");
 try{if(res.inv&&typeof dexAdd==="function")Object.keys(res.inv).forEach(id=>{try{if(id==="bond"||id==="g4")dexAdd("it",id);else dexAdd("mat",id)}catch(e){}})}catch(e){}
 /* 도감 px 는 서버 pexClaim 이 c/dex/px/{pexDexId(ti)}=1. 클라는 저장하지 않고, 화면·알림만 맞춘다(곧 sync). */
 try{const ti=res.sc&&res.sc.ti;if(ti){const id=typeof pexDexId==="function"?pexDexId(ti):String(ti).replace(/[.#$\[\]/]/g,"_").slice(0,80);C.dex=C.dex||{};C.dex.px=C.dex.px||{};const neu=!C.dex.px[id];C.dex.px[id]=1;if(neu&&typeof note==="function")note("dex","도감에 새 사역마 출정 사건이 기록되었다: "+ti)}}catch(e){}
 try{if(typeof checkTitles==="function")checkTitles()}catch(e){}
 try{if(typeof save==="function")save()}catch(e){}
 /* 보상 알림(c/nt)은 서버 pushPexNote 만. 클라는 팝업만. */
 alertBox("🐾 "+nm+" · "+tag,head+sc+"\n\n"+rw)}
/* 출발. 가드·서버 why 실패는 모두 pexAlert(조용히 return 금지).
   흐름: 확인 → pex/go set → pexWait(done) → 로컬 C.pex[id]=run → pexSyncBg.
   holdBusy: 성공 시 sync 콜백까지 pexBusy 유지(연타·연달아 보내기 + 옛 rem sync UI 누락 완화).
   실패 시 finally 에서 busy 해제. keepMerge 의 pex 2분 보전(js/main.js)도 같이 볼 것. */
async function pexStart(){
 if(pexBusy){pexAlert("이미 출정 요청을 처리 중이다. 잠시 후 다시 시도해 주세요.");return}
 if(!C||!DB||!UID){pexAlert("계정을 불러오지 못해 보낼 수 없다. 새로고침 후 다시 시도해 주세요.");return}
 const petId=pexPickPet,k=pexPickMap,row=typeof PEXM!=="undefined"&&PEXM[k],q=pexPetOf(petId);
 if(!row||!q){pexAlert("사역마와 목적지를 고른 뒤 다시 보내 주세요.");return}
 if(C.pet===petId){pexAlert("함께하는 사역마는 보낼 수 없다.");return}
 if(pexAway(q)){pexAlert("이미 출정 중인 사역마다.");return}
 const runs=pexRuns(); if(runs.length>=(typeof PEX_MAX==="number"?PEX_MAX:3)){pexAlert("동시에 세 마리까지만 보낼 수 있다.");return}
 if(!confirm(q.nm+"을(를) "+row[1]+"("+row[2]+"시간)으로 보낼까?\n돌아오면 성장 기록 › 네로의 작업실에서 보상을 받는다."))return;
 pexBusy=true;drawPex();
 let holdBusy=false;
 try{if(typeof loadingShow==="function")loadingShow("사역마에게 가야 할 길을 알려주는 중..")}catch(e){}
 const reqId="r"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
 try{
  await DB.doc("pex/go/"+UID+"/"+reqId).set({petId,k,ts:Date.now()});
  const res=await pexWait("pex/go/"+UID+"/"+reqId,25000);
  const accTs=res?Math.floor(Number(res.accTs)||0):0;
  if(!res||!res.ok){pexSyncBg(null,accTs);pexAlert(pexWhy[(res&&res.why)||"err"]||"출발하지 못했다.");return}
  /* 서버가 이미 c/pex 에 썼고 res.run 으로 UI 선반영. 계정 sync 는 백그라운드(accTs). */
  if(res.id&&res.run){C.pex=C.pex&&typeof C.pex==="object"?C.pex:{};C.pex[res.id]=res.run}
  pexPickPet=null;
  toast("🐾 "+q.nm+" → "+row[1]+"! "+row[2]+"시간 뒤에 돌아온다.");
  try{note("quest",q.nm+"을(를) "+row[1]+"로 보냈다. "+row[2]+"시간 뒤에 돌아온다.")}catch(e){}
  holdBusy=true;
  pexSyncBg(()=>{
   pexBusy=false;
   try{if(typeof drawPex==="function"&&$("#gsrbox")&&!$("#gsrbox").hidden)drawPex()}catch(e){}
   try{if(typeof drawPets==="function"&&$("#gr-pet")&&!$("#gr-pet").hidden)drawPets()}catch(e){}
  },accTs);
 }catch(e){pexAlert("출발 요청을 보내지 못했다. 연결을 확인한 뒤 다시 시도해 주세요.")}
 finally{
  try{if(typeof loadingHide==="function")loadingHide()}catch(e){}
  if(!holdBusy){pexBusy=false}
  drawPex();try{if(typeof drawPets==="function"&&$("#gr-pet")&&!$("#gr-pet").hidden)drawPets()}catch(e){}}}
/* 귀환·중도 불러오기. 실패도 pexAlert. 보상 팝업은 pexShowRw(alertBox). */
async function pexClaim(run,early){
 if(pexBusy){pexAlert("이미 출정 요청을 처리 중이다. 잠시 후 다시 시도해 주세요.");return}
 if(!run||!DB||!UID){pexAlert("계정을 불러오지 못해 처리할 수 없다. 새로고침 후 다시 시도해 주세요.");return}
 const now=Date.now(),done=now>=run.t1;
 if(!done&&!early)return;
 if(early){if(!confirm("지금 불러올까? 중도 귀환이면 보상을 받지 못한다."))return}
 pexBusy=true;drawPex();
 try{if(typeof loadingShow==="function")loadingShow("사역마가 뛰어들어오는 중..")}catch(e){}
 try{
  await DB.doc("pex/take/"+UID+"/"+run.id).set({early:early?1:0,ts:Date.now()});
  const res=await pexWait("pex/take/"+UID+"/"+run.id,25000);
  const accTs=res?Math.floor(Number(res.accTs)||0):0;
  if(!res||!res.ok){pexSyncBg(null,accTs);pexAlert(pexWhy[(res&&res.why)||"err"]||"보상을 받지 못했다.");return}
  /* 서버가 이미 지급·pex 제거. 클라 가산 금지. done 요약으로 팝업 먼저, sync 는 백그라운드. */
  /* if(res.why!=="dup"&&!res.early&&typeof hmAdd==="function")hmAdd("pex"); */ /* [임시] 하모시온 집계 · 사역마 출정 완료 · 2026-12-28 삭제 (js/crystal/harmotion.js) */
  if(C.pex&&C.pex[run.id])delete C.pex[run.id];
  pexShowRw(res);
  pexSyncBg(()=>{
   try{if(typeof titleState==="function")titleState()}catch(e){}
   try{if(typeof drawPex==="function"&&$("#gsrbox")&&!$("#gsrbox").hidden)drawPex()}catch(e){}
   try{if(typeof drawPets==="function"&&$("#gr-pet")&&!$("#gr-pet").hidden)drawPets()}catch(e){}
  },accTs);
 }catch(e){pexAlert("귀환 요청을 보내지 못했다. 연결을 확인한 뒤 다시 시도해 주세요.")}
 finally{
  try{if(typeof loadingHide==="function")loadingHide()}catch(e){}
  pexBusy=false;drawPex();try{if(typeof drawPets==="function"&&$("#gr-pet")&&!$("#gr-pet").hidden)drawPets()}catch(e){}}}
/* 화면 그리기.
   UI 정리(2026-11): 긴 안내 문단을 한 줄+용량 뱃지로 줄이고,
   출정 중 / 보내기(펫·맵·버튼) 구역을 나눔. 맵은 이름·시간·보상 줄을 분리. */
/* 맵 칸용 보상 목록: [글, 50% 여부]. 기본·조각·특별(확정)·특별(50%). */
function pexHalfPct(cell){if(!cell||!cell.id)return 50;let p=.5;const q=typeof petCur==="function"?petCur():null;try{if(q&&typeof peqEff==="function")p+=Number(peqEff(C,q,"pexmat"))||0}catch(e){}try{if(typeof petEff==="function")p+=Number(petEff("pexsp"))||0}catch(e){}return Math.round(Math.min(1,Math.max(0,p))*100)}
function pexLootList(L){if(!L)return[];const a=[];[L[3],L[6],L[7]].forEach(c=>{const t=pexLootCell(c);if(t)a.push([t,0])});const bn=pexLootCell(L[8]);if(bn)a.push([bn,1,pexHalfPct(L[8])]);return a}
/* 출정 칸.
   UI 정리(2026-11-19): 위에서 아래로 안내 카드(용량 칸) → 출정 중 카드 → 보내기 1·2단계 → 출정 버튼.
   · 돌아온 출정은 흐리게 하지 않고 금색으로 강조, '보상 받기'를 주 버튼으로.
   · 사역마는 드롭다운 대신 칩으로 고른다. 목적지는 넓은 화면에서 두 칸.
   · 보상은 작은 알약(.pex-rw), 50% 확률은 점선 알약. */
function drawPex(){const box=$("#gsrbox");if(!box)return;
 if(!C){box.innerHTML="";box.appendChild(elT("p","hint","캐릭터를 불러온 뒤 다시 열어 주세요."));return}
 try{
  box.innerHTML="";
  const max=typeof PEX_MAX==="number"?PEX_MAX:3,runs=pexRuns(),now=Date.now(),away=pexAwaySet();
  const onMap={};runs.forEach(r=>{onMap[r.k]=(onMap[r.k]|0)+1});
  if(pexPickPet&&(away.has(pexPickPet)||C.pet===pexPickPet||!pexPetOf(pexPickPet)))pexPickPet=null;

  /* [안내] 요약 + 출정 칸(●●○). */
  const head=elT("div","pex-head");
  const hl=elT("div","pex-head-tx");
  hl.append(elT("p","hint pex-lead","함께하지 않는 사역마를 보내 보상을 얻는다. 다 돌아오기 전에 부르면 보상은 없다."));
  const cap=elT("div","pex-cap");cap.title="출정 중 "+runs.length+" / 동시에 "+max+"마리";cap.setAttribute("aria-label",cap.title);
  for(let i=0;i<max;i++)cap.appendChild(elT("i",i<runs.length?"on":""));
  cap.appendChild(elT("span","pex-cap-n",runs.length+" / "+max));
  head.append(hl,cap);box.appendChild(head);

  /* [출정 중] 돌아온 것을 먼저. */
  if(runs.length){
   const sec=elT("section","pex-sec pex-on-sec");
   sec.appendChild(elT("h3","pex-sec-h","출정 중"));
   const list=elT("div","pex-on");
   runs.slice().sort((x,y)=>((now>=y.t1)-(now>=x.t1))||(x.t1-y.t1)).forEach(r=>{
    const q=pexPetOf(r.petId),P=q&&PETS[q.sp],done=now>=r.t1;
    const pct=Math.min(100,Math.max(0,(now-r.t0)/Math.max(1,r.t1-r.t0)*100));
    const w=elT("div","pex-run"+(done?" done":""));
    const nm=q?q.nm:r.petId,ic=P?P[2]:"🐾";
    w.appendChild(elT("span","pex-run-ic",ic));
    const cp=elT("div","pex-run-copy");
    const t=elT("div","pex-run-top");
    t.append(elT("b","pex-run-nm",nm),elT("span","pex-run-to","→ "+r.row[1]));
    const bar=elT("div","bar pex-bar"),f=elT("i");f.style.width=pct+"%";bar.appendChild(f);
    cp.append(t,elT("small","pex-run-st",done?"✨ 돌아왔다! 보상을 받자.":"남은 시간 "+cdTxt(r.t1-now)+" · "+Math.floor(pct)+"%"),bar);
    const b=elT("button",done?"btn pex-take":"chip pex-call",done?"보상 받기":"불러오기");b.type="button";b.disabled=!!pexBusy;
    b.title=done?"":"완료 전에 부르면 보상을 받지 못한다";
    b.onclick=()=>pexClaim(r,!done);
    w.append(cp,b);list.appendChild(w)
   });
   sec.appendChild(list);box.appendChild(sec)
  }

  if(runs.length>=max){
   box.appendChild(elT("p","pex-full","출정 칸이 모두 찼다. 사역마가 돌아오면 다시 보낼 수 있다."));
   return
  }

  /* [보내기] 1. 사역마 칩 → 2. 목적지 카드 → 출정 버튼. */
  const send=elT("section","pex-sec pex-send");
  send.appendChild(elT("h3","pex-sec-h","보내기"));

  const pets=(C.pets||[]).filter(q=>q&&PETS[q.sp]&&C.pet!==q.id&&!away.has(q.id));
  if(!pexPickPet&&pets.length)pexPickPet=pets[0].id; /* 기본: 보낼 수 있는 목록의 맨 위 */
  const sel=elT("div","pex-step");
  sel.appendChild(elT("p","pex-step-h","① 보낼 사역마"));
  if(!pets.length)sel.appendChild(elT("p","hint pex-none","보낼 사역마가 없다. 함께하기를 바꾸거나 돌아오기를 기다리자."));
  else{
   const row=elT("div","pex-pets");row.setAttribute("role","group");row.setAttribute("aria-label","출정 사역마");
   pets.forEach(q=>{
    const P=PETS[q.sp],on=pexPickPet===q.id,c=elT("button","pex-pet"+(on?" on":""));c.type="button";c.disabled=!!pexBusy;
    c.setAttribute("aria-pressed",on?"true":"false");
    c.append(elT("span","pex-pet-ic",P[2]),elT("span","pex-pet-nm",q.nm));
    c.onclick=()=>{pexPickPet=q.id;drawPex()};row.appendChild(c)
   });
   sel.appendChild(row)
  }
  send.appendChild(sel);

  /* 목적지: 이름 · 시간 뱃지 · 보내 둔 수, 아래에 보상 알약. 같은 맵 중복 출정 가능. */
  const mapsWrap=elT("div","pex-step");
  mapsWrap.appendChild(elT("p","pex-step-h","② 목적지"));
  const maps=elT("div","pex-maps");
  (typeof PEX!=="undefined"?PEX:[]).forEach(L=>{
   const n=onMap[L[0]]|0,on=pexPickMap===L[0];
   const row=elT("button","pex-map"+(on?" on":""));row.type="button";row.disabled=!!pexBusy;
   row.setAttribute("aria-pressed",on?"true":"false");
   const top=elT("div","pex-map-top");
   top.appendChild(elT("b","pex-map-nm",(on?"✓ ":"")+L[1]));
   const meta=elT("span","pex-map-meta");
   meta.appendChild(elT("span","pex-tm","⏱ "+L[2]+"시간"));
   if(n)meta.appendChild(elT("span","pex-tm pex-tm-n","🐾 "+n));
   top.appendChild(meta);
   const rw=elT("div","pex-rws");
   pexLootList(L).forEach(([t,half,pct])=>rw.appendChild(elT("span","pex-rw"+(half?" half":""),t+(half?" · "+(pct||50)+"%":""))));
   row.append(top,rw);
   row.onclick=()=>{pexPickMap=L[0];drawPex()};
   maps.appendChild(row)
  });
  mapsWrap.appendChild(maps);send.appendChild(mapsWrap);

  const qp=pexPetOf(pexPickPet),mp=typeof PEXM!=="undefined"&&PEXM[pexPickMap];
  const ready=!!(qp&&mp&&!pexBusy);
  const go=elT("button","btn pex-go"+(ready?"":" g"),pexBusy?"처리 중...":ready?"🐾 "+qp.nm+" → "+mp[1]+" 출정 ("+mp[2]+"시간)":qp?"목적지를 골라 주세요":"사역마 출정");
  go.type="button";go.disabled=!ready;go.onclick=pexStart;
  send.appendChild(go);
  box.appendChild(send);
 }catch(e){box.innerHTML="";box.appendChild(elT("p","hint","출정 화면을 그리지 못했다. 새로고침 후 다시 열어 주세요."))}
}
/* 귀환 알림은 출정 sd 당 1회. c/pex 는 서버 권한이므로 nt 를 계정에 쓰지 않고,
   로컬(mgr_pex_nt)에만 남긴다. sync 가 C.pex 를 덮어도 같은 출정은 다시 울리지 않는다. */
function pexNtKey(){return UID?"mgr_pex_nt_"+UID:""}
function pexNtLoad(){const k=pexNtKey();if(!k)return{};try{const o=JSON.parse(localStorage.getItem(k)||"{}");return o&&typeof o==="object"?o:{}}catch(e){return{}}}
function pexNtSave(o){const k=pexNtKey();if(!k||!o)return;try{const ks=Object.keys(o);if(ks.length>40)ks.slice(0,ks.length-40).forEach(x=>delete o[x]);localStorage.setItem(k,JSON.stringify(o))}catch(e){}}
function pexNtHad(sd){const k=String(sd||"");return!!(k&&pexNtLoad()[k])}
function pexNtMark(sd){const k=String(sd||"");if(!k)return;const o=pexNtLoad();o[k]=1;pexNtSave(o)}
setInterval(()=>{if(!C||!UID){try{if(typeof updNav==="function")updNav()}catch(e){}return}
 const due=pexRuns().filter(r=>Date.now()>=r.t1&&!r.nt&&!pexNtHad(r.sd));
 if(due.length&&!pexNtBusy){pexNtBusy=true;
  try{due.forEach(r=>{if(C.pex&&C.pex[r.id])C.pex[r.id].nt=1;pexNtMark(r.sd);const q=pexPetOf(r.petId),nm=q?q.nm:r.row[1];
   try{note("quest",nm+"이(가) "+r.row[1]+"에서 돌아왔다! 네로의 작업실에서 보상을 받자.")}catch(e){}
   try{toast("🐾 "+nm+" · "+r.row[1]+"에서 돌아왔다!")}catch(e){}
   try{ding()}catch(e){}});
   if(typeof drawPex==="function"&&$("#gsrbox")&&$("#v-growth")&&!$("#v-growth").hidden)drawPex()}
  finally{pexNtBusy=false}}
 try{if(typeof updNav==="function")updNav()}catch(e){}},30000);
