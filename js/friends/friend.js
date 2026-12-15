/* 친구. main.js 다음에, 공명 파일보다 먼저 불러야 한다. 신청, 수락, 삭제, 친구 목록과 검색.
   메뉴와 알림은 friends 를, 프로필은 frBtn 과 frDo 를 그대로 부른다.
   공명은 sendF 를 쓰고, 친구 소식은 실행 중에 rqRetry 와 resHeard 를 부른다.
   목록은 계정 C.fr/fq/fo 이름만 쓴다. players GET 없음 — 상세·절망은 프로필(openProfile) 클릭 때. */
/* 친구: 신청 -> 수락의 양방향 구조. 친구 목록은 내 계정·fmsgFriend PATCH.
   알림(note)은 fmsgFriend → ntin live. syncFr 는 로컬 fr/fq/fo·상호 수락·공명 절망만.
   t=cx: 보낸 사람이 대기 중 신청을 취소. fr 은 건드리지 않고 fq/fo 만 지운다. */
const sendF=(to,t)=>DB.doc("fmsg/"+to+"/"+UID).set({t,ts:{".sv":"timestamp"},n:nmOf()});
async function frDo(a,u,nm){C.fr=C.fr||{};C.fq=C.fq||{};C.fo=C.fo||{};
 if(a==="req"){await sendF(u,"req");C.fo[u]={ts:Date.now(),n:String(nm||"").slice(0,20)}}
 else if(a==="ok"){await sendF(u,"ok");C.fr[u]=C.fq[u]||nm||"";delete C.fq[u]}
 else if(a==="cx"){await sendF(u,"cx");delete C.fo[u]}
 else if(a==="del"){await sendF(u,"del");delete C.fr[u]}
 save();updNav();checkTitles()}
function frBtn(uid,name){const b=$("#pff");C.fr=C.fr||{};C.fq=C.fq||{};C.fo=C.fo||{};
 // 공명은 친구에게만 할 수 있다.
 $("#pfr").hidden=uid===UID;resBtn(uid);b.hidden=uid===UID||!AUTH.uid;b.disabled=false;b.dataset.n=name||"";$("#pfg").hidden=!(C.fr[uid]&&uid!==UID&&AUTH.uid);
 if(C.fr[uid]){b.textContent="친구 삭제";b.dataset.a="del"}else if(C.fq[uid]){b.textContent="친구 신청 수락";b.dataset.a="ok"}else if(C.fo[uid]){b.textContent="신청 취소";b.dataset.a="cx"}else{b.textContent="친구 추가";b.dataset.a="req"}}
$("#pff").onclick=async()=>{const u=pfU,b=$("#pff"),a=b.dataset.a,nm=b.dataset.n,m=$("#pfm");if(!u||!a)return;
 if(a==="del"&&!confirm("친구를 삭제할까? 상대의 친구 목록에서도 사라진다."))return;
 b.disabled=true;
 try{await frDo(a,u,nm);m.style.color="var(--mu)";m.textContent=a==="req"?"친구 신청을 보냈다.":a==="ok"?"친구가 되었다.":a==="cx"?"친구 신청을 취소했다.":"친구를 삭제했다."}
 catch(e){m.style.color="var(--bad)";m.textContent="지금은 할 수 없다. 잠시 뒤에 다시 시도해야 한다."}
 frBtn(u,nm)};
/* 나에게 온 친구·공명 소식을 로컬에 반영한다. note 는 ntin. C.fs 워터마크.
   상호 신청(fo 있는 req)은 여기서 자동 ok. 공명 rok/rno 는 resHeard(절망). */
