/* 공명. friend.js 다음에 불러야 한다. sendF 가 이미 있어야 한다. 친구에게 청하기, 수락·거절, 절망도 감소.
   친구 화면은 applyRes 를, 친구 소식은 rqRetry 와 resHeard 를, 프로필은 resBtn 을 그대로 부른다.
   받은 공명 칸은 접기(기본 접힘). 펼칠 때만 applyRes 가 res/ 를 읽는다. 접혀 있으면 ntin 벨만.
   알림(note·토스트)은 ntin live(resNtin·fmsgFriend rok/rno). applyRes 는 rqIn 목록만, resHeard 는 절망만.
   만료 없음. 같은 상대에게는 대기 중 요청 1건만(res/{to}/{from} · C.rq/C.rqIn).
   옛/같은 처리 방지: 보낸이별 워터마크 C.rss(요청)·C.rqAns(답한 ts)·C.fs(fmsg)·C.rkT(수락 적용) + ntin id. */
$("#pfr").onclick=async()=>{const m=$("#pfm"),u=pfU;if(!u||u===UID)return;if(!(C.fr&&C.fr[u])){m.style.color="var(--bad)";m.textContent="친구에게만 공명할 수 있다. 먼저 친구 추가를 해 보자.";return}
 if(C.rq&&C.rq[u]){m.style.color="var(--bad)";m.textContent="이미 공명을 청했다. 상대의 수락·거절을 기다리자.";return}
 const last=(C.rl&&C.rl[u])||0,left=RES_CD-(Date.now()-last);
 if(left>0){m.style.color="var(--bad)";m.textContent="같은 상대에게는 3시간에 한 번만 공명할 수 있다. 약 "+Math.ceil(left/3600000)+"시간 뒤에 다시 할 수 있다.";return}
 $("#pfr").disabled=true;
 /* a: 수락 쪽 추가 감소. 빛 +3, 치유의 손길 +5(상한 8=빛+치유). */
 try{
  /* 다른 기기에서 이미 청한 칸이 있으면 덮어쓰지 않는다. */
  try{const cur=await DB.doc("res/"+u+"/"+UID).get();if(cur&&cur.exists){C.rq=C.rq||{};if(!C.rq[u])C.rq[u]={ts:Date.now(),amt:rqAmt(C.rsb?5:0)};save();m.style.color="var(--bad)";m.textContent="이미 공명을 청했다. 상대의 수락·거절을 기다리자.";resBtn(u);return}}catch(e){}
  await DB.doc("res/"+u+"/"+UID).set({ts:{".sv":"timestamp"},n:String(C.n).replace(/👑/g,"").slice(0,20),a:(C.a.includes("빛")?3:0)+(traitIs(C,"healhand")?(traitFx(C).resOther||5):0)});
  // 공명은 '청하기'다. 상대가 받아들이면 그때 나와 상대 모두 절망도가 내려간다. 내 몫은 지금 계산해 두었다가 수락 소식이 오면 적용한다.
  C.rl=C.rl||{};C.rl[u]=Date.now();titleState();C.stats.resonances=(C.stats.resonances||0)+1;const rb=C.rsb?5:0;C.rsb=0;
  C.rq=C.rq||{};C.rq[u]={ts:Date.now(),amt:rqAmt(rb)};save();checkTitles();
  /* 일일 의뢰「공명하기」는 청한 순간 resonances++. 마을이 열려 있으면 진행 칸을 바로 다시 그린다. */
  try{if(typeof drawDQ==="function"&&$("#v-hub")&&!$("#v-hub").hidden)drawDQ()}catch(e){}
  m.style.color="var(--mu)";m.textContent="공명을 청했다. 상대가 받아들이면 둘 다 절망도가 내려간다. (거절하면 3시간 대기도 풀린다)"}
 catch(e){m.style.color="var(--bad)";m.textContent="지금은 공명할 수 없다. 같은 상대에게는 3시간에 한 번만 가능하다."}
 resBtn(u)};
/* 공명을 청한 쪽이 받을 절망도 감소량. 청할 때 계산해 두지만, 기록이 사라졌으면(복구·다른 기기) 수락 소식이 올 때 다시 계산한다.
   다정함·치유의 손길 각 +5(내 몫). 상대 몫의 치유 보너스는 위 a 칸. */
