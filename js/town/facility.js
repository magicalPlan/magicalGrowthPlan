/* 마을 시설과 희망의 등대. main.js 다음에 불러야 한다. 기부, 단계, 이용.
   일일 이용: flags.flag/{facKey}=1 (fac/go·rfReset). 클라 facStripPatch.
   시설 이용 효과는 전부 서버 지급·클라 거울. LOCAL 만 FAC_USE.
   시설의 마을 경험치(sum)와 완공 단계(lv)는 vfac/{마을}/{키} 만 읽는다. 등대 합계와 재해 진압 합계는 tally 한 칸이다.
   사람별 기여도는 vfactop 과 캐릭터의 C.fc 에 있다. 그 값이 vfac 의 by 보다 크면 facCommit 이 차이만 서버 합계에 넣는다.
   마을 허브 시설 칸·시설 탭만 loadFac. 상점·공방은 facTouchKey(market|workshop) 한 칸.
   loadFac light: apiVfacReadSums. 시설 탭 deep: apiVfacRead 통째(by)·정렬·상위.
   등대는 실시간 연결을 쓰지 않는다. 단계는 C.wfl 에 두고, 합계(WFD)는 시설과 같이 FAC_TTL 동안 메모리에 둔다.
   score 전체는 그 합계가 아직 없을 때 한 클라이언트만 한 번 옮겨 적는다. 상위 5명·자세한 합계는 시설 탭(또는 loadFac)에서만 받는다.
   마을 단계는 자주 오르지 않으므로 FAC_TTL 동안은 메모리(FACD·WFD)를 쓰고 vfac·tally 통째 GET을 건너뛴다.
   시설 탭을 열거나 loadFac(true) 로 강제할 때, 마을이 바뀌었을 때, TTL이 지났을 때만 다시 받는다. 내 기부는 facFly·facCommit·wfGive 로 바로 반영한다.
   tally 쓰기: 합계는 apiInc PATCH(dr.pts · wf.sum/마을 · clue.n). top 배열만 하위 경로 transaction. FS 이관 시 FieldValue.increment 대응. */
/* 일일 이용 플래그: C.flags.flag/{facKey}=1 (서버 facGo·rfReset). 옛 C.fu={d,u} 는 읽기만(당일 다리). */
const facFlagKey=k=>!!(typeof FAC_KEY==="object"&&FAC_KEY[k]);
const facUsed=k=>{
 if(!C||!k)return false;
 if(typeof flagHas==="function"&&flagHas(k))return true;
 return !!(C.fu&&C.fu.d===today()&&C.fu.u&&C.fu.u[k]);
};
const facQuake=()=>typeof disMine==="function"&&disMine()==="quake";
let facUseBusy=false;
/* 계정 PATCH 에서 시설 일일 플래그·옛 fu·등대 wfu 를 뺀다(서버만 씀). */
function facStripPatch(body){if(!body)return body;Object.keys(body).forEach(k=>{
 if(k==="c/fu"||k.indexOf("c/fu/")===0||k==="c/wfu"){delete body[k];return}
 if(k.indexOf("c/flags/flag/")===0){const id=k.slice("c/flags/flag/".length);if(facFlagKey(id))delete body[k]}
});return body}
/* done 대기: 300ms 폴링(초반 가속 없음). Firestore 이관 전 RTDB 일회 요청용. */
async function facWait(path,ms){ms=ms||25000;const t0=Date.now();
 while(Date.now()-t0<ms){try{const s=await DB.doc(path).get(),v=s.exists?s.data():null;if(v&&v.done)return v}catch(e){}
  await new Promise(r=>setTimeout(r,300))}
 return null}
