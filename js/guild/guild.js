/* 협회. 마을 시설 화면(facView)의 등대 카드와 마을 시설 사이 카드 · 협회 화면(#v-guild: 가입 전 가입 목록, 가입 뒤 내 협회).
   화면: html/guild/guild.html · 목록: data/guild/list.js · 모양: css/guild/guild.css
   가입은 서버 권위: guild/go/{uid}/{reqId}={g,ts} → Functions guildGo(functions/account/guild-join.js)가
   계정 c.guild · 인원 수 meta/guilds · 명부 guildm/{협회}/u/{uid} 를 한 트랜잭션으로 쓴다.
   클라는 c/guild · c/gq 를 PATCH 하지 않는다(guildStripPatch). LOCAL 만 로컬 저장. 회귀해도 소속과 탈퇴 번호는 남는다(RST_KEEP: js/notice.js · functions/account-rst.js).
   탈퇴: guild/out/{uid}/{reqId}={ts} → Functions guildOut(applyGuildQuit)이 소속·명부·인원 수·채팅 권한을 지우고 c.gq 에 시즌 회귀 번호(meta/rst.id)를 남긴다.
   직접 탈퇴는 그 번호마다 한 번. 같은 번호면 서버가 why=used.
   60일 미접속으로 휴면이 되면 서버가 자동으로 탈퇴시킨다(functions/dormant.js → applyGuildLeave). 회원 탈퇴(functions/leave.js)도 명부와 인원 수를 정리한다. 휴면·회원 탈퇴는 c.gq 를 쓰지 않는다. 돌아오면 가입 전 상태로 보인다. */
const guildList=()=>typeof GUILDS!=="undefined"&&Array.isArray(GUILDS)?GUILDS:[];
const guildOf=id=>guildList().find(g=>g.id===id)||null;
const guildMine=()=>C?guildOf(C.guild):null;
function guildStripPatch(body){if(!body)return body;Object.keys(body).forEach(k=>{if(k==="c/guild"||k.indexOf("c/guild/")===0||k==="c/gq"||k.indexOf("c/gq/")===0)delete body[k]});return body}
/* 화면 미리 보기용 시즌 번호. 선포가 없으면 0. 최종 판정은 서버가 meta/rst.id 로 한다. */
const guildRstId=()=>typeof RST!=="undefined"&&RST&&Number(RST.id)>0?Math.floor(Number(RST.id)):0;
const guildQuitUsed=()=>!!C&&Object.prototype.hasOwnProperty.call(C,"gq")&&Math.floor(Number(C.gq)||0)===guildRstId();

/* 인원 수: meta/guilds 한 문서. 가입 화면을 열 때만 읽고 GUILD_CNT_TTL 동안은 다시 묻지 않는다. */
const GUILD_CNT_TTL=60000;let guildCnt=null,guildCntAt=0;
const guildN=id=>guildCnt?Math.max(0,Math.floor(Number(guildCnt[id])||0)):null;
async function guildCountLoad(force){
 if(typeof LOCAL!=="undefined"&&LOCAL)return guildCnt;
 if(!force&&guildCnt&&Date.now()-guildCntAt<GUILD_CNT_TTL)return guildCnt;
 try{if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT)FS=fsdb(FB_PROJECT);if(!FS)return guildCnt;
  const s=await FS.doc("meta/guilds").get();guildCnt=s.exists?s.data()||{}:{};guildCntAt=Date.now()}catch(e){}
 return guildCnt}

/* 협회 문장: assets/runes/guild_{id}.png(64×64 도트) · 카드 배경 무늬는 guild_5_{id}.png(같은 그림 5배, 320×320). 그림을 바꾸면 GUILD_IMG_V 를 올린다. */
const GUILD_IMG_V="1";
function guildImg(id,big){const p="/assets/runes/guild_"+(big?"5_":"")+id+".png",i=document.createElement("img");i.alt="";i.decoding="async";
 i.className=big?"gd-wm":"gd-em-i";i.src=(typeof includeRoot==="function"?includeRoot(p):p)+"?v="+GUILD_IMG_V;return i}
