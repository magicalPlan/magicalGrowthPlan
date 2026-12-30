/* 단서 조각 로직. 인수인계: data/event/HANDOFF.md
   데이터: common.js · pack.js (CLP · eventLive). 화면 #clp (html/act/ord.html).
   발견: room settle(x) · 서버 trip(lh/clue) · boss ebGrant(eb) → clpGain. 클라 clueClaim 은 가산 금지.
   C.clp={id,n,got}. tally/clue/{CLP.id}. clpOn ← eventLive() (날짜 또는 EVENT_FORCE).
   합계 쓰기: n=apiInc PATCH, top=하위 transaction(서버 addClueTally 동일).
   마일스톤 evEgg → 활성 팩 egg.inv (eggsEv / eggsEv2 / eggsEv3).
   TODO(다음 이벤트): tally/dr/{지난 id} 잔여 삭제 후 clpAlt·clpMigrateAlt 제거. */
let CLPN=0,CLPTOP=[],clpBusy=false,clpAt=0,clpMigBusy=false,clpMigDone=false;
const clpOn=()=>typeof eventLive==="function"?!!eventLive():(Date.now()>=CLP.from&&Date.now()<CLP.to);
const clpMine=()=>{if(!C)return{id:CLP.id,n:0,got:{}};if(!C.clp||C.clp.id!==CLP.id)C.clp={id:CLP.id,n:0,got:{}};C.clp.got=C.clp.got||{};return C.clp};
/* 단서 조각/물감 도트. pack.piece.img → /assets/event_items/{img}.png. 없으면 이모지(CLP.ic)만. */
const clpImgSrc=()=>{const f=CLP&&CLP.img?String(CLP.img).replace(/[^\w.-]/g,""):"";if(!f)return"";const u="/assets/event_items/"+f+".png";return typeof includeRoot==="function"?includeRoot(u):u};
function clpImg(cls){const src=clpImgSrc();if(!src)return null;const i=document.createElement("img");i.src=src;i.alt="";i.width=32;i.height=32;i.decoding="async";i.className="clp-ic-img"+(cls?" "+cls:"");return i}
function clpImgHtml(){const src=clpImgSrc();return src?'<img class="clp-ic-img inline" src="'+src+'" alt="" width="32" height="32" decoding="async">':(CLP&&CLP.ic||"")}
const clpPath=()=>"tally/clue/"+CLP.id;
/* COMPAT: 예전 우회로 칸. 이관(clpMigrateAlt)에만 읽고, 새로 쓰지 않는다.
   TODO(2026-12-21 삭제): RTDB tally/dr/{CLP.id} 이관 분기. 잔여가 없으면 clpAlt·clpMigrateAlt 를 걷어낸다. */
const clpAlt=()=>"tally/dr/"+CLP.id;

/* 조각 발견. src: "x"(출정) · "lh"(장기 토벌) · "clue"(단서 탐색) · "eb"(이벤트 보스 토벌 보상). o: {ok: 성공, done: 끝까지 마쳤는지, hr: 시간}.
   이벤트 기간이 아니면 아무것도 하지 않는다. 찾았으면 안내 문구를 돌려준다. 저장은 부른 쪽이 한다. */
function clpGain(src,o){if(!C||!clpOn())return "";o=o||{};const D=CLP.drop;let n=0;
 if(src==="x")n=Math.random()<(o.ok?D.x_ok:D.x_fail)?1:0;
 else if(src==="lh"){if(o.done&&o.ok)for(let i=0;i<(o.hr||0);i++)if(Math.random()<D.lh)n++}
 else if(src==="eb")n=Math.max(0,Number(D.eb)||0);
 else if(src==="clue"){const c=D.clue,hr=Math.max(0,o.hr||0);
  if(o.fix!=null){const full=Math.max(0,Number(o.fix)||0),max=Math.max(1,Number(o.hrMax)||1);
   if(o.done)n=o.ok?full:Math.round(full*(c.fail||.5));else n=Math.round(full*(hr/max)*(c.early||.5))}
  else if(o.done){let k=0;for(let i=0;i<hr;i++){k+=c.base;if(Math.random()<c.extra)k++}n=o.ok?k:Math.round(k*c.fail)}
  else for(let i=0;i<Math.floor(hr);i++)if(Math.random()<c.early)n++}
 if(n<=0)return "";const me=clpMine();me.n+=n;C.stats=C.stats||{};C.stats.clpN=Math.max(C.stats.clpN||0,me.n);clpAdd(n);
 return CLP.ic+" "+CLP.nm+" +"+n+" (내가 찾은 조각 "+me.n+"개)"}