const facUseWhy={
 used:"오늘은 이미 이 시설을 이용했다.",quake:"지진 중에는 시설을 이용할 수 없다.",
 lv:"시설 단계가 모자란다.",acc:"계정을 찾지 못했다.",
 bad:"요청이 올바르지 않다.",dup:"이미 처리된 요청이다.",err:"시설을 이용하지 못했다.",
 offline:"온라인에서만 시설을 이용할 수 있다."
};
/* 시설 이용: fac/go → 서버 flag·효과 지급. LOCAL 만 FAC_USE. */
async function facUse(k){if(facUseBusy)return;facUseBusy=true;try{
 if(facQuake()){if(typeof disPullNow==="function")await disPullNow(true);if(typeof disPaint==="function")disPaint();if(facQuake()){toast("지진은 진압되면 바로 풀린다. 진압되지 않아도 최대 여섯 시간이 지나면 시설을 다시 쓸 수 있다.");if(!$("#v-fac").hidden)facView(true);if(!$("#v-hub").hidden)hubFac();return}}
 const lv=facLv(k);if(lv<1||facUsed(k)||!FAC_USE[k])return;
 /* LOCAL: 플래그만 로컬, 효과 동일. */
 if(typeof LOCAL!=="undefined"&&LOCAL){
  if(typeof flagSet==="function")flagSet(k,1);
  const t0=FAC_USE[k][1](lv);titleState();C.stats=C.stats||{};C.stats.facUses=(C.stats.facUses||0)+1;
  try{save()}catch(e){}
  checkTitles();const m0=$("#fm2");if(m0){m0.style.color="var(--mu)";m0.textContent=t0}toast("🏛 "+t0);if(!$("#v-fac").hidden)facView(true);if(!$("#v-hub").hidden)hubFac();return}
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){toast(facUseWhy.offline);return}
 const loadMsg=k==="spring"?"맑은 샘물을 마시는 중...":k==="forge"?"대장장이가 무기를 손질하는 중...":k==="drill"?"땀 흘려 훈련하는 중...":k==="tower"?"감시탑에서 정찰하는 중...":k==="market"?"시장에서 특가 상품을 고르는 중...":k==="chapel"?"성당에서 기도하는 중...":k==="library"?"서고의 기록을 읽는 중...":k==="workshop"?"공방에서 부적을 받는 중...":"시설을 이용하는 중...";
 try{if(typeof loadingShow==="function")loadingShow(loadMsg)}catch(e){}
 const reqId="f"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
 const path="fac/go/"+AUTH.uid+"/"+reqId;
 let res=null;
 try{
  await DB.doc(path).set({k,ts:Date.now()});
  res=await facWait(path,25000);
 }catch(e){res=null}
 if(!res||!res.done){toast("서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.");return}
 if(res.why==="dup")return;
 if(!res.ok){
  if(res.why==="used"){if(typeof flagSet==="function")flagSet(k,1);toast(facUseWhy.used);}
  else toast(facUseWhy[res.why]||facUseWhy.err);
  if(!$("#v-fac").hidden)facView(true);if(!$("#v-hub").hidden)hubFac();return}
 /* 서버가 flag/{k}·facUses 를 씀. 로컬 거울만 맞춤(저장 금지·strip). */
 if(typeof flagSet==="function")flagSet(k,1);
 if(C.fu)C.fu=null;
 C.stats=C.stats||{};C.stats.facUses=(Math.max(0,Math.floor(Number(C.stats.facUses)||0))+1);
 try{if(typeof accBase!=="undefined"&&accBase){accBase.flags=accBase.flags||{flag:{},story_flag:{}};accBase.flags.flag=accBase.flags.flag||{};accBase.flags.flag[k]=1;accBase.stats=accBase.stats||{};accBase.stats.facUses=C.stats.facUses;accBase.fu=null}}catch(e){}
 const accTs=Math.floor(Number(res.accTs)||0);
 const paint=(t)=>{checkTitles();const m=$("#fm2");if(m){m.style.color="var(--mu)";m.textContent=t}toast("🏛 "+t);if(!$("#v-fac").hidden)facView(true);if(!$("#v-hub").hidden)hubFac()};
 /* 서버 지급 시설: 거울만. 해당 칸 PATCH 금지. */
 const FAC_SRV={spring:1,forge:1,drill:1,tower:1,market:1,chapel:1,library:1,workshop:1};
 if(res.serverFx&&FAC_SRV[k]){
  let t="";
  if(k==="spring"){
   const drop=Math.max(0,Math.floor(Number(res.dzDrop)||0));
   const prevDz=Math.max(0,Number(C.dz)||0);
   if(res.dz!=null)C.dz=Math.max(0,Math.min(100,Number(res.dz)||0));
   if(prevDz>0&&C.dz===0){C.stats=C.stats||{};C.stats.reachedZero=true}
   try{if(typeof accBase!=="undefined"&&accBase){accBase.dz=C.dz;if(C.stats&&C.stats.reachedZero){accBase.stats=accBase.stats||{};accBase.stats.reachedZero=true}}}catch(e){}
   t="맑은 샘물을 마셨다. 절망도가 "+(drop||Math.max(0,4+2*lv))+" 내려갔다.";
  }else if(k==="forge"){
   const add=Math.max(0,Math.floor(Number(res.wtmpAdd)||0))||(3*lv);
   const tot=Math.max(0,Math.floor(Number(res.wtmpV)||0))||add;
   const day=res.day?String(res.day):(typeof today==="function"?today():"");
   C.wtmp={day,v:tot};
   try{if(typeof accBase!=="undefined"&&accBase)accBase.wtmp=C.wtmp}catch(e){}
   t="대장장이가 무기를 손봐 주었다. 오늘 하루 무기 전투력 +"+add+(tot>add?" (합 "+tot+")":"")+".";
  }else if(k==="drill"){
   const add=Math.max(0,Math.floor(Number(res.exAdd)||0))||(10+5*lv);
   if(res.ex!=null)C.ex=Math.max(0,Number(res.ex)||0);
   else C.ex=(Math.max(0,Number(C.ex)||0)+add);
   if(res.charLv!=null)C.lv=Math.max(1,Math.floor(Number(res.charLv)||1));
   else if(typeof lvOf==="function")C.lv=lvOf(C.ex);
   if(!(Number(C.xv)>=3))C.xv=3;
   try{if(typeof accBase!=="undefined"&&accBase){accBase.ex=C.ex;accBase.lv=C.lv;accBase.xv=C.xv}}catch(e){}
   t="땀 흘려 훈련했다. 경험치 +"+add+".";
  }else if(k==="tower"){
   const add=Math.max(0,Math.floor(Number(res.gdAdd)||0))||(20+15*lv);
   C.gd=(Math.max(0,Number(C.gd)||0)+add);
   try{if(typeof accBase!=="undefined"&&accBase)accBase.gd=C.gd}catch(e){}
   t="감시탑에서 정찰을 돕고 골드 "+add+"을(를) 받았다.";
  }else if(k==="market"||k==="workshop"){
   const id=String(res.itemId||(k==="workshop"?"charm":(lv>=3?"g2":"g1")));
   const nm=String(res.itemNm||((typeof ITM!=="undefined"&&ITM.find(x=>x[0]===id)||[])[1])||(k==="workshop"?"결계 부적":id));
   C.inv=C.inv||{};C.inv[id]=(Math.max(0,Number(C.inv[id])||0)+1);
   try{if(typeof dexAdd==="function")dexAdd("it",id)}catch(e){}
   try{if(typeof accBase!=="undefined"&&accBase){accBase.inv=accBase.inv||{};accBase.inv[id]=C.inv[id];if(C.dex&&C.dex.it&&C.dex.it[id]){accBase.dex=accBase.dex||{};accBase.dex.it=accBase.dex.it||{};accBase.dex.it[id]=C.dex.it[id]}}}catch(e){}
   t=k==="workshop"?"공방에서 결계 부적 1개를 받았다.":"시장의 특가 상품으로 "+nm+" 1개를 얻었다.";
  }else if(k==="chapel"){
   C.rsb=1;
   try{if(typeof accBase!=="undefined"&&accBase)accBase.rsb=1}catch(e){}
   t="조용히 기도했다. 다음 공명의 효과가 커진다.";
  }else if(k==="library"){
   const add=2+lv;
   if(res.tcb!=null)C.tcb=Math.max(0,Math.floor(Number(res.tcb)||0));
   else C.tcb=Math.max(Math.max(0,Number(C.tcb)||0),add);
   try{if(typeof accBase!=="undefined"&&accBase)accBase.tcb=C.tcb}catch(e){}
   t="여왕의 옛 기록을 읽었다. 다음 재계약 시험 판정 +"+add+".";
  }
  titleState();
  if(typeof accSyncAfterServer==="function"&&accTs>0)await accSyncAfterServer(accTs,()=>paint(t));
  else paint(t);
  return
 }
 /* 온라인인데 serverFx 없음 → 서버 미배포·오류. 클라 효과로 메우지 않는다. */
 toast(facUseWhy.err);if(!$("#v-fac").hidden)facView(true);if(!$("#v-hub").hidden)hubFac();
 }
 finally{
  facUseBusy=false;
  try{if(typeof loadingHide==="function")loadingHide()}catch(e){}
 }}
