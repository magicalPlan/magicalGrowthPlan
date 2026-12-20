/* 협회. 마을 시설 화면(facView)의 등대 카드와 마을 시설 사이 카드 · 가입 화면(#v-guild).
   화면: html/guild/guild.html · 목록: data/guild/list.js · 모양: css/guild/guild.css
   가입한 협회 id 는 C.guild 한 칸. 지금은 apiAccountWrite 로 계정에만 적는 뼈대다(서버 검증·탈퇴·회귀 초기화 없음). */
const guildList=()=>typeof GUILDS!=="undefined"&&Array.isArray(GUILDS)?GUILDS:[];
const guildOf=id=>guildList().find(g=>g.id===id)||null;
const guildMine=()=>C?guildOf(C.guild):null;
function guildGoal(g){const d=elT("div","gd-goal");d.append(elT("small","","공동 목표"),elT("p","",g.goal));return d}

/* 마을 시설 카드. 가입 전: 가입하기 · 가입 뒤: 협회 이름과 공동 목표. */
function guildCard(){
 const c=elT("div","card gd-card"),g=guildMine(),top=elT("div","gd-top");
 top.appendChild(elT("h2","","협회"));if(g)top.appendChild(elT("b","",g.nm));
 c.append(top,elT("p","hint",typeof GUILD_INTRO==="string"?GUILD_INTRO:""));
 if(g)c.appendChild(guildGoal(g));
 const b=elT("button","btn"+(g?" g":""),g?"협회 둘러보기":"가입하기");b.type="button";b.onclick=()=>guildView();c.appendChild(b);
 return c}

/* 가입 화면 */
function guildView(){
 if(typeof includeHeal==="function"&&!$("#gd-list")){includeHeal();return}
 show("guild");const m=$("#gd-msg");if(m)m.textContent="";guildDraw()}
function guildDraw(){
 const box=$("#gd-list");if(!box||!C)return;box.innerHTML="";const mine=guildMine();
 if(mine)box.appendChild(elT("p","hint","지금 "+mine.nm+"에 소속되어 있다."));
 guildList().forEach(g=>{
  const on=!!mine&&mine.id===g.id,c=elT("div","card gd-item"+(on?" on":""));
  c.append(elT("h2","",g.nm),elT("p","",g.ds),guildGoal(g));
  const b=elT("button","btn"+(mine?" g":""),on?"가입 중":"가입하기");b.type="button";b.disabled=!!mine;b.onclick=()=>guildJoin(g.id);c.appendChild(b);
  box.appendChild(c)})}

let guildBusy=false;
async function guildJoin(id){
 const g=guildOf(id);if(!C||!g||guildMine()||guildBusy)return;guildBusy=true;
 try{
  const ok=typeof dmAsk==="function"?await dmAsk({text:g.nm+"에 가입할까?",yes:"가입하기",no:"취소"}):true;
  if(ok!==true||guildMine())return;
  if(typeof apiAccountWrite==="function")apiAccountWrite({guild:id}).catch(()=>{try{save()}catch(e){}});
  else{C.guild=id;save()}
  toast("🤝 "+g.nm+"에 가입했다.");
  facView();const m=$("#fm2");if(m){m.style.color="var(--mu)";m.textContent=g.nm+"에 가입했다. 공동의 목표를 향해 함께하자."}
 }finally{guildBusy=false}}

if($("#gd-back"))$("#gd-back").onclick=()=>facView();