/* 서버 합계 쓰기. 실패해도 게임은 이어진다.
   예전: clue 문서 통째 transaction(n+top). 지금: n=apiInc PATCH, top만 .../top transaction.
   CLPN 은 여기서 먼저 올리고, 폴링·스냅이 더 큰 서버 값만 clpTake 로 맞춘다. */
function clpAdd(n){if(!DB||!UID||!n||typeof XON==="function"&&!XON())return;const me=clpMine(),nm=String(typeof nmOf==="function"?nmOf():C.n||"").slice(0,20),add=Math.trunc(Number(n)||0);if(!add)return;
 const inc=typeof apiInc==="function"?apiInc(add):{".sv":{"increment":add}};
 CLPN+=add;DB.doc(clpPath()).patch({n:inc}).catch(()=>{});
 DB.doc(clpPath()+"/top").transact(cur=>{const top=(Array.isArray(cur)?cur:[]).filter(t=>t&&t.u!==UID);top.push({u:UID,n:nm,pt:me.n});return top.sort((a,x)=>x.pt-a.pt).slice(0,5)}).then(v=>{if(Array.isArray(v))CLPTOP=v}).catch(()=>{})}
function clpTake(v){if(!v)return false;const k=Math.max(Number(v.n)||0,Number(v.pts)||0);if(k<CLPN)return false;CLPN=k;if(Array.isArray(v.top))CLPTOP=v.top;return true}
/* 예전 우회로(tally/dr/{CLP.id})에만 쌓인 합계를 tally/clue 로 옮긴다. 이미 clue 가 같거나 더 크면 그대로 둔다.
   TODO(다음 이벤트): 이관이 끝난 뒤 tally/dr/{지난 CLP.id} 잔여 칸을 콘솔에서 삭제하고, clpAlt·clpMigrateAlt 를 제거한다. */
async function clpMigrateAlt(){if(!DB||clpMigDone||clpMigBusy||typeof XON==="function"&&!XON())return;clpMigBusy=true;
 try{const a=(await DB.doc(clpAlt()).get().catch(()=>null)),av=a&&a.exists?a.data():null,an=Math.max(Number(av&&av.n)||0,Number(av&&av.pts)||0);
  if(an<=0){clpMigDone=true;return}
  await DB.doc(clpPath()).transact(cur=>{const cn=Math.max(Number(cur&&cur.n)||0,Number(cur&&cur.pts)||0);if(an<=cn)return;
   const top=Array.isArray(av&&av.top)&&av.top.length?av.top.slice(0,5):(Array.isArray(cur&&cur.top)?cur.top:[]);return{n:an,top}}).catch(()=>{});
  clpMigDone=true}catch(e){}finally{clpMigBusy=false}}
/* 장기 의뢰를 보고 있는 동안에만 합계 칸을 POLL_HUB 마다 묻는다(SSE 없음). 처음 한 번 받고, 이후에는 더 커진 합계만 반영한다.
   ETag 로 같으면 본문은 받지 않는다. */
let unClp=null,clpGen=0;
function clpWatchStop(){if(!unClp)return;clpGen++;try{unClp()}catch(e){}unClp=null}
function clpWatchStart(){if(!DB||typeof XON!=="function"||!XON()||unClp)return;if(!clpOn())return;const gen=++clpGen;
 const take=v=>{if(gen!==clpGen||!clpTake(v))return;if(typeof $==="function"&&$("#v-ord")&&!$("#v-ord").hidden)clpDraw(true)};
 unClp=DB.doc(clpPath()).onSnapshot(sn=>take(sn.exists?sn.data():null),()=>{},POLL_HUB)}