const facReady=()=>C?FAC.filter(([k])=>facLv(k)>=1&&!facUsed(k)).length:0;
/* FAC_TTL: 이 안에 다시 마을을 열면 vfac/{마을}·tally 를 다시 묻지 않는다. 숫자만 고치면 바뀐다. */
const FAC_TTL=600000;
let FACD={},facAt=0,facVill="",facBusy=false,facAgain=false,facForce=false;
const facPts=(v,k)=>((FACD[v]||{})[k]||{}).sum||0;
const facFresh=()=>!!(C&&facAt&&facVill===C.v&&Date.now()-facAt<FAC_TTL&&FACD[C.v]);
const facLvOf=pts=>FAC_LV.filter(n=>pts>=n).length;
const facLv=k=>C&&!(typeof disMine==="function"&&disMine()==="quake")?facLvOf(facPts(C.v,k)):0;
const myFac=()=>Object.values((C&&C.fc)||{}).reduce((a,b)=>a+(Number(b)||0),0);
/* 시설·등대·재해에 필요한 칸만. 등록자 카드(사진 포함)는 읽지 않는다. */
function scoreBody(){const fc={},dr=C&&C.dr&&typeof C.dr.id==="string"?{id:String(C.dr.id).slice(0,40),pts:Math.max(0,Math.min(40,Number(C.dr.pts)||0))}:null;
 FAC.forEach(([k])=>{const n=Math.max(0,Math.min(1e6,Number((C.fc||{})[k])||0));if(n)fc[k]=n});
 return{n:typeof nmOf==="function"?nmOf():String(C.n||"").slice(0,20),v:C.v&&VL[C.v]?C.v:"",fc,wf:Math.max(0,Math.min(1e7,Number(C.wf)||0)),dr}}
let scoreSig="";
function pubScore(){if(!C||!XON())return Promise.resolve();const body=scoreBody(),sig=JSON.stringify(body);if(sig===scoreSig)return Promise.resolve();scoreSig=sig;return DB.doc("score/"+UID).set(body).catch(()=>{scoreSig=""})}
/* 알림은 마을 단계(vfac)를 반영한 뒤에만. 기여가 다음 단계를 넘긴 때만 올리고, 기억한 단계는 내리지 않는다. */
function facNotice(){if(!C)return;const before=C.facl||{};C.facl=C.facl||{};let ch=false;
 FAC.forEach(([k,nm])=>{const known=facSrv[C.v+"/"+k],lv=facLvOf(known!=null?known:facPts(C.v,k)),prev=before[k];if(prev!=null&&lv>prev){note("fac",VL[C.v].n+"의 "+nm+"이(가) "+lv+"단계가 되었다!");toast("🏛 "+nm+" "+lv+"단계 완성!")}if(prev==null||lv>prev){C.facl[k]=lv;ch=true}});if(ch)save()}
/* facSrv 는 서버가 확인해 준 합계, facFly 는 아직 그 합계에 안 들어간 내 기부. 화면은 둘을 더하고, 그보다 낮은 기록으로는 내리지 않는다.
   by 가 있으면 빠져 있는 양은 내 기여도(C.fc)에서 by 를 뺀 값이다. 그 값을 화면 합계에만 더해 두고, 서버에 넣은 뒤에는 0이 된다. */
let facSrv={},facFly={};
function facGap(v,k,rec){if(!rec||!rec.by||typeof rec.by!=="object"||!C||C.v!==v||!UID)return null;const mine=Number((C.fc||{})[k])||0,ack=Number(rec.by[UID])||0;return Math.max(0,mine-ack)}
function vfacApply(v,data){if(!v||!VL[v]||!data)return;Object.keys(FAC_KEY).forEach(k=>{const rec=data[k];if(!rec||typeof rec.sum!=="number")return;const id=v+"/"+k,sv=Math.max(0,Math.min(1e8,Number(rec.sum)||0)),prev=facSrv[id]||0,gap=facGap(v,k,rec);if(sv>prev)facSrv[id]=sv;
 let pend=facFly[id]||0;if(gap!=null){pend=gap;facFly[id]=gap}
 const n=gap!=null?(facSrv[id]||0)+pend:(pend&&sv>=prev+pend)?sv:(facSrv[id]||0)+pend,f=((FACD[v]=FACD[v]||{})[k]=FACD[v][k]||{sum:0,top:[]});f.sum=n})}
/* 마을 칸을 기여도 목록과 맞춘다.
   합계만 있고 by 가 없는 옛 기록은 기여도 합이 더 크면 거기까지 올리고, 이미 더 크면 그대로 둔다. 합계는 낮아지지 않는다.
   칸 자체가 없으면 기여도 목록으로 합계와 완공 단계를 만든다. 목록이 비어 있으면 칸을 만들지 않는다.
   이미 by 가 있는 칸은 다시 읽지 않는다. 여러 사람이 동시에 맞춰도 차이를 더하는 방식이 아니라 큰 값으로 맞추므로 점수가 두 배가 되지 않는다. */
let vfacReady={};
function vfacBroken(rec){return !!(rec&&typeof rec.sum==="number"&&(!(rec.by&&typeof rec.by==="object")||typeof rec.lv!=="number"))}
async function vfacEnsure(v){if(!DB||!VL[v]||typeof apiVfacRead!=="function"||typeof apiVfacAlign!=="function")return false;if(vfacReady[v])return true;
 const skip={};
 for(let i=0;i<3;i++){let data={};try{const s=await apiVfacRead(v);data=s&&s.exists?s.data()||{}:{}}catch(e){return false}
  const keys=Object.keys(FAC_KEY),broken=keys.filter(k=>vfacBroken(data[k])),missing=keys.filter(k=>{const rec=data[k];return !skip[k]&&(!rec||typeof rec.sum!=="number")});
  if(!broken.length&&!missing.length){vfacReady[v]=1;return true}
  try{await Promise.all(broken.concat(missing).map(async k=>{const tops=typeof apiVfacAll==="function"?await apiVfacAll(v,k):{};
   if(missing.indexOf(k)>=0&&!Object.keys(tops).some(u=>{const raw=tops[u];return Number(raw&&typeof raw==="object"?raw.pt:raw)>0})){skip[k]=1;return}await apiVfacAlign(v,k,tops)}))}catch(e){}}
 let left=true;try{const s=await apiVfacRead(v),data=s&&s.exists?s.data()||{}:{};left=Object.keys(FAC_KEY).some(k=>{const rec=data[k];if(vfacBroken(rec))return true;return (!rec||typeof rec.sum!=="number")&&!skip[k]})}catch(e){return false}
 if(left)return false;vfacReady[v]=1;return true}
/* 내 기여도를 서버의 기여도 란과 마을 합계에 넣는다. 마을 합계에는 아직 반영되지 않은 차이만 더하고, 완공 단계도 같이 적는다.
   요청이 실패하면 화면의 빠진 점수는 남겨 둔다. 다음에 마을을 열면 C.fc 와 by 를 다시 비교해 넣는다. */
