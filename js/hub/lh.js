/* 마을 허브 · 장기 토벌(lh).
   data LH · formula lhChance/lhEst. main.js 다음(saveNowOk·tripNt*·accSoftSync).
   허브 UI #hlh · village.js hub() 가 hubLH 호출. */

const lhOf=k=>LH.find(x=>x[0]===k),lhOn=()=>!!(C&&C.lh&&lhOf(C.lh.k));
let lhBusy=false,lhNtBusy=false,lhDefer=null;
function lhFlushDefer(){const d=lhDefer;if(!d)return;lhDefer=null;
 if(d.kind==="start"){note("quest",d.nm+"을(를) 떠났다. "+d.hr+"시간 뒤에 돌아온다.","","lh:go:"+(d.sd||""));toast("🗺 "+d.nm+" 출발! "+d.hr+"시간 뒤에 돌아온다.");lhNtArm()}
 else if(d.kind==="claim"){note("quest",d.nm+": "+d.head+" ("+d.rw+")","","lh:claim:"+(d.sd||""));checkTitles();alertBox("🗺 "+d.nm+" · "+d.tag,d.head+"\n\n"+(d.evs||[]).map(e=>"· "+e).join("\n")+"\n\n"+d.rw);if(typeof readProg==="function")readProg()}
 else if(d.kind==="nt"){const sd=d.sd||(C&&C.lh&&C.lh.sd)||"";if(sd)tripNtMark("lh",sd);note("quest",d.nm+"에서 돌아왔다! 마을에서 보상을 받자.","","lh:ret:"+sd);toast("🗺 "+d.nm+"에서 돌아왔다! 보상을 받자.");try{ding()}catch(e){}}
 try{if(!$("#v-hub").hidden)hubLH()}catch(e){}}
async function lhStart(k){const L=lhOf(k);if(!L||lhOn()||lhBusy)return;if(typeof clueOn==="function"&&clueOn()){toast("단서 탐색을 떠나 있는 동안에는 장기 토벌을 떠날 수 없다.");return}if(C.fall){toast("타락한 동안에는 토벌을 떠날 수 없다.");return}if(C.mj&&Date.now()<C.mj.T0){toast("정기 출정에 참가 신청한 동안에는 떠날 수 없다.");return}
 const wait=typeof tripWaitTxt==="function"?tripWaitTxt(L[2]):L[2]+"시간";
 if(!confirm(L[1]+"("+wait+")을 떠날까? 떠나 있는 동안에는 정기 출정에 참가할 수 없다. 성공 확률 약 "+Math.round(lhChance(pw(),L[3])*100)+"%"))return;
 /* 다른 기기 진행이 있으면 먼저 맞춘다. 맞춘 뒤에도 진행 중이면 새로 출발하지 않는다(덮어쓰기 방지). */
 lhBusy=true;hubLH();
 try{try{await accSyncIfNewer()}catch(e){}if(lhOn()){toast("다른 기기·탭에서 이미 장기 토벌 중이다. 그쪽 진행을 이어 받는다.");return}
 /* 화면은 바로 바꾸고, 저장은 한 번만 기다린다. 재시도는 accSoftSync 가 맡긴다.
    t1: 집중이면 표 시간의 95%(tripDurMs). 완주 보상 시간은 표 L[2] 그대로. */
 const t0=Date.now(),dur=typeof tripDurMs==="function"?tripDurMs(L[2]):L[2]*3600000;C.lh={k,t0,t1:t0+dur,pw:pw(),sd:Math.floor(Math.random()*1e9)};titleState();hubLH();toast("서버에 남기는 중...");
 const ok=await saveNowOk();if(!ok){lhDefer={kind:"start",nm:L[1],hr:L[2],sd:C.lh&&C.lh.sd};toast("출발은 이 기기에 남겨 두었다. 연결되면 서버에 맞추고 알린다.");accSoftSync();return}
  lhDefer=null;note("quest",L[1]+"을(를) 떠났다. "+wait+" 뒤에 돌아온다.","","lh:go:"+(C.lh&&C.lh.sd||""));toast("🗺 "+L[1]+" 출발! "+wait+" 뒤에 돌아온다.");lhNtArm()}
 finally{lhBusy=false;hubLH()}}
/* 장기 토벌 보상.
   · 순서: natHeal(밀린 자연 회복) → 시드 정산 → gain(경험·완주 절망) → 저장.
   · 절망: 먼저 회복된 C.dz 위에 완주분(+L[6] 등)만 더한다. 회복분이 되살아나면 안 된다.
   · 저장 중 accSyncIfNewer 가 와도 dDz·claimed 로 이 탭 절망을 지킨다(위 sync 주석). */