async function clpLoad(){if(!DB||clpBusy)return;clpBusy=true;try{await clpMigrateAlt();const s=await DB.doc(clpPath()).get(),v=s.exists?s.data():null;
  if(v){const n=Math.max(Number(v.n)||0,Number(v.pts)||0);if(n>=CLPN){CLPN=n;if(Array.isArray(v.top))CLPTOP=v.top}}clpAt=Date.now()}catch(e){}finally{clpBusy=false}
 if($("#v-ord")&&!$("#v-ord").hidden)clpDraw(true)}

function clpEvEggMeta(inv){if(inv==="eggsEv3")return typeof PET_EV3!=="undefined"?PET_EV3:null;if(inv==="eggsEv2")return typeof PET_EV2!=="undefined"?PET_EV2:null;return typeof PET_EV!=="undefined"?PET_EV:null}
// 단계 보상 받기: 합계가 그 단계에 닿았고, 조각을 1개 이상 찾았고, 아직 안 받았을 때만.
function clpClaim(i){const me=clpMine(),s=CLP.ms[i];if(!s||me.got[i]||me.n<1||CLPN<Math.ceil(CLP.goal*s[0]))return;const r=s[1],bits=[];
 C.inv=C.inv||{};if(r.g){C.gd=(C.gd||0)+r.g;bits.push("골드 +"+r.g)}if(r.m){C.inv.mana=(C.inv.mana||0)+r.m;bits.push("마력석 +"+r.m)}
 Object.entries(r.it||{}).forEach(([id,k])=>{C.inv[id]=(C.inv[id]||0)+k;try{dexAdd("it",id)}catch(e){}const x=ITM.find(t=>t[0]===id);bits.push((x?x[1]:id)+" +"+k)});
 Object.entries(r.mat||{}).forEach(([id,k])=>{C.inv[id]=(C.inv[id]||0)+k;bits.push((typeof cfName==="function"?cfName(id):id)+" +"+k)});
 if(r.evEgg){const live=typeof eventLive==="function"?eventLive():null,egg=(live&&live.egg)||(typeof EVENT!=="undefined"&&EVENT&&EVENT.egg)||null;
  const inv=egg&&(egg.inv==="eggsEv2"||egg.inv==="eggsEv3")?egg.inv:"eggsEv",E=clpEvEggMeta(inv);
  C[inv]=(C[inv]||0)+r.evEgg;bits.push((E?E.ic+" "+E.nm:"이벤트 알")+" +"+r.evEgg)}
 me.got[i]=1;titleState();if(s[0]>=1)C.stats.clpGoal=1;C.stats.maxGold=Math.max(C.stats.maxGold||0,C.gd||0);
 note("quest",CLP.nm+" '"+s[2]+"' 보상: "+bits.join(", "));save();checkTitles();toast(CLP.ic+" '"+s[2]+"' 보상을 받았다!");clpDraw(true)}

function clpRwTxt(r){const b=[];if(r.g)b.push("골드 "+r.g);if(r.m)b.push("마력석 "+r.m);
 Object.entries(r.it||{}).forEach(([id,k])=>{const x=ITM.find(t=>t[0]===id);b.push((x?x[1]:id)+" "+k)});
 Object.entries(r.mat||{}).forEach(([id,k])=>b.push((typeof cfName==="function"?cfName(id):id)+" "+k));
 if(r.evEgg){const egg=typeof EVENT!=="undefined"&&EVENT&&EVENT.egg,E=clpEvEggMeta(egg&&egg.inv);b.push((E?E.nm:"이벤트 알")+" "+r.evEgg)}return b.join(", ")}

/* 잠긴 이야기. 합계(n)가 되면 행을 그리고, storyFlag(합계+날짜+밑그림 mg+0점 횟수)가 true 일 때만 '스토리 보기'로 연다.
   날짜·밑그림·0점만 남았으면 잠금 안내. lock.wait 가 있으면 그 문구만 보인다. 글은 STORY_INDEX_URL→chapters/*.json, 합계는 CLPN·MGN.
   반환: { chapters:[{id,title,lead,world,shards}], shards:[...평탄...] }. 옛 단일 {shards} 파일도 받는다. */