let facSend={};
function facSettle(k,rec){if(!C||!rec||typeof rec.sum!=="number")return;const id=C.v+"/"+k,sv=Math.max(0,Math.min(1e8,Number(rec.sum)||0));if(sv>(facSrv[id]||0))facSrv[id]=sv;const gap=facGap(C.v,k,rec);if(gap!=null)facFly[id]=gap;
 const cur=((FACD[C.v]=FACD[C.v]||{})[k]=FACD[C.v][k]||{sum:0,top:[]}),n=(facSrv[id]||0)+(facFly[id]||0);if(cur.sum!==n)cur.sum=n;
 if(typeof $==="function"){if(!$("#v-fac").hidden&&typeof facView==="function")facView(true);if(!$("#v-hub").hidden&&typeof hubFac==="function")hubFac()}}
async function facCommitNow(k){const mine=Number((C.fc||{})[k])||0;if(!mine||!DB||!UID)return;
 try{await apiVfacMine(C.v,k,mine,typeof nmOf==="function"?nmOf():C.n)}catch(e){}
 if(!await vfacEnsure(C.v))return;let res=null;try{res=await apiVfacApply(C.v,k,Number((C.fc||{})[k])||0)}catch(e){return}
 if(!res||res.mode==="wait"||!res.rec||typeof res.rec.sum!=="number")return;facSettle(k,res.rec)}
function facCommit(k){if(!C||!VL[C.v]||!FAC_KEY[k])return Promise.resolve();const id=C.v+"/"+k,prev=facSend[id]||Promise.resolve(),run=prev.catch(()=>{}).then(()=>facCommitNow(k)),tracked=run.catch(()=>{});facSend[id]=tracked;return run.finally(()=>{if(facSend[id]===tracked)delete facSend[id]})}
async function facPushMine(){if(!C||!DB||!UID)return;for(const k of Object.keys(FAC_KEY)){if(Number((C.fc||{})[k])>0){try{await facCommit(k)}catch(e){}}}}
function facSeedSum(v,k){const raw=(((FACD[v]||{})[k]||{}).sum)||0;return Math.max(0,raw-(facFly[v+"/"+k]||0))}
/* light: 허브 시설 칸. sum 만. deep: 시설 탭 — 통째 읽기(+by). */
async function vfacSync(v,scoreOk,light){if(!v||!VL[v]||!XON())return;
 const read=light&&typeof apiVfacReadSums==="function"?apiVfacReadSums:apiVfacRead;
 if(typeof read!=="function")return;let data=null;try{const s=await read(v);data=s&&s.exists?s.data()||{}:{}}catch(e){return}
 vfacApply(v,data);if(light||!scoreOk)return;const miss=Object.keys(FAC_KEY).filter(k=>!(data[k]&&typeof data[k].sum==="number")&&facSeedSum(v,k)>0);
 if(miss.length){await Promise.all(miss.map(k=>apiVfacSeed(v,k,facSeedSum(v,k)).catch(()=>{})));try{const s=await apiVfacRead(v);if(s&&s.exists)vfacApply(v,s.data()||{})}catch(e){}}}
/* 상점·공방: 필요한 시설 한 칸의 sum 만 FACD 에 반영(전체 loadFac 없음). */
async function facTouchKey(k){if(!C||!VL[C.v]||!FAC_KEY[k]||!XON()||typeof apiVfacReadSum!=="function")return;
 const sum=await apiVfacReadSum(C.v,k);if(sum==null)return;const id=C.v+"/"+k;
 if(sum>(facSrv[id]||0))facSrv[id]=sum;
 const f=((FACD[C.v]=FACD[C.v]||{})[k]=FACD[C.v][k]||{sum:0,top:[]});
 f.sum=(facSrv[id]||0)+(facFly[id]||0)}
async function vfacLoadTops(v){if(!v||!VL[v]||typeof apiVfacTop!=="function")return;await Promise.all(Object.keys(FAC_KEY).map(async k=>{try{const top=await apiVfacTop(v,k);if(!top.length)return;const f=((FACD[v]=FACD[v]||{})[k]=FACD[v][k]||{sum:0,top:[]});f.top=top}catch(e){}}))}
/* 등대 합계가 없으면 score 를 한 번만 읽어 tally 로 옮긴다. 자물쇠가 있으면 다른 클라이언트는 읽지 않는다. */
async function scoreSeedOnce(){let cur=null;try{const s=await DB.doc("tally/wf").get();cur=s.exists?s.data():null}catch(e){return null}if(cur&&typeof cur.sum==="number")return cur;
 const now=Date.now();let won=false;try{const res=await DB.doc("tally/seed").transact(c=>{if(c&&(c.done||now-(Number(c.at)||0)<120000))return;return {at:now,u:UID}});won=!!(res&&res.u===UID&&Number(res.at)===now&&!res.done)}catch(e){return null}if(!won)return null;
 try{const sn=await once(DB.collection("score")),rows=(sn.docs||[]).map(d=>({id:d.id,p:d.data()||{}})),wf={sum:0,A:0,B:0,C:0,D:0,top:[]},dr={},fac={};
  rows.forEach(({id,p})=>{if(!p||!VL[p.v])return;const w=Math.max(0,Math.min(1e7,Number(p.wf)||0));if(w){wf.sum+=w;wf[p.v]=(Number(wf[p.v])||0)+w;wf.top.push({u:id,n:String(p.n||"").replace(/👑/g,"").slice(0,20),v:p.v,pt:w})}
   if(p.dr&&typeof p.dr.id==="string"){const pt=Math.max(0,Math.min(40,Number(p.dr.pts)||0));if(pt){const k=String(p.dr.id).slice(0,40);dr[k]=(dr[k]||0)+pt}}
   if(p.fc)FAC.forEach(([k])=>{const pt=Math.max(0,Math.min(1e6,Number(p.fc[k])||0));if(pt)fac[p.v+"/"+k]=(fac[p.v+"/"+k]||0)+pt})});
  wf.sum=Math.min(1e8,wf.sum);"ABCD".split("").forEach(k=>{wf[k]=Math.min(1e8,Number(wf[k])||0)});wf.top=wf.top.sort((a,b)=>b.pt-a.pt).slice(0,5);
  await DB.doc("tally/wf").set(wf);
  await Promise.all(Object.keys(dr).slice(0,12).map(id=>DB.doc("tally/dr/"+id).transact(c=>({pts:Math.max(Number(c&&c.pts)||0,Math.min(100000,dr[id]))})).catch(()=>{})));
  if(typeof apiVfacSeed==="function")await Promise.all(Object.keys(fac).map(slot=>{const p=slot.split("/");return apiVfacSeed(p[0],p[1],fac[slot]).catch(()=>{})}));
  await DB.doc("tally/seed").set({at:now,u:UID,done:1});return wf}catch(e){try{await DB.doc("tally/seed").set({at:0,u:UID})}catch(e2){}return null}}