async function syncFr(){if(!AUTH.uid||!C||!DB)return;try{rqRetry();const s=await once(DB.collection("fmsg/"+UID));if(!C)return;C.fr=C.fr||{};C.fq=C.fq||{};C.fo=C.fo||{};C.fs=C.fs||{};const notes=[];let ch=false;
 s.docs.map(d=>[d.id,d.data()]).filter(([f,v])=>v&&v.ts>(C.fs[f]||0)).sort((a,b)=>a[1].ts-b[1].ts).forEach(([f,v])=>{C.fs[f]=v.ts;ch=true;const n=String(v.n||"누군가");
  if(v.t==="req"){if(C.fr[f])sendF(f,"ok").catch(()=>{});else if(C.fo[f]){C.fr[f]=n;delete C.fo[f];sendF(f,"ok").catch(()=>{});notes.push(n+"님과 친구가 되었다")}else{C.fq[f]=n;notes.push(n+"님이 친구 신청을 보냈다")}}
  else if(v.t==="ok"){C.fr[f]=n;delete C.fo[f];delete C.fq[f];notes.push(n+"님이 친구 신청을 수락했다")}
  else if(v.t==="cx"){delete C.fq[f];delete C.fo[f];notes.push(n+"님이 친구 신청을 취소했다")}
  else if(v.t==="del"){delete C.fr[f];delete C.fq[f];delete C.fo[f];notes.push(n+"님과 친구가 끊어졌다")}
  else if(v.t==="rok"||v.t==="rno")resHeard(f,v,n,notes)});
 if(!ch)return;save();updNav();checkTitles();
 if($("#v-friends").hidden&&!$("#v-hub").hidden&&notes.length){const h=$("#hm");h.style.color="var(--mu)";h.textContent=notes.join(", ")+"."}}catch(e){}}
/* 친구 목록: C.fr 등 계정에 있는 이름만. players 는 프로필을 열 때 openProfile 이 받는다. */
const FR_PAGE=20;
let frShown=FR_PAGE,frBusy=false;
/* 친구 목록 접기. 기본 펼침. mgr_fr_ff=0 이면 접힘.
   접혀 있으면 #ffl 을 비우고 행을 만들지 않는다(펼칠 때만 paint).
   데이터는 계정 C.fr — res/ 같은 별도 GET 없음. syncFr(fmsg) 는 신청·공명 소식용이라 접기와 무관. */
const ffOpen=()=>{try{return localStorage.getItem("mgr_fr_ff")!=="0"}catch(e){return true}};
/* #ffbox 없으면(옛 HTML) 펼친 것으로 본다 — 목록이 영원히 안 그려지는 일 방지. */
const ffIsOpen=()=>{const box=$("#ffbox");return !box||!box.hidden};
function ffSum(){const el=$("#ffsum");if(!el||!C)return;const n=Object.keys(C.fr||{}).length;el.textContent=n?"("+n+")":""}
function ffFold(open){const b=$("#fftog"),box=$("#ffbox");if(!b||!box)return;box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false");try{localStorage.setItem("mgr_fr_ff",open?"1":"0")}catch(e){}
 if(open)paintFriends();else{const l=$("#ffl");if(l)l.innerHTML="";const more=$("#fr-more");if(more)more.hidden=true;ffSum()}}