let storyBook=null,storyBookP=null,clpStoryGen=0,MGN=0,mgnAt=0,mgnPath="";
function storyIndexBase(url){const bare=String(url||"").split("?")[0];const i=bare.lastIndexOf("/");const fb=typeof includeRoot==="function"?includeRoot("/data/story/"):"/data/story/";return i>=0?bare.slice(0,i+1):fb}
function storyFileUrl(file,base){if(!file)return"";if(/^(https?:)?\/\//.test(file))return file;if(file.charAt(0)==="/")return typeof includeRoot==="function"?includeRoot(file):file;if(file.indexOf("data/")===0){const u="/"+file;return typeof includeRoot==="function"?includeRoot(u):u}return(base||(typeof includeRoot==="function"?includeRoot("/data/story/"):"/data/story/"))+file}
function storyLoad(){const indexUrl=typeof STORY_INDEX_URL!=="undefined"?STORY_INDEX_URL:(typeof STORY_URL!=="undefined"?STORY_URL:"");if(!indexUrl)return Promise.reject();if(storyBook)return Promise.resolve(storyBook);if(storyBookP)return storyBookP;
 storyBookP=fetch(indexUrl).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()}).then(idx=>{
  /* 예전: 한 파일에 shards 만. */if(Array.isArray(idx&&idx.shards)&&!Array.isArray(idx.chapters)){storyBook={chapters:[{id:"",title:"",lead:"",world:true,order:0,shards:idx.shards}],shards:idx.shards.slice()};return storyBook}
  const rows=Array.isArray(idx&&idx.chapters)?idx.chapters:[],base=storyIndexBase(indexUrl);
  return Promise.all(rows.map((ch,i)=>{if(!ch||!ch.file)return Promise.resolve(null);
   return fetch(storyFileUrl(ch.file,base)).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()}).then(body=>{
    const shards=Array.isArray(body&&body.shards)?body.shards:(Array.isArray(body&&body.episodes)?body.episodes:[]);
    return{id:String(body&&body.id||ch.id||""),title:String(body&&body.title||ch.title||""),lead:String(body&&body.lead||ch.lead||""),
     order:ch.order!=null?Number(ch.order):i,world:ch.world!==false&&ch.open!==false,shards}}).catch(()=>null)})).then(loaded=>{
   const chapters=loaded.filter(Boolean).sort((a,b)=>(a.order||0)-(b.order||0));const shards=[];
   chapters.forEach(ch=>{(ch.shards||[]).forEach(s=>{if(!s||!s.id)return;shards.push(s)})});
   storyBook={chapters,shards};return storyBook})}).catch(e=>{storyBookP=null;throw e});return storyBookP}
/* 밑그림 총합(MGN). lock.mg 가 있는 잠금만 읽는다. 30초 안이면 캐시. */
function mgTotalLoad(force){const lock=(typeof STORY_LOCK!=="undefined"&&STORY_LOCK||[]).find(l=>l&&l.mg!=null);if(!lock)return Promise.resolve(MGN);
 const path=typeof storyMgPath==="function"?storyMgPath(lock):"event_minigame/flanders/total_amount";
 if(!force&&mgnPath===path&&Date.now()-mgnAt<30000)return Promise.resolve(MGN);
 if(!DB||typeof XON==="function"&&!XON())return Promise.resolve(MGN);
 return DB.doc(path).get().then(s=>{const v=s.exists?s.data():null;MGN=Math.max(0,Number(v)||0);mgnAt=Date.now();mgnPath=path;return MGN}).catch(()=>MGN)}