/* 등대 합계 쓰기.
   예전: tally/wf 통째 transaction(sum·A~D·top[]를 한 번에 읽고 덮어씀) → 동시 기부 시 412 재시도.
   지금: sum·마을키만 ServerValue.increment PATCH(읽기 없음). top(상위 5)만 tally/wf/top 작은 transaction.
   화면 WFD 는 wfGive 가 먼저 올려 두고, 시설 탭·loadFac 가 서버 합계를 다시 받는다. */
function tallyWfAdd(pts,v){if(!DB||!UID||!pts||!VL[v])return;const inc=typeof apiInc==="function"?apiInc(pts):{".sv":{"increment":Math.trunc(pts)}};
 const body={sum:inc};body[v]=inc;DB.doc("tally/wf").patch(body).catch(()=>{});
 const nm=String(typeof nmOf==="function"?nmOf():C&&C.n||"").replace(/👑/g,"").slice(0,20),mePt=Math.min(1e7,Number(C&&C.wf)||0);
 DB.doc("tally/wf/top").transact(cur=>{const top=(Array.isArray(cur)?cur:[]).filter(t=>t&&t.u!==UID);top.push({u:UID,n:nm,v,pt:mePt});return top.sort((a,b)=>b.pt-a.pt).slice(0,5)}).catch(()=>{})}
/* 진압 합계 쓰기.
   예전: tally/dr/{id} 통째 transaction으로 pts 가산(+1e5 클램프). 재해 live 와 겹치면 읽기·쓰기·재시도 부하.
   지금: pts 만 apiInc PATCH. 클램프는 없음(목표는 DIS_GOAL 근처에서 쓰기가 잦지, 1e5 는 사실상 안전장치).
   진행도 화면은 로컬 DRP + live/폴링이 그대로 담당. */
function tallyDr(id,add){if(!DB||!id||!add)return;const n=Math.trunc(Number(add)||0);if(!n)return;
 const inc=typeof apiInc==="function"?apiInc(n):{".sv":{"increment":n}};DB.doc("tally/dr/"+String(id).slice(0,40)).patch({pts:inc}).catch(()=>{})}
function wfPack(wf){return wf&&typeof wf.sum==="number"?{sum:Number(wf.sum)||0,v:{A:Number(wf.A)||0,B:Number(wf.B)||0,C:Number(wf.C)||0,D:Number(wf.D)||0},top:Array.isArray(wf.top)?wf.top:[]}:null}
/* 등대 합계는 시설과 같이 loadFac 안에서만 받는다. 실시간 연결·상시 폴링은 쓰지 않는다.
   이미 화면에 있는 합계보다 작은 값은 무시한다. 방금 기부한 점수가 서버에 닿기 전에 덮이지 않게 한다. */
async function tallyLoad(){let wf=null;try{const s=await DB.doc("tally/wf").get();wf=s.exists?s.data():null}catch(e){}
 if(!wf||typeof wf.sum!=="number"){await scoreSeedOnce();try{const s=await DB.doc("tally/wf").get();wf=s.exists?s.data():null}catch(e){}}
 const d=wfPack(wf);if(d)wfApply(d);
 const x=typeof disInfo==="function"?disInfo(disSlot(Date.now())):null;if(!x)return;
 try{const s=await DB.doc("tally/dr/"+x.id).get(),p=s.exists?s.data():null;if(p&&p.pts)DRP[x.id]=Math.max(DRP[x.id]||0,Number(p.pts)||0)}catch(e){}}
async function loadFac(force){if(!C||!XON())return;if(force)facForce=true;if(facBusy){facAgain=true;return}facBusy=true;
 /* 시설 탭이 열려 있으면 deep(by 포함). 허브·상점·공방은 light(sum 만). */
 const deep=typeof $==="function"&&$("#v-fac")&&!$("#v-fac").hidden;
 try{do{facAgain=false;const need=!!facForce||!facFresh();facForce=false;
  await pubScore();
  if(deep)await vfacEnsure(C.v);
  if(need)await vfacSync(C.v,false,!deep);
  await facPushMine();if(need)await tallyLoad();facNotice();
  if(need||!facAt||facVill!==C.v){facAt=Date.now();facVill=C.v}}while(facAgain)}finally{facBusy=false}}
/* 허브 시설 칸이 접혀 있으면 vfac·tally 를 받지 않는다. 펼치거나 시설 탭에서 loadFac. 상점·공방은 facTouchKey. */
function facHubOpen(){const box=$("#hfa");return !!(box&&!box.hidden)}
function facFold(open){const b=$("#hfatog"),box=$("#hfa");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_faopen",open?"1":"0")}catch(e){}
 if(open)loadFac(true).then(()=>{if(!$("#v-hub").hidden&&facHubOpen())hubFac()})}
function hubFac(){const box=$("#hfa");if(!box||!C||box.hidden)return;box.innerHTML="";if(!XON()){box.appendChild(elT("p","hint","서버에 연결되어야 마을 시설을 지을 수 있다."));return}box.appendChild(wfTile());
 const stopped=facQuake(),g=elT("div","fac-grid");FAC.forEach(([k,nm])=>{const pts=facPts(C.v,k),lv=facLvOf(pts),nx=FAC_LV[lv],pv=lv?FAC_LV[lv-1]:0,can=lv&&!facUsed(k)&&FAC_USE[k]&&!stopped,w=elT("button","fac-tile"+(can?" ready":""));w.type="button";
  const bar=elT("div","bar"),f=elT("i");f.style.width=(nx?Math.min(100,(pts-pv)/(nx-pv)*100):100)+"%";bar.appendChild(f);w.append(elT("b","",nm),elT("small","",lv+"단계"+(stopped&&lv?" · 지진으로 멈춤":can?" · 이용 가능":"")),bar);w.onclick=()=>facView();g.appendChild(w)});box.appendChild(g);
 const r=facReady();box.appendChild(elT("p","hint",(stopped?"지진이 마을을 흔드는 동안 시설 이용이 멈춘다. 진압되면 바로 다시 쓸 수 있다. ":"")+(r?"오늘 이용할 수 있는 시설 "+r+"곳 · ":"")+"누르면 기부하고 이용할 수 있다."));updNav()}
