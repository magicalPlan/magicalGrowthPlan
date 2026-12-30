/* 몬스터 웨이브. main.js 다음에 불러야 한다. 하루 두 번, 30분 동안 함께 막는 전투.
   진행 중인지와 남은 시간은 시각으로 계산한다.
   전장 화면이 열려 있고 웨이브가 진행 중일 때만 참가자 목록에 연결한다. 처음 한 번 전체를 받고, 이후에는 바뀐 사람만 반영한다.
   화면을 벗어나거나 웨이브가 끝나면 연결을 닫는다. 연결이 거절되면 POLL_HUB 마다 다시 묻되, 같으면 본문은 받지 않는다.
   끝난 뒤 보상과, 진행 중이 아닐 때의 결과는 목록을 한 번만 읽는다. */
/* 등록자 전투력 1위. 공개 카드 한 명만 읽는다. 자기 전투력은 보지 않는다. */
let wvTopN=null,wvTopP=null;
function wvTopAsk(){if(wvTopN!=null||wvTopP||typeof plTop!=="function")return;wvTopP=plTop().then(t=>{wvTopP=null;if(!t)return;wvTopN=Math.max(0,Number(t.pw)||0);if(typeof $==="function"&&!$("#v-wave").hidden)wvDraw()},()=>{wvTopP=null})}
async function wvTopPw(){if(typeof plTop!=="function")return wvTopN;try{const t=await plTop();if(t)wvTopN=Math.max(0,Number(t.pw)||0)}catch(e){}return wvTopN}
const wvBaseNow = () => Math.max(WV_HP,Math.round(Math.max(0,Number(wvTopN)||0)*WV_K));
const wvHasB0 = L => (L||[]).some(v=>v&&v.u&&Number(v.b0)>0);

const wvBase = () => {
   const L = (WVL||[]).filter(v => v && v.u);
   if (!L.length) return wvBaseNow();
   const f = L.slice().sort( (a,b) => (Number(a.t0||a.ts)||0) - (Number(b.t0||b.ts)||0)) [0];
   return Number(f.b0) > 0 ? Number(f.b0) : WV_HP
};

const wvHp = n => Math.round( wvBase() * Math.pow(WV_GROW, n - 1) );
const wvTotal = n => { 
   let t=0;
   for (let i=1; i<=n; i++) t+=wvHp(i);
   return t
};


// t 시각 기준 현재(또는 가장 최근) 웨이브와 다음 웨이브
function wvAt (t) {
   const k = new Date(t + 9 * 3600000), day = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() ) - 9 * 3600000, list=[];
   for ( const dd of [-1,0,1] ) WV_HOURS.forEach(h => {
      const T0 = day + dd * 864e5 + h * 3600000, d = new Date(T0 + 9 * 3600000);
      list.push({ id:"wave-" + d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2 , "0") + String(d.getUTCDate()).padStart(2 , "0") + "-" + h, T0, T1:T0+WV_LEN,h

      }
   )});
   list.sort( (a,b) => a.T0-b.T0);
   return{cur: list.filter(w => w.T0 <= t).pop(), next:list.find( w => w.T0 > t)
   }
}

// 피해 합으로 몇 웨이브를 막았는지, 지금 웨이브의 남은 HP
function wvState (sum) {
   let n = 0, acc = 0;
   while( n < WV_N && sum >= acc + wvHp(n+1) ) {
      acc += wvHp(n+1);
      n++
   }
   return{ cleared:n, cur:Math.min(WV_N,n+1), hp:n >= WV_N ? 0 : wvHp(n+1) - (sum-acc), mx:n >= WV_N ? wvHp(WV_N) : wvHp(n+1) }
}

let WVL=[],wvT=0,wvBusy=false,wvListId="",unWv=null,wvWatchId="",wvGen=0,wvReady=false;
function wvWatchStop(){if(!unWv&&!wvWatchId)return;wvGen++;wvWatchId="";wvReady=false;if(unWv){try{unWv()}catch(e){}unWv=null}}
function wvWatchStart(w){if(!w||!DB||typeof XON!=="function"||!XON())return;if(unWv&&wvWatchId===w.id)return;wvWatchStop();const id=w.id,gen=++wvGen;wvWatchId=id;if(wvListId!==id){WVL=[];wvListId=""}
 unWv=DB.collection("wboss/"+id).live().onSnapshot(sn=>{if(gen!==wvGen)return;WVL=(sn.docs||[]).map(d=>d.data()).filter(v=>v&&v.u);wvListId=id;wvReady=true;if(typeof $==="function"&&!$("#v-wave").hidden)wvDraw()},()=>{},POLL_HUB)}
