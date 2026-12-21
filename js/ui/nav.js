/* 화면 전환(show) · 상단 내비(navSync).
   main.js 다음. curView 상태. 뱃지 숫자(updNav)·nav 클릭은 main 에 둠.
   마을·채팅 서브에서 짝 항목(사역마·네로 / 제작·납품 / 광장·화원)은 같은 칸 위·아래로 둔다. */

let curView="";
/* 같은 화면을 다시 그리는 동안 내용이 잠깐 비면(목록을 지우고 다시 채울 때) 휴대폰 브라우저가 화면을 위로 끌어올린다.
   잠깐 동안 화면 높이를 지금 높이로 붙잡아 두고, 위치가 바뀌었으면 원래대로 돌려놓는다. */
let keepT=null;function keepY(){const m=document.querySelector("main"),y=window.scrollY;if(!m||y<1)return;m.style.minHeight=m.offsetHeight+"px";clearTimeout(keepT);
 requestAnimationFrame(()=>{if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y)});keepT=setTimeout(()=>{m.style.minHeight=""},700)}
/* 화면 전환: 다른 화면으로 넘어갈 때만 맨 위로 올린다. 같은 화면을 다시 그릴 때(버튼을 눌러 결과가 바뀔 때)는 보던 위치를 그대로 둔다. */
/* 상단 메뉴: 마을·실전·채팅·게시판·기록·설정은 메인 그룹 버튼을 누를 때만 서브가 열리고 닫힌다.
   화면 이동·서브 항목 선택으로는 접지 않는다. 친구는 바로 그 화면으로 간다. gCh(g|h)가 마지막 단체 채널. */
const plazaChNow=()=>typeof gCh==="string"&&gCh==="h"?"h":"g";
const plazaChLab=ch=>ch==="h"?"화원":"광장";
const growthTabNow=()=>typeof grTab==="string"&&grTab==="shop"?"shop":"pet";
const growthTabLab=k=>k==="shop"?"네로의 작업실":"사역마";
const craftTabNow=()=>typeof craftTab==="string"&&craftTab==="delivery"?"delivery":"build";
const craftTabLab=k=>k==="delivery"?"납품":"제작";
/* 예전 게이트 라벨 자리. 출정 귀환 뱃지는 네로의 작업실(data-gr=shop), 부화 알은 사역마(data-gr=pet). */
function plazaGateLabel(){}
function growthGateLabel(){
 const egg=typeof grReadyEgg==="function"?grReadyEgg():0,pex=typeof grReadyPex==="function"?grReadyPex():0;
 const pet=document.querySelector('#nav .nav-sub button[data-gr="pet"]');
 const nero=document.querySelector('#nav .nav-sub button[data-gr="shop"]');
 if(pet)pet.textContent=egg?"사역마 ("+egg+")":"사역마";
 if(nero)nero.textContent=pex?"네로의 작업실 ("+pex+")":"네로의 작업실"
}
function craftGateLabel(){}
function navCloseSub(){
 document.querySelectorAll("#nav .nav-sub").forEach(s=>{s.hidden=true});
 document.querySelectorAll("#nav .nav-bar>button[data-g]").forEach(b=>b.setAttribute("aria-expanded","false"));
 if(typeof updNav==="function"&&C)updNav()
}
function navOpenSub(g){
 const sub=document.querySelector('#nav .nav-sub[data-for="'+g+'"]');
 document.querySelectorAll("#nav .nav-sub").forEach(s=>{s.hidden=s!==sub});
 document.querySelectorAll("#nav .nav-bar>button[data-g]").forEach(b=>b.setAttribute("aria-expanded",b.dataset.g===g?"true":"false"));
 if(typeof updNav==="function"&&C)updNav()
}
const navGroup=id=>({chat:"chat",hub:"town",shop:"town",bag:"town",pact:"town",trial:"town",craft:"town",growth:"town",boss:"town",portal:"town",guard:"town",fac:"town",guild:"town",crystal:"town",wave:"town",rooms:"act",room:"act",xm:"act",arena:"act",ord:"act",special:"act",mini:"act",ntc:"board",board:"board",inbox:"record",titles:"record",roster:"record",world:"setting",wev:"setting",wqa:"setting",setting:"setting"})[id]||"";
function navSync(id,moved){const g=navGroup(id),actX=id==="rooms"||id==="room"||id==="xm";
 document.querySelectorAll("#nav .nav-bar>button").forEach(b=>b.setAttribute("aria-pressed",(b.dataset.v===id||(b.dataset.g&&b.dataset.g===g))?"true":"false"));
 document.querySelectorAll("#nav .nav-sub button").forEach(b=>{
  if(b.dataset.ch||b.dataset.gr||b.dataset.cf)return;
  b.setAttribute("aria-pressed",(b.dataset.ct?id==="chat"&&b.dataset.ct===(typeof ct==="string"?ct:""):b.dataset.v===id||(b.dataset.v==="rooms"&&actX)||(b.dataset.v==="pact"&&id==="trial"))?"true":"false")
 });
 /* 서브 open/close 는 navOpenSub·navCloseSub(메인 그룹 버튼)만. 화면 이동(moved)으로 접지 않는다. */
 document.querySelectorAll("#nav .nav-bar>button[data-g]").forEach(b=>{const s=document.querySelector('#nav .nav-sub[data-for="'+b.dataset.g+'"]');b.setAttribute("aria-expanded",s&&!s.hidden?"true":"false")});
 /* 채팅 › 광장/화원: 서브에 둘 다 두고, 광장 채널일 때만 현재 채널을 누름. */
 const chNow=plazaChNow();
 document.querySelectorAll("#nav .nav-sub button[data-ch]").forEach(b=>{
  const on=id==="chat"&&typeof ct==="string"&&ct==="g"&&b.dataset.ch===chNow;
  b.setAttribute("aria-pressed",on?"true":"false");
  b.removeAttribute("aria-expanded")
 });
 /* 마을 › 사역마 / 네로의 작업실 */
 const grNow=growthTabNow();
 document.querySelectorAll("#nav .nav-sub button[data-gr]").forEach(b=>{
  const on=id==="growth"&&b.dataset.gr===grNow;
  b.setAttribute("aria-pressed",on?"true":"false");
  b.removeAttribute("aria-expanded");
  if(typeof GR_EMPTY_HIDE!=="undefined"&&GR_EMPTY_HIDE&&b.dataset.gr==="empty")b.hidden=true
 });
 /* 채팅 › 마을 채팅 아래 협회 채팅: 협회에 가입했을 때만 보인다. */
 const gdOn=typeof guildMine==="function"&&!!guildMine();
 document.querySelectorAll("#nav .nav-sub button[data-ct=gd]").forEach(b=>{b.hidden=!gdOn});
 /* 마을 › 제작 / 납품 */
 const cfNow=craftTabNow();
 const delOn=typeof CRAFT_TABS!=="undefined"&&CRAFT_TABS.some(t=>t&&t[0]==="delivery");
 document.querySelectorAll("#nav .nav-sub button[data-cf]").forEach(b=>{
  if(b.dataset.cf==="delivery")b.hidden=!delOn;
  const on=id==="craft"&&b.dataset.cf===cfNow;
  b.setAttribute("aria-pressed",on?"true":"false");
  b.removeAttribute("aria-expanded")
 });
 if(typeof updNav==="function"&&C)updNav()}