async function lhClaim(early){const h=C.lh,L=h&&lhOf(h.k);if(!L||lhBusy)return;const now=Date.now(),done=now>=h.t1;if(!done&&!early)return;
 if(early&&!confirm("지금 철수할까? 지난 시간만큼의 절반만 받고, 마력석은 받지 못한다."))return;
 try{natHeal()}catch(e){}
 const sd=h.sd;if(tripGot("lhGot",sd)){lhNtClear();C.lh=null;hubLH();toast("이미 받은 토벌이다.");void saveNowRetry(4,1500);return}
 const g=rng(hs32("lh"+sd)),hrs=done?L[2]:Math.max(0,(now-h.t0)/3600000),ok=done&&g()<lhChance(h.pw,L[3]),mul=done?(ok?1:.5):LH_EARLY,st=L[9]||1;
 const gd=Math.round(L[4]*hrs*lhRollPct(st,g)*0.01*mul),ex=Math.round(L[5]*hrs*lhRollPct(st,g)*0.01*mul),dz=Math.round(L[6]*(L[2]?hrs/L[2]:0)+(done&&!ok?LH_FAILDZ:0)),mm=done&&ok?L[7]+(g()<.3?1:0):0;
 const evs=[],n=done?2+Math.min(4,L[2]):1;for(let i=0;i<n;i++){const e=LH_EV[Math.floor(g()*LH_EV.length)];if(!evs.includes(e))evs.push(e)}
 lhNtClear();tripNtMark("lh",sd);C.lh=null;C.gd=(C.gd||0)+gd;if(mm){C.inv=C.inv||{};C.inv.mana=(C.inv.mana||0)+mm}titleState();if(done){C.stats.lhDone=(C.stats.lhDone||0)+1;if(ok&&L[0]==="abyss")C.stats.lhAbyss=1}
 C.stats.maxGold=Math.max(C.stats.maxGold||0,C.gd);gain(ex,dz);guardAdd(Math.round(hrs*3));if(done&&ok){const pe=petDrop("lh");if(pe)evs.push(pe)}if(done){const mt=ok?matGain(["lh_hr"],L[2]):matGain(["lh_fail"]);if(mt)evs.push(mt)}if(typeof clpGain==="function"){const cp=clpGain("lh",{ok,done,hr:L[2]});if(cp)evs.push(cp)}
 const head=!done?"중간에 철수했다.":ok?"토벌 성공!":"토벌은 실패했지만 무사히 돌아왔다.",rw="골드 +"+gd+", 경험치 +"+ex+(mm?", 마력석 +"+mm:"")+", 절망도 +"+dz,tag=done?(ok?"성공":"실패"):"철수";
 /* 낙관적: 결과 팝업을 먼저 보여 주고, PATCH 는 뒤에서 여러 번 시도한다. 실패해도 로컬 보상은 되돌리지 않는다. */
 note("quest",L[1]+": "+head+" ("+rw+")","","lh:claim:"+sd);checkTitles();hubLH();
 alertBox("🗺 "+L[1]+" · "+tag,head+"\n\n"+evs.map(e=>"· "+e).join("\n")+"\n\n"+rw);if(typeof readProg==="function")readProg();
 lhBusy=true;hubLH();
 try{if(!await saveNowRetry(4,1500)){toast("보상은 반영했다. 서버 저장을 계속 시도한다.");accSoftSync()}}
 finally{lhBusy=false;hubLH()}}