function clpStoryWaitTxt(lock,now,mg){const bits=[];
 if(lock.at!=null&&(Number(now)||0)<lock.at&&typeof storyAtTxt==="function"){const at=storyAtTxt(lock.at);if(at)bits.push(at+"에 열림")}
 if(lock.mg!=null&&(Number(mg)||0)<(Number(lock.mg)||0)){const need=Math.max(0,(Number(lock.mg)||0)-(Number(mg)||0));bits.push("밑그림 합계 "+need.toLocaleString()+"장 남음")}
 if(lock.zero!=null){const got=typeof storyZeroGot==="function"?storyZeroGot():0;if(got<(Number(lock.zero)||0)){if(lock.wait)return "🔒 "+String(lock.wait);bits.push("아직 잠겨 있다")}}
 return bits.length?"🔒 "+bits.join(" · "):"🔒 아직 잠겨 있다"}
function clpStories(host){if(!host||typeof STORY_LOCK==="undefined"||typeof storyReachN!=="function")return;
 const now=Date.now(),rows=STORY_LOCK.filter(lock=>storyReachN(lock,CLPN));if(!rows.length)return;
 const slot=elT("div","clp-stories"),gen=++clpStoryGen;host.appendChild(slot);
 const needMg=rows.some(l=>l&&l.mg!=null);
 Promise.all([storyLoad(),needMg?mgTotalLoad():Promise.resolve(MGN)]).then(([book,mg])=>{if(gen!==clpStoryGen||!slot.isConnected)return;const list=Array.isArray(book&&book.shards)?book.shards:[];
  rows.forEach(lock=>{const story=list.find(s=>s&&s.id===lock.id);if(!story||!story.start)return;const ready=typeof storyFlag==="function"&&storyFlag(lock,CLPN,now,mg);const row=elT("div","clp-story"+(ready?"":" wait"));
   row.appendChild(elT("span","clp-story-name",story.title||"이야기"));
   if(ready){const b=elT("button","chip","스토리 보기");b.type="button";b.onclick=()=>{const open=()=>{if(typeof vnOpen==="function")vnOpen(story)};
    if(lock.mg==null){if(!storyFlag(lock,CLPN,Date.now(),MGN))return;open();return}
    mgTotalLoad(true).then(v=>{if(!storyFlag(lock,CLPN,Date.now(),v)){toast&&toast("아직 밑그림 합계가 부족하다.");clpDraw(true);return}open()}).catch(()=>{})};row.appendChild(b)}
   else row.appendChild(elT("span","clp-story-wait",clpStoryWaitTxt(lock,now,mg)));
   slot.appendChild(row)});
  if(!slot.childNodes.length)slot.remove()}).catch(()=>{if(gen===clpStoryGen&&slot.isConnected)slot.appendChild(elT("p","hint","이야기를 불러오지 못했다."))})}

/* 장기 의뢰의 단서 조각 칸. 이벤트 전에는 예고만, 기간 중에는 진행도, 끝난 뒤에는 결과와 남은 보상을 보여 준다.
   위: 모두의 합계(큰 숫자)와 단계 표시가 달린 막대 · 가운데: 단계 보상 2×2 · 아래: 내 조각, 많이 찾은 사람, 찾는 곳.
   제목 옆 그림은 pack.piece.img(assets/event_items). 없으면 CLP.ic. 획득 문구는 CLP_MARK→clpImgHtml. */
