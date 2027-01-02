/* 보스 레이드. main.js 다음에 불러야 한다. 오전·오후 보스와 주간 보스, 패턴 대응, 처치 보상.
   마을에서는 이름과 남은 공격만 그린다. 처치 여부와 공격 기록은 보스 화면에 들어간 뒤 한 번, 공격할 때 그 보스만 다시 한 번 받는다.
   마을 화면은 hubBoss 를, 알림과 튜토리얼은 bossView 를 그대로 부른다. */
let unB=null;const bossLast={};
// off=1이면 어제(지난주) 보스
/* 오전·오후 보스: 하루를 0시~12시(오전), 12시~24시(오후)로 나눠 반나절마다 다른 보스가 나온다. off=1이면 바로 앞 반나절의 보스. */
function bossOf(k,off=0){const d=new Date();if(k==="d"){const h=dayN(d)*2+(d.getHours()>=12?1:0)-off,am=h%2===0,u=new Date(Math.floor(h/2)*864e5),ds=u.getUTCFullYear()+"-"+String(u.getUTCMonth()+1).padStart(2,"0")+"-"+String(u.getUTCDate()).padStart(2,"0");
  return{k,id:"d-"+ds+(am?"a":"p"),def:DBOSS[h%DBOSS.length],nm:am?"오전 보스":"오후 보스",until:am?"낮 12시까지":"밤 12시까지"}}
 d.setDate(d.getDate()-((d.getDay()+6)%7)-7*off);return{k,id:"w-"+ymd(d),def:WBOSS[Math.floor(dayN(d)/7)%WBOSS.length]}}
/* 참가·수령 칸은 이번 주만 남긴다. 이번 주 보스 id 는 오전·오후 14개와 주간 1개, 최대 15개다.
   지난주 키를 남겨 두면 15칸을 차지하고, 키 순서가 날짜순이 아닐 때 이번 주 id 가 먼저 빠질 수 있다. */
function bossKeep(o,id){o=o&&typeof o==="object"?o:{};const mon=bossOf("w").id.slice(2);Object.keys(o).forEach(k=>{const m=/^[dw]-(\d{4}-\d{2}-\d{2})/.exec(k);if(m&&m[1]<mon)delete o[k]});if(id)o[id]=true;const ks=Object.keys(o);if(ks.length>15)ks.slice(0,ks.length-15).forEach(k=>delete o[k]);return o}
function bossKeepMaps(id,claim){if(!C)return;C.wbp=bossKeep(C.wbp,claim?null:id);C.wbc=bossKeep(C.wbc,claim?id:null)}
const bcfgOf=(k,id)=>id&&String(id)<BOSS_NEW_FROM[k]?BOSS_OLD[k]:BOSS[k];
const witchHpOf=p=>(300+Math.max(0,Number(p)||0)*12)*WITCH_HP;
let bossTopN=null,bossTopLv=null,bossTopP=null;
function bossTopAsk(){if(!DB||bossTopP||typeof plTop!=="function")return;bossTopP=plTop().then(t=>{bossTopP=null;const n=Math.max(0,Number(t&&t.pw)||0),lv=Math.max(1,Number(t&&t.lv)||1);if(bossTopN===n&&bossTopLv===lv)return;bossTopN=n;bossTopLv=lv;if($("#v-boss").hidden)return;["d","w"].forEach(key=>{const b=bossOf(key);if((bossLast[key]||[]).length)return;drawBoss(key,b,bossLast[key]||[])})},()=>{bossTopP=null})}
function bossTopShown(){bossTopAsk();const mine=typeof pw==="function"&&C?pw():0;if(mine>(bossTopN||0))return{lv:Math.max(1,Number(C&&C.lv)||1),pw:mine};return{lv:Math.max(1,Number(bossTopLv)||Number(C&&C.lv)||1),pw:Math.max(mine,bossTopN||0)}}
async function bossTopPw(){let n=bossTopN;if(DB&&typeof plTop==="function"){try{const t=await plTop();n=Math.max(0,Number(t&&t.pw)||0);bossTopN=n;bossTopLv=Math.max(1,Number(t&&t.lv)||1)}catch(e){}}const mine=typeof pw==="function"&&C?pw():0;return Math.max(mine,n||0)}
const dHpNow=()=>Math.round(witchHpOf(bossTopShown().pw)*D_HP_X);
const bFirst=list=>list.slice().sort((a,b)=>(Number(a.t0||a.ts)||0)-(Number(b.t0||b.ts)||0))[0];
/* 새 보스 HP 공식. 오전·오후(낮/밤) = 0.6 × (레벨 + 전투력 × (전투력 - 레벨)) ÷ ((전투력 ÷ 레벨) ^ (레벨 ÷ 전투력)) + 5000.
   이벤트 = 2 × 0.4 × (레벨 + 전투력 × (전투력 - 레벨)) ÷ ((전투력 ÷ 레벨) ^ (레벨 ÷ 전투력)) + 10000.
   주간 = 0.6 × (레벨 + 전투력 × (전투력 - 레벨)) × (전투력 ÷ 레벨) + 50000. 정수 HP로 반올림한다.
   더하는 상수는 BOSS_HP_ADD(이벤트는 data/event/common.js hpAdd, 배수는 hpMul·hpScale). 오전·오후·주간 배수는 BOSS_HP_SCALE. 서버 functions/boss/hp.js 와 같게 둔다.
   화면의 '약' 추정만 클라가 같은 식으로 그린다.
   실제 hp0: 자정 rfReset→runBossHpDailySeed 가 FS players 1위로 wboss/{id}/_hp 에 굳힘.
   공격 시 bossHitHp 는 sum 만 더함(_hp 없으면 합산·재시드 없음). */