function guildGoal(g){const d=elT("div","gd-goal");d.append(elT("small","","공동 목표"),elT("p","",g.goal));return d}

/* 마을 시설 카드 아래쪽 버튼. 협회 콘텐츠를 늘릴 때 여기에 한 줄 더한다(위에서부터 순서대로 그린다).
   t 버튼 글자(함수면 내 협회 g 를 받는다. 가입 전에는 null) · cls 모양 · go 누를 때 · on 보일 조건(없으면 항상) */
const GUILD_MENU=[
 {t:g=>g?"협회 둘러보기":"가입하기",go:()=>guildView()},
 {t:"✦ 하모시온",cls:"gd-cr",go:()=>crystalView(),on:()=>typeof crystalView==="function"} /* 가입 여부와 상관없이 보인다. js/crystal/crystal.js */
];
const GUILD_SOON="업데이트 예정입니다."; /* 가입 뒤 버튼 아래 빈칸. ""이면 칸을 그리지 않는다. */
/* 마을 시설 카드. 가입 전: 협회 안내와 가입하기 · 가입 뒤: 내 협회의 문장·소개·공동 목표. 둘 다 버튼은 GUILD_MENU.
   가입 뒤 색·모양은 협회 화면 카드(.gd-item[data-g])와 같이 쓰고, .gd-home 은 크기만 줄인다. 여기서는 서버를 읽지 않는다(회원 수는 협회 화면을 연 뒤에만 보인다). */
function guildCard(){
 const g=guildMine(),c=elT("div","card gd-card"+(g?" gd-item gd-home":""));
 if(g){
  const head=elT("div","gd-head"),em=elT("span","gd-em"),tt=elT("div","gd-tt"),n=guildN(g.id);
  c.dataset.g=g.id;em.appendChild(guildImg(g.id));
  tt.append(elT("small","gd-n","내 협회"+(n?" · 회원 "+n+"명":"")),elT("h2","",g.nm));head.append(em,tt);
  c.append(guildImg(g.id,true),head,elT("p","gd-ds",g.ds),guildGoal(g))}
 else c.append(elT("h2","","협회"),elT("p","hint",typeof GUILD_INTRO==="string"?GUILD_INTRO:""));
 GUILD_MENU.forEach(x=>{if(x.on&&!x.on(g))return;
  const b=elT("button","btn"+(x.cls?" "+x.cls:""),typeof x.t==="function"?x.t(g):x.t);b.type="button";b.onclick=()=>x.go(g);c.appendChild(b)});
 if(g&&GUILD_SOON)c.appendChild(elT("p","gd-soon",GUILD_SOON));
 return c}

/* 협회 화면. 가입 전에는 협회마다 가입하기, 가입 뒤에는 내 협회를 맨 위에 두고 나머지는 소개만 보여 준다. */
function guildView(){
 if(typeof includeHeal==="function"&&!$("#gd-list")){includeHeal();return}
 show("guild");const m=$("#gd-msg");if(m)m.textContent="";guildDraw();
 Promise.all([guildCountLoad(),typeof gsLoad==="function"?gsLoad():null]).then(()=>{if(!$("#v-guild").hidden)guildDraw()})}
function guildDraw(){
 const box=$("#gd-list");if(!box||!C)return;box.innerHTML="";const mine=guildMine();
 const h=$("#gd-h");if(h)h.textContent=mine?mine.nm:"협회";
 const card=g=>{
  const on=!!mine&&mine.id===g.id,c=elT("div","card gd-item"+(on?" on":"")),head=elT("div","gd-head"),em=elT("span","gd-em"),tt=elT("div","gd-tt"),n=guildN(g.id);
  c.dataset.g=g.id; /* 협회별 색·모양: css/guild/guild.css 의 [data-g] */
  em.appendChild(guildImg(g.id));tt.append(elT("h2","",g.nm),elT("small","gd-n",n==null?"":"회원 "+n+"명"));head.append(em,tt);
  c.append(guildImg(g.id,true),head,elT("p","gd-ds",g.ds),guildGoal(g));
  /* 시즌 목표(js/guild/season.js). 가입 전에는 목표 한 줄만. */
  if(typeof guildSeason==="function"){const s=guildSeason(g,!!mine);if(s)c.appendChild(s)}
  if(!mine){const b=elT("button","btn","가입하기");b.type="button";b.disabled=guildBusy;b.onclick=()=>guildJoin(g.id);c.appendChild(b)}
  else if(on){const b=elT("button","btn gd-out","탈퇴하기");b.type="button";b.disabled=guildBusy;b.onclick=()=>guildQuit();c.appendChild(b)}
  box.appendChild(c)};
 if(!mine){guildList().forEach(card);return}
 card(mine);box.appendChild(elT("h2","","다른 협회"));guildList().filter(g=>g.id!==mine.id).forEach(card)}

