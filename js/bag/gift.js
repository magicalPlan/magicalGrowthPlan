/* 받은 선물함(ginbox) · 열기(rgUse) · 프로필 보내기.
   가방 UI(js/bag/bag.js) 다음. LIVE 권위 = ginbox/{나}. LEGACY gift/·c.rg 이관은 TODO.
   updNav 뱃지·마을 hub 의 applyGift 가 ginList 를 참조. */

/* 받은 선물함 캐시. updNav(가방 뱃지)·가방 UI가 참조. */
let ginList=[],ginIds="",ginReady=false,unGin=null,ginGen=0,ginMigBusy=false,ginTrimBusy=false;

/* ── 선물 동기화 ─────────────────────────────────────────────
   LIVE(현재):
     · 목록·화면 권위 = ginbox/{나}/{id}. 계정 c.rg 에 목록을 두지 않음.
     · 송신 = ginbox/{상대}/{ginNewId} 만. gift/ 미기입. 일일·슬롯(0~3) 한도 없음(삭제됨).
     · 상한 = RG_MAX(30). ginApply 가 넘치면 오래된 것부터 서버 삭제.
     · 알림 = giftNtin → ntin live → note("gift"). ginApply 는 목록만.
     · 소모 = rgUse 낙관 반영 후 ginbox 삭제. 실패 시 그 칸만 되돌림(ginPendDel).
   LEGACY(구버전 잔여 — 새 선물은 타지 않음):
     · gift/{나}/{보낸이}/{0~3} · giftn · C.gsl(일일 한도) 송신 경로 → 이미 삭제됨.
     · ginPullGift / ginSlotId / giftSweep / C.gs = gift/·옛 c.rg 이관용.
     · ginMigrate = 계정 c.rg → ginbox 1회. ginboxV>=1 이면 no-op.
   TODO(2026-12-21 삭제): gift/·giftn 잔여·미이관 c.rg 가 없으면 아래를 한 번에 걷어낸다.
     ginSlotId, ginMigId, ginMigrate, ginPullGift, giftSweep, C.gs·ginboxV·c.rg 의존,
     giftBoxMerge, applyGift 의 migrate/pull 호출, RTDB gift/·giftn 규칙.
     남길 것: ginWatch·ginApply·rgUse(ginbox)·ginNewId. (leave·시즌 wipe 는 ginbox 만)
   ─────────────────────────────────────────────────────────── */
const ginPath=id=>"ginbox/"+UID+"/"+id;
/* TODO(선물 LEGACY 제거) */ const ginSlotId=(from,slot)=>String(from)+"_"+Number(slot); /* gift/ 슬롯 0~3 이관 id */
/* TODO(선물 LEGACY 제거) */ const ginMigId=(u,ts,g)=>"m_"+String(u||"x")+"_"+Number(ts||0)+"_"+String(g||""); /* c.rg·옛 gift 단건 id */
/* LIVE: 새 선물 문서 id. 매번 고유 → 이전 선물 덮어쓰기 없음. */
const ginNewId=from=>"n_"+String(from)+"_"+Date.now()+"_"+Math.random().toString(36).slice(2,8);
let ginPullBusy=false,ginPendDel=new Set();
/* ginbox·(LEGACY)gift 삭제. 404(이미 없음)는 성공. 잠깐 실패하면 짧게 재시도. */
async function giftDbDel(path){if(!DB||!path)return false;for(let i=0;i<3;i++){try{await DB.doc(path).delete();return true}catch(e){const c=String(e&&e.message||e);if(c==="404")return true;if(i<2)await new Promise(r=>setTimeout(r,200*(i+1)))}}return false}
/* 마을·가방 진입: LIVE ginWatch + LEGACY ginMigrate·ginPullGift. */
async function applyGift(){if(!AUTH.uid||!C||!DB||LOCAL)return;try{await ginMigrate()}catch(e){}ginWatch();try{await ginPullGift()}catch(e){}}
/* TODO(선물 LEGACY 제거): 계정 c.rg → ginbox 1회. ginboxV>=1 이면 끝. */
async function ginMigrate(){if(!C||!DB||!AUTH.uid||(Number(C.ginboxV)||0)>=1||ginMigBusy)return;ginMigBusy=true;
 try{const puts=[],seen={};
  (Array.isArray(C.rg)?C.rg:[]).forEach(x=>{if(!x||GV[x.g]==null)return;const id=ginMigId(x.u,x.ts,x.g);if(seen[id])return;seen[id]=1;
   puts.push(DB.doc(ginPath(id)).set({g:x.g,n:String(x.n||"누군가").slice(0,20),u:String(x.u||""),ts:Number(x.ts)||Date.now()}).catch(()=>{}))});
  try{await ginPullGift(puts,seen)}catch(e){}
  if(puts.length)await Promise.all(puts);
  C.ginboxV=1;C.rg=[];if(typeof saveNow==="function")saveNow();else save()}finally{ginMigBusy=false}}