function facView(keep){if(!keep){show("fac");if(typeof disPullNow==="function")disPullNow(false);$("#fm2").textContent="";loadFac(true).then(()=>vfacLoadTops(C.v)).then(()=>{if(!$("#v-fac").hidden)facView(true)})}const box=$("#fl3");box.innerHTML="";const v=C.v;
 box.appendChild(elT("p","x-cd",VL[v].n+" 주민 시설 · 내 기여 "+myFac()+"점 · 보유 골드 "+(C.gd||0)+" · 마력석 "+((C.inv||{}).mana||0)));if(facQuake())box.appendChild(elT("p","hint","지진이 마을을 흔들고 있다. 진압되면 바로, 진압되지 않아도 이 구간이 끝나면(최대 여섯 시간) 시설을 다시 쓸 수 있다."));box.appendChild(wfCard());box.appendChild(elT("h2","",VL[v].n+" 시설"));
 FAC.forEach(([k,nm,ds,ef])=>{const pts=facPts(v,k),lv=facLvOf(pts),nx=FAC_LV[lv],pv=lv?FAC_LV[lv-1]:0,c=elT("div","card");c.style.marginTop="10px";
  const top=elT("div","");top.style.cssText="display:flex;justify-content:space-between;align-items:baseline;gap:8px";top.append(elT("h2","",nm),elT("b","",lv+" / "+FAC_LV.length+"단계"));c.append(top,elT("p","hint",ds));
  c.appendChild(elT("p","","지금 효과: "+(lv?ef(lv):"아직 없음")+(nx?" → 다음 단계: "+ef(lv+1):"")));
  const bar=elT("div","bar"),f=elT("i");f.style.width=(nx?Math.min(100,(pts-pv)/(nx-pv)*100):100)+"%";f.style.background="linear-gradient(90deg,#2e5a6b,#6fc1d1)";bar.appendChild(f);c.append(bar,elT("p","hint",nx?"마을 기여 "+pts+" / "+nx+" (다음 단계까지 "+(nx-pts)+")":"최고 단계에 도달했다. (마을 기여 "+pts+")"));
  const row=elT("div","row");row.style.marginTop="6px";
  [[50,"골드 50"],[200,"골드 200"],[500,"골드 500"]].forEach(([g,lab])=>{const b=elT("button","chip",lab);b.type="button";b.disabled=(C.gd||0)<g;b.onclick=()=>facGive(k,g,0);row.appendChild(b)});
  const sb=elT("button","chip","마력석 1 (+"+FAC_STONE+")");sb.type="button";sb.disabled=((C.inv||{}).mana||0)<1;sb.onclick=()=>facGive(k,0,1);row.appendChild(sb);c.appendChild(row);
  const tp=((FACD[v]||{})[k]||{}).top||[];if(tp.length){const ol=elT("ol","boss-rank");tp.slice().sort((a,b)=>b.pt-a.pt).slice(0,5).forEach(t=>ol.appendChild(elT("li",t.u===UID?"me":"",cn(t.u,t.n)+" · "+t.pt)));c.appendChild(ol)}
  if(v===C.v&&FAC_USE[k]){const used=facUsed(k),stopped=facQuake()&&lv>0,u=elT("button","btn"+(lv&&!used&&!stopped?"":" g"),!lv?"1단계가 되면 이용할 수 있다":stopped?"지진 중 · 진압되거나 구간이 끝나면 이용할 수 있다":(used?"오늘 이용 완료 · ":"시설 이용 · ")+FAC_USE[k][0](lv));u.type="button";u.disabled=!lv||used||stopped;u.style.marginTop="8px";u.onclick=()=>facUse(k);c.appendChild(u)}
  c.appendChild(elT("p","boss-info","내 기여 "+((C.fc||{})[k]||0)+"점"));box.appendChild(c)});
 box.appendChild(elT("p","boss-info","골드 1 = 1점, 마력석 1개 = "+FAC_STONE+"점. 기부 10점마다 마을 경쟁 점수 1점도 함께 오른다. 시설 효과는 그 마을 주민에게만 적용된다."))}
function facGive(k,g,st){const pts=g+st*FAC_STONE,m=$("#fm2");if(g&&(C.gd||0)<g)return;if(st&&((C.inv||{}).mana||0)<st)return;
 /* save() 지연 PATCH 대신 즉시 apiAccountWrite — 다른 행동의 sync/옛 body 가 골드·기여를 되돌리지 않게.
    골드는 increment(겹침 안전). 가방·기여·통계는 절대값. */
 const fields={},inc={};C.gd=(C.gd||0)-g;if(g)inc.gd=-g;
 if(st){C.inv=C.inv||{};C.inv.mana=(C.inv.mana||0)-st;fields["inv/mana"]=C.inv.mana}
 C.fc=C.fc||{};C.fc[k]=(Number(C.fc[k])||0)+pts;fields["fc/"+k]=C.fc[k];
 titleState();C.stats=C.stats||{};C.stats.facGive=(C.stats.facGive||0)+pts;fields["stats/facGive"]=C.stats.facGive;
 guardAdd(Math.floor(pts/10));
 if(typeof apiAccountWrite==="function")apiAccountWrite(fields,Object.keys(inc).length?inc:null).catch(()=>{try{save()}catch(e){}});else save();
 checkTitles();
 const id=C.v+"/"+k,f=((FACD[C.v]=FACD[C.v]||{})[k]=FACD[C.v][k]||{sum:0,top:[]});const b0=facLvOf(f.sum),had=facFly[id]||0;facFly[id]=had+pts;const base=facSrv[id]!=null?facSrv[id]:Math.max(0,(f.sum||0)-had);f.sum=base+facFly[id];const me0=f.top.find(t=>t.u===UID);if(me0)me0.pt+=pts;else f.top.push({u:UID,n:C.n,pt:pts});
 const nm=FAC.find(x=>x[0]===k)[1],a0=facLvOf(f.sum);if(m){m.style.color="var(--mu)";m.textContent=nm+"에 "+pts+"점을 기여했다."+(a0>b0?" "+nm+"이(가) "+a0+"단계가 되었다!":"")}if(a0>b0){C.facl=C.facl||{};C.facl[k]=a0;note("fac",VL[C.v].n+"의 "+nm+"이(가) "+a0+"단계가 되었다!");toast("🏛 "+nm+" "+a0+"단계 완성!");if(typeof apiAccountWrite==="function")apiAccountWrite({["facl/"+k]:a0}).catch(()=>{try{save()}catch(e){}});else save()}pubScore();facCommit(k).catch(()=>{});facView(true);if(!$("#v-hub").hidden)hubFac()}