const guildWhy={
 have:"이미 다른 협회에 소속되어 있다.",bad:"그런 협회는 없다.",acc:"계정을 찾지 못했다.",err:"가입을 처리하지 못했다.",
 gap:"이 협회는 가장 적은 협회보다 10명 이상 많아 지금은 가입할 수 없다.",
 slow:"서버 응답이 늦다. 기록을 맞추는 중…",offline:"온라인에서만 협회에 가입할 수 있다.",
 none:"가입한 협회가 없다.",quit:"탈퇴를 처리하지 못했다.",quitOff:"온라인에서만 협회에서 나갈 수 있다.",
 used:"이번 시간선에서는 이미 협회에서 나갔다."
};
function guildFail(t){const m=$("#gd-msg");if(m){m.style.color="var(--bad)";m.textContent=t}toast(t)}
/* 가입이 끝나면 협회 화면으로 간다. 같은 화면이라 show 가 보던 위치를 지키므로(keepY), 그리기 전에 먼저 맨 위로 올린다. */
function guildJoined(g){
 toast("🤝 "+g.nm+"에 가입했다.");
 window.scrollTo(0,0);guildView();const m=$("#gd-msg");if(m){m.style.color="var(--mu)";m.textContent=g.nm+"에 가입했다. 공동의 목표를 향해 함께하자."}}
/* 서버 처리 뒤 계정을 다시 받아 c.guild 를 맞추고, 보던 화면과 채팅 메뉴(협회 채팅 버튼)를 다시 그린다. */
function guildSync(accTs){
 const after=()=>{try{if(typeof regPlayer==="function")regPlayer()}catch(e){} /* 프로필 테마 «협회»: 공개 카드의 협회 id */
  try{if(!$("#v-fac").hidden)facView(true);if(!$("#v-guild").hidden)guildDraw();if(typeof navSync==="function"&&curView)navSync(curView,false)}catch(e){}};
 if(typeof accSyncAfterServer==="function")accSyncAfterServer(accTs,after).catch(()=>{});else after()}

/* 협회 채팅(gchat/{협회})이 권한 오류로 열리지 않을 때 이 창에서 한 번만 부른다.
   지금 협회로 가입 요청을 다시 보내면 서버가 have 로 답하면서 RTDB gmem·회원 명부를 다시 맞춘다. 맞춰지면 after(). */
let guildFixTried=false;
function guildMemFix(after){
 const g=guildMine();
 if(guildFixTried||!g||!AUTH||!AUTH.uid||!DB||typeof LOCAL!=="undefined"&&LOCAL)return false;
 guildFixTried=true;
 const path="guild/go/"+AUTH.uid+"/f"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
 DB.doc(path).set({g:g.id,ts:Date.now()})
  .then(()=>typeof facWait==="function"?facWait(path,25000):null)
  .then(res=>{if(res&&res.done&&(res.ok||res.why==="have")&&typeof after==="function")after()})
  .catch(()=>{});
 return true}