const bScaled=(k,id)=>!!id&&String(id)>=BOSS_SCALE_FROM[k];
const BOSS_HP_ADD={d:5000,w:50000},BOSS_HP_SCALE={d:.6,w:.6};
function bossHpEst (k) {
   const {lv, pw} = bossTopShown();
   if (!(lv > 0 && pw > 0)) return 0;
   const core = lv + pw * (pw - lv), ratio = pw / lv;
   const add = k === "e" ? Number(EBOSS.hpAdd) || 0 : BOSS_HP_ADD[k] || 0;
   if (k === "d" || k === "e") {
      const mul = k === "e" ? (Number(EBOSS.hpMul) || 2) * (Number(EBOSS.hpScale) || 1) : Number(BOSS_HP_SCALE[k]) || 1;
      return Math.round(mul * core / Math.pow(ratio, lv / pw) + add)
   }
   return Math.round((Number(BOSS_HP_SCALE[k]) || 1) * core * ratio + add)
}

const bhpScaled=(k,list,id)=>{const snap=id&&bossSnap[id];if(snap&&Number(snap.hp0)>0)return Math.round(Number(snap.hp0));const real=list.filter(v=>v&&v.u),withHp=real.filter(v=>Number(v.hp0)>0);return withHp.length?Math.round(Number(bFirst(withHp).hp0)):bossHpEst(k)};
const bhp=(k,list,id)=>{if(bScaled(k,id))return bhpScaled(k,list,id);if(k==="d"&&!(id&&String(id)<BOSS_NEW_FROM.d)){const snap=id&&bossSnap[id];if(snap&&Number(snap.hp0)>0)return Math.round(Number(snap.hp0));const real=list.filter(v=>v&&v.u),f=real.length?bFirst(real):null;if(!f)return dHpNow();if(Number(f.hp0)>0)return Math.round(Number(f.hp0))}const c=bcfgOf(k,id);return Math.round(c.base+c.k*list.reduce((a,v)=>a+(Number(v.p)||0),0)+(c.m||0)*list.reduce((a,v)=>Math.max(a,Number(v.p)||0),0))};
/* 한 번 쓰러진 보스는 다시 살아나지 않는다: 마지막 일격을 넣은 사람의 기록에 x 표시를 남기고, 표시가 있거나 피해 합이 체력 이상이면 쓰러진 것으로 본다.
   (예전에는 보스가 쓰러진 뒤 새 사람이 공격하면 그 사람 몫만큼 체력이 늘어나 보스가 되살아났다.) */