async function loadWave(w,force){if(!w||!XON()||wvBusy)return;if(wvReady&&wvWatchId===w.id)return;if(!force&&Date.now()-wvT<5000)return;wvBusy=true;wvT=Date.now();try{const s=await once(DB.collection("wboss/"+w.id));if(wvWatchId===w.id&&wvReady)return;WVL=s.docs.map(d=>d.data()).filter(v=>v&&v.u);wvListId=w.id;wvReady=true;if(typeof $==="function"&&!$("#v-wave").hidden)wvDraw()}catch(e){}finally{wvBusy=false}}
const wvSum=()=>WVL.reduce((a,v)=>a+(Number(v.d)||0),0);
/* 공격 잠금: 쿨 검사와 C.wva 기록 사이에 await loadWave 가 있어, 예전에는 연타가 둘 다 통과했다.
   누르면 바로 wvAtkBusy·C.wva 를 올려 두 번째 입력을 막는다.
   쓰기 전 실패(목록 없음·이미 클리어)만 쿨을 되돌리고, DB set 실패·await 중 sync 로 wva 가
   덮여도 쿨은 유지한다(알림→save→accSyncIfNewer / 백그라운드 abort 로 이중 타격 나던 경로). */
let wvAtkBusy=false;
async function wvAttack(){const {cur:w}=wvAt(Date.now()),m=$("#wvm"),now=Date.now();if(!w||now>=w.T1||wvAtkBusy)return;
 if(C.fall||C.dz>=90){m.style.color="var(--bad)";m.textContent=C.fall?"타락한 동안에는 싸울 수 없다.":"절망도가 너무 높아 싸울 수 없다.";return}
 if(now-(C.wva||0)<WV_CD)return;wvAtkBusy=true;const prevWa=C.wva||0;C.wva=now;let holdCd=true;wvDraw();
 try{if(!(wvListId===w.id&&wvReady))await loadWave(w,true);
  /* await 중 note/save sync 가 C 를 갈아끼워도 이번 공격 쿨은 유지 */
  C.wva=Math.max(Number(C.wva)||0,now);
  if(wvListId!==w.id){m.style.color="var(--bad)";m.textContent="전장 기록을 불러오지 못했다. 잠시 뒤에 다시 시도해 보자.";C.wva=prevWa;holdCd=false;return}
  if(!wvHasB0(WVL)){const top=await wvTopPw();C.wva=Math.max(Number(C.wva)||0,now);if(top==null){m.style.color="var(--bad)";m.textContent="등록자 최고 전투력을 확인하지 못했다. 잠시 뒤에 다시 시도해 보자.";C.wva=prevWa;holdCd=false;return}}
  const st=wvState(wvSum());if(st.cleared>=WV_N){m.style.color="var(--mu)";m.textContent="모든 웨이브를 막아 냈다!";C.wva=prevWa;holdCd=false;return}
  const mine=WVL.find(v=>v.u===UID)||{},fire=typeof armedSk==="function"&&armedSk("fire"),fireSk=fire?(typeof DMG_FIRE_SKILL_MUL==="number"?DMG_FIRE_SKILL_MUL:2):1;
  /* 불 속성 패시브(+10%)는 보스 레이드만(AT·calcBossDamage). 웨이브는 홍련의 일격(fireSk)만. */
  const d=Math.max(1,Math.round(pw()*(1.5+Math.random())*((VL[C.v]||{}).bd||1)*(1+(typeof petEff==="function"?petEff("wave"):0))*fireSk));
  const b0=Number(mine.b0)||wvBase(),t0=Number(mine.t0)||now;
  /* set 이 클라이언트에선 실패해도 서버엔 들어갔을 수 있다(탭 숨김·abort). 쿨을 되돌리면 이중 타격. */
  try{await DB.doc("wboss/"+w.id+"/"+UID).set({u:UID,n:nmOf(),d:(Number(mine.d)||0)+d,p:pw(),c:(Number(mine.c)||0)+1,ts:now,t0,b0})}catch(e){C.wva=Math.max(Number(C.wva)||0,now);m.style.color="var(--bad)";m.textContent="공격하지 못했다. 잠시 뒤에 다시 시도해 보자.";return}
  C.wva=Math.max(Number(C.wva)||0,now);
  if(fire)useSk("fire");C.wvj=keepIds(C.wvj,w.id);C.gd=(C.gd||0)+WV_HIT;titleState();C.stats.waveHits=(C.stats.waveHits||0)+1;save();
  const i=WVL.findIndex(v=>v.u===UID);const rec={u:UID,n:nmOf(),d:(Number(mine.d)||0)+d,p:pw(),c:(Number(mine.c)||0)+1,ts:now,t0,b0};if(i>=0)WVL[i]=rec;else WVL.push(rec);
  const st2=wvState(wvSum());
  /* if(st2.cleared>st.cleared&&typeof hmAdd==="function")hmAdd("wave",st2.cleared-st.cleared); */ /* [임시] 하모시온 집계 · 몬스터 웨이브 클리어 · 2026-12-28 삭제 (js/crystal/harmotion.js) */
  m.style.color="var(--mu)";m.textContent=st2.cur+"웨이브 「"+WV_NAMES[st2.cur-1]+"」에 "+d+"의 피해"+(fire?" (홍련의 일격!)":"")+"! (골드 +"+WV_HIT+")"+(st2.cleared>st.cleared?" "+st2.cleared+"웨이브를 막아 냈다!":"")}
 finally{if(holdCd)C.wva=Math.max(Number(C.wva)||0,now);wvAtkBusy=false;wvDraw()}}