let guildBusy=false;
async function guildJoin(id){
 const g=guildOf(id);if(!C||!g||guildMine()||guildBusy)return;
 const ok=typeof dmAsk==="function"?await dmAsk({text:g.nm+"에 가입할까?",yes:"가입하기",no:"취소"}):true;
 if(ok!==true||guildMine()||guildBusy)return;
 if(typeof LOCAL!=="undefined"&&LOCAL){C.guild=id;save();guildJoined(g);return}
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){guildFail(guildWhy.offline);return}
 guildBusy=true;guildDraw();
 try{if(typeof loadingShow==="function")loadingShow("협회 가입 신청을 받는 중...")}catch(e){}
 let res=null;
 try{
  const path="guild/go/"+AUTH.uid+"/g"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
  await DB.doc(path).set({g:id,ts:Date.now()});
  res=typeof facWait==="function"?await facWait(path,25000):null;
 }catch(e){res=null}
 finally{guildBusy=false;try{if(typeof loadingHide==="function")loadingHide()}catch(e){}}
 const accTs=res?Math.floor(Number(res.accTs)||0):0;
 if(!res||!res.done){guildFail(guildWhy.slow);guildSync(0);return}
 if(!res.ok){guildFail(guildWhy[res.why]||guildWhy.err);if(res.why==="gap")try{await guildCountLoad(true);guildDraw()}catch(e){}guildSync(accTs);return}
 C.guild=id;try{if(typeof accBase!=="undefined"&&accBase)accBase.guild=id}catch(e){}
 if(guildCnt)guildCnt[id]=(Number(guildCnt[id])||0)+1;
 guildJoined(g);guildSync(accTs)}

function guildLeft(g){
 guildFixTried=false;
 try{delete C.guild}catch(e){C.guild=""}
 try{if(typeof accBase!=="undefined"&&accBase)delete accBase.guild}catch(e){}
 if(g&&guildCnt)guildCnt[g.id]=Math.max(0,(Number(guildCnt[g.id])||0)-1);
 try{if(typeof ct!=="undefined"&&ct==="gd"&&typeof setT==="function")setT("v")}catch(e){}
 toast((g?g.nm:"협회")+"에서 나왔다.");
 window.scrollTo(0,0);guildView();
 const m=$("#gd-msg");if(m){m.style.color="var(--mu)";m.textContent=(g?g.nm+"에서 나왔다. ":"")+"다른 협회에 가입할 수 있다. 이번 시즌에는 다시 나갈 수 없다."}}

async function guildQuit(){
 const g=guildMine();if(!C||!g||guildBusy)return;
 if(typeof LOCAL==="undefined"||!LOCAL){try{if(typeof rstLoad==="function")await rstLoad()}catch(e){}}
 if(guildQuitUsed()){guildFail(guildWhy.used);return}
 const ok=typeof dmAsk==="function"?await dmAsk({text:g.nm+"에서 나갈까?\n한 번 협회에서 탈퇴하면 다음 회귀까지 나갈 수 없다.",yes:"탈퇴",no:"취소"}):true;
 if(ok!==true||!guildMine()||guildBusy)return;
 if(typeof LOCAL!=="undefined"&&LOCAL){C.gq=guildRstId();guildLeft(g);try{save()}catch(e){}return}
 if(!AUTH||!AUTH.uid||!DB||typeof XON==="function"&&!XON()){guildFail(guildWhy.quitOff);return}
 guildBusy=true;guildDraw();
 try{if(typeof loadingShow==="function")loadingShow("협회장님과 인사하는 중..")}catch(e){}
 let res=null;
 try{
  const path="guild/out/"+AUTH.uid+"/o"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
  await DB.doc(path).set({ts:Date.now()});
  res=typeof facWait==="function"?await facWait(path,25000):null;
 }catch(e){res=null}
 finally{guildBusy=false;try{if(typeof loadingHide==="function")loadingHide()}catch(e){}}
 const accTs=res?Math.floor(Number(res.accTs)||0):0;
 if(!res||!res.done){guildFail(guildWhy.slow);guildSync(0);return}
 if(!res.ok){guildFail(guildWhy[res.why]||guildWhy.quit);guildSync(accTs);return}
 C.gq=guildRstId();guildLeft(g);guildSync(accTs)}

/* 주소는 #/town/guild(js/ui/route.js). 시설 화면은 주소가 없으므로 돌아갈 때 #/town 으로 바꿔 둔다. */
if($("#gd-back"))$("#gd-back").onclick=()=>{if(typeof routeReplace==="function")routeReplace("town");facView()};