function hubLH(){const box=$("#hlh");if(!box||!C)return;box.innerHTML="";const now=Date.now(),sm=$("#lhsum");if(sm)sm.textContent=lhOn()?(now>=C.lh.t1?"· 귀환! 보상 받기":"· "+lhOf(C.lh.k)[1]+" "+cdTxt(C.lh.t1-now)+" 남음"):"";
 if(lhOn()){const h=C.lh,L=lhOf(h.k),done=now>=h.t1,w=elT("div","dq lh-on"+(done?" got":"")),cp=elT("div","dq-copy"),bar=elT("div","bar"),f=elT("i");
  f.style.width=Math.min(100,(now-h.t0)/(h.t1-h.t0)*100)+"%";bar.appendChild(f);
  const wait=lhBusy||(lhDefer&&lhDefer.kind==="start");
  cp.append(elT("b","","🗺 "+L[1]+(done?" · 귀환!":" · 토벌 중")),elT("small","",done?"토벌을 마치고 돌아왔다. 보상을 받자.":(wait?"서버에 남기는 중 · ":"")+"남은 시간 "+cdTxt(h.t1-now)+" · 성공 확률 약 "+Math.round(lhChance(h.pw,L[3])*100)+"%"),bar);
  const b=elT("button","chip",done?"보상 받기":"철수");b.type="button";b.disabled=!!lhBusy;b.onclick=()=>lhClaim(!done);w.append(cp,b);box.appendChild(w);
  if(!done)box.appendChild(elT("p","hint","떠나 있는 동안 게임을 꺼 두어도 된다. 정기 출정에는 참가할 수 없다."+(lhDefer?" 아직 서버에 남기지 못한 변경이 있어, 연결되면 다시 맞춘다.":"")));return}
 if(typeof clueOn==="function"&&clueOn())box.appendChild(elT("p","hint","단서 탐색을 떠나 있는 동안에는 장기 토벌을 떠날 수 없다."));
 const pv=pw();LH.forEach(L=>{const w=elT("div","dq"),cp=elT("div","dq-copy"),c=lhChance(pv,L[3]),st=L[9]||1;
  cp.append(elT("b","",L[1]+" · "+(typeof tripWaitTxt==="function"?tripWaitTxt(L[2]):L[2]+"시간")),elT("small","",L[8]+" 권장 전투력 "+L[3]+" · 성공 약 "+Math.round(c*100)+"% · 골드 약 "+lhEst(L[4],L[2],st)+", 경험치 약 "+lhEst(L[5],L[2],st)+(L[7]?", 마력석 "+L[7]+"+":"")+" · 절망도 +"+L[6]));
  const b=elT("button","chip",lhBusy?"저장 중...":"출발");b.type="button";b.disabled=!!C.fall||(typeof clueOn==="function"&&clueOn())||lhBusy;b.onclick=()=>lhStart(L[0]);w.append(cp,b);box.appendChild(w)})}
/* 귀환 알림: t1 에 setTimeout 한 번(tripNt dedup). UI 남은 시간은 아래 30초 폴링(알림과 분리). */
let lhNtT=null;
function lhNtClear(){if(lhNtT){clearTimeout(lhNtT);lhNtT=null}}
async function lhNtFire(){if(!C||!lhOn()||!UID||lhNtBusy)return;const h=C.lh,sd=h.sd,L=lhOf(h.k);if(!L)return;
 if(Date.now()<h.t1){lhNtArm();return}
 if(typeof tripNtHad==="function"&&tripNtHad("lh",sd)){h.nt=1;return}
 lhNtBusy=true;try{tripNtMark("lh",sd);h.nt=1;
  const ok=await saveNowOk();if(!ok){lhDefer={kind:"nt",nm:L[1],sd};accSoftSync();return}
  lhDefer=null;note("quest",L[1]+"에서 돌아왔다! 마을에서 보상을 받자.","","lh:ret:"+sd);toast("🗺 "+L[1]+"에서 돌아왔다! 보상을 받자.");try{ding()}catch(e){}}
 finally{lhNtBusy=false;if(!$("#v-hub").hidden)hubLH()}}
function lhNtArm(){lhNtClear();if(!C||!lhOn()||!UID)return;const h=C.lh;
 if(typeof tripNtHad==="function"&&tripNtHad("lh",h.sd)){h.nt=1;return}
 if(Date.now()>=h.t1){lhNtFire();return}
 lhNtT=setTimeout(()=>{lhNtT=null;lhNtFire()},Math.min(Math.max(0,h.t1-Date.now())+250,86400000))}
/* 허브에 있을 때만 남은 시간 UI 갱신. 알림·저장은 하지 않는다. */
setInterval(()=>{if(C&&lhOn()&&!$("#v-hub").hidden)hubLH()},30000);

// 장기 토벌 칸 열고 닫기. 닫아도 제목 옆에 진행 상황(토벌 중·귀환)이 보인다. 이 기기에서 마지막 상태를 기억한다.
function lhFold(open){const b=$("#lhtog"),box=$("#hlh");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_lhopen",open?"1":"0")}catch(e){}}
$("#lhtog").onclick=()=>lhFold($("#hlh").hidden);
(()=>{let v="1";try{v=localStorage.getItem("mgr_lhopen")||"1"}catch(e){}if(v==="0")lhFold(false)})();
