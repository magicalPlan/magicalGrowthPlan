/* 화면 전환(show) · 상단 내비(navSync) · 게이트 라벨.
   main.js 다음. curView·plazaOpen 상태. 뱃지 숫자(updNav)·nav 클릭은 main 에 둠. */

let curView="";
/* 같은 화면을 다시 그리는 동안 내용이 잠깐 비면(목록을 지우고 다시 채울 때) 휴대폰 브라우저가 화면을 위로 끌어올린다.
   잠깐 동안 화면 높이를 지금 높이로 붙잡아 두고, 위치가 바뀌었으면 원래대로 돌려놓는다. */
let keepT=null;function keepY(){const m=document.querySelector("main"),y=window.scrollY;if(!m||y<1)return;m.style.minHeight=m.offsetHeight+"px";clearTimeout(keepT);
 requestAnimationFrame(()=>{if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y)});keepT=setTimeout(()=>{m.style.minHeight=""},700)}
/* 화면 전환: 다른 화면으로 넘어갈 때만 맨 위로 올린다. 같은 화면을 다시 그릴 때(버튼을 눌러 결과가 바뀔 때)는 보던 위치를 그대로 둔다. */
/* 상단 메뉴: 마을·실전·채팅·게시판·기록·설정은 누르면 하위 항목이 나오고, 친구는 바로 그 화면으로 간다.
   plazaOpen: 광장/화원 열에서 현재 채널 아래 다른 채널 펼침. 현재 채널을 다시 누르면 접힌다.
   gCh(g|h)가 마지막 단체 채널. 마을·1:1로 나가도 gate 문구는 gCh를 따라 광장/화원을 유지한다. */
let plazaOpen=false;
const plazaChNow=()=>typeof gCh==="string"&&gCh==="h"?"h":"g";
const plazaChLab=ch=>ch==="h"?"화원":"광장";
const growthTabNow=()=>typeof grTab==="string"&&grTab==="shop"?"shop":"pet";
const growthTabLab=k=>k==="shop"?"네로의 작업실":"사역마";
const craftTabNow=()=>typeof craftTab==="string"&&craftTab==="delivery"?"delivery":"build";
const craftTabLab=k=>k==="delivery"?"납품":"제작";
function plazaGateLabel(){const gate=document.querySelector("#nav .nav-plaza-gate");if(!gate)return;const lab=plazaChLab(plazaChNow());if(gate.textContent!==lab)gate.textContent=lab}
function growthGateLabel(n){const gate=document.querySelector("#nav .nav-growth-gate");if(!gate)return;const lab=growthTabLab(growthTabNow())+(n?" ("+n+")":"");if(gate.textContent!==lab)gate.textContent=lab}
function craftGateLabel(){const gate=document.querySelector("#nav .nav-craft-gate");if(!gate)return;const lab=craftTabLab(craftTabNow());if(gate.textContent!==lab)gate.textContent=lab}
const navGroup=id=>({chat:"chat",hub:"town",shop:"town",bag:"town",pact:"town",trial:"town",craft:"town",growth:"town",boss:"town",portal:"town",guard:"town",fac:"town",wave:"town",rooms:"act",room:"act",xm:"act",arena:"act",ord:"act",special:"act",mini:"act",ntc:"board",board:"board",inbox:"record",titles:"record",roster:"record",world:"setting",wev:"setting",wqa:"setting",setting:"setting"})[id]||"";
function navSync(id,moved){const g=navGroup(id),actX=id==="rooms"||id==="room"||id==="xm";
 document.querySelectorAll("#nav .nav-bar>button").forEach(b=>b.setAttribute("aria-pressed",(b.dataset.v===id||(b.dataset.g&&b.dataset.g===g))?"true":"false"));
 document.querySelectorAll("#nav .nav-sub button").forEach(b=>b.setAttribute("aria-pressed",(b.dataset.ct?id==="chat"&&b.dataset.ct===(typeof ct==="string"?ct:""):b.dataset.v===id||(b.dataset.v==="rooms"&&actX)||(b.dataset.v==="pact"&&id==="trial"))?"true":"false"));
 if(moved)document.querySelectorAll("#nav .nav-sub").forEach(s=>{if(s.dataset.for!==g)s.hidden=true;else if(g==="town"){if(id!=="hub")s.hidden=false}else if(g)s.hidden=false});
 document.querySelectorAll("#nav .nav-bar>button[data-g]").forEach(b=>{const s=document.querySelector('#nav .nav-sub[data-for="'+b.dataset.g+'"]');b.setAttribute("aria-expanded",s&&!s.hidden?"true":"false")});
 /* 채팅 › 광장/화원: 현재 채널이 위, 펼치면 나머지가 아래. 마을·1:1에 있을 땐 입장용 gate만(문구=gCh). */
 const chatSub=document.querySelector('#nav .nav-sub[data-for="chat"]'),plazaSec=document.querySelector('#nav .nav-sec[data-for="plaza"]');
 const gate=document.querySelector("#nav .nav-plaza-gate");
 const inPlaza=id==="chat"&&typeof ct==="string"&&ct==="g"&&chatSub&&!chatSub.hidden;
 const chNow=plazaChNow();
 plazaGateLabel();
 if(gate)gate.hidden=!!inPlaza;
 if(plazaSec){plazaSec.hidden=!inPlaza;plazaSec.dataset.active=chNow;plazaSec.classList.toggle("open",!!(inPlaza&&plazaOpen))}
 document.querySelectorAll("#nav .nav-sec[data-for=plaza] button[data-ch]").forEach(b=>{const on=b.dataset.ch===chNow;b.setAttribute("aria-pressed",on?"true":"false");if(on)b.setAttribute("aria-expanded",plazaOpen?"true":"false");else b.removeAttribute("aria-expanded")});
 /* 마을 › 성장 기록: 현재 탭이 위, 펼치면 다른 탭이 아래. 성장 기록 밖에서는 gate만 보인다. */
 const townSub=document.querySelector('#nav .nav-sub[data-for="town"]'),growthSec=document.querySelector('#nav .nav-sec[data-for="growth"]');
 const growthGate=document.querySelector("#nav .nav-growth-gate");
 const inGrowth=id==="growth"&&townSub&&!townSub.hidden;
 const grNow=growthTabNow();
 growthGateLabel(typeof grReady==="function"?grReady():0);
 if(growthGate)growthGate.hidden=!!inGrowth;
 if(growthSec){growthSec.hidden=!inGrowth;growthSec.dataset.active=grNow;growthSec.classList.toggle("open",!!(inGrowth&&typeof grOpen!=="undefined"&&grOpen))}
 document.querySelectorAll("#nav .nav-sec[data-for=growth] button[data-gr]").forEach(b=>{const on=b.dataset.gr===grNow;b.setAttribute("aria-pressed",on?"true":"false");if(on)b.setAttribute("aria-expanded",typeof grOpen!=="undefined"&&grOpen?"true":"false");else b.removeAttribute("aria-expanded")});
 /* 마을 › 제작/납품: 성장 기록과 같은 토글 패턴. */
 const craftSec=document.querySelector('#nav .nav-sec[data-for="craft"]');
 const craftGate=document.querySelector("#nav .nav-craft-gate");
 const inCraft=id==="craft"&&townSub&&!townSub.hidden;
 const cfNow=craftTabNow();
 craftGateLabel();
 if(craftGate)craftGate.hidden=!!inCraft;
 if(craftSec){craftSec.hidden=!inCraft;craftSec.dataset.active=cfNow;craftSec.classList.toggle("open",!!(inCraft&&typeof craftOpen!=="undefined"&&craftOpen))}
 document.querySelectorAll("#nav .nav-sec[data-for=craft] button[data-cf]").forEach(b=>{const on=b.dataset.cf===cfNow;b.setAttribute("aria-pressed",on?"true":"false");if(on)b.setAttribute("aria-expanded",typeof craftOpen!=="undefined"&&craftOpen?"true":"false");else b.removeAttribute("aria-expanded")});
 if(typeof updNav==="function"&&C)updNav()}