const bossDead=(k,list,id)=>list.length>0&&(list.some(v=>v&&v.x)||sumHits(list)>=bhp(k,list,id));
// [피해 배율, 추가 절망도, 절망도 막음(1이면 이번 공격으로 절망도가 오르지 않음)]
const bpEff=(p,a)=>a==="str"?(p.id==="rest"?[1.3,0,0]:p.id==="charge"?[1,3,0]:[1,0,0]):a==="def"?(p.id==="charge"?[1,0,1]:[.7,0,1]):(p.id==="focus"?[1.8,0,0]:[.5,0,0]);
function bpAt(id,t){const sl=Math.floor(t/BP_MS),g=rng(hs32(id+"#"+sl))();let a=0;for(const p of BP){a+=p.w/100;if(g<a)return p}return BP[0]}
const bpEnd=t=>(Math.floor(t/BP_MS)+1)*BP_MS;
const hm=t=>{
   const d = new Date(t);return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")};
/* 참가자 전원은 보스 화면에 들어올 때 한 번만 받는다. 공격할 때는 내 기록과 합계(_hp)만 읽고 쓴다.
   합계 경로는 database.rules.json 의 wboss/$k/_hp 와 같아야 한다. meta 로 쓰면 uid 규칙에 걸려 401 이 난다.
   x 는 0(생존) 또는 1(처치). null 이면 규칙의 isNumber 에 걸린다. 화면의 순위는 u 가 있는 기록만 쓴다. */
const bossHpPath=id=>"wboss/"+id+"/_hp";
const bossListP={};
const bossList=b=>{const id=b&&b.id;if(!id||!DB)return Promise.resolve([]);if(bossListP[id])return bossListP[id];
 const p=DB.collection("wboss/"+id).grab(40000).then(s=>(s.docs||[]).map(d=>d.data()).filter(v=>v&&v.u)).finally(()=>{if(bossListP[id]===p)delete bossListP[id]});bossListP[id]=p;return p};
let bossSnap={};
function bossWhy(e){const name=e&&e.name,m=String(e&&e.message||e);if(m==="403")return "공격하지 못했다. 데이터베이스 규칙에서 wboss 경로가 열려 있는지 확인해야 한다.";if(m==="401")return "공격하지 못했다. 로그인이 만료되었다. 새로고침한 뒤 다시 로그인해 보자.";if(name==="AbortError"||m==="timeout"||/abort/i.test(m))return "공격하지 못했다. 서버 응답이 시간 안에 오지 않았다. 잠시 뒤에 다시 눌러 보자.";if(m==="offline"||/failed to fetch|network|offline/i.test(m))return "공격하지 못했다. 네트워크에 연결되지 않았다.";return "공격하지 못했다. 잠시 뒤에 다시 눌러 보자."}
function bossBar(id,list,hpOf){const snap=bossSnap[id],mx=snap&&Number(snap.hp0)>0?Number(snap.hp0):hpOf();const dealt=snap&&snap.sum!=null?Number(snap.sum):sumHits(list||[]);const dead=!!(list||[]).some(v=>v&&v.x)||!!(snap&&snap.x)||(mx>0&&dealt>=mx);return{mx,dead,hp:dead?0:Math.max(0,mx-dealt),n:Math.max((list||[]).filter(v=>v&&v.u).length,snap&&snap.n||0)}}
function bossMinePatch(list,rec){const next=(list||[]).filter(v=>v&&v.u&&v.u!==rec.u);next.push(rec);return next}
function bossMetaNote(id,list,hp0){if(!id||!(hp0>0))return;const sum=sumHits(list),n=(list||[]).filter(v=>v&&v.u).length,dead=!!((list||[]).some(v=>v&&v.x)||sum>=hp0),prev=bossSnap[id];
 /* 서버 _hp 가 오기 전 화면용 추정만. 클라는 _hp 를 쓰지 않는다(rules · Functions bossHitHp). */
 if(prev&&Number(prev.hp0)>0){bossSnap[id]={hp0:Number(prev.hp0),sum:Math.max(sum,Number(prev.sum)||0),n:Math.max(n,Number(prev.n)||0),x:prev.x||(dead?1:0)};return}
 bossSnap[id]={hp0,sum,n,x:dead?1:0}}
async function bossHitRead(id){const [ms,mineS]=await Promise.all([DB.doc(bossHpPath(id)).get(),DB.doc("wboss/"+id+"/"+UID).get()]);let meta=ms.exists&&ms.data()&&Number(ms.data().hp0)>0?ms.data():null;const loc=bossSnap[id];if(meta&&(!loc||Number(meta.sum)>=Number(loc.sum||0)))bossSnap[id]=meta;else if(loc&&Number(loc.hp0)>0)meta=loc;const mine=mineS.exists&&mineS.data()&&mineS.data().u?mineS.data():null;return{meta,mine}}
/* 공격 기록 set 뒤 Functions 가 _hp 를 쓸 때까지 짧게 기다린다. 실패해도 로컬 추정은 유지한다. */
async function bossMetaPull(id,tries,gap){tries=tries||4;gap=gap||150;for(let i=0;i<tries;i++){try{const ms=await DB.doc(bossHpPath(id)).get();if(ms.exists&&ms.data()&&Number(ms.data().hp0)>0){const m=ms.data();const loc=bossSnap[id];if(!loc||Number(m.sum)>=Number(loc.sum||0))bossSnap[id]=m;else bossSnap[id]={hp0:Number(m.hp0),sum:Math.max(Number(m.sum)||0,Number(loc.sum)||0),n:Math.max(Number(m.n)||0,Number(loc.n)||0),x:m.x||loc.x||0};return bossSnap[id]}}catch(e){}await new Promise(r=>setTimeout(r,gap))}return bossSnap[id]&&Number(bossSnap[id].hp0)>0?bossSnap[id]:null}
/* 로컬 합계를 먼저 반영하고, 서버 _hp 는 짧게만 맞춘다. 긴 await 동안 busy 가 풀리면 연타로 횟수(c)가 한 번 더 올라간다. */
async function bossMetaAdd(id,hp0,add,first){const prev=bossSnap[id]||{hp0,sum:0,n:0};bossSnap[id]={hp0:Number(prev.hp0)>0?Number(prev.hp0):hp0,sum:(Number(prev.sum)||0)+add,n:(Number(prev.n)||0)+(first?1:0),x:0};const sum=bossSnap[id].sum,hp=bossSnap[id].hp0;if(hp>0&&sum>=hp)bossSnap[id].x=1;const m=await bossMetaPull(id,4,150);if(!m)void bossMetaPull(id,8,300);return m||bossSnap[id]}
/* 쓰기 직전 서버의 내 기록을 다시 읽어 c·d 기준을 맞춘다. 화면 캐시(ebLast/bossLast)만 보면 연타·재시도 때 횟수가 어긋난다. */
async function bossMineFresh(id,fallback){try{const ms=await DB.doc("wboss/"+id+"/"+UID).get();if(ms.exists&&ms.data()&&ms.data().u)return ms.data()}catch(e){}return fallback&&fallback.u?fallback:{}}
/* set 실패 직후 내 칸 GET 으로 이번 기록이 들어갔는지 본다.
   "applied" 들어감 → 횟수 유지·성공 처리 가능.
   "miss" 미적용 → 횟수 환급.
   "unknown" 확인 실패 → 횟수 유지(이중 타격이 환급보다 치명적). */
async function bossHitApplied(id,rec){try{const ms=await DB.doc("wboss/"+id+"/"+UID).get();if(!ms.exists||!ms.data()||!ms.data().u)return"miss";
 const cur=ms.data();if(Number(cur.ts)===Number(rec.ts))return"applied";
 if((Number(cur.c)||0)>=(Number(rec.c)||0)&&(Number(cur.d)||0)>=(Number(rec.d)||0))return"applied";
 return"miss"}catch(e){return"unknown"}}
// 공격 횟수: 오전·오후 보스는 반나절마다, 주간 보스는 하루마다 다시 채워진다.
function bossDay(){const hk=bossOf("d").id;if(!C.wb||C.wb.day!==today())C.wb={day:today(),h:hk,d:0,w:0};else if(C.wb.h!==hk){C.wb.h=hk;C.wb.d=0}}
function bossView(){show("boss");$("#bsm").textContent="";bossDay();bossDrawn=bossKeyNow();unB&&unB();unB=null;const box=$("#bsl");box.innerHTML="";
 ["d","w"].forEach(k=>{const c=elT("div","card boss-card "+k);c.id="bs-"+k;box.appendChild(c);drawBoss(k,bossOf(k),null)});
 if(!DB){$("#bsm").textContent="보스 레이드를 쓸 수 없다.";return}
 loadBoss();autoClaimOld(true)}
/* 반나절·날짜가 바뀌었는데 화면에 앞 보스가 남아 있으면 새로 그린다. 12시(낮·밤)가 지날 때와 탭이 다시 보일 때 부른다.
   마을 칸은 서버를 읽지 않고, 보스 화면은 보스가 바뀌었을 때만 다시 읽는다. */
let bossDrawn="",bossRollT=null;
const bossKeyNow=()=>bossOf("d").id+"|"+bossOf("w").id;
function bossRoll(){if(!C||document.hidden)return;const hv=$("#v-hub"),bv=$("#v-boss");
 if(hv&&!hv.hidden)hubBoss();
 if(!bv||bv.hidden||bossDrawn===bossKeyNow())return;
 if(hitBusy||bossBusy){setTimeout(bossRoll,2000);return}
 const m=$("#bsm"),tx=m.textContent,co=m.style.color;bossView();if(tx){m.style.color=co;m.textContent=tx}}
function bossRollArm(){clearTimeout(bossRollT);const n=new Date(),t=new Date(n);t.setHours(n.getHours()<12?12:24,0,1,0);bossRollT=setTimeout(()=>{bossRoll();bossRollArm()},Math.max(1000,t-n))}
document.addEventListener("visibilitychange",()=>{if(!document.hidden){bossRoll();bossRollArm()}});
bossRollArm();
let bossBusy=false;
async function loadBoss(){if(!C||!DB||$("#v-boss").hidden||bossBusy)return;bossBusy=true;
 try{const rows=await Promise.all(["d","w"].map(async k=>{const b=bossOf(k);let meta=null,list=[],listOk=false;
  try{const ms=await DB.doc(bossHpPath(b.id)).get();meta=ms.exists&&ms.data()&&Number(ms.data().hp0)>0?ms.data():null}catch(e){}
  try{list=await bossList(b);listOk=true}catch(e){}
  return{k,b,list,meta,listOk}}));
  if($("#v-boss").hidden||!C)return;let wbFix=false;rows.forEach(({k,b,list,meta,listOk})=>{
   if(meta){const prev=bossSnap[b.id];bossSnap[b.id]={hp0:Number(meta.hp0),sum:Math.max(Number(meta.sum)||0,prev&&Number(prev.sum)||0,sumHits(list)),n:Math.max(Number(meta.n)||0,prev&&Number(prev.n)||0,list.filter(v=>v&&v.u).length),x:meta.x||(prev&&prev.x)||null}}
   else{const hp=bhp(k,list,b.id);if(hp>0)bossMetaNote(b.id,list,hp)}
   /* 같은 반나절 h 인데 wboss 참가·wbp 가 없고 d 만 차 있으면(오전 횟수가 오후에 붙음) 리셋.
      목록 GET 성공·비공격 중에만. 실패 시 빈 목록으로 오판하지 않는다.
      wbp[b.id] 가 있으면 이 보스에 이미 성공 타격한 적이 있으므로 d 를 풀지 않는다(3+3 방지).
      TODO(보스 리뉴얼): 횟수를 wboss.c 또는 서버 필드로 단일화하면 이 클라 보정 블록 삭제. */
   if(listOk&&!hitBusy&&k==="d"&&C.wb&&String(C.wb.h||"")===String(b.id)&&!(C.wbp&&C.wbp[b.id])&&!(list||[]).some(v=>v&&v.u===UID)&&(Number(C.wb.d)||0)>0){C.wb.d=0;wbFix=true}
   drawBoss(k,b,list)});
  if(wbFix)try{save()}catch(e){}}finally{bossBusy=false}}
function drawBoss(k,b,list){const c=$("#bs-"+k);if(!c||!C)return;bossDay();const cfg=BOSS[k],def=b.def;
 if(list==null){c.innerHTML="";c.append(elT("p","boss-tag",(b.nm||cfg.nm)+" · "+(b.until||cfg.until)),elT("h2","",def[0]),elT("p","hint","처치 여부와 공격 기록을 불러오는 중..."));return}
 bossLast[k]=list;const info=bossBar(b.id,list,()=>bhp(k,list,b.id)),dead=info.dead,mx=info.mx,hp=info.hp;
 const rank=list.slice().sort((a,x)=>(x.d||0)-(a.d||0)),mine=list.find(v=>v.u===UID),weak=(C.a||[]).includes(def[2]);c.innerHTML="";
 c.append(elT("p","boss-tag",(b.nm||cfg.nm)+" · "+(b.until||cfg.until)),elT("h2","",def[0]),elT("p","hint",def[1]),elT("p","boss-weak"+(weak?" on":""),"약점: "+def[2]+" 속성"+(weak?" · 내 속성이라 피해 30% 증가!":"")));
 const bar=elT("div","bar"),fill=elT("i");fill.style.width=(hp/mx*100)+"%";bar.appendChild(fill);c.append(bar,elT("p","hint","HP "+hp+" / "+mx+" · 참가자 "+info.n+"명"));
 c.appendChild(elT("p","","내 피해 "+(mine?Number(mine.d)||0:0)+(mine?" ("+(rank.indexOf(mine)+1)+"위)":" (아직 참가하지 않았다)")));
 if(rank.length){const ol=elT("ol","boss-rank");rank.slice(0,5).forEach(v=>{const li=elT("li",v.u===UID?"me":"",cn(v.u,v.n)+" · 피해 "+(Number(v.d)||0)+" ("+(Number(v.c)||0)+"회)");ol.appendChild(li)});c.appendChild(ol)}
 if(dead){c.appendChild(elT("p","boss-dead","처치 완료!"));const got=C.wbc&&C.wbc[b.id],joined=C.wbp&&C.wbp[b.id];
  if(joined){const bt=elT("button","btn",got?"처치 보상을 받았다":"처치 보상 받기");bt.type="button";bt.disabled=!!got;bt.onclick=async()=>{bt.disabled=true;const r=await claimBoss(b);const m=$("#bsm");m.style.color="var(--mu)";m.textContent=r?(b.nm||cfg.nm)+" 처치 보상: "+rwTxt(r.r)+(r.mvp?" (피해 1위 보너스 포함!)":""):"보상을 받지 못했다.";drawBoss(k,b,bossLast[k]||[])};c.appendChild(bt)}
  else c.appendChild(elT("p","hint","이번 보스에는 참가하지 않아 처치 보상이 없다."));return}
 const now=Date.now(),pt=bpAt(b.id,now),nx=bpAt(b.id,bpEnd(now)),pb=elT("div","bp-box");
 pb.append(elT("p","bp-now",pt.ic+" "+pt.nm),elT("p","bp-ds",pt.ds),elT("p","bp-next",hm(bpEnd(now))+"까지 · 다음: "+nx.ic+" "+nx.nm));c.appendChild(pb);
 clearTimeout(bpT[k]);bpT[k]=setTimeout(()=>{if(!$("#v-boss").hidden)drawBoss(k,b,bossLast[k]||list)},bpEnd(now)-now+800);
 const left=cfg.t-C.wb[k],off=!!C.fall||C.dz>=90||left<=0||!!hitBusy;
 c.appendChild(elT("p","bp-left",C.fall?"타락 중에는 싸울 수 없다":C.dz>=90?"절망도가 너무 높아 싸울 수 없다":left<=0?(k==="d"?"이번 보스 공격 횟수를 다 썼다":"오늘 공격 횟수를 다 썼다"):hitBusy?"공격하는 중...":"대응을 골라 공격한다 · "+(k==="d"?"":"오늘 ")+left+"/"+cfg.t+"번 남음"));
 const row=elT("div","bp-acts");Object.keys(BA).forEach(a=>{const x=BA[a],bt=elT("button","btn"+(a==="str"?"":" g"),x.ic+" "+x.nm);bt.type="button";bt.disabled=off;bt.onclick=()=>{row.querySelectorAll("button").forEach(z=>z.disabled=true);hitBoss(k,bt,a)};row.appendChild(bt)});c.appendChild(row);
 if(bScaled(k, b.id) || k==="d") {
      const scaled = bScaled(k,b.id);
      const wait = bossTopN == null && !list.length;
      const est = scaled ? bossHpEst(k) : dHpNow()
      const rule = scaled && k === "d" ? BOSS_HP_SCALE.d+" × (레벨 + 전투력 × (전투력 - 레벨)) ÷ ((전투력 ÷ 레벨) ^ (레벨 ÷ 전투력)) + "+BOSS_HP_ADD.d:"첫 공격 때 전투력 1위가 절망의 마인이 되었을 때 체력의 "+D_HP_X+"배";
   }
   c.appendChild(elT("p","boss-info","공격 1번: 피해 전투력×2~3(대응에 따라 ×0.5~1.8), 골드 +"+cfg.hit+", 절망도 +"+cfg.dz+"(🛡 방어 태세면 0) · 처치 보상: "+rwTxt(cfg.kill)+", 피해 1위는 마력석 +"+cfg.mvp+" 추가"))}
/* 공격 중 hitBusy. await 동안 drawBoss 가 버튼을 다시 그려도 잠가 둔다. 연타 시 기록·meta 가 두 번 쓰이는 일을 막는다.
   횟수(C.wb[k])는 set 전에 올려 두고, 쓰기 전 취소(이미 사망 등)만 바로 되돌린다.
   set 실패 시 bossHitApplied 로 재확인: 미적용이면 환급, 들어갔거나 확인 불가면 유지(이중 타격 방지).
   알림→save→accSyncIfNewer 로 횟수가 덮여도 finally 에서 max 로 지킨다. */
   let hitBusy=false;

async function hitBoss (k, bt, act) {
   act = BA[act] ? act : "str";
   const b = bossOf(k), cfg = BOSS[k], m = $("#bsm");
   bossDay();
   
   if (hitBusy || C.fall || C.dz >= 90 || C.wb[k] >= cfg.t) return;
   
   hitBusy = true;
   const prevN = Number(C.wb[k]) || 0;
   /* 응답을 기다리는 사이 반나절(주간은 날짜)이 바뀌면 횟수를 적지 않는다. 오전 횟수가 오후 보스에 붙는 일을 막는다. */
   const wbKey = () => k === "d" ? C.wb.h : C.wb.day, key0 = wbKey();
   const wbPut = (n, keepMax) => { bossDay(); if (wbKey() === key0) C.wb[k] = keepMax ? Math.max(Number(C.wb[k]) || 0, n) : n };
   wbPut(prevN + 1);
   let holdHit = true, committed = false;
   
   if (bt) bt.disabled = true;
   
   const pt = bpAt(b.id, Date.now()), ef = bpEff(pt, act), good = pt.best === act;
   
   try {
      if (bScaled(k, b.id)) {
         /* false 환급 · "keep" 확인 불가(횟수 유지·보상 없음) · true 성공 */
         const spent = await hitBossFast(k,b,cfg,m,pt,ef,good,act);
         if (spent === false) { wbPut(prevN); holdHit = false }
         else committed = true;
         return
      }
      await bossTopPw();
      wbPut(prevN + 1, true);
      const list = await bossList(b), mine = list.find(v => v.u === UID) || {}, p = Number(mine.p) || pw(), hp = bossDead(k, list, b.id) ? 0 : bhp(k, mine.u ? list : list.concat([{p}]), b.id) - sumHits(list);
      if (hp <= 0) {
         m.style.color = "var(--mu)";
         m.textContent = "이미 쓰러진 보스다.";
         wbPut(prevN); holdHit = false;
         drawBoss(k, b, list);
         return
      }
      
      const weak = (C.a || []).includes(b.def[2]);
      // 대미지 공식
      const d = calcBossDamage(pw(), ef[0], weak, _attrs().includes("불"), ((VL[C.v]||{}).bd || 1), petEff("boss"));
      const mineRec = await bossMineFresh(b.id, mine);
      const p2 = Number(mineRec.p) || p;
      const rec = {u : UID, n : nmOf(), d : (Number(mineRec.d) || 0) + d, p:p2, c : (Number(mineRec.c) || 0) + 1, ts: Date.now(), t0:Number(mineRec.t0) || Date.now()};
      
      if (bScaled(k, b.id)) rec.hp0 = bhpScaled(k, list);
      else if (k === "d") rec.hp0 = Number(mineRec.hp0) || (list.length ? (Number((bFirst(list) || {}).hp0) || 0) : 0) || dHpNow();
      if (mineRec.x || hp - d <= 0) rec.x = 1;
      /* set 실패 → 내 칸 재확인. 미적용만 횟수 환급. */
      try{await DB.doc("wboss/"+b.id+"/"+UID).set(rec)}
      catch(e){const st=await bossHitApplied(b.id,rec);
       if(st==="miss"){wbPut(prevN);holdHit=false;m.style.color="var(--bad)";m.textContent=bossWhy(e);return}
       if(st==="unknown"){committed=true;m.style.color="var(--bad)";m.textContent=bossWhy(e);return}
       /* applied: 응답만 실패한 것이므로 아래 성공 처리로 이어간다. */}
      committed = true;
      wbPut(prevN + 1, true);
      
      if (dexAdd("bs", b.def[0])) note("dex","도감에 새 보스가 기록되었다: "+b.def[0]);bossKeepMaps(b.id);if(typeof gsAdd==="function")gsAdd("boss");/* if(typeof hmAdd==="function")hmAdd("boss"); *//* [임시] 하모시온 집계 · 보스 레이드 타격 · 2026-12-28 삭제: 바로 앞 if(typeof hmAdd…)hmAdd("boss"); 만 지우고 줄의 나머지는 남긴다 (js/crystal/harmotion.js) */C.gd=(C.gd||0)+cfg.hit;titleState();C.stats.bossHits=(C.stats.bossHits||0)+1;if(good)C.stats.bossRead=(C.stats.bossRead||0)+1;guardAdd(3);const mt=matGain(["boss"]);const dz=ef[2]?0:cfg.dz+ef[1];if(dz)gain(0,dz);else save();checkTitles();
      
      const say=good?(act==="def"?" 반격을 막고 되받아쳤다!":act==="weak"?" 모인 마력을 꿰뚫었다! 약점 적중!":" 빈틈에 강타가 꽂혔다!"):act==="str"&&pt.id==="charge"?" 돌진에 반격당했다!":act==="weak"?" 약점을 찾지 못했다.":act==="def"?" 조심스럽게 싸웠다.":"";
      
      m.style.color = "var(--mu)";
      m.textContent = BA[act].ic+" "+BA[act].nm+" → "+pt.ic+" "+pt.nm+":"+say+" "+b.def[0]+"에게 "+d+"의 피해"+(weak?" (약점 속성!)":"")+". 골드 +"+cfg.hit+", 절망도 +"+dz+"."+(mt?" "+mt+".":"")+(hp-d<=0?" 보스를 쓰러뜨렸다! 처치 보상을 받자.":"");
      
      drawBoss(k, b, await bossList(b))
   } catch (e) {
      /* 쓰기 전 오류만 환급. 이미 서버에 반영된 뒤(보상·목록 갱신 중) 터지면 횟수는 유지. */
      if (!committed) { wbPut(prevN); holdHit = false }
      m.style.color = "var(--bad)";
      m.textContent = bossWhy(e);
      drawBoss(k, b, bossLast[k] || [])
   } finally {
      if (holdHit) wbPut(prevN + 1, true);
      hitBusy = false;
      if (!$("#v-boss").hidden) drawBoss(k, b, bossLast[k] || [])
   }
}

/* true: 횟수 소모·성공. false: 환급(이미 사망·set 미적용). "keep": set 실패·확인 불가(횟수 유지). */
async function hitBossFast(k, b, cfg, m, pt, ef, good, act) {
   const id = b.id, read = await bossHitRead(id);
   let meta = read.meta, mine = read.mine;
   
   if (!meta) {
      let list = null, failed = false;
      try { 
         list = await bossList(b)
      } catch (e) {
         failed = true;
         list = (bossLast[k] || []).slice()
      }
      
      if (failed && !list.length) throw new Error("timeout");
      if (!list.some(v => Number(v&&v.hp0) > 0)) await bossTopPw();
      
      const hpSeed = bhp(k, list, id);
      
      if (!(hpSeed > 0))throw new Error("timeout");
      
      bossMetaNote(id, list, hpSeed);
      meta = bossSnap[id]; 
      if (!mine) mine = list.find(v=> v && v.u === UID) || null
   }
   
   const hp0 = Number(meta && meta.hp0) || 0, sum = Number(meta && meta.sum) || 0;
   
   if(!hp0)throw new Error("timeout");
   
   if ((meta&&meta.x) || sum >= hp0) {
      m.style.color = "var(--mu)";
      m.textContent = "이미 쓰러진 보스다.";
      
      drawBoss(k, b, bossLast[k] || []);
      return false
   }
   
   const weak = (C.a || []).includes(b.def[2]);
   const d=typeof calcBossDamage==="function"?calcBossDamage(pw(),ef[0],weak,_attrs().includes("불"),((VL[C.v]||{}).bd||1),petEff("boss")):Math.max(1,Math.round(pw()*(2+Math.random())*ef[0]*(weak?1.3:1)*(_attrs().includes("불")?1.1:1)*((VL[C.v]||{}).bd||1)*(1+petEff("boss"))));
   const mineRec=await bossMineFresh(id,mine);
   const rec={u:UID,n:nmOf(),d:(Number(mineRec.d)||0)+d,p:Number(mineRec.p)||pw(),c:(Number(mineRec.c)||0)+1,ts:Date.now(),t0:Number(mineRec.t0)||Date.now(),hp0};if(mineRec.x||sum+d>=hp0)rec.x=1;
 try{await DB.doc("wboss/"+id+"/"+UID).set(rec)}
 catch(e){const st=await bossHitApplied(id,rec);
  /* 미적용 → 호출측 환급. 확인 불가 → 횟수만 유지. 들어감 → 아래 성공 처리. */
  if(st==="miss"){m.style.color="var(--bad)";m.textContent=bossWhy(e);return false}
  if(st==="unknown"){m.style.color="var(--bad)";m.textContent=bossWhy(e);return"keep"}}
 try{await bossMetaAdd(id,hp0,d,!mineRec.u)}catch(e){const prev=bossSnap[id]||{hp0,sum,n:0};bossSnap[id]={hp0,sum:(Number(prev.sum)||0)+d,n:(Number(prev.n)||0)+(!mineRec.u?1:0),x:prev.x||rec.x||0}}
 /* 횟수(C.wb[k])는 hitBoss 진입 때 이미 +1. 여기서 또 올리면 sync 전에 두 칸이 나간다. */
 if(dexAdd("bs",b.def[0]))note("dex","도감에 새 보스가 기록되었다: "+b.def[0]);bossKeepMaps(b.id);if(typeof gsAdd==="function")gsAdd("boss");/* if(typeof hmAdd==="function")hmAdd("boss"); *//* [임시] 하모시온 집계 · 보스 레이드 타격 · 2026-12-28 삭제: 바로 앞 if(typeof hmAdd…)hmAdd("boss"); 만 지우고 줄의 나머지는 남긴다 (js/crystal/harmotion.js) */C.gd=(C.gd||0)+cfg.hit;titleState();C.stats.bossHits=(C.stats.bossHits||0)+1;if(good)C.stats.bossRead=(C.stats.bossRead||0)+1;guardAdd(3);const mt=matGain(["boss"]);const dz=ef[2]?0:cfg.dz+ef[1];try{if(dz)gain(0,dz);else save()}catch(e){}checkTitles();
 const say=good?(act==="def"?" 반격을 막고 되받아쳤다!":act==="weak"?" 모인 마력을 꿰뚫었다! 약점 적중!":" 빈틈에 강타가 꽂혔다!"):act==="str"&&pt.id==="charge"?" 돌진에 반격당했다!":act==="weak"?" 약점을 찾지 못했다.":act==="def"?" 조심스럽게 싸웠다.":"";
 m.style.color="var(--mu)";m.textContent=BA[act].ic+" "+BA[act].nm+" → "+pt.ic+" "+pt.nm+":"+say+" "+b.def[0]+"에게 "+d+"의 피해"+(weak?" (약점 속성!)":"")+". 골드 +"+cfg.hit+", 절망도 +"+dz+"."+(mt?" "+mt+".":"")+(sum+d>=hp0?" 보스를 쓰러뜨렸다! 처치 보상을 받자.":"");
 drawBoss(k,b,bossMinePatch(bossLast[k]||[],rec));return true}

// 처치 보상: 참가했고, 보스가 쓰러졌고, 아직 안 받았을 때만
async function claimBoss(b){if(!C.wbp||!C.wbp[b.id]||(C.wbc&&C.wbc[b.id]))return null;let list=[];try{list=await bossList(b)}catch(e){return null}
 if(!bossDead(b.k,list,b.id))return null;const cfg=BOSS[b.k],top=list.slice().sort((a,x)=>(x.d||0)-(a.d||0))[0],mvp=!!top&&top.u===UID,r={g:cfg.kill.g,m:cfg.kill.m+(mvp?cfg.mvp:0)};
 if(C.wbc&&C.wbc[b.id])return null;bossKeepMaps(b.id,true);giveRw(r);dexAdd("bs",b.def[0],2);note("boss",(b.nm||cfg.nm)+" "+b.def[0]+" 처치 보상: "+rwTxt(r)+(mvp?" (피해 1위)":""));titleState();if(b.k==="d")C.stats.bossKillsD=(C.stats.bossKillsD||0)+1;else C.stats.bossKillsW=(C.stats.bossKillsW||0)+1;if(mvp)C.stats.bossMvp=(C.stats.bossMvp||0)+1;
 save();checkTitles();return{r,mvp}}
// 날짜가 넘어가기 직전에 쓰러뜨린 지난 보스의 보상을 자동으로 챙긴다.
async function autoClaimOld(inView){if(!C||!DB)return;const got=[];for(const b of [bossOf("d",1),bossOf("w",1)]){if(C.wbp&&C.wbp[b.id]&&!(C.wbc&&C.wbc[b.id])){const r=await claimBoss(b);if(r)got.push("지난 "+(b.nm||BOSS[b.k].nm)+" "+b.def[0]+" 처치 보상: "+rwTxt(r.r))}}
 if(!got.length)return;const m=inView?$("#bsm"):$("#hm");m.style.color="var(--mu)";m.textContent=got.join(" / ");if(!inView&&!$("#v-hub").hidden){$("#hc").querySelectorAll(".hc-grid b")[3].textContent=C.gd||0}}
$("#bsb").onclick=()=>hub();

// 마을 탭 요약: 오늘의 지금의 오전·오후 보스와 이번 주 주간 보스. 누르면 보스 레이드 화면으로 간다.
function hubBoss () {
   const box = $("#hbo");
   if (!box || !C) return;
   if (!DB) {
      box.innerHTML = "<p class='hint'>보스 레이드를 쓸 수 없다.</p>";
      return
   }
   bossDay();
   box.innerHTML="";
   
   ["d","w"].forEach(k => {
      const b = bossOf(k), cfg = BOSS[k], left = cfg.t - (C.wb[k] || 0), weak = (C.a || []).includes(b.def[2]),w=elT("div","dq"),cp=elT("div","dq-copy");
  cp.append(elT("b","",(b.nm||cfg.nm)+" · "+b.def[0]),elT("small","",(b.until||cfg.until)+" · "+(k==="d"?"남은 공격 ":"오늘 공격 ")+Math.max(0,left)+" / "+cfg.t+(weak?" · 약점 속성!":"")));
  const bt=elT("button","chip","도전");bt.type="button";bt.onclick=bossView;w.append(cp,bt);box.appendChild(w)})}