/* TODO(선물 LEGACY 제거): gift/ 잔여 → ginbox 보충. 새 송신은 gift/ 미사용. */
async function ginPullGift(puts,seen){if(!AUTH.uid||!C||!DB||LOCAL)return;if(!puts&&ginPullBusy)return;const own=!puts;if(own){ginPullBusy=true;puts=[];seen={}}
 try{C.gs=C.gs&&typeof C.gs==="object"?C.gs:{};const s=await once(DB.collection("gift/"+UID));let bump=false;
  s.docs.forEach(d=>{const f=d.id,v=d.data();if(!v||typeof v!=="object")return;
   const add=(key,slot,row)=>{if(!row||GV[row.g]==null||typeof row.ts!=="number")return;
    if((Number(C.gs[key])||0)>=row.ts)return;const id=slot==null?ginMigId(f,row.ts,row.g):ginSlotId(f,slot);if(seen[id])return;seen[id]=1;
    const body={g:row.g,n:String(row.n||"누군가").slice(0,20),u:f,ts:row.ts};if(slot!=null)body.slot=slot;
    puts.push(DB.doc(ginPath(id)).set(body).then(()=>{C.gs[key]=Math.max(Number(C.gs[key])||0,row.ts);bump=true}).catch(()=>{}))};
   if(v.g!=null&&v.ts!=null)add(f,null,v);
   Object.keys(v).filter(k=>/^[0-3]$/.test(k)).forEach(k=>add(f+"_"+k,Number(k),v[k]))});
  if(own){if(puts.length)await Promise.all(puts);if(bump){if(typeof saveNow==="function")saveNow();else save()}}}
 catch(e){}finally{if(own)ginPullBusy=false}}
/* LIVE: ginbox live. 목록·내비. 도착 알림은 giftNtin→ntin. */
function ginWatch(){if(!AUTH.uid||!C||!DB||LOCAL)return;const gen=++ginGen;
 if(unGin){try{unGin()}catch(e){}unGin=null}ginReady=false;
 const take=sn=>{if(gen!==ginGen||!AUTH.uid||!C)return;ginApply(sn.docs||[])};
 try{once(DB.collection("ginbox/"+UID)).then(take).catch(()=>{})}catch(e){}
 unGin=DB.collection("ginbox/"+UID).live().onSnapshot(take,()=>{},30000)}
/* LIVE: 스냅 → ginList. RG_MAX 초과 시 오래된 ginbox 문서 삭제. */
function ginApply(docs){const items=[];
 (docs||[]).forEach(d=>{const v=typeof d.data==="function"?d.data():d;if(!v||typeof v!=="object"||GV[v.g]==null)return;
  const id=d.id;if(!id||ginPendDel.has(id))return;items.push({id,g:v.g,n:String(v.n||"누군가").slice(0,20),u:String(v.u||""),ts:Number(v.ts)||0})});
 items.sort((a,b)=>(a.ts-b.ts)||(a.id<b.id?-1:1));
 const cap=typeof RG_MAX==="number"?RG_MAX:30;
 if(items.length>cap&&!ginTrimBusy){ginTrimBusy=true;const drop=items.slice(0,items.length-cap);
  Promise.all(drop.map(x=>DB.doc(ginPath(x.id)).delete().catch(()=>{}))).finally(()=>{ginTrimBusy=false})}
 ginList=items.length>cap?items.slice(-cap):items;ginIds=ginList.map(x=>x.id).join("|");ginReady=true;
 updNav();if(!$("#v-bag").hidden)drawRG()}