/* 오브 옛 공명 −2 보너스는 삭제(오브는 재료·획득 경험치만). */
const rqAmt=(rb=0)=>{const fx=traitFx(C);return Math.round((disMine()==="frost"?.5:1)*(VL[C.v].rz+(traitIs(C,"kind")?(fx.resSelf||5):0)+(traitIs(C,"healhand")?(fx.resSelf||5):0)+(rb||0)+facLv("chapel")))};
/* 수락·거절 소식을 상대에게 보내지 못했으면 기억해 두었다가 다시 보낸다. 이 소식이 가야 청한 쪽의 절망도가 내려간다. */
function rqSend(f,t){C.rqOut=C.rqOut||{};C.rqOut[f]=t;save();return sendF(f,t).then(()=>{if(C&&C.rqOut&&C.rqOut[f]===t){delete C.rqOut[f];save()}}).catch(()=>{})}
function rqRetry(){if(!C||!C.rqOut)return;Object.keys(C.rqOut).forEach(f=>rqSend(f,C.rqOut[f]))}
const resLeft=u=>Math.max(0,RES_CD-(Date.now()-((C&&C.rl&&C.rl[u])||0)));
const resPending=u=>!!(C&&C.rq&&C.rq[u]);
function resBtn(u){const b=$("#pfr");if(!u||!C)return;const isF=!!(C.fr&&C.fr[u]),pend=resPending(u),left=resLeft(u);
 b.disabled=!isF||pend||left>0;b.textContent=!isF?"공명하기 (친구만 가능)":pend?"공명 대기 중":left>0?"공명하기 ("+cdTxt(left)+" 뒤에 가능)":"공명하기"}
setInterval(()=>{if(pfU&&!$("#pfo").hidden&&pfU!==UID)resBtn(pfU)},1000);
/* 보낸이별 마지막 본 요청 ts. 전역 C.rs 만 쓰면 다기기 sync 로 숫자가 뒤로 갈 때 옛 요청 알림이 되살아난다. */
function rssSeen(f){return Math.max(Number(C&&C.rss&&C.rss[f])||0,Number(C&&C.rs)||0)}
function rssBump(f,ts){C.rss=C.rss||{};const t=Number(ts)||0;if(t>(Number(C.rss[f])||0))C.rss[f]=t}
/* 이미 수락·거절한 요청 ts. delete 지연·실패해도 applyRes 가 같은 칸을 되살리지 않게 한다. */
function rqAnsAt(f){return Math.max(0,Number(C&&C.rqAns&&C.rqAns[f])||0)}
function rqAnsBump(f,ts){C.rqAns=C.rqAns||{};const t=Number(ts)||0;if(t>(Number(C.rqAns[f])||0))C.rqAns[f]=t}
/* 받은 공명 접기. 기본 접힘. 펼칠 때만 res/ GET(applyRes). mgr_fr_rq=1 이면 펼침.
   rqFold(open): 토글·알림 진입용(펼치면 fetch). rqFoldUI: 화면 다시 그릴 때 UI만. */
const rqOpen=()=>{try{return localStorage.getItem("mgr_fr_rq")==="1"}catch(e){return false}};
const rqIsOpen=()=>{const box=$("#rqbox");return !!(box&&!box.hidden)};
function rqSum(){const el=$("#rqsum");if(!el)return;const n=Object.keys((C&&C.rqIn)||{}).length;el.textContent=rqIsOpen()?(n?"("+n+")":""):""}
function rqFoldUI(open){const b=$("#rqtog"),box=$("#rqbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_fr_rq",open?"1":"0")}catch(e){}
 if(!open){const l=$("#rql");if(l)l.innerHTML="";rqSum()}}
function rqFold(open){rqFoldUI(open);if(open){try{applyRes()}catch(e){}}}
function rqFoldWire(){const t=$("#rqtog");if(!t||t._rqFold)return;t._rqFold=1;t.onclick=()=>rqFold(!!$("#rqbox")&&!!$("#rqbox").hidden)}
async function applyRes(){if(!AUTH.uid||!C||!DB)return;if(!rqIsOpen())return;try{const s=await once(DB.collection("res/"+UID));if(!rqIsOpen())return;let mx=Number(C.rs)||0,ch=false;C.rqIn=C.rqIn||{};C.rss=C.rss||{};C.rqAns=C.rqAns||{};
 /* res/{나}/{보낸이} 가 대기 원본. 보낸이당 1칸 → 목록도 1건. 수락·거절 시 칸 삭제. */
 const next={};(s.docs||[]).forEach(d=>{const v=d.data(),ts=Number(v&&v.ts)||0;if(!v||!ts)return;
  /* 이미 답한 ts 이하면 목록에 넣지 않음(삭제 전 레이스·규칙 거부 대비). */
  if(ts<=rqAnsAt(d.id))return;
  next[d.id]={n:String(v.n||"누군가"),a:Math.min(8,Math.max(0,Number(v.a)||0)),ts};
  if(ts>rssSeen(d.id)){rssBump(d.id,ts);mx=Math.max(mx,ts)}});
 Object.keys(C.rqIn).forEach(f=>{if(!next[f]){delete C.rqIn[f];ch=true}});
 Object.keys(next).forEach(f=>{const q=next[f],p=C.rqIn[f];if(!p||p.n!==q.n||p.a!==q.a||p.ts!==q.ts){C.rqIn[f]=q;ch=true}});
 if(mx>(Number(C.rs)||0)){C.rs=mx;ch=true}
 if(!ch){if(!$("#v-friends").hidden)rqDraw();return}save();updNav();if(!$("#v-friends").hidden)rqDraw()}catch(e){}}