// 끝난 웨이브의 보상: 참가자 모두 막아 낸 웨이브 수만큼, 피해 1위는 마력석 2개 추가.
async function wvClaim(){if(!C||!XON())return;const {cur:w}=wvAt(Date.now());if(!w||Date.now()<w.T1||!(C.wvj&&C.wvj[w.id])||(C.wvc&&C.wvc[w.id]))return;
 if(!(wvListId===w.id&&wvReady))await loadWave(w,true);if(wvListId!==w.id)return;const list=WVL.slice(),st=wvState(list.reduce((a,v)=>a+(Number(v.d)||0),0)),top=list.slice().sort((a,b)=>(b.d||0)-(a.d||0))[0],mvp=!!top&&top.u===UID;if(C.wvc&&C.wvc[w.id])return;C.wvc=keepIds(C.wvc,w.id);
 const r={g:WV_RW.g*st.cleared,m:Math.floor(st.cleared/WV_RW.mEvery)+(mvp?WV_RW.mvp:0)};giveRw(r);if(st.cleared)gain(WV_RW.ex*st.cleared,0);titleState();C.stats.waveBest=Math.max(C.stats.waveBest||0,st.cleared);if(st.cleared>=WV_N)C.stats.waveFull=(C.stats.waveFull||0)+1;
 const endT="몬스터 웨이브 종료: "+st.cleared+" / "+WV_N+"웨이브를 막아 냈다. 보상 "+(rwTxt(r)||"없음")+(st.cleared?", 경험치 "+WV_RW.ex*st.cleared:"")+(mvp?" (피해 1위!)":"");
 const ok=typeof note==="function"&&note("wave",endT,"","wave:end:"+w.id);if(ok)toast("⚔ 몬스터 웨이브 종료 · "+st.cleared+"웨이브 방어 · "+(rwTxt(r)||"보상 없음"));else save();checkTitles()}
/* 알림: 시작 10분 전·시작. C.wvn* 만으로는 sync 시 다시 울 수 있어 note id 로도 막는다. */
const wvToastTold={};
function wvAlert(){if(!C||!XON())return;const now=Date.now(),{cur,next}=wvAt(now);
 if(next&&next.T0-now<=600000&&C.wvn1!==next.id){C.wvn1=next.id;const tid="wave:soon:"+next.id;if(!wvToastTold[tid]){wvToastTold[tid]=1;toast("⚔ 10분 뒤 몬스터 웨이브가 몰려온다! ("+String(next.h).padStart(2,"0")+":00)")}save()}
 if(cur&&now<cur.T1&&C.wvn2!==cur.id){C.wvn2=cur.id;const t="⚔ 몬스터 웨이브가 시작되었다! 30분 동안 함께 막아 내자.",ok=typeof note==="function"&&note("wave",t,"","wave:open:"+cur.id);
  if(ok){toast(t,waveView);ding()}else save()}}