const rgVal=g=>Math.round(GV[g]*(traitIs(C,"kind")?(traitFx(C).giftMul||1.5):1)*(1+(typeof petEff==="function"?petEff("gift"):0)));
const rgEff=g=>"절망도 -"+rgVal(g)+(GIFT_EX[g]?" · 경험치 +"+GIFT_EX[g]:"");
function rgGroups(){const m={};ginList.forEach(x=>{if(x&&x.g!=null&&GV[x.g]!=null)m[x.g]=(m[x.g]||0)+1});return Object.keys(m).map(g=>({g,n:m[g]}))}
/* LIVE: 열기. 낙관 반영 → ginbox 삭제. LEGACY giftSweep 은 구 id 만 gift/ 청소. */
async function rgUse(key){const m=$("#bgm");if(C.fall){bag("타락한 동안에는 선물의 온기가 닿지 않는다.");m.style.color="var(--bad)";return}
 const list=key==="all"?ginList.slice():(()=>{const i=ginList.findIndex(x=>x&&x.g===key);return i<0?[]:[ginList[i]]})();if(!list.length)return;if(key==="all"&&!confirm("정말 모두 열까?"))return;if((C.dz||0)<=0)return bag("절망도가 이미 0이다. 선물은 아껴 두자.");
 C.gs=C.gs&&typeof C.gs==="object"?C.gs:{};const opened=[];const b0=C.dz;let xs=0;
 const paintDz=()=>{const bar=$("#hc .hc-dz .bar i"),t=$("#hc .hc-dz b");if(bar&&C){bar.style.width=(C.dz||0)+"%";if(t)t.textContent=typeof hcNum3==="function"?hcNum3(C.dz||0):(C.dz||0)}const fb=$("#fbar");if(fb&&(C.dz||0)<90)fb.innerHTML="";try{if(typeof paintPw==="function")paintPw()}catch(e){}};
 const takeOne=x=>{const z0=C.dz||0,e0=C.ex||0;ginPendDel.add(x.id);ginList=ginList.filter(y=>y&&y.id!==x.id);ginIds=ginList.map(y=>y.id).join("|");
  const add=GIFT_EX[x.g]||0;xs+=add;titleState();C.stats.giftsUsed=(C.stats.giftsUsed||0)+1;gain(add,-rgVal(x.g));
  opened.push({x,dDz:(C.dz||0)-z0,dEx:(C.ex||0)-e0});paintDz();updNav();if(!$("#v-bag").hidden)drawRG()};
 const undoOne=o=>{if(!o||!o.x)return;ginPendDel.delete(o.x.id);if(!ginList.some(y=>y&&y.id===o.x.id)){ginList.push(o.x);ginList.sort((a,b)=>(a.ts-b.ts)||(a.id<b.id?-1:1));ginIds=ginList.map(y=>y.id).join("|")}
  C.stats.giftsUsed=Math.max(0,(C.stats.giftsUsed||0)-1);C.dz=Math.max(dzFloorToday(),Math.min(100,(C.dz||0)-o.dDz));C.ex=Math.max(0,(C.ex||0)-o.dEx);if(typeof lvOf==="function")C.lv=lvOf(C.ex);
  paintDz();updNav();if(!$("#v-bag").hidden)drawRG()};
 /* TODO(선물 LEGACY 제거): 구 슬롯 id(uid_0~3)·m_ 만 gift/ 청소. n_… 은 스킵. */
 const giftSweep=x=>{const ts=Number(x.ts)||Date.now(),id=String(x.id||""),slotM=id.match(/^(.+)_([0-3])$/);
  if(slotM){C.gs[slotM[1]+"_"+slotM[2]]=Math.max(Number(C.gs[slotM[1]+"_"+slotM[2]])||0,ts);giftDbDel("gift/"+UID+"/"+slotM[1]+"/"+slotM[2]);return}
  if(/^m_/.test(id)&&x.u){C.gs[x.u]=Math.max(Number(C.gs[x.u])||0,ts);giftDbDel("gift/"+UID+"/"+x.u)}};
 list.forEach(takeOne);
 if(!opened.length){bag("선물을 열지 못했다. 잠시 뒤 다시 시도해 보자.");if(m)m.style.color="var(--bad)";return}
 const nm=ITM.find(x=>x[0]===opened[0].x.g),drop=b0-(C.dz||0);
 note("gift",(opened.length>1?"선물 "+opened.length+"개":(nm?nm[1]:"선물"))+"을(를) 열었다. 절망도가 "+drop+" 내려갔다.");
 bag((opened.length>1?"선물 "+opened.length+"개를 열었다. ":(nm?nm[1]:"선물")+"을(를) 열었다. ")+"마음이 따뜻해진다. 절망도가 "+drop+" 내려갔다."+(xs?" 경험치 +"+xs+".":""));
 if(typeof saveNow==="function"){saveNow();try{if(typeof saveNowRetry==="function")saveNowRetry(3,1500)}catch(e){}}
 if(!(DB&&AUTH.uid)){opened.forEach(o=>ginPendDel.delete(o.x.id));return}
 opened.forEach(o=>{giftDbDel(ginPath(o.x.id)).then(ok=>{if(ok){ginPendDel.delete(o.x.id);giftSweep(o.x);return}
  undoOne(o);bag("일부 선물을 서버에서 지우지 못해 되돌렸다. 잠시 뒤 다시 열어 보자.");if(m)m.style.color="var(--bad)";
  if(typeof saveNow==="function")saveNow()}).catch(()=>{undoOne(o);if(typeof saveNow==="function")saveNow()})})}