function show(id){const moved=curView!==id;if(moved&&curView==="mini"&&typeof spMiniStop==="function")spMiniStop();curView=id;["login","create","hub","rooms","room","xm","portal","guard","fac","board","wave","ntc","arena","ord","special","mini","trial","shop","chat","friends","bag","pact","craft","growth","titles","raid","boss","inbox","roster","world","wev","wqa","setting"].forEach(v=>{const e=$("#v-"+v);if(e)e.hidden=v!==id;else if(typeof includeHeal==="function")includeHeal()});if(id!=="raid"&&typeof unRd==="function"){unRd();unRd=null}if(id!=="hub"&&typeof raidWatchStop==="function")raidWatchStop();if(id!=="hub"&&id!=="fac"&&typeof disWatchStop==="function")disWatchStop();if(id!=="wave"&&typeof wvWatchStop==="function")wvWatchStop();if(id!=="ord"&&typeof clpWatchStop==="function")clpWatchStop();if(id!=="boss"&&typeof unB==="function"){unB();unB=null}document.querySelector("main").classList.toggle("wide",id==="roster"||id==="boss"||id==="titles"||id==="fac"||id==="board"||id==="ntc");document.querySelector("main").classList.toggle("hubw",id==="hub");document.querySelector("main").classList.toggle("xwide",id==="shop"||id==="craft"||id==="ord");if(id!=="hub"&&unH){unH();unH=null}if(id!=="chat"){if(typeof chatLeave==="function")chatLeave();else{if(typeof unC==="function"){unC();unC=null}if(typeof unP==="function"){unP();unP=null}}}if(id!=="board"&&typeof bdStop==="function")bdStop();$("#nav").hidden=!(C&&(id==="hub"||id==="rooms"||id==="room"||id==="xm"||id==="boss"||id==="portal"||id==="guard"||id==="fac"||id==="board"||id==="wave"||id==="ntc"||id==="arena"||id==="ord"||id==="special"||id==="mini"||id==="inbox"||id==="roster"||id==="shop"||id==="chat"||id==="friends"||id==="bag"||id==="pact"||id==="trial"||id==="craft"||id==="growth"||id==="titles"||id==="world"||id==="wev"||id==="wqa"||id==="setting"));navSync(id,moved);if(moved){if(typeof vnClose==="function")vnClose();window.scrollTo(0,0)}else keepY()}
