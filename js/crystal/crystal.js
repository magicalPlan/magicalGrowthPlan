/* 하모시온 화면(#v-crystal). 마을 시설 › 협회 카드 아래 「하모시온」 버튼(js/guild/guild.js guildCard)에서 들어온다.
   화면: html/crystal/crystal.html · 모양: css/crystal/crystal.css · 개수 보상: data/crystal/rewards.js */
function crystalView(){
 if(typeof includeHeal==="function"&&!$("#cr-report")){includeHeal();return}
 show("crystal");
 crystalRw(null);
 crystalCount(); /* [하모시온 고정] 이 호출은 남긴다. 고정한 뒤에는 바로 위 crystalRw(null) 이 필요 없다. */
}
/* 모인 하모시온 합계. 집계는 js/crystal/harmotion.js. 화면을 열 때 한 번만 읽는다(폴링 없음).
   [하모시온 고정] 마감 뒤 아래 함수를 서버 읽기(hmRead) 없이 고정값을 쓰는 것으로 바꾼다. CR_TOTAL 은 data/crystal/rewards.js 에 새로 넣는다.
     function crystalCount(){const el=$("#cr-count");if(el){el.hidden=false;el.textContent="모인 하모시온 "+CR_TOTAL.toLocaleString("ko-KR")+"개"}crystalRw(CR_TOTAL)} */
async function crystalCount(){
 const el=$("#cr-count");if(!el)return;
 if(typeof hmRead!=="function"){el.hidden=true;return}
 el.hidden=false;el.textContent="모인 하모시온을 세는 중…";
 const n=await hmRead();if($("#v-crystal").hidden)return;
 el.textContent=n==null?"지금은 하모시온을 셀 수 없다.":"지금까지 모인 하모시온 "+n.toLocaleString("ko-KR")+"개";
 crystalRw(n)}

/* 개수 보상 표. n 은 모인 하모시온 합계(모르면 null: 달성 표시 없이 표만). 지급은 다음 회귀 때. */
function crystalRw(n){
 const box=$("#cr-rw");if(!box)return;box.innerHTML="";
 const L=typeof CR_RW!=="undefined"&&Array.isArray(CR_RW)?CR_RW:[],R=typeof CR_RW_REP!=="undefined"?CR_RW_REP:null,has=n!=null,f=v=>v.toLocaleString("ko-KR");
 box.append(elT("h2","","하모시온 보상"),elT("p","hint","모인 하모시온이 정해진 개수에 닿으면 보상이 열린다. 열린 보상은 다음 회귀 때 지급된다."));
 const ul=elT("ul","cr-rw-list");
 const row=(at,tx,on)=>{const li=elT("li",on?"on":"");li.append(elT("b","",(on?"✓ ":"")+at),elT("span","",tx));ul.appendChild(li)};
 L.forEach(r=>row(f(r.at),r.tx,has&&n>=r.at));
 let k=0;
 if(R){k=has&&n>=R.from?Math.floor((n-R.from)/R.step)+1:0;
  row(f(R.from)+" 이후",f(R.step)+"개마다 골드 "+f(R.gd)+"×단계 ("+[1,2,3].map(i=>f(R.from+R.step*(i-1))+": "+f(R.gd*i)).join(" · ")+" …)"+(k?" · 지금 "+k+"단계":""),k>0)}
 box.appendChild(ul);
 /* [임시 · 2026-12-28 삭제] 「다음 보상까지 N개」. 마감 뒤에는 더 모이지 않는다. 아래 세 줄만 지우고 함수를 닫는 } 는 남긴다. */
 if(!has)return;
 const nx=(L.find(r=>n<r.at)||{}).at||(R?R.from+R.step*k:0);
 if(nx>n)box.appendChild(elT("p","cr-rw-next","다음 보상까지 "+f(nx-n)+"개"))}

if($("#cr-back"))$("#cr-back").onclick=()=>facView();