var WFD={sum:0,v:{},top:[]};
function wfLvOf(d){let l=0;for(const T of WF_LV){if(d.sum<T||!Object.keys(VL).every(k=>(d.v[k]||0)>=T*WF_SHARE))break;l++}return l}
/* 합계를 아직 안 받았으면 캐릭터에 기억해 둔 단계(C.wfl)만 쓴다. 전투력·경험치 보너스도 이 값을 본다. */
const wfLv=()=>{const live=wfLvOf(WFD);return Number(WFD&&WFD.sum)>0?live:Math.max(live,Number(C&&C.wfl)||0)};
function wfApply(d){if(!d||!(Number(d.sum)>=0))return false;if(Number(d.sum)<(Number(WFD&&WFD.sum)||0))return false;const b=C?C.wfl:null,l=wfLvOf(d);WFD=d;if(!C)return true;if(b==null){C.wfl=l;save();return true}if(l>b){wfUp(l);C.wfl=l}else if(l!==b){C.wfl=l;save()}return true}
function wfUp(l){if(l>=WF_LV.length&&(Number(C.wf)||0)>0)C.wfDone=1;note("fac","🗼 희망의 등대가 "+l+"단계가 되었다! 모든 마을에 새 빛: "+WF_EFF[l-1]);toast("🗼 희망의 등대 "+l+"단계! "+WF_EFF[l-1]);ding();save();checkTitles()}
// 다음 단계까지 모자란 것: 전체 점수, 그리고 기준에 못 미친 마을
function wfNeed(){const l=wfLv(),T=WF_LV[l];if(!T)return null;return{T,left:Math.max(0,T-WFD.sum),low:Object.keys(VL).filter(k=>(WFD.v[k]||0)<T*WF_SHARE)}}
function wfTile(){const has=Number(WFD.sum)>0,l=wfLv(),n=has?wfNeed():null,pv=l?WF_LV[l-1]:0,w=elT("button","fac-tile wf-tile"+(wfReady()?" ready":""));w.type="button";const bar=elT("div","bar"),f=elT("i");
 f.style.width=(n?Math.min(100,(WFD.sum-pv)/(n.T-pv)*100):has?100:0)+"%";bar.appendChild(f);
 const sub=has?(n?WFD.sum+" / "+n.T+(n.low.length?" · 힘이 모자란 마을: "+n.low.map(k=>VL[k].n).join(", "):""):"완공! 모든 마을을 비추고 있다"+(wfReady()?" · 등대의 빛 받기 가능":"")):(l?"기억된 단계 · 자세한 합계는 시설에서":"시설에서 합계를 확인할 수 있다");
 w.append(elT("b","","🗼 희망의 등대 · 네 마을 공동 "+l+"단계"),elT("small","",sub),bar);w.onclick=()=>facView();return w}
const wfReady=()=>!!C&&wfLv()>=4&&C.wfu!==today();
function wfCard(){const c=elT("div","card wf-card"),l=wfLv(),n=wfNeed(),pv=l?WF_LV[l-1]:0;
 const top=elT("div","");top.style.cssText="display:flex;justify-content:space-between;align-items:baseline;gap:8px";top.append(elT("h2","","🗼 희망의 등대"),elT("b","",l+" / "+WF_LV.length+"단계"));
 c.append(top,elT("p","hint","A·B·C·D 네 마을이 함께 짓는 단 하나의 등대. 효과는 마을과 상관없이 모든 마법소녀에게 비친다. 단계가 오르려면 전체 점수와 함께 네 마을 각각이 기준의 "+WF_SHARE*100+"% 이상을 보태야 한다."));
 const bar=elT("div","bar"),f=elT("i");f.style.width=(n?Math.min(100,(WFD.sum-pv)/(n.T-pv)*100):100)+"%";bar.appendChild(f);c.append(bar,elT("p","hint",n?"전체 "+WFD.sum+" / "+n.T+" (다음 단계까지 "+n.left+")":"완공되었다. (전체 "+WFD.sum+")"));
 const vg=elT("div","wf-vil");Object.keys(VL).forEach(k=>{const have=WFD.v[k]||0,need=n?Math.ceil(n.T*WF_SHARE):0,ok=!n||have>=need,d=elT("div",(ok?"ok":"low")+(k===C.v?" me":""));
  const b2=elT("div","bar"),f2=elT("i");f2.style.width=(need?Math.min(100,have/need*100):100)+"%";b2.appendChild(f2);d.append(elT("b","",VL[k].n+(k===C.v?" (우리)":"")),elT("div","",String(have)),elT("small","",ok?"✓ 충분":"최소 "+need),b2);vg.appendChild(d)});c.appendChild(vg);
 const ul=elT("ol","wf-eff");WF_EFF.forEach((e,i)=>ul.appendChild(elT("li",i<l?"on":"",(i+1)+"단계: "+e+(i<l?" ✓":""))));c.appendChild(ul);
 const row=elT("div","row");row.style.marginTop="8px";[[100,"골드 100"],[500,"골드 500"],[1000,"골드 1000"]].forEach(([g,lab])=>{const b=elT("button","chip",lab);b.type="button";b.disabled=(C.gd||0)<g;b.onclick=()=>wfGive(g,0);row.appendChild(b)});
 const sb=elT("button","chip","마력석 1 (+"+WF_STONE+")");sb.type="button";sb.disabled=((C.inv||{}).mana||0)<1;sb.onclick=()=>wfGive(0,1);row.appendChild(sb);c.appendChild(row);
 if(l>=4){const u=elT("button","btn"+(wfReady()?"":" g"),wfReady()?"등대의 빛 받기 (절망도 -"+WF_LIGHT.dz+", 마력석 +"+WF_LIGHT.m+")":"오늘은 이미 등대의 빛을 받았다");u.type="button";u.disabled=!wfReady()||!!C.fall;u.onclick=wfLight;c.appendChild(u)}
 const tp=WFD.top.slice().sort((a,b)=>b.pt-a.pt).slice(0,5);if(tp.length){const ol=elT("ol","boss-rank");tp.forEach(t=>ol.appendChild(elT("li",t.u===UID?"me":"",cn(t.u,t.n)+" ("+((VL[t.v]||{}).n||"")+") · "+t.pt)));c.appendChild(ol)}
 c.appendChild(elT("p","boss-info","내 기여 "+(Number(C.wf)||0)+"점 · 골드 1 = 1점, 마력석 1개 = "+WF_STONE+"점. 기부 10점마다 마을 경쟁 점수 1점도 함께 오른다."));return c}