function wvTxt(ms){const t=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return h?h+"시간 "+m+"분":m+":"+String(s).padStart(2,"0")}
function hubWave(){const box=$("#hwv");if(!box||!C)return;box.innerHTML="";if(!XON()){box.appendChild(elT("p","hint","서버에 연결되어야 참가할 수 있다."));return}
 const now=Date.now(),{cur,next}=wvAt(now),live=cur&&now<cur.T1,w=elT("div","dq wv"+(live?" done":"")),cp=elT("div","dq-copy");
 if(live)cp.append(elT("b","","⚔ 몬스터 웨이브 진행 중"),elT("small","","남은 시간 "+wvTxt(cur.T1-now)+" · 전장에서 참가자와 피해를 본다"));
 else cp.append(elT("b","","⚔ 다음 몬스터 웨이브"),elT("small","",(next?String(next.h).padStart(2,"0")+":00 시작 · "+wvTxt(next.T0-now)+" 남음":"")+" · 매일 "+WV_HOURS.map(h=>h+"시").join(", ")+", 30분 동안"));
 const b=elT("button","chip",live?"전장으로":"보기");b.type="button";b.onclick=waveView;w.append(cp,b);box.appendChild(w)}
function waveView(){show("wave");$("#wvm").textContent="";const {cur}=wvAt(Date.now()),live=cur&&Date.now()<cur.T1;if(live){wvTopAsk();wvWatchStart(cur)}else{wvWatchStop();loadWave(cur,true).then(()=>{if(!$("#v-wave").hidden)wvDraw()})}wvDraw()}
function wvDraw(){if($("#v-wave").hidden||!C)return;const box=$("#wvb");box.innerHTML="";const now=Date.now(),{cur,next}=wvAt(now),live=cur&&now<cur.T1,ready=!!(cur&&wvListId===cur.id&&wvReady),list=ready?WVL:[];
 if(!live){const c=elT("div","card");c.append(elT("h2","","다음 웨이브까지 "+(next?wvTxt(next.T0-now):"-")),elT("p","hint","매일 "+WV_HOURS.map(h=>String(h).padStart(2,"0")+":00").join(", ")+"에 30분 동안 열린다. 시작 10분 전에 알림이 온다."));
  if(cur&&!ready&&(wvBusy||wvWatchId===cur.id))c.appendChild(elT("p","hint","지난 웨이브 결과를 불러오는 중이다..."));
  else if(list.length){const st=wvState(list.reduce((a,v)=>a+(Number(v.d)||0),0));c.appendChild(elT("p","","지난 웨이브 결과: "+st.cleared+" / "+WV_N+"웨이브 방어 · 참가 "+list.length+"명"))}box.appendChild(c)}
 else if(!XON()||!DB){const c=elT("div","card");c.append(elT("h2","","서버에 연결되어야 전장을 볼 수 있다"),elT("p","hint","남은 시간 "+wvTxt(cur.T1-now)));box.appendChild(c)}
 else if(!ready){/* 빈 목록으로 계산하면 항상 1웨이브처럼 보이므로, 받기 전에는 라운드를 그리지 않는다. */
  const c=elT("div","card boss-card w");c.append(elT("p","boss-tag","전장 기록을 불러오는 중 · 남은 시간 "+wvTxt(cur.T1-now)),elT("h2","","데이터를 불러오는 중..."),elT("p","hint","참가자와 피해량을 서버에서 받는 중이다. 잠시만 기다리자."));
  const b=elT("button","btn","불러오는 중...");b.type="button";b.disabled=true;c.appendChild(b);box.appendChild(c)}
 else if(!list.length&&wvTopN==null){wvTopAsk();
  const c=elT("div","card boss-card w");c.append(elT("p","boss-tag","웨이브 1 / "+WV_N+" · 남은 시간 "+wvTxt(cur.T1-now)),elT("h2","","전투력 1위를 확인하는 중"),elT("p","hint","등록자 중 최고 전투력을 서버에서 받는 중이다. 잠시만 기다리자."));
  const b=elT("button","btn","불러오는 중...");b.type="button";b.disabled=true;c.appendChild(b);box.appendChild(c)}
 else{const st=wvState(list.reduce((a,v)=>a+(Number(v.d)||0),0)),c=elT("div","card boss-card w");c.append(elT("p","boss-tag","웨이브 "+st.cur+" / "+WV_N+" · 남은 시간 "+wvTxt(cur.T1-now)),elT("h2","",WV_NAMES[st.cur-1]));
  const bar=elT("div","bar"),f=elT("i");f.style.width=(st.mx?Math.max(0,st.hp)/st.mx*100:0)+"%";bar.appendChild(f);c.append(bar,elT("p","hint","HP "+Math.max(0,st.hp)+" / "+st.mx+" · 막아 낸 웨이브 "+st.cleared+" · 참가 "+list.length+"명"));
  const steps=elT("div","wv-steps");for(let i=1;i<=WV_N;i++)steps.appendChild(elT("span",i<=st.cleared?"on":i===st.cur?"cur":"",String(i)));c.appendChild(steps);
  const wvm=1+(typeof petEff==="function"?petEff("wave"):0),fire=typeof armedSk==="function"&&armedSk("fire"),fireSk=fire?(typeof DMG_FIRE_SKILL_MUL==="number"?DMG_FIRE_SKILL_MUL:2):1,left=WV_CD-(now-(C.wva||0));
  const b=elT("button","btn",st.cleared>=WV_N?"모든 웨이브를 막아 냈다!":C.fall?"타락 중에는 싸울 수 없다":C.dz>=90?"절망도가 너무 높아 싸울 수 없다":wvAtkBusy?"공격하는 중...":left>0?"다시 공격까지 "+Math.ceil(left/1000)+"초":"공격한다 (예상 피해 "+Math.round(pw()*1.5*wvm*fireSk)+"~"+Math.round(pw()*2.5*wvm*fireSk)+")"+(fire?" · 홍련의 일격 준비됨":""));
  b.type="button";b.disabled=st.cleared>=WV_N||!!C.fall||C.dz>=90||left>0||wvAtkBusy;b.onclick=wvAttack;c.appendChild(b);box.appendChild(c)}
 if(ready){const rank=list.slice().sort((a,b)=>(b.d||0)-(a.d||0));if(rank.length){const ol=elT("ol","boss-rank");rank.slice(0,10).forEach(v=>ol.appendChild(elT("li",v.u===UID?"me":"",cn(v.u,v.n)+" · 피해 "+(Number(v.d)||0)+" ("+(Number(v.c)||0)+"회)")));box.appendChild(ol)}}
 box.appendChild(
   elT("p","boss-info","30초에 한 번 공격(골드 +"+WV_HIT+"). 끝나면 참가자 모두 막아 낸 웨이브 1개당 골드 "+WV_RW.g+"·경험치 "+WV_RW.ex+", "+WV_RW.mEvery+"웨이브마다 마력석 1개. 피해 1위는 마력석 "+WV_RW.mvp+"개.")
)
}
setInterval(()=>{if(!C||!XON())return;wvAlert();const on=!$("#v-wave").hidden,{cur}=wvAt(Date.now()),live=cur&&Date.now()<cur.T1;if(on&&live)wvWatchStart(cur);wvClaim();if(!on||!live)wvWatchStop();if(on)wvDraw();else if(!$("#v-hub").hidden)hubWave()},1000);
$("#wvx").onclick=()=>hub();


/**
 * wvAttack() 함수 내에서 호출되는 pw(), UID, nmOf() 등은 이 파일 외부에 정의된 전역 함수 및 변수입니다.
또한 C(유저 상태 객체)의 속성들(C.fall, C.dz, C.a, C.v, C.stats 등)을 직접 수정하고 있습니다. 만약 외부에서 해당 함수나 객체 구조가 변경된다면 이 파일의 로직이 소리 없이 깨질 수 있습니다. 의존성을 줄이거나 주석으로 외부 의존 함수를 명시해 두는 것이 좋습니다.
 */