/* LIVE: 가방 받은 선물함 UI. */
function drawRG(){const box=$("#bgrg");if(!box||!C)return;box.innerHTML="";const rg=ginList,gr=rgGroups();
 $("#rgh").textContent="친구에게 받은 선물은 여기에 보관된다. 필요할 때 열어 절망도를 낮추자. (보관 "+rg.length+" / "+RG_MAX+")";
 if(!gr.length){box.appendChild(elT("p","hint","받은 선물이 없다."));return}
 gr.forEach(({g,n})=>{const it=ITM.find(t=>t[0]===g);if(!it)return;const w=document.createElement("div");w.style.cssText="display:flex;gap:8px";
  const c=elT("div","chip it-row");c.style.cssText="flex:1;text-align:left;cursor:default";const tx=elT("div");tx.style.minWidth="0";
  tx.append(elT("b","",(ITEM_IMG[g]?"":"🎁 ")+it[1]+" x"+n),elT("small","",rgEff(g)));tx.querySelector("small").style.cssText="display:block;color:var(--mu);font-weight:400";
  const ic=itIc(g);if(ic)c.append(ic,tx);else c.append(tx);
  const b=elT("button","chip","열기");b.type="button";b.style.cssText="flex:0 0 auto;min-width:0;padding:10px 14px";b.disabled=!!C.fall;b.onclick=()=>rgUse(g);w.append(c,b);box.appendChild(w)});
 if(rg.length>1){const a=elT("button","btn g","모두 열기 (절망도 -"+rg.reduce((s,x)=>s+rgVal(x.g),0)+")");a.type="button";a.disabled=!!C.fall;a.onclick=()=>rgUse("all");box.appendChild(a)}}
/* LIVE: 프로필에서 선물 보내기. ginbox 고유 id 만. 일일·슬롯 한도 UI 없음.
   보낸 뒤 패널을 닫지 않는다 — 이어서 고르거나 같은 선물을 더 보낼 수 있게. */
$("#pfg").onclick=()=>{const gb=$("#gbox"),u=pfU;if(!gb.hidden){gb.hidden=true;return}
 C.inv=C.inv||{};let sel=null;
 const paint=()=>{gb.hidden=false;gb.innerHTML="";
  gb.appendChild(elT("p","hint","보낼 선물을 고르자. 받는 쪽 보관함은 최대 "+RG_MAX+"개다."));
  const own=ITM.filter(x=>x[0][0]==="g"&&(C.inv[x[0]]||0)>0);
  if(!own.length){sel=null;gb.appendChild(elT("p","hint","가방에 선물이 없다. 상점에서 사거나 공방에서 만들 수 있다."));return}
  if(sel!=null&&!(C.inv[sel]>0))sel=null;
  const row=document.createElement("div");row.className="row";row.style.margin="10px 0";
  own.forEach(x=>{const b=document.createElement("button");b.type="button";b.className="chip";b.textContent=x[1]+" x"+C.inv[x[0]];{const ic=itIc(x[0],"sm");if(ic)b.prepend(ic)}
   b.setAttribute("aria-pressed",sel===x[0]?"true":"false");
   b.onclick=()=>{sel=x[0];row.querySelectorAll(".chip").forEach(c=>c.setAttribute("aria-pressed",c===b?"true":"false"))};row.appendChild(b)});
  const go=document.createElement("button");go.type="button";go.className="btn";go.textContent="보내기";
  go.onclick=async()=>{const m=$("#pfm");if(!sel){m.style.color="var(--bad)";m.textContent="보낼 선물을 골라야 한다.";return}
   if(!(C.inv[sel]>0)){m.style.color="var(--bad)";m.textContent="그 선물이 더 이상 없다.";paint();return}
   go.disabled=true;const sent=sel;
   try{/* LIVE: ginbox 고유 id. gift/·슬롯 덮어쓰기·일일 한도 없음. 알림은 giftNtin→ntin. */
    await DB.doc("ginbox/"+u+"/"+ginNewId(UID)).set({g:sent,n:nmOf(),u:UID,ts:{".sv":"timestamp"}});
    C.inv[sent]=(C.inv[sent]||0)-1;if(C.inv[sent]<=0)delete C.inv[sent];
    titleState();C.stats.gifts=(C.stats.gifts||0)+1;save();checkTitles();if(typeof gsAdd==="function")gsAdd("gift");
    try{if(typeof drawDQ==="function"&&$("#v-hub")&&!$("#v-hub").hidden)drawDQ()}catch(e){}
    m.style.color="var(--mu)";m.textContent="선물을 보냈다.";paint()}
   catch(e){m.style.color="var(--bad)";m.textContent="지금은 보낼 수 없다. 서버 규칙에 ginbox 쓰기가 열려 있는지도 확인해야 한다.";go.disabled=false}};
  gb.append(row,go)};
 paint()};