function wfGive(g,st){const pts=g+st*WF_STONE,m=$("#fm2");if(g&&(C.gd||0)<g)return;if(st&&((C.inv||{}).mana||0)<st)return;const b0=wfLv();
 const fields={},inc={};C.gd=(C.gd||0)-g;if(g)inc.gd=-g;
 if(st){C.inv=C.inv||{};C.inv.mana=(C.inv.mana||0)-st;fields["inv/mana"]=C.inv.mana}
 C.wf=(Number(C.wf)||0)+pts;fields.wf=C.wf;titleState();C.stats=C.stats||{};C.stats.wfGive=(C.stats.wfGive||0)+pts;fields["stats/wfGive"]=C.stats.wfGive;
 guardAdd(Math.floor(pts/10));
 WFD.sum+=pts;WFD.v[C.v]=(WFD.v[C.v]||0)+pts;const me0=WFD.top.find(t=>t.u===UID);if(me0)me0.pt+=pts;else WFD.top.push({u:UID,n:C.n,v:C.v,pt:pts});
 const a0=wfLv();C.wfl=a0;fields.wfl=a0;if(a0>b0)wfUp(a0);
 if(typeof apiAccountWrite==="function")apiAccountWrite(fields,Object.keys(inc).length?inc:null).catch(()=>{try{save()}catch(e){}});else save();
 checkTitles();if(m){m.style.color="var(--mu)";m.textContent="희망의 등대에 "+pts+"점을 보탰다."+(a0>b0?" 등대가 "+a0+"단계가 되었다!":"")}pubScore();tallyWfAdd(pts,C.v);facView(true);if(!$("#v-hub").hidden)hubFac()}
const wfLightWhy={
 used:"오늘은 이미 등대의 빛을 받았다.",fall:"타락한 동안에는 등대의 빛이 닿지 않는다.",
 lv:"등대가 4단계에 이르면 빛을 받을 수 있다.",acc:"계정을 찾지 못했다.",
 bad:"요청이 올바르지 않다.",dup:"이미 처리된 요청이다.",err:"서버에서 빛을 주지 못했다.",
 offline:"온라인에서만 등대의 빛을 받을 수 있다."
};
let wfLightBusy=false;
/* 등대의 빛: wflight/go → Functions 지급(절망·마력석·wfu). 로딩: loadingShow. */
async function wfLight(){
 if(wfLightBusy||!wfReady()||C.fall)return;
 if(typeof LOCAL!=="undefined"&&LOCAL){
  const d=today(),y=new Date();y.setDate(y.getDate()-1);const yest=ymd(y);C.stats=C.stats||{};
  const prev=C.stats.wfLightDay,streak=(prev===yest?(Number(C.stats.wfLightStreak)||0):0)+1;
  C.stats.wfLightDay=d;C.stats.wfLightStreak=streak;C.stats.wfLightMax=Math.max(Number(C.stats.wfLightMax)||0,streak);
  C.wfu=d;gain(0,-WF_LIGHT.dz);giveRw({m:WF_LIGHT.m});titleState();save();checkTitles();
  const m0=$("#fm2");if(m0){m0.style.color="var(--mu)";m0.textContent="등대의 따뜻한 빛을 받았다. 절망도 -"+WF_LIGHT.dz+", 마력석 +"+WF_LIGHT.m+"."}
  facView(true);return
 }
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){toast(wfLightWhy.offline);return}
 wfLightBusy=true;
 try{if(typeof loadingShow==="function")loadingShow("등대의 불빛을 받는 중...")}catch(e){}
 const reqId="w"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
 const path="wflight/go/"+AUTH.uid+"/"+reqId;
 let doneMsg="",failMsg="",accTs=0;
 try{
  await DB.doc(path).set({ts:Date.now()});
  const res=await facWait(path,25000);
  if(!res||!res.done)failMsg="서버 응답이 늦다. 잠시 뒤 다시 시도해 보자.";
  else if(res.why==="dup")failMsg=wfLightWhy.dup;
  else if(!res.ok)failMsg=wfLightWhy[res.why]||wfLightWhy.err;
  else{
   accTs=Math.floor(Number(res.accTs)||0);
   const drop=Math.max(0,Math.floor(Number(res.dzDrop)||0)),mana=Math.max(0,Math.floor(Number(res.mana)||WF_LIGHT.m));
   /* 거울: sync 전 UI. 권위는 서버(wfu·dz·inv·stats). */
   if(res.day)C.wfu=String(res.day);
   if(res.dz!=null)C.dz=Math.max(0,Math.min(100,Number(res.dz)||0));
   C.inv=C.inv||{};C.inv.mana=(Math.max(0,Math.floor(Number(C.inv.mana)||0))+mana);
   C.stats=C.stats||{};
   if(res.day)C.stats.wfLightDay=String(res.day);
   if(res.streak!=null)C.stats.wfLightStreak=Math.max(0,Math.floor(Number(res.streak)||0));
   if(C.stats.wfLightMax!=null||res.streak!=null)C.stats.wfLightMax=Math.max(Number(C.stats.wfLightMax)||0,Number(C.stats.wfLightStreak)||0);
   try{if(typeof accBase!=="undefined"&&accBase){accBase.wfu=C.wfu;accBase.dz=C.dz;accBase.inv=accBase.inv||{};accBase.inv.mana=C.inv.mana;accBase.stats=accBase.stats||{};accBase.stats.wfLightDay=C.stats.wfLightDay;accBase.stats.wfLightStreak=C.stats.wfLightStreak;accBase.stats.wfLightMax=C.stats.wfLightMax}}catch(e){}
   titleState();
   doneMsg="등대의 따뜻한 빛을 받았다. 절망도 -"+(drop||WF_LIGHT.dz)+", 마력석 +"+mana+".";
  }
 }catch(e){failMsg=wfLightWhy.err}
 finally{
  wfLightBusy=false;
  try{if(typeof loadingHide==="function")loadingHide()}catch(e){}
  const m=$("#fm2");
  if(doneMsg){if(m){m.style.color="var(--mu)";m.textContent=doneMsg}toast("🗼 "+doneMsg)}
  else if(failMsg){if(m){m.style.color="var(--bad)";m.textContent=failMsg}toast(failMsg)}
  try{facView(true)}catch(e){}
  if(doneMsg&&typeof accSyncAfterServer==="function"){try{await accSyncAfterServer(accTs,()=>{try{checkTitles()}catch(e){};try{facView(true)}catch(e){}})}catch(e){}}
  else if(doneMsg){try{checkTitles()}catch(e){}}
 }
}
if($("#hfatog")){$("#hfatog").onclick=()=>facFold($("#hfa").hidden);(()=>{let v="1";try{v=localStorage.getItem("mgr_faopen")||"1"}catch(e){}if(v==="0")facFold(false)})()}