function show(id){const moved=curView!==id;if(moved&&curView==="mini"&&typeof spMiniStop==="function")spMiniStop();curView=id;["login","create","hub","rooms","room","xm","portal","guard","fac","guild","crystal","board","wave","ntc","arena","ord","special","mini","trial","shop","chat","friends","bag","pact","craft","growth","titles","raid","boss","inbox","roster","world","wev","wqa","setting"].forEach(v=>{const e=$("#v-"+v);if(e)e.hidden=v!==id;else if(typeof includeHeal==="function")includeHeal()});if(id!=="raid"&&typeof unRd==="function"){unRd();unRd=null}if(id!=="hub"&&typeof raidWatchStop==="function")raidWatchStop();if(id!=="hub"&&id!=="fac"&&typeof disWatchStop==="function")disWatchStop();if(id!=="wave"&&typeof wvWatchStop==="function")wvWatchStop();if(id!=="ord"&&typeof clpWatchStop==="function")clpWatchStop();if(id!=="boss"&&typeof unB==="function"){unB();unB=null}document.querySelector("main").classList.toggle("wide",id==="roster"||id==="boss"||id==="titles"||id==="fac"||id==="guild"||id==="board"||id==="ntc");document.querySelector("main").classList.toggle("hubw",id==="hub");document.querySelector("main").classList.toggle("xwide",id==="shop"||id==="craft"||id==="ord");if(id!=="hub"&&unH){unH();unH=null}if(id!=="chat"){if(typeof chatLeave==="function")chatLeave();else{if(typeof unC==="function"){unC();unC=null}if(typeof unP==="function"){unP();unP=null}}}if(id!=="board"&&typeof bdStop==="function")bdStop();$("#nav").hidden=!(C&&(id==="hub"||id==="rooms"||id==="room"||id==="xm"||id==="boss"||id==="portal"||id==="guard"||id==="fac"||id==="guild"||id==="crystal"||id==="board"||id==="wave"||id==="ntc"||id==="arena"||id==="ord"||id==="special"||id==="mini"||id==="inbox"||id==="roster"||id==="shop"||id==="chat"||id==="friends"||id==="bag"||id==="pact"||id==="trial"||id==="craft"||id==="growth"||id==="titles"||id==="world"||id==="wev"||id==="wqa"||id==="setting"));navSync(id,moved);if(C&&typeof routeSync==="function")routeSync(id,true);if(moved){if(typeof vnClose==="function")vnClose();window.scrollTo(0,0)}else keepY()}