/* KST 벽시계 문구. pack 의 from/to 를 UI에 그대로 쓴다. */
function clpWhen(t){const d=new Date(Number(t)+9*36e5);const mi=d.getUTCMinutes();return (d.getUTCMonth()+1)+"월 "+d.getUTCDate()+"일 "+d.getUTCHours()+"시"+(mi?String(mi).padStart(2,"0")+"분":"");}
function clpDraw(noFetch){const box=$("#clp");if(!box||!C)return;const now=Date.now(),me=clpMine(),live=clpOn(),before=!live&&now<CLP.from,after=!live&&now>=CLP.to;box.innerHTML="";
 const c=elT("div","card clp-card");box.appendChild(c);
 const hd=elT("div","clp-hd"),ic=elT("span","clp-ic"),im=clpImg();if(im)ic.appendChild(im);else ic.textContent=CLP.ic||"";hd.append(ic,(()=>{const t=elT("div","clp-ht");const tag=before?clpWhen(CLP.from)+" 시작":after?"종료":(live&&(now<CLP.from||now>=CLP.to))?"미리보기":"남은 시간 "+cdTxt(Math.max(0,CLP.to-now));t.append(elT("p","boss-tag","서버 공동 이벤트 · "+tag),elT("h2","",CLP.nm+" 모으기"));return t})());c.appendChild(hd);
 c.appendChild(elT("p","clp-ds",CLP.ds));
 if(before){c.appendChild(elT("p","hint",clpWhen(CLP.from)+"부터 "+clpWhen(CLP.to)+"까지 출정, 장기 토벌, 단서 탐색, 이벤트 보스 토벌에서 찾을 수 있다. 단서 탐색에서 가장 많이 나온다. 모두가 찾은 조각이 하나로 모여 목표 "+CLP.goal.toLocaleString()+"개에 도전한다."));if(typeof ordMarks==="function")ordMarks();return}
 const pct=Math.min(1,CLPN/CLP.goal),big=elT("div","clp-big");
 big.append(elT("b",null,CLPN.toLocaleString()),elT("span",null," / "+CLP.goal.toLocaleString()+"개"),elT("em",null,CLPN>=CLP.goal?"목표 달성!":Math.floor(pct*100)+"%"));c.appendChild(big);
 const bar=elT("div","bar clp-bar"),f=elT("i");f.style.width=(pct*100)+"%";bar.appendChild(f);
 CLP.ms.forEach(s=>{const t=elT("span","clp-tick"+(CLPN>=CLP.goal*s[0]?" on":""));t.style.left=(s[0]*100)+"%";bar.appendChild(t)});c.appendChild(bar);
 const grid=elT("div","clp-ms");CLP.ms.forEach((s,i)=>{const need=Math.ceil(CLP.goal*s[0]),reach=CLPN>=need,got=!!me.got[i],w=elT("div","clp-m"+(got?" got":reach?" ready":""));
  w.append(elT("small","clp-mn",(got?"✓ ":reach?"🎁 ":"")+need.toLocaleString()+"개"),elT("b",null,s[2]),elT("small","clp-mr",clpRwTxt(s[1])));
  if(!reach)w.appendChild(elT("span","clp-lock","🔒 "+(need-CLPN).toLocaleString()+"개 남음"));
  else{const b=elT("button","chip",got?"받았다":me.n<1?"조각 1개 필요":"보상 받기");b.type="button";b.disabled=got||me.n<1;b.onclick=()=>clpClaim(i);w.appendChild(b)}grid.appendChild(w)});c.appendChild(grid);
 const ft=elT("div","clp-ft");ft.appendChild(elT("p","clp-me","내가 찾은 조각 "+me.n.toLocaleString()+"개"+(me.n<1?" · 1개 이상 찾아야 보상을 받는다":"")));
 if(CLPTOP.length){const tp=elT("div","clp-top");tp.appendChild(elT("small",null,"많이 찾은 마법소녀"));CLPTOP.slice(0,5).forEach((t,i)=>tp.appendChild(elT("span","clp-chip"+(t.u===UID?" me":""),["🥇","🥈","🥉","4","5"][i]+" "+cn(t.u,t.n)+" "+(Number(t.pt)||0))));ft.appendChild(tp)}
 const wh=elT("div","clp-where");wh.appendChild(elT("small",null,"찾는 곳"));[["🔍 단서 탐색","시간당 약 2.5개"],["🗺 장기 토벌","시간당 "+Math.round(CLP.drop.lh*100)+"%"],["⚑ 출정","성공 "+Math.round(CLP.drop.x_ok*100)+"%"],["❄ 이벤트 보스","토벌 보상 "+CLP.drop.eb+"개"]].forEach(([a,b])=>{const sp=elT("span","clp-chip");sp.append(elT("b",null,a+" "),document.createTextNode(b));wh.appendChild(sp)});ft.appendChild(wh);
 c.appendChild(ft);clpStories(c);if(typeof ordMarks==="function")ordMarks();
 if(!before&&!after&&!noFetch){if(!unClp)clpWatchStart();if(!clpAt)clpLoad()}
 else{if(unClp)clpWatchStop();if(!noFetch&&Date.now()-clpAt>30000)clpLoad()}}
