/* 협회. 마을 시설 화면(facView)의 등대 카드와 마을 시설 사이 카드 · 가입 화면(#v-guild).
   화면: html/guild/guild.html · 목록: data/guild/list.js · 모양: css/guild/guild.css
   가입은 서버 권위: guild/go/{uid}/{reqId}={g,ts} → Functions guildGo(functions/account/guild-join.js)가
   계정 c.guild · 인원 수 meta/guilds · 명부 guildm/{협회}/u/{uid} 를 한 트랜잭션으로 쓴다.
   가장 적은 협회보다 GUILD_GAP(10)명 이상 많은 협회는 서버가 why=gap 으로 막는다. 화면 표시는 같은 기준이다.
   클라는 c/guild 를 PATCH 하지 않는다(guildStripPatch). LOCAL 만 로컬 저장. 탈퇴·회귀 초기화는 아직 없다. */
const GUILD_GAP=10;
const guildList=()=>typeof GUILDS!=="undefined"&&Array.isArray(GUILDS)?GUILDS:[];
const guildOf=id=>guildList().find(g=>g.id===id)||null;
const guildMine=()=>C?guildOf(C.guild):null;
function guildStripPatch(body){if(!body)return body;Object.keys(body).forEach(k=>{if(k==="c/guild"||k.indexOf("c/guild/")===0)delete body[k]});return body}

/* 인원 수: meta/guilds 한 문서. 가입 화면을 열 때만 읽고 GUILD_CNT_TTL 동안은 다시 묻지 않는다. */
const GUILD_CNT_TTL=60000;let guildCnt=null,guildCntAt=0;
const guildN=id=>guildCnt?Math.max(0,Math.floor(Number(guildCnt[id])||0)):null;
/* 인원 수를 아직 못 읽었으면 화면에서는 막지 않는다. 최종 판정은 서버. */
function guildMinN(){
 if(!guildCnt)return null;
 let min=null;
 guildList().forEach(g=>{const n=guildN(g.id);if(n==null)return;min=min==null?n:Math.min(min,n)});
 return min}
function guildFull(id){
 const n=guildN(id),min=guildMinN();
 if(n==null||min==null)return false;
 return n-min>=GUILD_GAP}
async function guildCountLoad(force){
 if(typeof LOCAL!=="undefined"&&LOCAL)return guildCnt;
 if(!force&&guildCnt&&Date.now()-guildCntAt<GUILD_CNT_TTL)return guildCnt;
 try{if(!FS&&typeof FB_PROJECT==="string"&&FB_PROJECT)FS=fsdb(FB_PROJECT);if(!FS)return guildCnt;
  const s=await FS.doc("meta/guilds").get();guildCnt=s.exists?s.data()||{}:{};guildCntAt=Date.now()}catch(e){}
 return guildCnt}

function guildGoal(g){const d=elT("div","gd-goal");d.append(elT("small","","공동 목표"),elT("p","",g.goal));return d}

/* 마을 시설 카드. 가입 전: 가입하기 · 가입 뒤: 협회 이름과 공동 목표. */
function guildCard(){
 const c=elT("div","card gd-card"),g=guildMine(),top=elT("div","gd-top");
 top.appendChild(elT("h2","","협회"));if(g){const n=guildN(g.id);top.appendChild(elT("b","",g.nm+(n?" · 회원 "+n+"명":"")))}
 c.append(top,elT("p","hint",typeof GUILD_INTRO==="string"?GUILD_INTRO:""));
 if(g)c.appendChild(guildGoal(g));
 const b=elT("button","btn"+(g?" g":""),g?"협회 둘러보기":"가입하기");b.type="button";b.onclick=()=>guildDlg();c.appendChild(b);
 if(guildDlgSeen()&&typeof crystalView==="function"){const cr=elT("button","btn gd-cr","✦ 하모시온");cr.type="button";cr.onclick=()=>crystalView();c.appendChild(cr)}
 return c}

/* 협회 둘러보기 dialog. 대사(GUILD_DLG)를 한 글자씩 찍고, 다 찍으면 하모시온 화면(js/crystal/crystal.js)으로 가는 버튼을 띄운다.
   대사 칸을 누르면 남은 글자를 한 번에 보여 준다.
   한 번 「감정의 빛이 모인다...」를 누르면 이 브라우저(localStorage)에 기억하고, 그 뒤로는 협회 카드 아래 하모시온 버튼으로 바로 간다. */