function ffFoldWire(){const t=$("#fftog");if(!t||t._ffFold)return;t._ffFold=1;t.onclick=()=>ffFold(!!$("#ffbox")&&!!$("#ffbox").hidden)}
function frList(){C.fr=C.fr||{};return Object.keys(C.fr).sort((a,b)=>String(C.fr[a]||"").localeCompare(String(C.fr[b]||""),"ko")||(a<b?-1:1))}
function frIds(){const q=$("#fsq").value.trim().toLowerCase();return frList().filter(u=>!q||String(C.fr[u]||"").toLowerCase().includes(q))}
function frMore(){if(!C||!ffIsOpen())return;const all=frIds();if(frShown>=all.length)return;frShown=Math.min(all.length,frShown+FR_PAGE);paintFriends()}
function foNm(u){const v=C.fo&&C.fo[u];return v&&typeof v==="object"?String(v.n||""):""}
function paintFriends(msg){const fm=$("#fm");if(typeof msg==="string"){fm.style.color="var(--mu)";fm.textContent=msg}
 try{rqFoldWire();rqFoldUI(rqOpen())}catch(e){}
 try{ffFoldWire();const b=$("#fftog"),box=$("#ffbox");if(b&&box){const open=ffOpen();box.hidden=!open;b.textContent=open?"접기 ▲":"펼치기 ▼";b.setAttribute("aria-expanded",open?"true":"false")}}catch(e){}
 rqDraw();const q=$("#fql"),l=$("#ffl"),o=$("#fol");C.fr=C.fr||{};C.fq=C.fq||{};C.fo=C.fo||{};ffSum();
 const row=(uid,fb,btns)=>{const w=document.createElement("div");w.style.cssText="display:flex;gap:8px;align-items:stretch";const nm=String(fb||"").trim(),nb=document.createElement("button");nb.type="button";nb.className="chip";nb.style.cssText="flex:1;min-width:0;text-align:left";
  nb.textContent=cn(uid,nm)||"이름 없음";nb.onclick=()=>openProfile(uid);w.appendChild(nb);w.className="fr-row";w.dataset.nm=nm.toLowerCase();
  btns.forEach(([t,fn])=>{const b=document.createElement("button");b.type="button";b.className="chip";b.style.cssText="flex:0 0 auto;min-width:0;padding:10px 14px";b.textContent=t;b.onclick=fn;w.appendChild(b)});return w};
 const act=(a,u,nm)=>async()=>{try{await frDo(a,u,nm);paintFriends("")}catch(e){paintFriends("지금은 할 수 없다. 잠시 뒤에 다시 시도해야 한다.");$("#fm").style.color="var(--bad)"}};
 const fill=(el,items,empty)=>{el.innerHTML="";if(!items.length){el.innerHTML="<p class='hint'>"+empty+"</p>";return}items.forEach(x=>el.appendChild(x))};
 fill(q,Object.keys(C.fq).map(u=>row(u,C.fq[u],[["수락",act("ok",u,C.fq[u])],["거절",()=>{delete C.fq[u];save();updNav();paintFriends("")}]])),"받은 신청이 없다.");
 let more=$("#fr-more");
 if(!ffIsOpen()){if(l)l.innerHTML="";if(more)more.hidden=true}
 else{const ids=frIds(),show=ids.slice(0,frShown),searching=$("#fsq").value.trim();
  fill(l,show.map(u=>row(u,C.fr[u],[["1:1 대화",()=>goDM(u,C.fr[u])]])),searching?"검색 결과가 없다.":"아직 친구가 없다. 다른 사람의 프로필에서 친구 추가를 눌러보자.");
  if(ids.length>show.length){if(!more){more=document.createElement("button");more.id="fr-more";more.type="button";more.className="btn g";more.onclick=()=>frMore();l.insertAdjacentElement("afterend",more)}more.hidden=false;more.textContent="친구 "+Math.min(FR_PAGE,ids.length-show.length)+"명 더 보기"}
  else if(more)more.hidden=true}
 fill(o,Object.keys(C.fo).map(u=>row(u,foNm(u),[["취소하기",act("cx",u,foNm(u))]])),"보낸 신청이 없다.");fFilter()}
async function friends(msg){const fresh=$("#v-friends").hidden;show("friends");updNav();
 if(!AUTH.uid){$("#fql").innerHTML=$("#ffl").innerHTML=$("#fol").innerHTML="";const more=$("#fr-more");if(more)more.hidden=true;rqDraw();const fm=$("#fm");fm.style.color="var(--mu)";fm.textContent="로그인해야 친구를 만들 수 있다.";return}
 if(fresh)frShown=FR_PAGE;
 paintFriends(msg||"");if(!C||!DB||frBusy)return;frBusy=true;
 try{await syncFr();if(typeof applyRes==="function"&&typeof rqIsOpen==="function"&&rqIsOpen())await applyRes();if($("#v-friends").hidden)return;paintFriends()}
 catch(e){if(!$("#v-friends").hidden){const fm=$("#fm");fm.style.color="var(--bad)";fm.textContent="친구 목록을 불러오지 못했다. 잠시 뒤에 다시 열어 보자."}}
 finally{frBusy=false}}
/* 검색은 이미 받아 둔 친구 이름과 신청만 거른다. 전체 플레이어 목록은 읽지 않는다. */
function fFilter(){const q=$("#fsq").value.trim().toLowerCase();
 ["#fql","#fol"].forEach(s=>{const el=$(s),rows=[...el.querySelectorAll(".fr-row")];let n=0;rows.forEach(w=>{const ok=!q||w.dataset.nm.includes(q);w.hidden=!ok;if(ok)n++});
  let e=el.querySelector(".fr-none");if(rows.length&&!n){if(!e){e=elT("p","hint fr-none","검색 결과가 없다.");el.appendChild(e)}}else if(e)e.remove()})}
$("#fsq").oninput=()=>{if($("#v-friends").hidden||!AUTH.uid||!C)return;frShown=FR_PAGE;paintFriends()};