async function rqAnswer(f,ok){if(!rqIsOpen())return;const q=(C.rqIn||{})[f];if(!q)return;const ts=Number(q.ts)||Date.now();
 /* 같은 요청 재수락 방지(목록이 잠깐 되살아도 절망만 또 깎이지 않음). */
 if(ts<=rqAnsAt(f)){delete C.rqIn[f];rqDraw();return}
 rqAnsBump(f,ts);delete C.rqIn[f];rqDraw();
 /* 받는 이가 대기 칸 삭제 → 같은 상대 공명 재청 가능. 규칙은 $to 삭제 허용. */
 if(DB&&AUTH&&AUTH.uid){for(let i=0;i<3;i++){try{await DB.doc("res/"+AUTH.uid+"/"+f).delete();break}catch(e){const m=String(e&&e.message||e);if(m==="404")break;if(i<2)await new Promise(r=>setTimeout(r,200*(i+1)))}}}
 rqSend(f,ok?"rok":"rno");
 const eid="res:ans:"+(ok?"ok":"no")+":"+f+":"+ts;
 if(ok){const b0=C.dz,dn=5+q.a+petEff("res");gain(0,-dn);note("res",q.n+"님의 공명을 받아들였다."+(C.fall?" (타락 중이라 절망도는 그대로다)":" 절망도가 "+(b0-C.dz)+" 내려갔다."),f,eid);$("#fm").style.color="var(--mu)";$("#fm").textContent=q.n+"님의 공명을 받아들였다. 마음이 맞닿는다."+(C.fall?"":" 절망도 -"+(b0-C.dz))}
 else{note("res",q.n+"님의 공명을 거절했다.",f,eid);$("#fm").style.color="var(--mu)";$("#fm").textContent=q.n+"님의 공명을 거절했다."}save();updNav();rqDraw()}
function rqDraw(){const l=$("#rql");if(!l||!C)return;if(!rqIsOpen()){l.innerHTML="";rqSum();return}
 l.innerHTML="";const qs=Object.entries(C.rqIn||{}).sort((a,b)=>b[1].ts-a[1].ts);rqSum();
 if(!qs.length){l.innerHTML="<p class='hint'></p>";return}
 qs.forEach(([f,q])=>{const w=elT("div","dq"),cp=elT("div","dq-copy");cp.append(elT("b","","♡ "+cn(f,q.n)),elT("small","",agoTxt(q.ts)+" · 받아들이면 절망도 -"+(5+q.a+petEff("res"))));
  const y=elT("button","chip","수락");y.type="button";y.onclick=()=>rqAnswer(f,true);const n=elT("button","chip","거절");n.type="button";n.onclick=()=>rqAnswer(f,false);w.append(cp,y,n);l.appendChild(w)})}
/* 청한 쪽에 도착한 수락·거절. 친구 소식(syncFr)이 그대로 부른다.
   rqRetry 로 fmsg 가 다시 써져 ts 만 커져도, 이미 적용·알린 건 fresh/had 로 막아 알림·토스트·절망 재적용을 안 한다. */
/* 절망·쿨다운만. note·토스트는 ntin(fmsgFriend rok|rno). */
function resHeard(f,v,n,notes){
 if(v.t==="rok"){
  const q=(C.rq||{})[f];delete(C.rq||{})[f];C.rkT=C.rkT||{};
  const fresh=q||!(C.rkT[f]&&Date.now()-C.rkT[f]<RES_CD);
  if(!fresh)return;
  const b0=C.dz;C.rkT[f]=Date.now();
  gain(0,-((q&&q.amt>0?q.amt:rqAmt())+petEff("res")));
  notes.push(n+"님이 공명을 받아들였다"+(C.fall?"":" · 절망도 -"+(b0-C.dz)));
  return}
 if(v.t==="rno"){
  const had=!!(C.rq&&C.rq[f])||!!(C.rl&&C.rl[f]);
  delete(C.rq||{})[f];if(C.rl)delete C.rl[f];
  if(!had)return;
  notes.push(n+"님이 공명을 거절했다")}
}