const GD_TYPE_MS=70,GD_LINE_MS=900,GD_DLG_KEY="mgr_gd_dlg_seen";
const guildDlgSeen=()=>{try{return localStorage.getItem(GD_DLG_KEY)==="1"}catch(e){return false}};
let gdDlgGen=0,gdDlgFast=false;
function guildDlg(){
 const o=$("#gd-dlg"),box=$("#gd-dlg-txt"),go=$("#gd-dlg-go");if(!o||!box||!go)return;
 const gen=++gdDlgGen,lines=typeof GUILD_DLG!=="undefined"&&Array.isArray(GUILD_DLG)?GUILD_DLG:[];
 gdDlgFast=false;box.innerHTML="";go.hidden=true;o.hidden=false;
 const wait=ms=>new Promise(r=>setTimeout(r,gdDlgFast?0:ms)),live=()=>gen===gdDlgGen&&!o.hidden;
 (async()=>{
  await wait(500);
  for(const t of lines){if(!live())return;const p=elT("p","gd-dlg-line","");box.appendChild(p);
   for(const ch of t){if(!live())return;if(gdDlgFast){p.textContent=t;break}p.textContent+=ch;await wait(GD_TYPE_MS)}
   await wait(GD_LINE_MS)}
  if(live()){go.hidden=false;go.focus()}})()}
function guildDlgClose(){gdDlgGen++;const o=$("#gd-dlg");if(o)o.hidden=true}
if($("#gd-dlg")){
 $("#gd-dlg-txt").onclick=()=>{gdDlgFast=true};
 $("#gd-dlg-x").onclick=guildDlgClose;
 $("#gd-dlg-go").onclick=()=>{try{localStorage.setItem(GD_DLG_KEY,"1")}catch(e){}guildDlgClose();if(typeof crystalView==="function")crystalView()};
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#gd-dlg").hidden)guildDlgClose()})}

/* 가입 화면 */
function guildView(){
 if(typeof includeHeal==="function"&&!$("#gd-list")){includeHeal();return}
 show("guild");const m=$("#gd-msg");if(m)m.textContent="";guildDraw();
 guildCountLoad().then(()=>{if(!$("#v-guild").hidden)guildDraw()})}
function guildDraw(){
 const box=$("#gd-list");if(!box||!C)return;box.innerHTML="";const mine=guildMine();
 if(mine)box.appendChild(elT("p","hint","지금 "+mine.nm+"에 소속되어 있다."));
 guildList().forEach(g=>{
  const on=!!mine&&mine.id===g.id,full=!mine&&guildFull(g.id),c=elT("div","card gd-item"+(on?" on":"")),top=elT("div","gd-top"),n=guildN(g.id);
  top.append(elT("h2","",g.nm),elT("small","gd-n",n==null?"":"회원 "+n+"명"));
  c.append(top,elT("p","",g.ds),guildGoal(g));
  if(full)c.appendChild(elT("p","hint gd-gap","가장 적은 협회보다 "+GUILD_GAP+"명 이상 많아 지금은 가입할 수 없다."));
  const b=elT("button","btn"+(mine||full?" g":""),on?"가입 중":full?"가입 제한":"가입하기");b.type="button";b.disabled=!!mine||guildBusy||full;b.onclick=()=>guildJoin(g.id);c.appendChild(b);
  box.appendChild(c)})}

const guildWhy={
 have:"이미 다른 협회에 소속되어 있다.",bad:"그런 협회는 없다.",acc:"계정을 찾지 못했다.",err:"가입을 처리하지 못했다.",
 gap:"이 협회는 가장 적은 협회보다 10명 이상 많아 지금은 가입할 수 없다.",
 slow:"서버 응답이 늦다. 기록을 맞추는 중…",offline:"온라인에서만 협회에 가입할 수 있다."
};
function guildFail(t){const m=$("#gd-msg");if(m){m.style.color="var(--bad)";m.textContent=t}toast(t)}
function guildJoined(g){
 toast("🤝 "+g.nm+"에 가입했다.");
 facView();const m=$("#fm2");if(m){m.style.color="var(--mu)";m.textContent=g.nm+"에 가입했다. 공동의 목표를 향해 함께하자."}}
/* 서버 처리 뒤 계정을 다시 받아 c.guild 를 맞추고, 보던 화면과 채팅 메뉴(협회 채팅 버튼)를 다시 그린다. */
function guildSync(accTs){
 const after=()=>{try{if(!$("#v-fac").hidden)facView(true);if(!$("#v-guild").hidden)guildDraw();if(typeof navSync==="function"&&curView)navSync(curView,false)}catch(e){}};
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

if($("#gd-back"))$("#gd-back").onclick=()=>facView();
