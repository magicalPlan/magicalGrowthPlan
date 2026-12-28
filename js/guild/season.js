/* 협회 시즌 목표: 집계(gsAdd) · 읽기(gsLoad) · 협회 화면의 칸(guildSeason). 목표와 문구: data/guild/season.js
   저장: RTDB tally/clue/{GUILD_SEASON.id} = {n, magical, boqian, suwol, teradrop, obscuritas}.
     n 은 전체 합계로, 기존 tally/clue/$id 규칙(n 숫자·감소 금지)을 그대로 쓰려고 같이 올린다. 화면에는 협회별 칸만 쓴다.
     한 칸에 모아 두어 GET 한 번이면 다섯 협회가 다 나온다. 누가 올렸는지는 남기지 않는다.
   올리는 곳: gsAdd(행동) 을 성공 직후에 부른다. 내 협회가 맡은 행동이 아니면 아무 일도 하지 않는다.
     매지컬 마치만 서버가 센다(functions/guild-season.js). 여기서 march 를 부르면 두 번 세므로 부르지 않는다. */
const GS_TTL=15000;let gsCnt=null,gsAt=0;
const gsNow=()=>typeof srvNow==="function"?srvNow():Date.now();
const gsGoal=id=>typeof GUILD_SEASON!=="undefined"&&GUILD_SEASON.goals[id]||null;
const gsWin=()=>typeof GUILD_SEASON!=="undefined"&&typeof EVENT_SEASONS!=="undefined"&&EVENT_SEASONS.find(s=>s.key===GUILD_SEASON.key)||null;
const gsPath=()=>"tally/clue/"+GUILD_SEASON.id;
const gsN=id=>gsCnt?Math.max(0,Math.floor(Number(gsCnt[id])||0)):null;
function gsAdd(act){
 try{const g=typeof guildMine==="function"?guildMine():null,q=g&&gsGoal(g.id),w=gsWin(),t=gsNow();
  if(!q||q.act!==act||act==="march"||!w||t<w.from||t>=w.to||!UID||!XON())return;
  DB.doc(gsPath()).patch({n:apiInc(1),[g.id]:apiInc(1)}).then(()=>{if(gsCnt)gsCnt[g.id]=(Number(gsCnt[g.id])||0)+1}).catch(()=>{})}catch(e){}}
/* 협회 화면을 열 때만 읽는다(폴링 없음). GS_TTL 동안은 다시 묻지 않는다. */
async function gsLoad(){
 if(typeof GUILD_SEASON==="undefined"||!XON())return gsCnt;
 if(gsCnt&&Date.now()-gsAt<GS_TTL)return gsCnt;
 try{const s=await DB.doc(gsPath()).get();gsCnt=s.exists?Object.assign({},s.data()):{};gsAt=Date.now()}catch(e){}
 return gsCnt}
/* 한국 시각 「1월 24일 17:59」 */
function gsDt(ms){const k=new Date(ms+9*3600000),p=v=>String(v).padStart(2,"0");return (k.getUTCMonth()+1)+"월 "+k.getUTCDate()+"일 "+p(k.getUTCHours())+":"+p(k.getUTCMinutes())}
/* full=false(가입 전 목록)이면 목표 한 줄만, true 면 막대·숫자·문구까지. */
function guildSeason(g,full){
 const q=gsGoal(g.id),w=gsWin();if(!q||!w)return null;
 const f=v=>v.toLocaleString("ko-KR"),t=gsNow(),n=gsN(g.id),done=n!=null&&n>=q.n,d=elT("div","gd-ss"+(full&&done?" done":"")),top=elT("div","gd-ss-top");
 top.append(elT("small","","시즌 "+GUILD_SEASON.no+" 목표"),elT("span","",t<w.from?gsDt(w.from)+"부터":t<w.to?gsDt(w.to-60000)+"까지":"기간 종료"));
 d.append(top,elT("p","gd-ss-tx",q.tx+" "+f(q.n)+"회 달성"));
 if(!full)return d;
 if(done){const s=elT("div","gd-star"),i=elT("i","");i.setAttribute("aria-hidden","true");s.append(i,elT("b","","달성"),elT("span","",f(n)+" / "+f(q.n)));d.appendChild(s)}
 else{const r=elT("div","gd-ss-row"),b=elT("div","gd-bar"),i=elT("i",""),v=n==null?0:n;i.style.width=Math.min(100,v/q.n*100)+"%";b.appendChild(i);
  b.setAttribute("role","progressbar");b.setAttribute("aria-label",q.tx);b.setAttribute("aria-valuemin","0");b.setAttribute("aria-valuemax",String(q.n));b.setAttribute("aria-valuenow",String(v));
  r.append(b,elT("span","",(n==null?"–":f(n))+" / "+f(q.n)));d.appendChild(r)}
 d.appendChild(elT("p","gd-ss-say",done?q.s1:q.s0));
 return d}
